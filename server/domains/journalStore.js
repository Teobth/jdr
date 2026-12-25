const { loadData, saveData, broadcast } = require('../core/persistence');
const { FILES } = require('../core/config');

/** Nombre d'entrées gardées dans le fichier (les plus anciennes sont élaguées au-delà). */
const MAX_ENTREES = 5000;
/** Nombre d'entrées envoyées à un client qui se connecte (les plus récentes). */
const ENTREES_ENVOYEES = 200;
/** Délai avant écriture sur le disque : une rafale de jets ne réécrit le fichier qu'une fois. */
const DELAI_SAUVEGARDE_MS = 1000;

const TYPES = new Set(['jet', 'document', 'secret', 'rencontre', 'mort', 'lieu', 'carte', 'combat', 'acte', 'scenario', 'stats', 'note']);

/**
 * Journal de séance : tout ce qui se passe à la table (jets de dés, documents révélés, secrets
 * débloqués, changements de lieu, combat…), dans l'ordre. Chaque entrée est `visibilite: 'tous'`
 * (joueurs et MJ) ou `'mj'` (le MJ seul : jets secrets, marque-pages, avancement du scénario).
 * Le filtrage par rôle est fait au moment d'envoyer (core/vues.js), pas ici.
 */
class JournalStore {
    constructor(wss) {
        this.wss = wss;
        this.data = loadData(FILES.JOURNAL, []);
        if (!Array.isArray(this.data)) this.data = [];
        this._timer = null;

        this._vider = () => this.sauvegarderMaintenant();
        process.once('exit', this._vider);
    }

    /** Appelé quand l'histoire change : écrit ce qui attend, dans l'ANCIEN dossier, et se détache du processus. */
    fermer() {
        this.sauvegarderMaintenant();
        process.removeListener('exit', this._vider);
    }

    getAll() {
        return this.data;
    }

    /** Les dernières entrées, pour l'état initial. (Le filtrage par rôle se fait à l'envoi.) */
    getRecents(n = ENTREES_ENVOYEES) {
        return this.data.slice(-n);
    }

    /**
     * Ajoute une entrée et la diffuse. `texte` est la phrase affichée ; `jet` porte le détail d'un jet de dés.
     * @param {{type: string, texte: string, auteur?: string, visibilite?: 'tous'|'mj', jet?: object}} champs
     */
    ajouter(champs) {
        const texte = String(champs?.texte ?? '').trim().slice(0, 600);
        if (!texte) return null;

        const dernier = this.data.length > 0 ? this.data[this.data.length - 1].id : 0;
        const entree = {
            id: dernier + 1,
            date: new Date().toISOString(),
            type: TYPES.has(champs.type) ? champs.type : 'note',
            auteur: champs.auteur ? String(champs.auteur).slice(0, 80) : null,
            visibilite: champs.visibilite === 'mj' ? 'mj' : 'tous',
            texte
        };
        if (champs.jet) entree.jet = champs.jet;

        this.data.push(entree);
        if (this.data.length > MAX_ENTREES) this.data.splice(0, this.data.length - MAX_ENTREES);

        broadcast(this.wss, 'JOURNAL_ENTREE', entree);
        this._planifierSauvegarde();
        return entree;
    }

    /** Une note du MJ : marque-page pour lui seul, ou résumé que les joueurs verront aussi. */
    ajouterNoteMJ(texte, visibilite) {
        this.ajouter({ type: 'note', auteur: 'MJ', visibilite: visibilite === 'tous' ? 'tous' : 'mj', texte });
    }

    supprimer(id) {
        const avant = this.data.length;
        this.data = this.data.filter(e => e.id !== id);
        if (this.data.length === avant) return;
        broadcast(this.wss, 'JOURNAL_ENTREE_SUPPRIMEE', { id });
        this._planifierSauvegarde();
    }

    _planifierSauvegarde() {
        if (this._timer !== null) return;
        this._timer = setTimeout(() => this.sauvegarderMaintenant(), DELAI_SAUVEGARDE_MS);
    }

    sauvegarderMaintenant() {
        if (this._timer === null) return;
        clearTimeout(this._timer);
        this._timer = null;
        saveData(FILES.JOURNAL, this.data);
    }
}

module.exports = { JournalStore, ENTREES_ENVOYEES };
