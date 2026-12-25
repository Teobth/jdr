const { loadData, saveData, saveAndBroadcast } = require('../core/persistence');
const { FILES } = require('../core/config');

const CARACS = ['FOR', 'CON', 'DEX', 'APP', 'POU', 'TAI', 'INT', 'EDU'];
const PLAFOND_COMPETENCE = 75;

const clamp = (v, min, max) => Math.max(min, Math.min(max, Math.round(Number(v) || 0)));
const texte = (v, max = 2000) => String(v ?? '').slice(0, max);

class PersonnagesStore {
    constructor(wss) {
        this.wss = wss;
        this.data = loadData(FILES.PERSONNAGES, []);
        this._migrerOccupation();
    }

    /**
     * Migration : l'ancien champ fiche.occupation faisait doublon avec personnage.profession.
     * Au chargement, on recopie l'occupation dans la profession si celle-ci est vide,
     * puis on supprime le champ de la fiche. Ne réécrit le fichier que si quelque chose a changé.
     */
    _migrerOccupation() {
        let modifie = false;
        for (const p of this.data) {
            if (p.fiche && Object.prototype.hasOwnProperty.call(p.fiche, 'occupation')) {
                if (!p.profession && p.fiche.occupation) p.profession = p.fiche.occupation;
                delete p.fiche.occupation;
                modifie = true;
            }
        }
        if (modifie) {
            saveData(FILES.PERSONNAGES, this.data);
            console.log('Migration : fiche.occupation fusionnée dans personnage.profession.');
        }
    }

    getAll() {
        return this.data;
    }

    /** Un personnage par son nom exact, ou undefined. */
    getParNom(nom) {
        return this.data.find(p => p.nom === nom);
    }

    /** La DEX d'un personnage (initiative en combat), ou null si sa fiche n'est pas faite. */
    getDex(nom) {
        const dex = this.getParNom(nom)?.fiche?.caracteristiques?.DEX;
        return Number.isFinite(dex) ? dex : null;
    }

    toggleRencontre(nom) {
        const personnage = this.data.find(p => p.nom === nom);
        if (!personnage) return;

        personnage.rencontre = !personnage.rencontre;
        console.log(`Statut de rencontre de ${nom} changé.`);
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
    }

    toggleMort(nom) {
        const personnage = this.data.find(p => p.nom === nom);
        if (!personnage) return;

        personnage.mort = !personnage.mort;
        console.log(`Statut de mort de ${nom} changé.`);
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
    }

    /** Noms des personnages que le MJ a débloqués pour être joués (PNJ jouables, par exemple après une mort). */
    getNomsJouables() {
        return this.data.filter(p => p.jouable === true).map(p => p.nom);
    }

    /** Noms des personnages que le MJ a rebloqués alors qu'ils figurent dans joueurs.json. */
    getNomsBloques() {
        return this.data.filter(p => p.jouable === false).map(p => p.nom);
    }

    /**
     * Débloque / rebloque un personnage pour l'écran de connexion. Renvoie le nouvel état, ou null si inconnu.
     * @param {string} nom
     * @param {boolean} actuel - est-il jouable en ce moment ?
     * @param {boolean} deBase - est-il jouable d'après joueurs.json seul ? Si le nouvel état revient à
     *   cette valeur, on efface le réglage au lieu de l'écrire.
     */
    toggleJouable(nom, actuel, deBase) {
        const personnage = this.data.find(p => p.nom === nom);
        if (!personnage) return null;
        const nouveau = !actuel;
        if (nouveau === deBase) delete personnage.jouable;
        else personnage.jouable = nouveau;
        console.log(`Personnage jouable : ${nom} → ${nouveau}`);
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
        return nouveau;
    }

    toggleSecret(personnageNom, secretCle) {
        const personnage = this.data.find(p => p.nom === personnageNom);
        if (!personnage || !personnage.secrets) return;

        const secret = personnage.secrets.find(s => s.cle === secretCle);
        if (!secret) return;

        secret.debloque = !secret.debloque;
        console.log(`Secret "${secretCle}" de ${personnageNom} basculé: ${secret.debloque}`);
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
    }

    /** Le MJ envoie la fiche complète (ou un patch partiel) pour un personnage donné. */
    mettreAJourFiche(personnageNom, fiche) {
        const personnage = this.data.find(p => p.nom === personnageNom);
        if (!personnage) {
            console.warn(`Mise à jour de fiche refusée : personnage "${personnageNom}" non trouvé.`);
            return;
        }
        if (!fiche) return;

        // L'occupation n'existe plus dans la fiche : la profession est portée par le personnage.
        const { occupation, ...ficheSansOccupation } = fiche;
        personnage.fiche = ficheSansOccupation;
        console.log(`Fiche complète mise à jour pour ${personnageNom}.`);
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
    }

    /**
     * Création de la fiche par le joueur lui-même, à sa première connexion.
     * Refusée si une fiche avec pvMax renseigné existe déjà (le joueur ne peut pas écraser une fiche).
     * Toutes les valeurs dérivées (PV, PM, SAN, MVT, impact...) sont recalculées ici : on ne fait
     * pas confiance aux valeurs calculées côté client.
     * @param {string} personnageNom
     * @param {object} saisie - voir SaisieFicheJoueur côté Angular
     */
    creerFicheJoueur(personnageNom, saisie) {
        const personnage = this.data.find(p => p.nom === personnageNom);
        if (!personnage) {
            console.warn(`Création de fiche refusée : personnage "${personnageNom}" non trouvé.`);
            return;
        }
        if (personnage.fiche && personnage.fiche.pvMax) {
            console.warn(`Création de fiche refusée : "${personnageNom}" a déjà une fiche.`);
            return;
        }
        if (!saisie || typeof saisie !== 'object' || !saisie.caracteristiques) {
            console.warn(`Création de fiche refusée : données invalides pour "${personnageNom}".`);
            return;
        }

        // --- Caractéristiques (15 à 90) ---
        const c = {};
        for (const k of CARACS) c[k] = clamp(saisie.caracteristiques[k], 15, 90);

        // --- Valeurs dérivées (L'Appel de Cthulhu 7e) ---
        const pvMax = Math.floor((c.CON + c.TAI) / 10);
        const pmMax = Math.floor(c.POU / 5);
        const sanInitiale = c.POU;

        let mvt = 8;
        if (c.DEX < c.TAI && c.FOR < c.TAI) mvt = 7;
        else if (c.DEX > c.TAI && c.FOR > c.TAI) mvt = 9;

        const somme = c.FOR + c.TAI;
        let impact, carrure;
        if (somme <= 64)       { impact = '-2';   carrure = -2; }
        else if (somme <= 84)  { impact = '-1';   carrure = -1; }
        else if (somme <= 124) { impact = '0';    carrure = 0;  }
        else if (somme <= 164) { impact = '+1D4'; carrure = 1;  }
        else                   { impact = '+1D6'; carrure = 2;  }

        // --- Compétences : bases imposées, plafond à 75 %, budget ÉDU×4 + INT×2 ---
        const budget = c.EDU * 4 + c.INT * 2;
        let depense = 0;
        const competences = (Array.isArray(saisie.competences) ? saisie.competences : [])
            .slice(0, 100)
            .map(x => {
                const nom = texte(x && x.nom, 80).trim();
                let base = clamp(x && x.base, 0, 100);
                if (nom === 'Esquive') base = Math.floor(c.DEX / 2);
                if (nom === 'Langue maternelle') base = c.EDU;

                let valeur = Math.max(base, Math.min(PLAFOND_COMPETENCE, clamp(x && x.valeur, 0, 100)));
                if (nom === 'Mythe de Cthulhu') { base = 0; valeur = 0; }

                depense += valeur - base;
                return { nom, base, valeur };
            })
            .filter(x => x.nom);

        if (depense > budget) {
            console.warn(`Création de fiche refusée pour "${personnageNom}" : budget de compétences dépassé (${depense}/${budget}).`);
            return;
        }

        const esquiveComp = competences.find(x => x.nom === 'Esquive');
        const esquive = esquiveComp ? esquiveComp.valeur : Math.floor(c.DEX / 2);

        const ancienne = personnage.fiche || {};
        const p = saisie.profil || {};

        personnage.fiche = {
            ...ancienne,
            residence: texte(saisie.residence, 200),
            lieuNaissance: texte(saisie.lieuNaissance, 200),
            sexe: texte(saisie.sexe, 50),

            caracteristiques: { ...c, MVT: mvt },

            pv: pvMax,
            pvMax,
            blessureGrave: false,

            pm: pmMax,
            pmMax,

            santeMentale: sanInitiale,
            santeMentaleMax: 99,
            santeMentaleInitiale: sanInitiale,
            folieTemporaire: false,
            foliePersistante: false,

            chance: clamp(saisie.chance, 15, 90),

            impact,
            carrure,
            esquive,

            competences,
            armes: Array.isArray(ancienne.armes) ? ancienne.armes : [],
            equipement: (Array.isArray(saisie.equipement) ? saisie.equipement : [])
                .slice(0, 100)
                .map(e => texte(e, 200).trim())
                .filter(e => e.length > 0),
            richesse: ancienne.richesse || { depensesCourantes: '', especes: '', capital: '' },

            profil: {
                description: texte(p.description),
                ideologieCroyances: texte(p.ideologieCroyances),
                personnesImportantes: texte(p.personnesImportantes),
                lieuxSignificatifs: texte(p.lieuxSignificatifs),
                biensPrecieux: texte(p.biensPrecieux),
                traits: texte(p.traits),
                sequellesCicatrices: (ancienne.profil && ancienne.profil.sequellesCicatrices) || '',
                phobiesManies: texte(p.phobiesManies),
                ouvragesOccultes: (ancienne.profil && ancienne.profil.ouvragesOccultes) || '',
                rencontresEntites: (ancienne.profil && ancienne.profil.rencontresEntites) || ''
            }
        };

        // Infos affichées dans les listes de personnages
        const age = clamp(saisie.age, 0, 120);
        if (age > 0) personnage.age = age;
        const profession = texte(saisie.profession, 200).trim();
        if (profession) personnage.profession = profession;

        console.log(`Fiche créée par le joueur pour ${personnageNom} (PV ${pvMax}, PM ${pmMax}, SAN ${sanInitiale}).`);
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
    }

    /**
     * Crée un nouveau personnage vierge, avec ses secrets initiaux éventuels.
     * @param {{nom: string, age?: number, profession?: string, portraitUrl?: string, secrets?: {cle: string, valeur: string, debloque: boolean}[]}} champs
     */
    creerPersonnage(champs) {
        if (!champs || !champs.nom || !champs.nom.trim()) {
            console.warn('Création de personnage refusée : nom requis.');
            return;
        }

        const nomNormalise = champs.nom.trim();
        const existeDeja = this.data.some(p => p.nom.toLowerCase() === nomNormalise.toLowerCase());
        if (existeDeja) {
            console.warn(`Création refusée : un personnage nommé "${nomNormalise}" existe déjà.`);
            return;
        }

        const secretsInitiaux = Array.isArray(champs.secrets)
            ? champs.secrets
                .filter(s => s && s.cle && s.cle.trim())
                .map(s => ({
                    cle: s.cle.trim(),
                    valeur: s.valeur || '',
                    debloque: !!s.debloque
                }))
            : [];

        const nouveauPersonnage = {
            nom: nomNormalise,
            age: champs.age ?? 0,
            profession: champs.profession || '',
            rencontre: false,
            mort: false,
            portraitUrl: champs.portraitUrl || '',
            secrets: secretsInitiaux
        };

        this.data.push(nouveauPersonnage);
        console.log(`Personnage créé : "${nomNormalise}".`);
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
    }

    /** Supprime un personnage par son nom. */
    supprimerPersonnage(nom) {
        const tailleAvant = this.data.length;
        this.data = this.data.filter(p => p.nom !== nom);

        if (this.data.length === tailleAvant) {
            console.warn(`Suppression refusée : personnage "${nom}" non trouvé.`);
            return;
        }

        console.log(`Personnage "${nom}" supprimé.`);
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
    }

    /** Met à jour la profession d'un personnage (affichée partout : listes, board, fiche). */
    modifierProfession(nom, profession) {
        const personnage = this.data.find(p => p.nom === nom);
        if (!personnage) {
            console.warn(`Modification de profession refusée : personnage "${nom}" non trouvé.`);
            return;
        }

        personnage.profession = texte(profession, 200).trim();
        console.log(`Profession de "${nom}" mise à jour.`);
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
    }

    /** Met à jour uniquement le chemin du portrait d'un personnage existant. */
    modifierPortrait(nom, portraitUrl) {
        const personnage = this.data.find(p => p.nom === nom);
        if (!personnage) {
            console.warn(`Modification de portrait refusée : personnage "${nom}" non trouvé.`);
            return;
        }

        personnage.portraitUrl = portraitUrl || '';
        console.log(`Portrait de "${nom}" mis à jour.`);
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
    }

    /**
     * Remplace la liste complète des secrets d'un personnage existant
     * (édition depuis le board ou le panneau admin).
     * @param {string} nom
     * @param {{cle: string, valeur: string, debloque: boolean}[]} secrets
     */
    modifierSecrets(nom, secrets) {
        const personnage = this.data.find(p => p.nom === nom);
        if (!personnage) {
            console.warn(`Modification des secrets refusée : personnage "${nom}" non trouvé.`);
            return;
        }
        if (!Array.isArray(secrets)) return;

        personnage.secrets = secrets
            .filter(s => s && s.cle && s.cle.trim())
            .map(s => ({
                cle: s.cle.trim(),
                valeur: s.valeur || '',
                debloque: !!s.debloque
            }));

        console.log(`Secrets de "${nom}" mis à jour (${personnage.secrets.length} secret(s)).`);
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
    }

    /**
     * Met à jour uniquement pv, pm et santeMentale d'une fiche existante.
     * Les valeurs sont bornées (0 au maximum de la fiche) : un client ne peut plus envoyer n'importe quoi.
     * @returns {{pv?: number[], pm?: number[], san?: number[]}|null} ce qui a changé, sous la forme [avant, après]
     */
    mettreAJourStats(personnageNom, pv, pm, santeMentale) {
        const personnage = this.data.find(p => p.nom === personnageNom);
        if (!personnage || !personnage.fiche) {
            console.warn(`Stats refusées : fiche introuvable pour "${personnageNom}".`);
            return null;
        }
        const f = personnage.fiche;
        const changements = {};

        const pvFinal = clamp(pv, 0, Number.isFinite(f.pvMax) ? f.pvMax : 99);
        const pmFinal = clamp(pm, 0, Number.isFinite(f.pmMax) ? f.pmMax : 99);
        const sanFinal = clamp(santeMentale, 0, Number.isFinite(f.santeMentaleMax) ? f.santeMentaleMax : 99);

        if (pvFinal !== f.pv) changements.pv = [f.pv, pvFinal];
        if (pmFinal !== f.pm) changements.pm = [f.pm, pmFinal];
        if (sanFinal !== f.santeMentale) changements.san = [f.santeMentale, sanFinal];
        if (changements.pv) {
            const blessure = this._suivreBlessure(personnageNom, f, pvFinal);
            if (blessure) changements.blessure = blessure;
        }

        f.pv = pvFinal;
        f.pm = pmFinal;
        f.santeMentale = sanFinal;
        console.log(`Stats mises à jour pour ${personnageNom}: PV=${pvFinal}, PM=${pmFinal}, SM=${sanFinal}`);
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
        return changements;
    }

    /** Ajoute un objet à l'inventaire. Renvoie l'objet ajouté, ou null (vide, inventaire plein, pas de fiche). */
    ajouterObjet(nom, objet) {
        const fiche = this.getParNom(nom)?.fiche;
        const propre = texte(objet, 200).trim();
        if (!fiche || !propre) return null;
        const equipement = Array.isArray(fiche.equipement) ? fiche.equipement : [];
        if (equipement.length >= 100) return null;
        fiche.equipement = [...equipement, propre];
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
        return propre;
    }

    /**
     * Retire un objet. `objet` est le texte affiché chez le joueur : si la liste a bougé entre-temps,
     * on retire bien celui qu'il visait, et rien s'il n'y est plus.
     */
    retirerObjet(nom, index, objet) {
        const fiche = this.getParNom(nom)?.fiche;
        if (!Array.isArray(fiche?.equipement)) return null;
        const i = fiche.equipement[index] === objet ? index : fiche.equipement.indexOf(objet);
        if (!Number.isInteger(i) || i < 0) return null;
        const [retire] = fiche.equipement.splice(i, 1);
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
        return retire;
    }

    /**
     * Munitions d'une arme à feu (celle dont la capacité est un nombre).
     * `restantes` absent = arme pleine. `nom` évite de toucher la mauvaise arme si la liste a changé.
     * @param {'tirer'|'remettre'|'recharger'} action
     * @returns {{arme: string, restantes: number, capacite: number}|null} null si rien n'a changé
     */
    munitions(personnageNom, index, nom, action) {
        const armes = this.getParNom(personnageNom)?.fiche?.armes;
        const arme = Array.isArray(armes) ? (armes[index]?.nom === nom ? armes[index] : armes.find(a => a.nom === nom)) : null;
        const capacite = Math.min(parseInt(arme?.capacite, 10) || 0, 200);
        if (capacite <= 0) return null;
        if (action === 'debloquer') {
            if (!arme.enrayee) return null;
            delete arme.enrayee;
            saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
            return { arme: arme.nom, restantes: arme.restantes ?? capacite, capacite };
        }
        const avant = Math.min(Number.isInteger(arme.restantes) ? arme.restantes : capacite, capacite);
        const apres = action === 'recharger' ? capacite
            : action === 'tirer' ? Math.max(0, avant - 1)
            : action === 'remettre' ? Math.min(capacite, avant + 1)
            : avant;
        if (apres === avant) return null;
        arme.restantes = apres;
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
        return { arme: arme.nom, restantes: apres, capacite };
    }

    /** Une arme enrayée ne tire plus tant qu'elle n'est pas débloquée. */
    enrayer(personnageNom, nom) {
        const arme = this.getParNom(personnageNom)?.fiche?.armes?.find(a => a.nom === nom);
        if (!arme) return;
        arme.enrayee = true;
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
    }

    /** Enregistre l'état de folie calculé après un jet de SAN (voir folie.js). */
    appliquerFolie(nom, changements) {
        const fiche = this.getParNom(nom)?.fiche;
        if (!fiche) return;
        Object.assign(fiche, changements);
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
    }

    /**
     * Blessure grave : la moitié des PV max ou plus perdue d'un seul coup. Les clics rapprochés
     * (« − − − ») comptent comme un seul coup, et se corriger dans la foulée annule l'alerte.
     * @returns {string|null} ce qu'il faut annoncer à la table
     */
    _suivreBlessure(nom, f, pv, maintenant = Date.now()) {
        this.coups ??= new Map();
        let coup = this.coups.get(nom);
        if (!coup || maintenant - coup.t > 5000) coup = { depart: f.pv, grave: !!f.blessureGrave };
        coup.t = maintenant;
        this.coups.set(nom, coup);

        const seuil = Math.ceil((f.pvMax || 0) / 2);
        if (seuil <= 0) return null;
        const avant = !!f.blessureGrave;
        if (coup.depart - pv >= seuil) f.blessureGrave = true;
        else if (pv > coup.depart && pv >= seuil) f.blessureGrave = false;   // soigné
        else f.blessureGrave = coup.grave;

        if (pv === 0 && f.pv > 0) return f.blessureGrave ? 'à 0 PV avec une blessure grave : MOURANT' : 'à 0 PV : inconscient';
        if (f.blessureGrave && !avant) return 'BLESSURE GRAVE : jet de CON pour rester conscient';
        return null;
    }

    /** Coche une compétence réussie pour le jet d'expérience (jamais Mythe de Cthulhu ni Crédit). */
    cocherCompetence(nom, competence) {
        const c = this.getParNom(nom)?.fiche?.competences?.find(x => x.nom === competence);
        if (!c || c.cochee || /^(mythe de cthulhu|cr[ée]dit)$/i.test(c.nom)) return;
        c.cochee = true;
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
    }

    /** Retire des points de Chance. Renvoie ce qui reste, ou null s'il n'y en a pas assez. */
    depenserChance(nom, cout) {
        const f = this.getParNom(nom)?.fiche;
        if (!f || !Number.isFinite(f.chance) || cout <= 0 || f.chance < cout) return null;
        f.chance -= cout;
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
        return f.chance;
    }

    /** Jets d'expérience sur les compétences cochées. Renvoie [{nom, gain, valeur}]. */
    faireExperience(nom, { d100, d10 }) {
        const cochees = (this.getParNom(nom)?.fiche?.competences || []).filter(c => c.cochee);
        const bilan = cochees.map(c => {
            const jet = d100();
            const gain = jet > c.valeur || jet > 95 ? Math.min(d10(), Math.max(0, 99 - c.valeur)) : 0;
            c.valeur += gain;
            delete c.cochee;
            return { nom: c.nom, gain, valeur: c.valeur };
        });
        if (bilan.length) saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
        return bilan;
    }

    /**
     * Retire des points de SAN (jet de SAN). Renvoie { avant, apres }, ou null si la fiche est introuvable.
     */
    appliquerPerteSan(nom, perte) {
        const personnage = this.data.find(p => p.nom === nom);
        if (!personnage || !personnage.fiche || !Number.isFinite(personnage.fiche.santeMentale)) return null;

        const avant = personnage.fiche.santeMentale;
        const apres = Math.max(0, avant - Math.max(0, Math.round(perte)));
        personnage.fiche.santeMentale = apres;
        saveAndBroadcast(this.wss, FILES.PERSONNAGES, 'UPDATE_PERSONNAGES', this.data);
        return { avant, apres };
    }
}

module.exports = { PersonnagesStore };
