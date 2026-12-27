const fs = require('fs');
const path = require('path');
const { loadData, saveData } = require('../core/persistence');
const etatDepart = require('../core/etatDepart');

/**
 * Gestion des histoires depuis l'écran admin : créer, dupliquer, renommer, supprimer.
 * Une histoire = un dossier dans BASE_DONNEES + une ligne du registre (histoires.json).
 * Chaque méthode renvoie { ok, message } : le routeur en fait une notification pour le MJ.
 *
 * Rien n'est jamais effacé : « supprimer » déplace le dossier dans _corbeille.
 */

const BASE_PORT_IMAGES = 3000;
const NOM_VALIDE = /^[\p{L}\p{N} .,'’_\-!?()]{1,80}$/u;

/** Fichiers d'une histoire vierge. */
const FICHIERS_VIERGES = {
    'personnages.json': [],
    'documents.json': [],
    'scenario.json': [],
    'affiche.json': [{ id: 1, nom: 'Début', imageUrl: '', description: [{ balise: 'h1', contenu: 'Début' }] }],
    'actes.json': [],
    'liens.json': [],
    'positions.json': {},
    'liensJoueurs.json': [],
    'positionsJoueurs.json': {},
    'cartes.json': [],
    'sons.json': [],
    'journal.json': [],
    'notesPrivees.json': {},
    'atmosphere.json': { niveau: 1 }
};

class HistoiresStore {
    /**
     * @param {object} config - core/config.js
     * @param {() => object[]} entreesMJ - les entrées MJ (avec leur code) de l'histoire en cours
     */
    constructor(config, entreesMJ = () => []) {
        this.config = config;
        this.entreesMJ = entreesMJ;
    }

    // ───────────── Outils ─────────────

    _validerNom(nom, ignorerId = null) {
        const propre = String(nom ?? '').trim();
        if (!NOM_VALIDE.test(propre) || propre.startsWith('.')) {
            return { erreur: 'Nom invalide : 80 caractères maximum, lettres, chiffres, espaces et . , \' _ - ! ? ( ) seulement.' };
        }
        const minuscule = propre.toLowerCase();
        const pris = Object.entries(this.config.DOSSIERS_HISTOIRE)
            .some(([id, n]) => Number(id) !== ignorerId && n.toLowerCase() === minuscule);
        const dossierExiste = fs.existsSync(path.join(this.config.BASE_DONNEES, propre));
        const dossierDeSoi = ignorerId !== null && this.config.DOSSIERS_HISTOIRE[ignorerId]?.toLowerCase() === minuscule;
        if (pris || (dossierExiste && !dossierDeSoi)) return { erreur: `Une histoire nommée « ${propre} » existe déjà.` };
        return { nom: propre };
    }

    _prochainId() {
        const ids = Object.keys(this.config.DOSSIERS_HISTOIRE).map(Number);
        return (ids.length ? Math.max(...ids) : 0) + 1;
    }

    _dossier(id) {
        return path.join(this.config.BASE_DONNEES, this.config.DOSSIERS_HISTOIRE[id]);
    }

    /** Un état de départ orphelin (dossier effacé à la main) ne doit pas passer à une histoire de même nom. */
    _ecarterDepart(nom) {
        const depart = etatDepart.dossierDepart(this.config.BASE_DONNEES, nom);
        if (!fs.existsSync(depart)) return;
        fs.mkdirSync(this.config.DOSSIER_CORBEILLE, { recursive: true });
        fs.renameSync(depart, path.join(this.config.DOSSIER_CORBEILLE, `depart-${nom}-${Date.now()}`));
    }

    // ───────────── Commandes ─────────────

    /** Enregistre l'état actuel de l'histoire comme état de départ. */
    figerDepart(id) {
        id = Number(id);
        const nom = this.config.DOSSIERS_HISTOIRE[id];
        if (!nom || !fs.existsSync(this._dossier(id))) return { ok: false, message: 'Histoire inconnue ou dossier introuvable.' };
        try {
            etatDepart.figer(this.config.BASE_DONNEES, nom);
        } catch (e) {
            return { ok: false, message: `Enregistrement impossible : ${e.message}` };
        }
        return { ok: true, message: `État de départ de « ${nom} » enregistré.` };
    }

    /** Revient à l'état de départ. Pour l'histoire en cours, le serveur recharge les données ensuite. */
    revenirDepart(id) {
        id = Number(id);
        const nom = this.config.DOSSIERS_HISTOIRE[id];
        if (!nom || !fs.existsSync(this._dossier(id))) return { ok: false, message: 'Histoire inconnue ou dossier introuvable.' };
        try {
            etatDepart.revenir(this.config.BASE_DONNEES, nom);
        } catch (e) {
            return { ok: false, message: `Retour impossible : ${e.message}` };
        }
        return { ok: true, message: `« ${nom} » est revenue à son état de départ. L'état précédent est dans _sauvegardes.` };
    }

    /** Crée une histoire vierge (avec un lieu de départ). Le code MJ est repris de l'histoire en cours. */
    creer(nom) {
        const v = this._validerNom(nom);
        if (v.erreur) return { ok: false, message: v.erreur };
        if (!fs.existsSync(this.config.BASE_DONNEES)) return { ok: false, message: 'Le dossier des données est introuvable sur le serveur.' };

        const id = this._prochainId();
        const dossier = path.join(this.config.BASE_DONNEES, v.nom);
        let complement = '';
        try {
            this._ecarterDepart(v.nom);
            fs.mkdirSync(dossier);
            fs.mkdirSync(path.join(dossier, 'sons'));
            for (const [fichier, contenu] of Object.entries(FICHIERS_VIERGES)) saveData(path.join(dossier, fichier), contenu);

            let entrees = this.entreesMJ();
            if (entrees.length === 0) {
                const pin = String(Math.floor(100000 + Math.random() * 900000));
                entrees = [{ pin, role: 'mj' }];
                complement = ` Code MJ de cette histoire : ${pin}.`;
            }
            saveData(path.join(dossier, 'joueurs.json'), entrees);
        } catch (e) {
            return { ok: false, message: `Création impossible : ${e.message}` };
        }

        this.config.DOSSIERS_HISTOIRE[id] = v.nom;
        this.config.enregistrerRegistre();
        return { ok: true, message: `Histoire « ${v.nom} » créée.${complement}` };
    }

    /**
     * Copie une histoire sous un nouveau nom.
     * @param {{copierMedias?: boolean, remiseAZero?: boolean}} options
     *   copierMedias : copie aussi images et sons (sinon seulement les JSON) ;
     *   remiseAZero : repart d'une table neuve (personnages non rencontrés, documents cachés, actes fermés,
     *   étapes bloquées, brouillard oublié, combats terminés). Le journal et les notes privées sont toujours vidés.
     */
    dupliquer(idSource, nom, { copierMedias = true, remiseAZero = false } = {}) {
        idSource = Number(idSource);
        if (!this.config.DOSSIERS_HISTOIRE[idSource]) return { ok: false, message: 'Histoire source inconnue.' };
        const source = this._dossier(idSource);
        if (!fs.existsSync(source)) return { ok: false, message: 'Le dossier de l\'histoire source est introuvable.' };
        const v = this._validerNom(nom);
        if (v.erreur) return { ok: false, message: v.erreur };

        const id = this._prochainId();
        const dest = path.join(this.config.BASE_DONNEES, v.nom);
        try {
            fs.cpSync(source, dest, {
                recursive: true,
                filter: (chemin) => {
                    const nomFichier = path.basename(chemin);
                    if (nomFichier.includes('.corrompu-') || nomFichier.includes('.tmp-')) return false;
                    return fs.statSync(chemin).isDirectory() || copierMedias || chemin.endsWith('.json');
                }
            });
            if (!fs.existsSync(path.join(dest, 'sons'))) fs.mkdirSync(path.join(dest, 'sons'));

            // Les chemins d'images contiennent le port de l'histoire (3000 + id) : on les met à jour.
            const ancienPort = BASE_PORT_IMAGES + idSource;
            const nouveauPort = BASE_PORT_IMAGES + id;
            const motif = new RegExp(`:${ancienPort}(?!\\d)`, 'g');
            for (const f of fs.readdirSync(dest).filter(x => x.endsWith('.json'))) {
                const chemin = path.join(dest, f);
                fs.writeFileSync(chemin, fs.readFileSync(chemin, 'utf-8').replace(motif, `:${nouveauPort}`));
            }

            saveData(path.join(dest, 'journal.json'), []);
            saveData(path.join(dest, 'notesPrivees.json'), {});
            if (remiseAZero) this._remettreAZero(dest);
            this._ecarterDepart(v.nom);
        } catch (e) {
            try { fs.rmSync(dest, { recursive: true, force: true }); } catch { /* copie partielle : tant pis */ }
            return { ok: false, message: `Duplication impossible : ${e.message}` };
        }

        this.config.DOSSIERS_HISTOIRE[id] = v.nom;
        this.config.enregistrerRegistre();
        return { ok: true, message: `Histoire « ${v.nom} » créée à partir de « ${this.config.DOSSIERS_HISTOIRE[idSource]} ».` };
    }

    /** Table neuve : voir dupliquer(). Les personnages-joueurs gardent leur état (ils sont dans joueurs.json). */
    _remettreAZero(dossier) {
        const lire = (f, defaut) => loadData(path.join(dossier, f), defaut);
        const ecrire = (f, d) => saveData(path.join(dossier, f), d);

        const joueurs = new Set(lire('joueurs.json', []).map(j => j.nomPersonnage).filter(Boolean));
        const personnages = lire('personnages.json', []);
        for (const p of personnages) {
            if (joueurs.has(p.nom)) continue;
            p.rencontre = false;
            p.mort = false;
            for (const s of p.secrets || []) s.debloque = false;
        }
        ecrire('personnages.json', personnages);

        const documents = lire('documents.json', []);
        for (const d of documents) d.accessible = false;
        ecrire('documents.json', documents);

        ecrire('actes.json', []);
        ecrire('atmosphere.json', { niveau: 1 });

        const lieux = lire('affiche.json', []);
        for (const a of lieux) {
            a.visite = false;
            delete a.essais;
            for (const i of a.indices || []) i.trouve = null;
        }
        ecrire('affiche.json', lieux);
        fs.rmSync(path.join(dossier, 'lieuActuel.json'), { force: true });

        const scenario = lire('scenario.json', []);
        for (const e of scenario) e.status = 'BLOQUÉ';
        ecrire('scenario.json', scenario);

        const cartes = lire('cartes.json', []);
        for (const c of cartes) {
            if (c.brouillard) c.brouillard.revelees = [];
            delete c.combat;
        }
        ecrire('cartes.json', cartes);
    }

    /** Renomme l'histoire (son dossier aussi). Impossible pour l'histoire en cours : ses fichiers sont ouverts. */
    renommer(id, nom) {
        id = Number(id);
        if (!this.config.DOSSIERS_HISTOIRE[id]) return { ok: false, message: 'Histoire inconnue.' };
        if (id === this.config.histoire) return { ok: false, message: 'Passez d\'abord sur une autre histoire pour renommer celle-ci.' };
        const v = this._validerNom(nom, id);
        if (v.erreur) return { ok: false, message: v.erreur };

        const ancien = this.config.DOSSIERS_HISTOIRE[id];
        if (v.nom === ancien) return { ok: true, message: 'Nom inchangé.' };
        try {
            if (fs.existsSync(this._dossier(id))) fs.renameSync(this._dossier(id), path.join(this.config.BASE_DONNEES, v.nom));
            // L'état de départ suit l'histoire sous son nouveau nom.
            const depart = etatDepart.dossierDepart(this.config.BASE_DONNEES, ancien);
            if (fs.existsSync(depart)) {
                const cible = etatDepart.dossierDepart(this.config.BASE_DONNEES, v.nom);
                if (ancien.toLowerCase() !== v.nom.toLowerCase()) this._ecarterDepart(v.nom);
                fs.renameSync(depart, cible);
            }
        } catch (e) {
            return { ok: false, message: `Renommage impossible : ${e.message}` };
        }
        this.config.DOSSIERS_HISTOIRE[id] = v.nom;
        this.config.enregistrerRegistre();
        return { ok: true, message: `« ${ancien} » s'appelle maintenant « ${v.nom} ».` };
    }

    /** Retire l'histoire de la liste et range son dossier dans _corbeille (récupérable à la main). */
    supprimer(id) {
        id = Number(id);
        const nom = this.config.DOSSIERS_HISTOIRE[id];
        if (!nom) return { ok: false, message: 'Histoire inconnue.' };
        if (id === this.config.histoire) return { ok: false, message: 'Impossible de supprimer l\'histoire en cours : passez d\'abord sur une autre.' };

        try {
            if (fs.existsSync(this._dossier(id))) {
                fs.mkdirSync(this.config.DOSSIER_CORBEILLE, { recursive: true });
                const range = path.join(this.config.DOSSIER_CORBEILLE, `${nom}-${Date.now()}`);
                fs.renameSync(this._dossier(id), range);
                const depart = etatDepart.dossierDepart(this.config.BASE_DONNEES, nom);
                if (fs.existsSync(depart)) fs.renameSync(depart, path.join(range, '_etat_depart'));
            }
        } catch (e) {
            return { ok: false, message: `Suppression impossible : ${e.message}` };
        }
        delete this.config.DOSSIERS_HISTOIRE[id];
        this.config.enregistrerRegistre();
        return { ok: true, message: `« ${nom} » supprimée (dossier déplacé dans _corbeille).` };
    }
}

module.exports = { HistoiresStore };
