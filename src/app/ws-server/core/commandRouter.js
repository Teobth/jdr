/**
 * Construit la table de routage { type de commande -> fonction de traitement }.
 *
 * Pour ajouter une nouvelle commande : ajoutez une entrée dans l'objet
 * retourné, qui appelle la méthode du store concerné. Ce fichier ne doit
 * contenir aucune logique métier, seulement du câblage.
 *
 * @param {object} stores - Toutes les stores du domaine, déjà instanciées.
 * @param {import('ws').WebSocket} ws - La connexion du client à l'origine du message (utile pour répondre directement, ex: login).
 */
function buildCommandHandlers(stores, ws) {
    const { scenario, personnages, documents, actes, auth, lieu, cartes, liens, positions, liensJoueurs, positionsJoueurs, sons, histoire } = stores;
    return {
        // --- Scénario ---
        UPDATE_STATUS_COMMAND: (data) => scenario.updateStatus(data.stepId, data.newStatus),
        MJ_CREER_ETAPE_COMMAND: (data) => scenario.creerEtape(data),
        MJ_MODIFIER_ETAPE_COMMAND: (data) => scenario.modifierEtape(data.stepId, data),
        MJ_SUPPRIMER_ETAPE_COMMAND: (data) => scenario.supprimerEtape(data.stepId),

        // --- Personnages ---
        TOGGLE_RENCONTRE_COMMAND: (data) => personnages.toggleRencontre(data.personnageNom),
        TOGGLE_MORT_COMMAND: (data) => personnages.toggleMort(data.personnageNom),
        TOGGLE_SECRET_COMMAND: (data) => personnages.toggleSecret(data.personnageNom, data.secretCle),
        UPDATE_FICHE_COMMAND: (data) => personnages.mettreAJourFiche(data.personnageNom, data.fiche),
        // Création de la fiche par le joueur lui-même (première connexion) : refusée si la fiche existe déjà.
        JOUEUR_CREER_FICHE_COMMAND: (data) => personnages.creerFicheJoueur(data.personnageNom, data.fiche),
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
        },
        JOUEUR_MODIFIER_STATS_COMMAND: (data) =>
            personnages.mettreAJourStats(data.personnageNom, data.pv, data.pm, data.santeMentale),

        // --- Documents ---
        TOGGLE_ACCES_COMMAND: (data) => documents.toggleAcces(data.documentTitre),
        MJ_CREER_DOCUMENT_COMMAND: (data) => documents.creerDocument(data),
        MJ_MODIFIER_IMAGE_DOCUMENT_COMMAND: (data) => documents.modifierImage(data.id, data.imageUrl),
        MJ_MODIFIER_DOCUMENT_COMMAND: (data) => documents.modifierDocument(data.id, data),
        MJ_SUPPRIMER_DOCUMENT_COMMAND: (data) => {
            documents.supprimerDocument(data.id);
            liens.supprimerLiensDe('document', data.id);
            positions.supprimerPosition('document', data.id);
            liensJoueurs.supprimerLiensDe('document', data.id);
            positionsJoueurs.supprimerPosition('document', data.id);
        },

        // --- Liens (murder board) ---
        MJ_CREER_LIEN_COMMAND: (data) => liens.creerLien(data),
        MJ_MODIFIER_NOTE_LIEN_COMMAND: (data) => liens.modifierNote(data.lienId, data.note),
        MJ_SUPPRIMER_LIEN_COMMAND: (data) => liens.supprimerLien(data.lienId),

        // --- Liens joueurs (board partagé) ---
        JOUEUR_CREER_LIEN_COMMAND: (data) => liensJoueurs.creerLien(data),
        JOUEUR_MODIFIER_NOTE_LIEN_COMMAND: (data) => liensJoueurs.modifierNote(data.lienId, data.note),
        JOUEUR_SUPPRIMER_LIEN_COMMAND: (data) => liensJoueurs.supprimerLien(data.lienId),

        // --- Positions (murder board) ---
        MJ_DEPLACER_CARTE_BOARD_COMMAND: (data) => positions.mettreAJourPosition(data.entiteType, data.entiteId, data.x, data.y),

        // --- Positions joueurs (board partagé) ---
        JOUEUR_DEPLACER_CARTE_BOARD_COMMAND: (data) => positionsJoueurs.mettreAJourPosition(data.entiteType, data.entiteId, data.x, data.y),

        // --- Actes ---
        TOGGLE_ACTE_ACTIF_COMMAND: (data) => actes.toggleActif(data.acte),

        // --- Lieu / Affiche ---
        UPDATE_DISPLAY_ID_COMMAND: (data) => lieu.updateDisplayId(data.displayId),
        MJ_CREER_LIEU_COMMAND: (data) => lieu.creerLieu(data),

        // --- Authentification ---
        LOGIN_COMMAND: (data) => {
            const infosConnexion = auth.verifierPin(data.pin);
            if (infosConnexion) {
                ws.send(JSON.stringify({
                    type: 'LOGIN_SUCCESS',
                    payload: {
                        nomPersonnage: infosConnexion.nomPersonnage,
                        role: infosConnexion.role,
                        pin: data.pin
                    }
                }));
                console.log(`Connexion réussie : rôle=${infosConnexion.role}, personnage=${infosConnexion.nomPersonnage ?? '(aucun)'}`);
            } else {
                ws.send(JSON.stringify({
                    type: 'LOGIN_FAILED',
                    payload: { message: 'PIN invalide' }
                }));
                console.log(`Tentative de connexion échouée avec le PIN : ${data.pin}`);
            }
        },

        // Connexion d'un joueur par choix de son personnage dans la liste (sans code).
        // Ne peut jamais donner le rôle MJ : seul LOGIN_COMMAND avec le code MJ le permet.
        LOGIN_PERSONNAGE_COMMAND: (data) => {
            const infosConnexion = auth.verifierPersonnage(data.nomPersonnage);
            if (infosConnexion) {
                ws.send(JSON.stringify({
                    type: 'LOGIN_SUCCESS',
                    payload: {
                        nomPersonnage: infosConnexion.nomPersonnage,
                        role: infosConnexion.role
                    }
                }));
                console.log(`Connexion réussie : rôle=${infosConnexion.role}, personnage=${infosConnexion.nomPersonnage} (choix dans la liste)`);
            } else {
                ws.send(JSON.stringify({
                    type: 'LOGIN_FAILED',
                    payload: { message: 'Personnage inconnu' }
                }));
                console.log(`Choix de personnage refusé : ${data.nomPersonnage}`);
            }
        },

        // --- Cartes (joueur) ---
        DEPLACER_PION_COMMAND: (data) => cartes.deplacerPionJoueur(data.nomPersonnage, data.q, data.r),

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

        // --- Histoire en cours (choisie par le MJ) ---
        MJ_CHOISIR_HISTOIRE_COMMAND: (data) => histoire.choisir(data.histoireId),

        // --- Sons ---
        MJ_JOUER_SON_COMMAND:    (data) => sons.jouerSon(data.id),
        MJ_ARRETER_SON_COMMAND:  ()     => sons.arreterSon(),
        MJ_CREER_SON_COMMAND:    (data) => sons.creerSon(data),
        MJ_MODIFIER_SON_COMMAND: (data) => sons.modifierSon(data.id, data),
        MJ_SUPPRIMER_SON_COMMAND:(data) => sons.supprimerSon(data.id),
    };
}

/**
 * Traite un message brut reçu d'un client : parse le JSON, trouve le
 * handler correspondant au type, et l'exécute.
 */
function handleMessage(rawMessage, stores, ws) {
    let data;
    try {
        data = JSON.parse(rawMessage.toString());
    } catch (error) {
        console.error('Message reçu invalide (JSON illisible):', error);
        return;
    }

    const handlers = buildCommandHandlers(stores, ws);
    const handler = handlers[data.type];

    if (!handler) {
        console.warn(`Type de commande inconnu: ${data.type}`);
        return;
    }

    try {
        handler(data);
    } catch (error) {
        console.error(`Erreur lors du traitement de la commande ${data.type}:`, error);
    }
}

module.exports = { handleMessage };