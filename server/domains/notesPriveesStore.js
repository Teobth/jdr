const { loadData, saveData, broadcast } = require('../core/persistence');
const { FILES } = require('../core/config');

const MAX_NOTES_PAR_JOUEUR = 500;
const MAX_CARACTERES = 4000;

/** Une clé de note : « personnage:Nom », « document:3 » ou le carnet général du joueur. */
const CLE_VALIDE = /^(?:personnage|document|lieu):[^\n]{1,100}$|^carnet:general$/;

/**
 * Notes privées des joueurs sur le tableau d'enquête.
 * Format : { "Nom du personnage": { "personnage:Untel": "texte", "document:3": "texte", "carnet:general": "texte" } }
 *
 * Une note n'est JAMAIS envoyée à un autre joueur ni au MJ : voir core/vues.js, qui n'accepte
 * UPDATE_NOTES_PRIVEES et l'état initial que pour le propriétaire.
 */
class NotesPriveesStore {
    constructor(wss) {
        this.wss = wss;
        const lu = loadData(FILES.NOTES_PRIVEES, {});
        this.data = lu && typeof lu === 'object' && !Array.isArray(lu) ? lu : {};
    }

    /** Toutes les notes de tous les joueurs (réservé à l'état initial, qui est ensuite filtré par vues.js). */
    getAll() {
        return this.data;
    }

    getPour(nomPersonnage) {
        return this.data[nomPersonnage] || {};
    }

    /**
     * Enregistre (ou, si le texte est vide, supprime) la note d'un joueur sur une entité du tableau.
     * @param {string} nomPersonnage - toujours celui de la SESSION, jamais celui du message
     */
    enregistrer(nomPersonnage, cle, texte) {
        if (!nomPersonnage || typeof cle !== 'string' || !CLE_VALIDE.test(cle)) {
            console.warn('Note privée refusée : clé invalide.');
            return;
        }
        const propre = String(texte ?? '').slice(0, MAX_CARACTERES);
        const notes = this.data[nomPersonnage] || (this.data[nomPersonnage] = {});

        if (propre.trim() === '') {
            if (!(cle in notes)) return;
            delete notes[cle];
        } else {
            if (!(cle in notes) && Object.keys(notes).length >= MAX_NOTES_PAR_JOUEUR) {
                console.warn(`Note privée refusée pour ${nomPersonnage} : trop de notes.`);
                return;
            }
            notes[cle] = propre;
        }
        this._sauvegarder(nomPersonnage);
    }

    /** Supprime les notes portant sur une entité supprimée (personnage ou document), chez tous les joueurs. */
    supprimerEntite(type, id) {
        const cle = `${type}:${id}`;
        const touches = [];
        for (const [nom, notes] of Object.entries(this.data)) {
            if (cle in notes) { delete notes[cle]; touches.push(nom); }
        }
        for (const nom of touches) this._sauvegarder(nom);
    }

    _sauvegarder(nomPersonnage) {
        saveData(FILES.NOTES_PRIVEES, this.data);
        broadcast(this.wss, 'UPDATE_NOTES_PRIVEES', { nomPersonnage, notes: this.getPour(nomPersonnage) });
    }
}

module.exports = { NotesPriveesStore };
