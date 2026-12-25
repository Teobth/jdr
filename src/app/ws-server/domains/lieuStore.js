const { loadData, saveData, broadcast } = require('../core/persistence');
const { FILES } = require('../core/config');

class LieuStore {
    constructor(wss) {
        this.wss = wss;
        // Chaque affiche porte aussi ce qui s'y joue : indices, personnes présentes, essais de fouille,
        // son, carte, et « visite » (déjà montrée aux joueurs).
        this.affiches = loadData(FILES.AFFICHE, []);
        // Le lieu affiché survit à un redémarrage du serveur.
        const memoire = loadData(FILES.LIEU_ACTUEL, null)?.displayId;
        this.currentDisplayId = this.parId(memoire) ? Number(memoire) : (this.parId(1) ? 1 : this.affiches[0]?.id ?? 1);
        const actuel = this.parId(this.currentDisplayId);
        if (actuel) actuel.visite = true;
    }

    parId(id) {
        return this.affiches.find(a => Number(a.id) === Number(id));
    }

    _sauver() {
        if (saveData(FILES.AFFICHE, this.affiches)) broadcast(this.wss, 'UPDATE_AFFICHES', this.affiches);
    }

    getAffiches() {
        return this.affiches;
    }

    getCurrentDisplayId() {
        return this.currentDisplayId;
    }

    updateDisplayId(newId) {
        if (typeof newId !== 'number') return;

        this.currentDisplayId = newId;
        saveData(FILES.LIEU_ACTUEL, { displayId: newId });
        // La liste part avant : un joueur ne reçoit un lieu qu'à partir du moment où il lui est montré.
        const a = this.parId(newId);
        if (a) a.visite = true;
        this._sauver();
        broadcast(this.wss, 'UPDATE_DISPLAY_ID', { displayId: this.currentDisplayId });
    }

    reglages(lieuId, { sonId, carteId }) {
        const a = this.parId(lieuId);
        if (!a) return;
        a.sonId = Number.isInteger(sonId) ? sonId : null;
        a.carteId = carteId ?? null;
        this._sauver();
    }

    definirPresence(lieuId, nom, present) {
        const a = this.parId(lieuId);
        if (!a || typeof nom !== 'string' || !nom) return false;
        const autres = (a.presents || []).filter(n => n !== nom);
        a.presents = present ? [...autres, nom] : autres;
        this._sauver();
        return true;
    }

    /** Retire un personnage supprimé de tous les lieux. */
    oublierPersonnage(nom) {
        const touches = this.affiches.filter(a => a.presents?.includes(nom));
        if (!touches.length) return;
        for (const a of touches) a.presents = a.presents.filter(n => n !== nom);
        this._sauver();
    }

    /** Crée un indice, ou modifie celui dont l'id est donné (sans changer s'il a été trouvé). */
    enregistrerIndice(lieuId, saisie) {
        const a = this.parId(lieuId);
        const titre = String(saisie?.titre ?? '').trim().slice(0, 100);
        const competence = String(saisie?.competence ?? '').trim().slice(0, 60);
        if (!a || !titre || !competence) return { ok: false, message: 'Un indice a besoin d\'un titre et d\'une compétence.' };
        const champs = {
            titre, competence,
            texte: String(saisie.texte ?? '').trim().slice(0, 4000),
            documentId: Number.isInteger(saisie.documentId) ? saisie.documentId : null
        };
        a.indices = a.indices || [];
        const existant = a.indices.find(i => i.id === saisie.id);
        if (existant) Object.assign(existant, champs);
        else a.indices.push({ id: Math.max(0, ...a.indices.map(i => i.id)) + 1, ...champs, trouve: null });
        this._sauver();
        return { ok: true, message: 'Indice enregistré.' };
    }

    supprimerIndice(lieuId, indiceId) {
        const a = this.parId(lieuId);
        if (!a?.indices) return;
        a.indices = a.indices.filter(i => i.id !== indiceId);
        this._sauver();
    }

    /**
     * Marque un indice comme trouvé (par un joueur, ou `null` pour le MJ) ou le recache.
     * @returns l'indice s'il vient d'être révélé, sinon null
     */
    reveler(lieuId, indiceId, revele, par = null) {
        const indice = this.parId(lieuId)?.indices?.find(i => i.id === indiceId);
        if (!indice || !!indice.trouve === !!revele) return null;
        indice.trouve = revele ? { par } : null;
        this._sauver();
        return revele ? indice : null;
    }

    /** Un seul essai par joueur et par compétence dans un lieu. */
    aDejaEssaye(lieuId, nom, competence) {
        return !!this.parId(lieuId)?.essais?.some(e => e.nom === nom && e.competence === competence);
    }

    noterEssai(lieuId, nom, competence) {
        const a = this.parId(lieuId);
        if (!a) return;
        a.essais = [...(a.essais || []), { nom, competence }];
        this._sauver();
    }

    effacerEssais(lieuId) {
        const a = this.parId(lieuId);
        if (!a?.essais?.length) return;
        a.essais = [];
        this._sauver();
    }

    /**
     * Crée une nouvelle affiche/lieu.
     * @param {{nom: string, imageUrl?: string, description?: {balise: string, contenu: string}[]}} champs
     */
    creerLieu(champs) {
        if (!champs || !champs.nom || !champs.nom.trim()) {
            console.warn('Création de lieu refusée : nom requis.');
            return;
        }

        const nouvelId = this.affiches.length > 0
            ? Math.max(...this.affiches.map(a => a.id)) + 1
            : 1;

        const nouveauLieu = {
            id: nouvelId,
            nom: champs.nom.trim(),
            imageUrl: champs.imageUrl || '',
            description: Array.isArray(champs.description) && champs.description.length > 0
                ? champs.description
                : [{ balise: 'h1', contenu: champs.nom.trim() }]
        };

        this.affiches.push(nouveauLieu);

        this._sauver();
        console.log(`Affiche créée : "${nouveauLieu.nom}" (id ${nouvelId}).`);
    }
}

module.exports = { LieuStore };