const { loadData, saveData, broadcast } = require('../../core/persistence');
const { FILES } = require('../../core/config');
const geo = require('./hexGeometry');
const brouillard = require('./brouillard');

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

/**
 * Types de bord (côté d'hexagone) : un mur simple, ou un mur percé/orné. Les bords « franchissables »
 * (porte ouverte) laissent passer les pions : voir hexGeometry.js. Sans type = mur (anciennes cartes).
 * À garder synchronisé avec TYPES_MUR de decorsService.ts (Angular).
 */
// « tableau » n'est plus proposé dans l'éditeur mais reste accepté : les anciennes cartes en contiennent.
const TYPES_MUR = new Set(['mur', 'porte', 'porte_fermee', 'fenetre', 'fenetre_ouverte', 'tableau']);

/** Fenêtre de regroupement des diffusions : le 1er changement part tout de suite, les suivants sont groupés. */
const DELAI_DIFFUSION_MS = 30;
/** Délai avant écriture sur le disque (les modifications rapprochées ne réécrivent le fichier qu'une fois). */
const DELAI_SAUVEGARDE_MS = 500;

const DEX_PAR_DEFAUT = 50;
const RAYON_MAX_CARTE = 15;

const entier = (v, min, max, defaut) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : defaut;
};

class CartesStore {
    /**
     * @param {import('ws').Server} wss
     * @param {{dexDe?: (nom: string) => number|null, journaliser?: (entree: object) => void,
     *   estJoueur?: (nom: string) => boolean, statsDe?: (nom: string) => {pv?: number, pvMax?: number, dex?: number}|null}} [options]
     *   dexDe : DEX d'un personnage-joueur (pour l'initiative) ; journaliser : écrit dans le journal de séance.
     *   estJoueur : ce nom est-il un personnage-joueur ? Seuls leurs pions éclairent le brouillard.
     */
    constructor(wss, options = {}) {
        this.wss = wss;
        this.dexDe = options.dexDe || (() => null);
        this.journaliser = options.journaliser || (() => {});
        this.data = loadData(FILES.CARTES, []);
        this._timerSauvegarde = null;
        this._timerDiffusion = null;
        this._cartesModifiees = new Set();
        this.estJoueur = options.estJoueur || null;
        this.statsDe = options.statsDe || (() => null);
        // Corrige les cartes enregistrées : un non-joueur posé comme un joueur redevient un PNJ.
        this.synchroniserPions();

        // Si le serveur s'arrête pendant l'attente, on écrit quand même les dernières modifications.
        this._vider = () => this.sauvegarderMaintenant();
        this._surSignal = () => { this._vider(); process.exit(0); };
        process.once('exit', this._vider);
        process.once('SIGINT', this._surSignal);
        process.once('SIGTERM', this._surSignal);
    }

    /**
     * Appelé quand l'histoire change : écrit tout de suite ce qui attend encore (dans l'ANCIEN dossier,
     * car FILES n'a pas encore été modifié), arrête les temporisateurs et détache les écouteurs du processus.
     */
    fermer() {
        clearTimeout(this._timerDiffusion);
        this._timerDiffusion = null;
        this._cartesModifiees.clear();
        this.sauvegarderMaintenant();
        process.removeListener('exit', this._vider);
        process.removeListener('SIGINT', this._surSignal);
        process.removeListener('SIGTERM', this._surSignal);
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
     * qu'aucun mur ne bloque le passage. Pendant un combat, seul celui dont c'est le tour peut bouger.
     */
    deplacerPionJoueur(nomPersonnage, qCible, rCible) {
        const carte = this.getCarteActive();
        if (!carte) {
            console.warn('Aucune carte active pour le déplacement.');
            return;
        }

        const pion = carte.pions.find(p => p.nomPersonnage === nomPersonnage && !p.pnj);
        if (!pion) {
            console.warn(`Pion introuvable pour ${nomPersonnage}.`);
            return;
        }

        if (carte.combat && carte.combat.actif) {
            const courant = carte.combat.ordre[carte.combat.tour];
            if (!courant || courant.nom !== nomPersonnage) {
                console.warn(`Déplacement refusé pour ${nomPersonnage} : ce n'est pas son tour de combat.`);
                return;
            }
        }

        if (!Number.isInteger(qCible) || !Number.isInteger(rCible) || !geo.estDansLaGrille(qCible, rCible, carte.rayon)) {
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

        if (!Number.isInteger(qCible) || !Number.isInteger(rCible) || !geo.estDansLaGrille(qCible, rCible, carte.rayon)) {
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

        const pion = { nomPersonnage, q, r };
        if (this.estJoueur && !this.estJoueur(nomPersonnage)) this._enPnj(pion);
        carte.pions.push(pion);
        this._ajouterAuCombat(carte, { nom: nomPersonnage, initiative: pion.dex ?? this.dexDe(nomPersonnage) ?? DEX_PAR_DEFAUT, pnj: !!pion.pnj });
        this._modifier(carte);
    }

    /**
     * Aligne les pions sur la liste des personnages-joueurs : à appeler quand elle change
     * (PNJ rendu jouable, ou l'inverse). Sans `estJoueur`, ne fait rien.
     */
    synchroniserPions() {
        if (!this.estJoueur) return;
        for (const carte of this.data) {
            let modifiee = false;
            for (const pion of carte.pions || []) {
                const pnj = !this.estJoueur(pion.nomPersonnage);
                if (pnj === !!pion.pnj) continue;
                if (pnj) this._enPnj(pion);
                else for (const cle of ['pnj', 'pv', 'pvMax', 'dex', 'visible']) delete pion[cle];
                const entree = carte.combat?.ordre?.find(c => c.nom === pion.nomPersonnage);
                if (entree) entree.pnj = pnj;
                modifiee = true;
            }
            if (modifiee) this._modifier(carte);
        }
    }

    /** Transforme un pion en PNJ, avec les PV et la DEX de sa fiche s'il en a une. */
    _enPnj(pion) {
        const stats = this.statsDe(pion.nomPersonnage) || {};
        pion.pnj = true;
        pion.pvMax = entier(stats.pvMax, 1, 999, 10);
        pion.pv = entier(stats.pv, 0, pion.pvMax, pion.pvMax);
        pion.dex = entier(stats.dex, 1, 200, DEX_PAR_DEFAUT);
        pion.visible = true;
    }

    /** Retire le pion d'un personnage (ou d'un PNJ) sur une carte donnée. */
    mjRetirerPion(carteId, nomPersonnage) {
        const carte = this.data.find(c => c.id === carteId);
        if (!carte) return;

        carte.pions = carte.pions.filter(p => p.nomPersonnage !== nomPersonnage);
        this._retirerDuCombat(carte, nomPersonnage);
        this._modifier(carte);
    }

    /** Crée une nouvelle carte nommée avec un rayon donné. */
    mjCreerCarte(nom, rayon) {
        const nomPropre = String(nom ?? '').trim().slice(0, 80);
        if (!nomPropre) {
            console.warn('Création de carte refusée : nom requis.');
            return;
        }

        const nouvelId = this.data.length > 0
            ? Math.max(...this.data.map(c => c.id)) + 1
            : 1;

        this.data.push({
            id: nouvelId,
            nom: nomPropre,
            rayon: entier(rayon, 1, RAYON_MAX_CARTE, 4),
            active: false,
            pions: [],
            decors: [],
            murs: []
        });
        this._sauvegarder();
    }

    /** Définit la carte active (visible des joueurs) ; désactive les autres. */
    mjActiverCarte(carteId) {
        const cible = this.data.find(c => c.id === carteId);
        if (!cible) return;
        this.data.forEach(c => { c.active = (c.id === carteId); });
        brouillard.mettreAJourRevelees(cible);
        this.journaliser({ type: 'carte', texte: `Carte affichée : ${cible.nom}` });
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
     * Pose un bord de type `murType` sur le côté `cote` (0-5) de la case (q, r). Idempotent : si le bord a déjà ce
     * type, rien ne change ; s'il porte un autre type (même noté depuis la case voisine), il est remplacé.
     */
    mjPoserMur(carteId, q, r, cote, murType = 'mur') {
        const carte = this.data.find(c => c.id === carteId);
        if (!carte || !TYPES_MUR.has(murType)) return;
        if (!Number.isInteger(cote) || cote < 0 || cote > 5) return;
        if (!geo.estDansLaGrille(q, r, carte.rayon)) {
            console.warn('Case hors de la grille, mur non posé.');
            return;
        }
        if (!carte.murs) carte.murs = [];

        const existants = carte.murs.filter(m => this._memeBord(m, q, r, cote));
        if (existants.length === 1 && (existants[0].type || 'mur') === murType) return;

        // On garde UNE notation du bord (la première), les doublons éventuels disparaissent.
        carte.murs = carte.murs.filter(m => !this._memeBord(m, q, r, cote));
        carte.murs.push({ q, r, cote, type: murType });
        this._modifier(carte);
    }

    /** Retire le bord posé sur le côté `cote` de la case (q, r), qu'il soit noté de ce côté ou de la case voisine. */
    mjRetirerMur(carteId, q, r, cote) {
        const carte = this.data.find(c => c.id === carteId);
        if (!carte || !carte.murs) return;

        const avant = carte.murs.length;
        carte.murs = carte.murs.filter(m => !this._memeBord(m, q, r, cote));
        if (carte.murs.length !== avant) this._modifier(carte);
    }

    /** Le mur `m` est-il le bord (q, r, cote) ? Un bord est partagé par deux cases : on teste les deux notations. */
    _memeBord(m, q, r, cote) {
        if (m.q === q && m.r === r && m.cote === cote) return true;
        const d = geo.DIRECTIONS[cote];
        if (!d) return false;
        return m.q === q + d.q && m.r === r + d.r && m.cote === geo.OPPOSES[cote];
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

    // ───────────── PNJ et monstres ─────────────

    /**
     * Pose un PNJ / monstre sur la carte. C'est un pion comme les autres, marqué `pnj: true`, avec ses PV
     * (visibles du MJ seul) et sa DEX (pour l'initiative). `visible: false` le cache aux joueurs.
     * @param {number} carteId
     * @param {{nom: string, q?: number, r?: number, pv?: number, pvMax?: number, dex?: number, visible?: boolean}} champs
     */
    mjAjouterPnj(carteId, champs) {
        const carte = this.data.find(c => c.id === carteId);
        if (!carte || !champs) return;

        const nom = String(champs.nom ?? '').trim().slice(0, 60);
        if (!nom) { console.warn('Ajout de PNJ refusé : nom requis.'); return; }
        if (carte.pions.some(p => p.nomPersonnage.toLowerCase() === nom.toLowerCase())) {
            console.warn(`Ajout de PNJ refusé : « ${nom} » est déjà sur la carte.`);
            return;
        }

        if (this.estJoueur && this.estJoueur(nom)) {
            console.warn(`Ajout de PNJ refusé : « ${nom} » est un personnage-joueur.`);
            return;
        }

        const q = entier(champs.q, -carte.rayon, carte.rayon, 0);
        const r = entier(champs.r, -carte.rayon, carte.rayon, 0);
        if (!geo.estDansLaGrille(q, r, carte.rayon)) { console.warn('Ajout de PNJ refusé : case hors de la grille.'); return; }
        if (carte.pions.some(p => p.q === q && p.r === r)) { console.warn('Ajout de PNJ refusé : case occupée.'); return; }

        const pvMax = entier(champs.pvMax ?? champs.pv, 1, 999, 10);
        const pion = {
            nomPersonnage: nom, q, r, pnj: true,
            pv: entier(champs.pv, 0, pvMax, pvMax), pvMax,
            dex: entier(champs.dex, 1, 200, DEX_PAR_DEFAUT),
            visible: champs.visible !== false
        };
        carte.pions.push(pion);
        this._ajouterAuCombat(carte, { nom, initiative: pion.dex, pnj: true });
        this._modifier(carte);
    }

    /** Modifie un PNJ : PV, PV max, DEX, visibilité. Patch partiel. */
    mjModifierPnj(carteId, nom, champs) {
        const carte = this.data.find(c => c.id === carteId);
        const pion = carte?.pions.find(p => p.nomPersonnage === nom && p.pnj);
        if (!pion || !champs) return;

        if (champs.pvMax !== undefined) pion.pvMax = entier(champs.pvMax, 1, 999, pion.pvMax);
        if (champs.pv !== undefined) pion.pv = entier(champs.pv, 0, pion.pvMax, pion.pv);
        pion.pv = Math.min(pion.pv, pion.pvMax);
        if (champs.dex !== undefined) pion.dex = entier(champs.dex, 1, 200, pion.dex);
        if (champs.visible !== undefined) pion.visible = !!champs.visible;
        this._modifier(carte);
    }

    // ───────────── Combat : ordre d'initiative et tour de jeu ─────────────

    /** Les personnages-joueurs et PNJ de la carte, triés par initiative décroissante (DEX, selon L'Appel de Cthulhu). */
    _trierOrdre(ordre) {
        return ordre.sort((a, b) =>
            b.initiative - a.initiative || Number(a.pnj) - Number(b.pnj) || a.nom.localeCompare(b.nom, 'fr'));
    }

    mjDemarrerCombat(carteId) {
        const carte = this.data.find(c => c.id === carteId);
        if (!carte) return;
        if (carte.pions.length === 0) { console.warn('Combat refusé : aucun pion sur la carte.'); return; }

        const ordre = carte.pions.map(p => ({
            nom: p.nomPersonnage,
            initiative: p.pnj ? (p.dex ?? DEX_PAR_DEFAUT) : (this.dexDe(p.nomPersonnage) ?? DEX_PAR_DEFAUT),
            pnj: !!p.pnj
        }));
        carte.combat = { actif: true, round: 1, tour: 0, ordre: this._trierOrdre(ordre) };
        this.journaliser({ type: 'combat', texte: `Début du combat sur « ${carte.nom} ». ${carte.combat.ordre[0].nom} ouvre le bal.` });
        this._modifier(carte);
    }

    /** Change l'initiative d'un combattant (égalités, tirage à la main) ; celui dont c'est le tour le reste. */
    mjModifierInitiative(carteId, nom, valeur) {
        const carte = this.data.find(c => c.id === carteId);
        const combat = carte?.combat;
        if (!combat || !combat.actif) return;
        const entree = combat.ordre.find(c => c.nom === nom);
        if (!entree) return;

        const courant = combat.ordre[combat.tour];
        entree.initiative = entier(valeur, 0, 200, entree.initiative);
        this._trierOrdre(combat.ordre);
        combat.tour = Math.max(0, combat.ordre.indexOf(courant));
        this._modifier(carte);
    }

    mjTourSuivant(carteId) {
        const carte = this.data.find(c => c.id === carteId);
        const combat = carte?.combat;
        if (!combat || !combat.actif || combat.ordre.length === 0) return;

        combat.tour++;
        if (combat.tour >= combat.ordre.length) {
            combat.tour = 0;
            combat.round++;
            this.journaliser({ type: 'combat', texte: `Round ${combat.round}.` });
        }
        this._modifier(carte);
    }

    mjTourPrecedent(carteId) {
        const carte = this.data.find(c => c.id === carteId);
        const combat = carte?.combat;
        if (!combat || !combat.actif || combat.ordre.length === 0) return;

        combat.tour--;
        if (combat.tour < 0) {
            if (combat.round > 1) combat.round--;
            combat.tour = combat.ordre.length - 1;
        }
        this._modifier(carte);
    }

    mjTerminerCombat(carteId) {
        const carte = this.data.find(c => c.id === carteId);
        if (!carte || !carte.combat || !carte.combat.actif) return;
        const rounds = carte.combat.round;
        carte.combat = { actif: false };
        this.journaliser({ type: 'combat', texte: `Fin du combat sur « ${carte.nom} » (${rounds} round${rounds > 1 ? 's' : ''}).` });
        this._modifier(carte);
    }

    /** Un nouveau pion arrive en plein combat : il rejoint l'ordre à sa place d'initiative. */
    _ajouterAuCombat(carte, entree) {
        const combat = carte.combat;
        if (!combat || !combat.actif) return;
        const courant = combat.ordre[combat.tour];
        combat.ordre.push(entree);
        this._trierOrdre(combat.ordre);
        combat.tour = courant ? Math.max(0, combat.ordre.indexOf(courant)) : 0;
    }

    _retirerDuCombat(carte, nom) {
        const combat = carte.combat;
        if (!combat || !combat.actif) return;
        const index = combat.ordre.findIndex(c => c.nom === nom);
        if (index === -1) return;
        combat.ordre.splice(index, 1);
        if (combat.ordre.length === 0) { carte.combat = { actif: false }; return; }
        if (index < combat.tour) combat.tour--;
        if (combat.tour >= combat.ordre.length) { combat.tour = 0; combat.round++; }
    }

    // ───────────── Ambiance lumineuse ─────────────

    /** Jour, crépuscule ou nuit : change l'éclairage de la carte pour tout le monde. */
    mjReglerAmbiance(carteId, ambiance) {
        const carte = this.data.find(c => c.id === carteId);
        if (!carte || !['jour', 'crepuscule', 'nuit'].includes(ambiance)) return;
        carte.ambiance = ambiance;
        this._modifier(carte);
    }

    /** Allume ou éteint la lanterne d'un personnage-joueur ; sans nom : toutes celles de la carte. */
    mjReglerLanterne(carteId, nomPersonnage, allumee) {
        const carte = this.data.find(c => c.id === carteId);
        if (!carte) return;
        const pions = carte.pions.filter(p => !p.pnj && (!nomPersonnage || p.nomPersonnage === nomPersonnage));
        if (pions.length === 0) return;
        for (const pion of pions) {
            if (allumee) delete pion.lanterneEteinte;
            else pion.lanterneEteinte = true;
        }
        this._modifier(carte);
    }

    // ───────────── Brouillard de guerre ─────────────

    /** Active / désactive le brouillard d'une carte et règle le rayon de vision des personnages. */
    mjConfigurerBrouillard(carteId, actif, rayonVision) {
        const carte = this.data.find(c => c.id === carteId);
        if (!carte) return;
        const ancien = carte.brouillard || { revelees: [] };
        carte.brouillard = {
            actif: !!actif,
            rayonVision: entier(rayonVision, 1, brouillard.RAYON_VISION_MAX, ancien.rayonVision ?? brouillard.RAYON_VISION_PAR_DEFAUT),
            revelees: ancien.revelees || []
        };
        this._modifier(carte);
    }

    /** Oublie tout ce que les joueurs ont exploré (nouvelle partie sur la même carte). */
    mjReinitialiserBrouillard(carteId) {
        const carte = this.data.find(c => c.id === carteId);
        if (!carte || !carte.brouillard) return;
        carte.brouillard.revelees = [];
        this._modifier(carte);
    }

    /** Montre d'un coup une zone (rayon `rayon` autour de la case) : une salle, une carte au trésor, une vision… */
    mjRevelerZone(carteId, q, r, rayon) {
        const carte = this.data.find(c => c.id === carteId);
        if (!carte || !Number.isInteger(q) || !Number.isInteger(r)) return;
        brouillard.reveler(carte, q, r, rayon);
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
     * C'est aussi ici que les cases nouvellement vues rejoignent la mémoire du brouillard.
     */
    _modifier(carte) {
        brouillard.mettreAJourRevelees(carte);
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
