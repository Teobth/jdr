const { loadData, saveData, broadcast } = require('../core/persistence');
const { FILES } = require('../core/config');

class LieuStore {
    constructor(wss) {
        this.wss = wss;
        // Les affiches elles-mêmes sont en lecture seule côté serveur (éditées à la main dans le JSON)
        this.affiches = loadData(FILES.AFFICHE, []);
        // L'ID actuellement affiché n'est volontairement pas persisté sur disque :
        // il repart à 1 à chaque redémarrage du serveur, comme dans la version d'origine.
        this.currentDisplayId = 1;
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
        broadcast(this.wss, 'UPDATE_DISPLAY_ID', { displayId: this.currentDisplayId });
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

        const succes = saveData(FILES.AFFICHE, this.affiches);
        if (succes) {
            console.log(`Affiche créée : "${nouveauLieu.nom}" (id ${nouvelId}).`);
            broadcast(this.wss, 'UPDATE_AFFICHES', this.affiches);
        }
    }
}

module.exports = { LieuStore };