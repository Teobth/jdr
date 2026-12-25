const crypto = require('crypto');
const { loadData, saveData } = require('./persistence');

/**
 * Sessions de connexion.
 *
 * Chaque service Angular ouvre sa propre WebSocket : une session « attachée à la socket » ne
 * marcherait donc que pour celle qui a fait le login. À la place, le login renvoie un jeton ; le
 * navigateur l'ajoute à l'adresse de CHAQUE socket (ws://…?jeton=…) et le serveur retrouve ici
 * qui il a en face dès la connexion.
 *
 * Les sessions sont écrites sur disque (petit fichier) : un redémarrage du serveur ne déconnecte
 * personne.
 */
class Sessions {
    /** @param {string|null} fichier - Fichier de sauvegarde (null = en mémoire seulement, pour les tests). */
    constructor(fichier = null) {
        this.fichier = fichier;
        /** jeton -> { role: 'mj'|'joueur', nomPersonnage: string|null } */
        this.data = new Map(Object.entries(fichier ? loadData(fichier, {}) : {}));
        /** ip -> { n, debut } : échecs de connexion récents. */
        this.echecs = new Map();
    }

    creer(role, nomPersonnage = null) {
        const jeton = crypto.randomBytes(24).toString('hex');
        this.data.set(jeton, { role, nomPersonnage: nomPersonnage || null });
        this._sauvegarder();
        return jeton;
    }

    lire(jeton) {
        if (typeof jeton !== 'string' || !jeton) return null;
        const s = this.data.get(jeton);
        return s ? { role: s.role, nomPersonnage: s.nomPersonnage, jeton } : null;
    }

    revoquer(jeton) {
        if (this.data.delete(jeton)) this._sauvegarder();
    }

    /** Après un changement d'histoire : les personnages des joueurs n'existent plus. Le MJ garde sa session. */
    revoquerJoueurs() {
        let change = false;
        for (const [jeton, s] of this.data) {
            if (s.role === 'joueur') { this.data.delete(jeton); change = true; }
        }
        if (change) this._sauvegarder();
    }

    // --- Limite de tentatives de connexion : 5 échecs par minute et par adresse ---

    tentativeAutorisee(ip) {
        const e = this.echecs.get(ip);
        if (!e) return true;
        if (Date.now() - e.debut > 60_000) { this.echecs.delete(ip); return true; }
        return e.n < 5;
    }

    noterEchec(ip) {
        const e = this.echecs.get(ip);
        if (!e || Date.now() - e.debut > 60_000) this.echecs.set(ip, { n: 1, debut: Date.now() });
        else e.n++;
    }

    noterSucces(ip) {
        this.echecs.delete(ip);
    }

    _sauvegarder() {
        if (this.fichier) saveData(this.fichier, Object.fromEntries(this.data));
    }
}

module.exports = { Sessions };
