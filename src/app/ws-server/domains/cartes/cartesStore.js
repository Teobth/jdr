const { loadData, saveData, broadcast } = require('../../core/persistence');
const { FILES } = require('../../core/config');
const geo = require('./hexGeometry');

/**
 * Terrains = couche du dessous d'une case (un seul par case, il remplace l'ancien).
 * Les structures et objets s'empilent par-dessus : une fois chacun, MAX_OBJETS_PAR_CASE au plus.
 * À garder synchronisé avec les décors de catégorie 'terrain' de decorsService.ts (Angular).
 */
const TERRAINS = new Set([
    'herbe', 'foret', 'eau', 'marais', 'montagne', 'route', 'sable', 'roche', 'neige', 'lave', 'village',
    'parquet', 'carrelage'
]);
const MAX_OBJETS_PAR_CASE = 4;

/** Fenêtre de regroupement des diffusions : le 1er changement part tout de suite, les suivants sont groupés. */
const DELAI_DIFFUSION_MS = 30;
/** Délai avant écriture sur le disque (les modifications rapprochées ne réécrivent le fichier qu'une fois). */
const DELAI_SAUVEGARDE_MS = 500;

class CartesStore {
    constructor(wss) {
        this.wss = wss;
        this.data = loadData(FILES.CARTES, []);
        this._timerSauvegarde = null;
        this._timerDiffusion = null;
        this._cartesModifiees = new Set();

        // Si le serveur s'arrête pendant l'attente, on écrit quand même les dernières modifications.
        const vider = () => this.sauvegarderMaintenant();
        process.once('exit', vider);
        process.once('SIGINT', () => { vider(); process.exit(0); });
        process.once('SIGTERM', () => { vider(); process.exit(0); });
    }

    getAll() {
        return this.data;
    }

    /** Renvoie la carte actuellement active (visible des joueurs), ou null. */
    getCarteActive() {
        return this.data.find(c => c.active) || null;
    }

    /**
     * Déplacement d'un joueur : ne peut bouger que son propre pion, d'une case
     * adjacente, et seulement si la case cible est libre, dans la grille, et
     * qu'aucun mur ne bloque le passage.
     */
    deplacerPionJoueur(nomPersonnage, qCible, rCible) {
        const carte = this.getCarteActive();
        if (!carte) {
            console.warn('Aucune carte active pour le déplacement.');
            return;
        }

        const pion = carte.pions.find(p => p.nomPersonnage === nomPersonnage);
        if (!pion) {
            console.warn(`Pion introuvable pour ${nomPersonnage}.`);
            return;
        }

        if (!geo.estDansLaGrille(qCible, rCible, carte.rayon)) {
            console.warn('Case cible hors de la grille.');
            return;
        }

        const estAdjacente = geo.getVoisins(pion.q, pion.r).some(v => v.q === qCible && v.r === rCible);
        if (!estAdjacente) {
            console.warn(`Déplacement refusé pour ${nomPersonnage} : case non adjacente.`);
            return;
        }

        if (geo.existeMurEntre(carte, pion.q, pion.r, qCible, rCible)) {
            console.warn(`Déplacement refusé pour ${nomPersonnage} : un mur bloque le passage.`);
            return;
        }

        const occupee = carte.pions.some(p => p.q === qCible && p.r === rCible);
        if (occupee) {
            console.warn('Case cible déjà occupée par un autre pion.');
            return;
        }

        pion.q = qCible;
        pion.r = rCible;
        this._modifier(carte);
    }

    /**
     * Déplacement libre par le MJ : aucune contrainte d'adjacence ni de mur,
     * mais la case doit rester dans la grille et libre.
     */
    mjDeplacerPion(carteId, nomPersonnage, qCible, rCible) {
        const carte = this.data.find(c => c.id === carteId);
        if (!carte) return;

        const pion = carte.pions.find(p => p.nomPersonnage === nomPersonnage);
        if (!pion) return;

        if (!geo.estDansLaGrille(qCible, rCible, carte.rayon)) {
            console.warn('Case cible hors de la grille (MJ).');
            return;
        }

        const occupee = carte.pions.some(p => p.q === qCible && p.r === rCible && p.nomPersonnage !== nomPersonnage);
        if (occupee) {
            console.warn('Case cible déjà occupée (MJ).');
            return;
        }

        pion.q = qCible;
        pion.r = rCible;
        this._modifier(carte);
    }

    /** Ajoute un pion sur une carte donnée, à une position donnée (par défaut le centre). */
    mjAjouterPion(carteId, nomPersonnage, q = 0, r = 0) {
        const carte = this.data.find(c => c.id === carteId);
        if (!carte) return;

        if (carte.pions.some(p => p.nomPersonnage === nomPersonnage)) {
            console.warn(`${nomPersonnage} a déjà un pion sur cette carte.`);
            return;
        }

        if (carte.pions.some(p => p.q === q && p.r === r)) {
            console.warn('Case de départ déjà occupée, pion non ajouté.');
            return;
        }

        carte.pions.push({ nomPersonnage, q, r });
        this._modifier(carte);
    }

    /** Retire le pion d'un personnage sur une carte donnée. */
    mjRetirerPion(carteId, nomPersonnage) {
        const carte = this.data.find(c => c.id === carteId);
        if (!carte) return;

        carte.pions = carte.pions.filter(p => p.nomPersonnage !== nomPersonnage);
        this._modifier(carte);
    }

    /** Crée une nouvelle carte nommée avec un rayon donné. */
    mjCreerCarte(nom, rayon) {
        const nouvelId = this.data.length > 0
            ? Math.max(...this.data.map(c => c.id)) + 1
            : 1;

        this.data.push({
            id: nouvelId,
            nom,
            rayon,
            active: false,
            pions: [],
            decors: [],
            murs: []
        });
        this._sauvegarder();
    }

    /** Définit la carte active (visible des joueurs) ; désactive les autres. */
    mjActiverCarte(carteId) {
        this.data.forEach(c => { c.active = (c.id === carteId); });
        this._sauvegarder();
    }

    /** Supprime une carte. */
    mjSupprimerCarte(carteId) {
        this.data = this.data.filter(c => c.id !== carteId);
        this._sauvegarder();
    }

    /**
     * Pose ou retire des décors sur une case. Une case porte au plus UN terrain (couche du dessous)
     * et jusqu'à MAX_OBJETS_PAR_CASE structures/objets (couche du dessus, un de chaque type).
     *  - type null/undefined : vide toute la case (terrain et objets) ;
     *  - un terrain : remplace le terrain existant, sans toucher aux objets ;
     *  - un objet ou une structure : s'ajoute par-dessus (ignoré s'il y est déjà ou si la case est pleine).
     */
    mjPeindreDecor(carteId, q, r, type) {
        const carte = this.data.find(c => c.id === carteId);
        if (!carte) return;

        if (!carte.decors) carte.decors = [];

        if (!geo.estDansLaGrille(q, r, carte.rayon)) {
            console.warn('Case hors de la grille, décor non posé.');
            return;
        }

        const surCase = d => d.q === q && d.r === r;

        if (!type) {
            const tailleAvant = carte.decors.length;
            carte.decors = carte.decors.filter(d => !surCase(d));
            if (carte.decors.length === tailleAvant) return;
        } else if (TERRAINS.has(type)) {
            const ancien = carte.decors.find(d => surCase(d) && TERRAINS.has(d.type));
            if (ancien) {
                if (ancien.type === type) return;
                ancien.type = type;
            } else {
                carte.decors.push({ q, r, type });
            }
        } else {
            const objets = carte.decors.filter(d => surCase(d) && !TERRAINS.has(d.type));
            if (objets.some(d => d.type === type)) return;
            if (objets.length >= MAX_OBJETS_PAR_CASE) {
                console.warn(`Case (${q}, ${r}) pleine : ${MAX_OBJETS_PAR_CASE} objets au maximum.`);
                return;
            }
            carte.decors.push({ q, r, type });
        }

        this._modifier(carte);
    }

    /** Retire UN décor précis (terrain ou objet) d'une case, sans toucher aux autres. */
    mjRetirerDecor(carteId, q, r, type) {
        const carte = this.data.find(c => c.id === carteId);
        if (!carte || !carte.decors || !type) return;

        const index = carte.decors.findIndex(d => d.q === q && d.r === r && d.type === type);
        if (index === -1) return;

        carte.decors.splice(index, 1);
        this._modifier(carte);
    }

    /**
     * Bascule un mur sur le côté `cote` (0-5) de la case (q, r) :
     * l'ajoute s'il n'existe pas, le retire s'il existe déjà.
     */
    mjToggleMur(carteId, q, r, cote) {
        const carte = this.data.find(c => c.id === carteId);
        if (!carte) return;

        if (!carte.murs) carte.murs = [];

        if (!geo.estDansLaGrille(q, r, carte.rayon)) {
            console.warn('Case hors de la grille, mur non posé.');
            return;
        }

        const index = carte.murs.findIndex(m => m.q === q && m.r === r && m.cote === cote);
        if (index !== -1) {
            carte.murs.splice(index, 1);
        } else {
            carte.murs.push({ q, r, cote });
        }

        this._modifier(carte);
    }

    /**
     * Changement de structure (création, activation, suppression de carte) :
     * diffuse tout le tableau (UPDATE_CARTES) et planifie l'écriture disque.
     */
    _sauvegarder() {
        broadcast(this.wss, 'UPDATE_CARTES', this.data);
        this._planifierSauvegarde();
    }

    /**
     * Changement DANS une carte (pion, décor, mur) : on ne diffuse que cette carte (UPDATE_CARTE) au lieu
     * de tout le tableau. Le premier changement part immédiatement ; ceux qui suivent dans les
     * DELAI_DIFFUSION_MS (ex. peinture au survol) sont regroupés en un seul envoi.
     */
    _modifier(carte) {
        this._cartesModifiees.add(carte.id);
        if (this._timerDiffusion === null) {
            this._diffuserCartesModifiees();
            this._timerDiffusion = setTimeout(() => {
                this._timerDiffusion = null;
                this._diffuserCartesModifiees();
            }, DELAI_DIFFUSION_MS);
        }
        this._planifierSauvegarde();
    }

    _diffuserCartesModifiees() {
        for (const id of this._cartesModifiees) {
            const carte = this.data.find(c => c.id === id);
            if (carte) broadcast(this.wss, 'UPDATE_CARTE', carte);
        }
        this._cartesModifiees.clear();
    }

    _planifierSauvegarde() {
        clearTimeout(this._timerSauvegarde);
        this._timerSauvegarde = setTimeout(() => this.sauvegarderMaintenant(), DELAI_SAUVEGARDE_MS);
    }

    sauvegarderMaintenant() {
        if (this._timerSauvegarde === null) return;
        clearTimeout(this._timerSauvegarde);
        this._timerSauvegarde = null;
        saveData(FILES.CARTES, this.data);
    }
}

module.exports = { CartesStore };