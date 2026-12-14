const { loadData } = require('../core/persistence');
const { FILES } = require('../core/config');

class AuthStore {
    constructor() {
        this.data = loadData(FILES.JOUEURS, []);
    }

    /**
     * Vérifie un PIN et renvoie les infos de connexion associées, ou null si invalide.
     * @param {string} pin - Le code saisi par le joueur.
     * @returns {{role: string, nomPersonnage: string|null}|null}
     */
    verifierPin(pin) {
        const entry = this.data.find(j => String(j.pin) === String(pin));
        if (!entry) return null;

        // Rétro-compatibilité : si "role" est absent, on déduit 'mj' ou 'joueur'
        const role = entry.role || (entry.nomPersonnage ? 'joueur' : 'mj');
        return {
            role,
            nomPersonnage: entry.nomPersonnage || null
        };
    }

    /** Une entrée est jouable si elle est liée à un personnage et n'est pas une entrée MJ. */
    _estEntreeJoueur(entry) {
        const role = entry.role || (entry.nomPersonnage ? 'joueur' : 'mj');
        return role === 'joueur' && !!entry.nomPersonnage;
    }

    /**
     * Noms des personnages qu'un joueur peut choisir sur l'écran de connexion.
     * Ne renvoie que des noms : jamais les codes.
     * @returns {string[]}
     */
    getNomsJoueurs() {
        const noms = this.data.filter(j => this._estEntreeJoueur(j)).map(j => j.nomPersonnage);
        return [...new Set(noms)];
    }

    /**
     * Connexion d'un joueur en choisissant son personnage (sans code).
     * Un choix ne peut jamais donner le rôle MJ : seul le code MJ le permet.
     * @param {string} nomPersonnage
     * @returns {{role: string, nomPersonnage: string}|null}
     */
    verifierPersonnage(nomPersonnage) {
        const entry = this.data.find(j => this._estEntreeJoueur(j) && j.nomPersonnage === nomPersonnage);
        if (!entry) return null;
        return { role: 'joueur', nomPersonnage: entry.nomPersonnage };
    }
}

module.exports = { AuthStore };