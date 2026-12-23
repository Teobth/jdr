const crypto = require('crypto');
const { loadData } = require('../core/persistence');
const { FILES } = require('../core/config');

/** Comparaison de codes en temps constant (on ne révèle pas « combien de caractères sont justes »). */
function memeCode(a, b) {
    const x = Buffer.from(String(a));
    const y = Buffer.from(String(b));
    return x.length === y.length && crypto.timingSafeEqual(x, y);
}

class AuthStore {
    constructor() {
        this.data = loadData(FILES.JOUEURS, []);
        /** Source de personnages jouables en plus de joueurs.json (PNJ débloqués par le MJ). */
        this.sourcePnj = () => [];
        /** Personnages que le MJ a rebloqués, même s'ils figurent dans joueurs.json. */
        this.sourceBloques = () => [];
    }

    /** Branche les listes des personnages débloqués et rebloqués par le MJ. */
    setSourcePnj(fournisseur, bloques) {
        this.sourcePnj = typeof fournisseur === 'function' ? fournisseur : () => [];
        this.sourceBloques = typeof bloques === 'function' ? bloques : () => [];
    }

    /** Ce personnage est-il jouable d'après joueurs.json seul ? */
    estDansJoueurs(nomPersonnage) {
        return this.data.some(j => this._estEntreeJoueur(j) && j.nomPersonnage === nomPersonnage);
    }

    /**
     * Vérifie un PIN et renvoie les infos de connexion associées, ou null si invalide.
     * @param {string} pin - Le code saisi par le joueur.
     * @returns {{role: string, nomPersonnage: string|null}|null}
     */
    verifierPin(pin) {
        if (pin === undefined || pin === null || pin === '') return null;
        const entry = this.data.find(j => memeCode(j.pin, pin));
        if (!entry) return null;

        // Rétro-compatibilité : si "role" est absent, on déduit 'mj' ou 'joueur'
        const role = entry.role || (entry.nomPersonnage ? 'joueur' : 'mj');
        if (role === 'joueur' && this.sourceBloques().includes(entry.nomPersonnage)) return null;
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
        const bloques = new Set(this.sourceBloques());
        return [...new Set([...noms, ...this.sourcePnj()])].filter(nom => !bloques.has(nom));
    }

    /**
     * Connexion d'un joueur en choisissant son personnage (sans code).
     * Un choix ne peut jamais donner le rôle MJ : seul le code MJ le permet.
     * @param {string} nomPersonnage
     * @returns {{role: string, nomPersonnage: string}|null}
     */
    verifierPersonnage(nomPersonnage) {
        if (this.sourceBloques().includes(nomPersonnage)) return null;
        const entry = this.data.find(j => this._estEntreeJoueur(j) && j.nomPersonnage === nomPersonnage);
        if (entry) return { role: 'joueur', nomPersonnage: entry.nomPersonnage };
        // PNJ débloqué par le MJ
        if (this.sourcePnj().includes(nomPersonnage)) return { role: 'joueur', nomPersonnage };
        return null;
    }

    /** Les entrées MJ (avec leur code) : reprises telles quelles dans une nouvelle histoire, pour que le MJ puisse s'y reconnecter. */
    getEntreesMJ() {
        return this.data
            .filter(j => !this._estEntreeJoueur(j))
            .map(j => ({ ...j }));
    }
}

module.exports = { AuthStore };
