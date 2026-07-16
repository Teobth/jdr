// src/app/ws-server/domains/sonsStore.js
const { loadData, saveAndBroadcast } = require('../core/persistence');
const { FILES } = require('../core/config');

class SonsStore {
    constructor(wss) {
        this.wss = wss;
        this.data = loadData(FILES.SONS, []);
        /** Son actuellement joué (null = silence). */
        this.sonActifId = null;
    }

    getAll() {
        return this.data;
    }

    getSonActifId() {
        return this.sonActifId;
    }

    /**
     * Joue un son (diffuse l'ordre à tous les clients).
     * Si l'id est null ou déjà actif → arrête la lecture (toggle).
     */
    jouerSon(id) {
        if (this.sonActifId === id) {
            this.sonActifId = null;
        } else {
            const son = this.data.find(s => s.id === id);
            if (!son) {
                console.warn(`Son ${id} introuvable.`);
                return;
            }
            this.sonActifId = id;
        }

        const { broadcast } = require('../core/persistence');
        broadcast(this.wss, 'UPDATE_SON_ACTIF', { sonActifId: this.sonActifId });
        console.log(`Son actif : ${this.sonActifId ?? 'aucun'}`);
    }

    arreterSon() {
        this.sonActifId = null;
        const { broadcast } = require('../core/persistence');
        broadcast(this.wss, 'UPDATE_SON_ACTIF', { sonActifId: null });
        console.log('Lecture audio arrêtée.');
    }

    creerSon(champs) {
        if (!champs?.nom?.trim() || !champs?.fichier?.trim()) {
            console.warn('Création de son refusée : nom et fichier requis.');
            return;
        }
        const nouvelId = this.data.length > 0
            ? Math.max(...this.data.map(s => s.id)) + 1
            : 1;

        this.data.push({
            id: nouvelId,
            nom: champs.nom.trim(),
            categorie: champs.categorie?.trim() || 'Divers',
            fichier: champs.fichier.trim(),
            volume: typeof champs.volume === 'number'
                ? Math.min(1, Math.max(0, champs.volume))
                : 0.7
        });

        console.log(`Son créé : "${champs.nom}" (id ${nouvelId})`);
        this._sauvegarder();
    }

    modifierSon(id, champs) {
        const son = this.data.find(s => s.id === id);
        if (!son) { console.warn(`Son ${id} introuvable.`); return; }

        if (champs.nom !== undefined) son.nom = champs.nom.trim();
        if (champs.categorie !== undefined) son.categorie = champs.categorie.trim();
        if (champs.fichier !== undefined) son.fichier = champs.fichier.trim();
        if (typeof champs.volume === 'number')
            son.volume = Math.min(1, Math.max(0, champs.volume));

        this._sauvegarder();
    }

    supprimerSon(id) {
        const avant = this.data.length;
        this.data = this.data.filter(s => s.id !== id);
        if (this.data.length === avant) { console.warn(`Son ${id} introuvable.`); return; }
        if (this.sonActifId === id) this.arreterSon();
        this._sauvegarder();
    }

    _sauvegarder() {
        saveAndBroadcast(this.wss, FILES.SONS, 'UPDATE_SONS', this.data);
    }
}

module.exports = { SonsStore };