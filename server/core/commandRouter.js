const { broadcast: envoyerATous } = require('./persistence');
const scene = require('../domains/scene');

/**
 * Commandes réservées au MJ qui n'ont pas le préfixe « MJ_ » (les autres sont reconnues à leur préfixe).
 */
const MJ_SANS_PREFIXE = new Set([
    'UPDATE_STATUS_COMMAND',
    'TOGGLE_RENCONTRE_COMMAND',
    'TOGGLE_MORT_COMMAND',
    'TOGGLE_SECRET_COMMAND',
    'UPDATE_FICHE_COMMAND',
    'TOGGLE_ACCES_COMMAND',
    'TOGGLE_ACTE_ACTIF_COMMAND',
    'UPDATE_DISPLAY_ID_COMMAND'
]);

/** Commandes ouvertes à un visiteur qui n'est pas encore connecté. */
const PUBLIQUES = new Set(['LOGIN_COMMAND', 'LOGIN_PERSONNAGE_COMMAND', 'DEMANDER_ETAT_COMMAND', 'DECONNEXION_COMMAND']);

/** Commandes d'un joueur sur SON personnage : le nom vient de la session, jamais du message. */
const DU_JOUEUR = new Set([
    'JOUEUR_CREER_FICHE_COMMAND',
    'DEPLACER_PION_COMMAND',
    'JOUEUR_NOTE_PRIVEE_COMMAND',
    'JOUEUR_AJOUTER_OBJET_COMMAND',
    'JOUEUR_RETIRER_OBJET_COMMAND',
    'JOUEUR_DEPENSER_CHANCE_COMMAND',
    'JOUEUR_REDOUBLER_COMMAND',
    'JOUEUR_FOUILLER_COMMAND',
    'JOUEUR_ATTAQUER_COMMAND'
]);

/** Commandes ouvertes au joueur (sur son personnage) ET au MJ (sur le personnage nommé dans le message). */
const JOUEUR_OU_MJ = new Set(['JOUEUR_MODIFIER_STATS_COMMAND', 'MUNITIONS_COMMAND']);

/**
 * Vérifie qu'une session a le droit d'envoyer cette commande.
 * @returns {string|null} la raison du refus, ou null si c'est permis
 */
function refus(type, session) {
    if (PUBLIQUES.has(type)) return null;
    if (!session) return 'connexion requise';
    if (type.startsWith('MJ_') || MJ_SANS_PREFIXE.has(type)) {
        return session.role === 'mj' ? null : 'réservé au MJ';
    }
    if (JOUEUR_OU_MJ.has(type)) {
        return session.role === 'mj' || (session.role === 'joueur' && session.nomPersonnage) ? null : 'connexion requise';
    }
    if (DU_JOUEUR.has(type)) {
        return session.role === 'joueur' && session.nomPersonnage ? null : 'réservé à un joueur';
    }
    return null; // board partagé, dés… : tout utilisateur connecté
}

/** Envoie un message d'information (succès ou erreur) au seul client qui a envoyé la commande. */
function notifier(ws, resultat, origine) {
    ws.send(JSON.stringify({
        type: 'NOTIFICATION',
        payload: { niveau: resultat.ok ? 'succes' : 'erreur', message: resultat.message, origine }
    }));
}

/**
 * Construit la table de routage { type de commande -> fonction de traitement }.
 *
 * Pour ajouter une nouvelle commande : ajoutez une entrée dans l'objet
 * retourné, qui appelle la méthode du store concerné. Ce fichier ne doit
 * contenir aucune logique métier, seulement du câblage (et la journalisation des faits marquants).
 *
 * @param {object} stores - Toutes les stores du domaine, déjà instanciées.
 * @param {import('ws').WebSocket} ws - La connexion du client à l'origine du message.
 * @param {{sessions: import('./sessions').Sessions}} contexte
 */
function buildCommandHandlers(stores, ws, contexte) {
    const { scenario, personnages, documents, actes, auth, lieu, cartes, liens, positions, liensJoueurs, positionsJoueurs, sons, histoire, journal, des, notes, atmosphere } = stores;
    const { sessions } = contexte;
    const session = ws.session || null;

    /** Réponse de connexion : on mémorise la session sur cette socket ET on donne le jeton au navigateur. */
    const connecter = (infos) => {
        const jeton = sessions.creer(infos.role, infos.nomPersonnage);
        ws.session = sessions.lire(jeton);
        ws.send(JSON.stringify({
            type: 'LOGIN_SUCCESS',
            payload: { nomPersonnage: infos.nomPersonnage, role: infos.role, jeton }
        }));
    };
    const echec = (message) => ws.send(JSON.stringify({ type: 'LOGIN_FAILED', payload: { message } }));

    const entre = (data) => ({ ...data });

    return {
        // --- Scénario ---
        UPDATE_STATUS_COMMAND: (data) => scenario.updateStatus(data.stepId, data.newStatus),
        MJ_CREER_ETAPE_COMMAND: (data) => scenario.creerEtape(data),
        MJ_MODIFIER_ETAPE_COMMAND: (data) => scenario.modifierEtape(data.stepId, data),
        MJ_SUPPRIMER_ETAPE_COMMAND: (data) => scenario.supprimerEtape(data.stepId),

        // --- Personnages ---
        TOGGLE_RENCONTRE_COMMAND: (data) => {
            personnages.toggleRencontre(data.personnageNom);
            const p = personnages.getParNom(data.personnageNom);
            if (p) journal.ajouter({ type: 'rencontre', visibilite: p.rencontre ? 'tous' : 'mj', texte: p.rencontre ? `Rencontre : ${p.nom}` : `${p.nom} n'est plus marqué comme rencontré` });
        },
        TOGGLE_MORT_COMMAND: (data) => {
            personnages.toggleMort(data.personnageNom);
            const p = personnages.getParNom(data.personnageNom);
            if (p) journal.ajouter({ type: 'mort', visibilite: p.mort ? 'tous' : 'mj', texte: p.mort ? `${p.nom} est mort(e)` : `${p.nom} n'est plus marqué comme mort(e)` });
        },
        TOGGLE_SECRET_COMMAND: (data) => {
            personnages.toggleSecret(data.personnageNom, data.secretCle);
            const s = personnages.getParNom(data.personnageNom)?.secrets?.find(x => x.cle === data.secretCle);
            if (s) journal.ajouter({ type: 'secret', visibilite: s.debloque ? 'tous' : 'mj', texte: s.debloque ? `Information découverte sur ${data.personnageNom} : ${s.cle}` : `Information « ${s.cle} » de ${data.personnageNom} de nouveau cachée` });
        },
        UPDATE_FICHE_COMMAND: (data) => personnages.mettreAJourFiche(data.personnageNom, data.fiche),
        // Création de la fiche par le joueur lui-même (première connexion) : refusée si la fiche existe déjà.
        JOUEUR_CREER_FICHE_COMMAND: (data) => personnages.creerFicheJoueur(session.nomPersonnage, data.fiche),
        // Inventaire : le joueur ajoute et retire les objets de SON personnage ; le MJ en garde une trace.
        JOUEUR_AJOUTER_OBJET_COMMAND: (data) => {
            const objet = personnages.ajouterObjet(session.nomPersonnage, data.objet);
            if (objet) journal.ajouter({ type: 'stats', visibilite: 'mj', texte: `${session.nomPersonnage} ajoute à son inventaire : ${objet}` });
        },
        JOUEUR_RETIRER_OBJET_COMMAND: (data) => {
            const objet = personnages.retirerObjet(session.nomPersonnage, data.index, data.objet);
            if (objet) journal.ajouter({ type: 'stats', visibilite: 'mj', texte: `${session.nomPersonnage} retire de son inventaire : ${objet}` });
        },
        // Munitions : le joueur sur son arme, le MJ sur celle du personnage nommé.
        MUNITIONS_COMMAND: (data) => {
            const nom = session.role === 'mj' ? data.personnageNom : session.nomPersonnage;
            const r = personnages.munitions(nom, data.index, data.arme, data.action);
            if (!r) return;
            if (data.action === 'recharger') journal.ajouter({ type: 'stats', visibilite: 'tous', texte: `${nom} recharge : ${r.arme}` });
            else if (r.restantes === 0) journal.ajouter({ type: 'stats', visibilite: 'tous', texte: `${nom} n'a plus de munitions : ${r.arme}` });
        },
        MJ_CREER_PERSONNAGE_COMMAND: (data) => personnages.creerPersonnage(data),
        MJ_MODIFIER_PROFESSION_COMMAND: (data) => personnages.modifierProfession(data.nom, data.profession),
        MJ_MODIFIER_PORTRAIT_COMMAND: (data) => personnages.modifierPortrait(data.nom, data.portraitUrl),
        MJ_MODIFIER_SECRETS_COMMAND: (data) => personnages.modifierSecrets(data.nom, data.secrets),
        MJ_SUPPRIMER_PERSONNAGE_COMMAND: (data) => {
            personnages.supprimerPersonnage(data.nom);
            liens.supprimerLiensDe('personnage', data.nom);
            positions.supprimerPosition('personnage', data.nom);
            liensJoueurs.supprimerLiensDe('personnage', data.nom);
            positionsJoueurs.supprimerPosition('personnage', data.nom);
            notes.supprimerEntite('personnage', data.nom);
            lieu.oublierPersonnage(data.nom);
        },
        // Débloque / rebloque un personnage (PNJ) pour l'écran de connexion, et prévient les écrans de connexion ouverts.
        MJ_BASCULER_JOUABLE_COMMAND: (data) => {
            const etat = personnages.toggleJouable(data.nom, auth.getNomsJoueurs().includes(data.nom), auth.estDansJoueurs(data.nom));
            if (etat === null) return;
            envoyerATous(personnages.wss, 'UPDATE_NOMS_JOUEURS', auth.getNomsJoueurs());
            cartes.synchroniserPions();
            journal.ajouter({ type: 'rencontre', visibilite: 'mj', texte: etat ? `${data.nom} peut maintenant être joué (écran de connexion)` : `${data.nom} n'est plus jouable` });
        },
        JOUEUR_MODIFIER_STATS_COMMAND: (data) => {
            // Le joueur modifie SON personnage (nom pris dans la session) ; le MJ celui qu'il désigne.
            const nom = session.role === 'mj' ? data.personnageNom : session.nomPersonnage;
            const changes = personnages.mettreAJourStats(nom, data.pv, data.pm, data.santeMentale);
            if (!changes) return;
            const morceaux = [];
            if (changes.pv) morceaux.push(`PV ${changes.pv[0]} → ${changes.pv[1]}`);
            if (changes.pm) morceaux.push(`PM ${changes.pm[0]} → ${changes.pm[1]}`);
            if (changes.san) morceaux.push(`SAN ${changes.san[0]} → ${changes.san[1]}`);
            if (changes.blessure) morceaux.push(changes.blessure);
            if (morceaux.length) journal.ajouter({ type: 'stats', texte: `${nom} : ${morceaux.join(', ')}` });
        },

        // --- Documents ---
        TOGGLE_ACCES_COMMAND: (data) => {
            documents.toggleAcces(data.documentTitre);
            const d = documents.getAll().find(x => x.titre === data.documentTitre);
            if (d) journal.ajouter({ type: 'document', visibilite: d.accessible ? 'tous' : 'mj', texte: d.accessible ? `Document révélé : ${d.titre}` : `Document de nouveau caché : ${d.titre}` });
        },
        MJ_CREER_DOCUMENT_COMMAND: (data) => documents.creerDocument(data),
        MJ_MODIFIER_IMAGE_DOCUMENT_COMMAND: (data) => documents.modifierImage(data.id, data.imageUrl),
        MJ_MODIFIER_DOCUMENT_COMMAND: (data) => documents.modifierDocument(data.id, data),
        MJ_SUPPRIMER_DOCUMENT_COMMAND: (data) => {
            documents.supprimerDocument(data.id);
            liens.supprimerLiensDe('document', data.id);
            positions.supprimerPosition('document', data.id);
            liensJoueurs.supprimerLiensDe('document', data.id);
            positionsJoueurs.supprimerPosition('document', data.id);
            notes.supprimerEntite('document', data.id);
        },

        // --- Liens (murder board) ---
        MJ_CREER_LIEN_COMMAND: (data) => liens.creerLien(data),
        MJ_MODIFIER_NOTE_LIEN_COMMAND: (data) => liens.modifierNote(data.lienId, data.note),
        MJ_SUPPRIMER_LIEN_COMMAND: (data) => liens.supprimerLien(data.lienId),

        // --- Liens joueurs (board partagé) ---
        JOUEUR_CREER_LIEN_COMMAND: (data) => liensJoueurs.creerLien(data),
        JOUEUR_MODIFIER_NOTE_LIEN_COMMAND: (data) => liensJoueurs.modifierNote(data.lienId, data.note),
        JOUEUR_SUPPRIMER_LIEN_COMMAND: (data) => liensJoueurs.supprimerLien(data.lienId),

        // --- Notes privées du joueur sur le board (visibles de lui seul) ---
        JOUEUR_NOTE_PRIVEE_COMMAND: (data) => notes.enregistrer(session.nomPersonnage, data.cle, data.texte),

        // --- Positions (murder board) ---
        MJ_DEPLACER_CARTE_BOARD_COMMAND: (data) => positions.mettreAJourPosition(data.entiteType, data.entiteId, data.x, data.y),

        // --- Positions joueurs (board partagé) ---
        JOUEUR_DEPLACER_CARTE_BOARD_COMMAND: (data) => positionsJoueurs.mettreAJourPosition(data.entiteType, data.entiteId, data.x, data.y),

        // --- Actes ---
        TOGGLE_ACTE_ACTIF_COMMAND: (data) => {
            actes.toggleActif(data.acte);
            const actif = actes.getAll().includes(data.acte);
            journal.ajouter({ type: 'acte', visibilite: actif ? 'tous' : 'mj', texte: actif ? `Acte ${data.acte} débloqué` : `Acte ${data.acte} de nouveau masqué` });
        },

        // --- Lieu / Affiche ---
        UPDATE_DISPLAY_ID_COMMAND: (data) => scene.afficher(stores, data.displayId),
        MJ_CREER_LIEU_COMMAND: (data) => lieu.creerLieu(data),
        MJ_REGLER_LIEU_COMMAND: (data) => lieu.reglages(data.lieuId, data),
        MJ_PRESENCE_LIEU_COMMAND: (data) => scene.presence(stores, data.lieuId, data.nom, !!data.present),
        MJ_ENREGISTRER_INDICE_COMMAND: (data) => notifier(ws, lieu.enregistrerIndice(data.lieuId, data.indice)),
        MJ_SUPPRIMER_INDICE_COMMAND: (data) => lieu.supprimerIndice(data.lieuId, data.indiceId),
        MJ_REVELER_INDICE_COMMAND: (data) => scene.reveler(stores, data.lieuId, data.indiceId, !!data.revele),
        MJ_MONTRER_COMMAND: (data) => notifier(ws, scene.montrer(stores, data.genre, data.id)),
        JOUEUR_ATTAQUER_COMMAND: (data) => {
            const r = des.attaquer(session, data);
            if (!r.ok) notifier(ws, r);
        },
        MJ_EFFACER_FOUILLES_COMMAND: (data) => lieu.effacerEssais(data.lieuId),
        JOUEUR_FOUILLER_COMMAND: (data) => notifier(ws, scene.fouiller(stores, session, data.lieuId, data.competence)),

        // --- Connexion ---
        DEMANDER_ETAT_COMMAND: () => contexte.envoyerEtat?.(),
        DECONNEXION_COMMAND: () => { ws.session = null; },

        // --- Authentification ---
        LOGIN_COMMAND: (data) => {
            if (!sessions.tentativeAutorisee(ws.ip)) return echec('Trop de tentatives : réessayez dans une minute.');
            const infos = auth.verifierPin(data.pin);
            if (!infos) {
                sessions.noterEchec(ws.ip);
                console.log('Tentative de connexion échouée (PIN invalide).');
                return echec('PIN invalide');
            }
            sessions.noterSucces(ws.ip);
            connecter(infos);
            console.log(`Connexion réussie : rôle=${infos.role}, personnage=${infos.nomPersonnage ?? '(aucun)'}`);
        },

        // Connexion d'un joueur par choix de son personnage dans la liste (sans code).
        // Ne peut jamais donner le rôle MJ : seul LOGIN_COMMAND avec le code MJ le permet.
        LOGIN_PERSONNAGE_COMMAND: (data) => {
            const infos = auth.verifierPersonnage(data.nomPersonnage);
            if (!infos) {
                console.log(`Choix de personnage refusé : ${data.nomPersonnage}`);
                return echec('Personnage inconnu');
            }
            connecter(infos);
            console.log(`Connexion réussie : rôle=${infos.role}, personnage=${infos.nomPersonnage} (choix dans la liste)`);
        },

        // --- Dés et journal de séance ---
        LANCER_DES_COMMAND: (data) => {
            const r = des.lancer(session, entre(data));
            if (!r.ok) notifier(ws, r);
        },
        LANCER_SAN_COMMAND: (data) => {
            const r = des.lancerSan(session, entre(data));
            if (!r.ok) notifier(ws, r);
        },
        MJ_AJOUTER_NOTE_JOURNAL_COMMAND: (data) => journal.ajouterNoteMJ(data.texte, data.visibilite),
        MJ_SUPPRIMER_ENTREE_JOURNAL_COMMAND: (data) => journal.supprimer(data.id),

        JOUEUR_DEPENSER_CHANCE_COMMAND: (data) => {
            const r = des.depenserChance(session, data.entreeId);
            if (!r.ok) return notifier(ws, r);
            const trouvaille = scene.conclure(stores, session.nomPersonnage);
            if (trouvaille) notifier(ws, trouvaille);
        },
        JOUEUR_REDOUBLER_COMMAND: (data) => {
            const r = des.redoubler(session, data.entreeId);
            if (!r.ok) return notifier(ws, r);
            const trouvaille = scene.conclure(stores, session.nomPersonnage);
            if (trouvaille) notifier(ws, trouvaille);
        },
        // Le même test demandé d'un coup à tous les personnages-joueurs.
        MJ_JET_GROUPE_COMMAND: (data) => {
            const jet = String(data.jet ?? '').trim();
            if (!jet) return;
            const echecs = [];
            let faits = 0;
            for (const nomPersonnage of auth.getNomsJoueurs()) {
                if (!personnages.getParNom(nomPersonnage)?.fiche) continue;
                const r = des.lancer(session, { jet, nomPersonnage, secret: !!data.secret });
                if (r.ok) faits++; else echecs.push(r.message);
            }
            notifier(ws, echecs.length ? { ok: false, message: echecs.join(' ') }
                : { ok: faits > 0, message: faits ? `Jet « ${jet} » lancé pour ${faits} joueur(s) : voir le journal.` : 'Aucun joueur avec une fiche.' });
        },
        MJ_EXPERIENCE_COMMAND: () => notifier(ws, des.experience(auth.getNomsJoueurs())),

        // --- Cartes (joueur) ---
        DEPLACER_PION_COMMAND: (data) => cartes.deplacerPionJoueur(session.nomPersonnage, data.q, data.r),

        // --- Cartes (MJ) ---
        MJ_DEPLACER_PION_COMMAND: (data) => cartes.mjDeplacerPion(data.carteId, data.nomPersonnage, data.q, data.r),
        MJ_AJOUTER_PION_COMMAND: (data) => cartes.mjAjouterPion(data.carteId, data.nomPersonnage, data.q ?? 0, data.r ?? 0),
        MJ_RETIRER_PION_COMMAND: (data) => cartes.mjRetirerPion(data.carteId, data.nomPersonnage),
        MJ_CREER_CARTE_COMMAND: (data) => cartes.mjCreerCarte(data.nom, data.rayon),
        MJ_ACTIVER_CARTE_COMMAND: (data) => cartes.mjActiverCarte(data.carteId),
        MJ_SUPPRIMER_CARTE_COMMAND: (data) => cartes.mjSupprimerCarte(data.carteId),
        MJ_PEINDRE_DECOR_COMMAND: (data) => cartes.mjPeindreDecor(data.carteId, data.q, data.r, data.decorType),
        MJ_RETIRER_DECOR_COMMAND: (data) => cartes.mjRetirerDecor(data.carteId, data.q, data.r, data.decorType),
        MJ_TOGGLE_MUR_COMMAND: (data) => cartes.mjToggleMur(data.carteId, data.q, data.r, data.cote),
        MJ_POSER_MUR_COMMAND: (data) => cartes.mjPoserMur(data.carteId, data.q, data.r, data.cote, data.murType),
        MJ_RETIRER_MUR_COMMAND: (data) => cartes.mjRetirerMur(data.carteId, data.q, data.r, data.cote),

        // --- PNJ, combat et brouillard (MJ) ---
        MJ_AJOUTER_PNJ_COMMAND: (data) => cartes.mjAjouterPnj(data.carteId, data),
        MJ_MODIFIER_PNJ_COMMAND: (data) => cartes.mjModifierPnj(data.carteId, data.nom, data),
        MJ_DEMARRER_COMBAT_COMMAND: (data) => cartes.mjDemarrerCombat(data.carteId),
        MJ_MODIFIER_INITIATIVE_COMMAND: (data) => cartes.mjModifierInitiative(data.carteId, data.nom, data.valeur),
        MJ_TOUR_SUIVANT_COMMAND: (data) => cartes.mjTourSuivant(data.carteId),
        MJ_TOUR_PRECEDENT_COMMAND: (data) => cartes.mjTourPrecedent(data.carteId),
        MJ_TERMINER_COMBAT_COMMAND: (data) => cartes.mjTerminerCombat(data.carteId),
        MJ_CONFIGURER_BROUILLARD_COMMAND: (data) => cartes.mjConfigurerBrouillard(data.carteId, data.actif, data.rayonVision),
        MJ_REINITIALISER_BROUILLARD_COMMAND: (data) => cartes.mjReinitialiserBrouillard(data.carteId),
        MJ_REGLER_AMBIANCE_COMMAND: (data) => cartes.mjReglerAmbiance(data.carteId, data.ambiance),
        MJ_REGLER_LANTERNE_COMMAND: (data) => cartes.mjReglerLanterne(data.carteId, data.nomPersonnage, data.allumee),
        MJ_REVELER_ZONE_COMMAND: (data) => cartes.mjRevelerZone(data.carteId, data.q, data.r, data.rayon),

        // --- Histoires (choisie par le MJ, et gérées depuis l'admin) ---
        MJ_CHOISIR_HISTOIRE_COMMAND: (data) => histoire.choisir(data.histoireId),
        MJ_CREER_HISTOIRE_COMMAND: (data) => notifier(ws, histoire.creer(data.nom), 'histoire'),
        MJ_DUPLIQUER_HISTOIRE_COMMAND: (data) => notifier(ws, histoire.dupliquer(data.histoireId, data.nom, {
            copierMedias: data.copierMedias !== false,
            remiseAZero: !!data.remiseAZero
        }), 'histoire'),
        MJ_RENOMMER_HISTOIRE_COMMAND: (data) => notifier(ws, histoire.renommer(data.histoireId, data.nom), 'histoire'),
        MJ_SUPPRIMER_HISTOIRE_COMMAND: (data) => notifier(ws, histoire.supprimer(data.histoireId), 'histoire'),
        MJ_FIGER_DEPART_COMMAND: (data) => notifier(ws, histoire.figerDepart(data.histoireId), 'histoire'),
        MJ_REVENIR_DEPART_COMMAND: (data) => notifier(ws, histoire.revenirDepart(data.histoireId), 'histoire'),

        // --- Atmosphère (dépérissement du site) ---
        MJ_REGLER_ATMOSPHERE_COMMAND: (data) => atmosphere.regler(data.niveau),

        // --- Sons ---
        MJ_JOUER_SON_COMMAND:    (data) => sons.jouerSon(data.id),
        MJ_ARRETER_SON_COMMAND:  ()     => sons.arreterSon(),
        MJ_CREER_SON_COMMAND:    (data) => sons.creerSon(data),
        MJ_MODIFIER_SON_COMMAND: (data) => sons.modifierSon(data.id, data),
        MJ_SUPPRIMER_SON_COMMAND:(data) => sons.supprimerSon(data.id),
    };
}

/**
 * Traite un message brut reçu d'un client : parse le JSON, vérifie que la session a le droit d'envoyer
 * cette commande, trouve le handler correspondant au type, et l'exécute.
 */
function handleMessage(rawMessage, stores, ws, contexte) {
    let data;
    try {
        data = JSON.parse(rawMessage.toString());
    } catch (error) {
        console.error('Message reçu invalide (JSON illisible):', error);
        return;
    }
    if (!data || typeof data !== 'object' || typeof data.type !== 'string') return;

    const handlers = buildCommandHandlers(stores, ws, contexte);
    const handler = handlers[data.type];

    if (!handler) {
        console.warn(`Type de commande inconnu: ${data.type}`);
        return;
    }

    const raison = refus(data.type, ws.session || null);
    if (raison) {
        console.warn(`Commande ${data.type} refusée (${raison}).`);
        return;
    }

    try {
        handler(data);
    } catch (error) {
        console.error(`Erreur lors du traitement de la commande ${data.type}:`, error);
    }
}

module.exports = { handleMessage, refus };
