const geo = require('./hexGeometry');

/**
 * Brouillard de guerre.
 *
 * Une carte peut porter : brouillard = { actif: boolean, rayonVision: number, revelees: ["q,r", ...] }
 *  - `revelees` : cases déjà vues par les joueurs (mémorisées, écrites dans cartes.json) ;
 *  - les cases VISIBLES maintenant ne sont jamais écrites : elles se recalculent à partir des pions
 *    des personnages-joueurs, de leur rayon de vision et des murs.
 *
 * Fichier sans état : des fonctions pures, utilisées par cartesStore (mémorisation) et par vues
 * (ce qu'on a le droit d'envoyer à chaque joueur).
 */

const RAYON_VISION_PAR_DEFAUT = 5;
const RAYON_VISION_MAX = 20;

const cle = (q, r) => `${q},${r}`;

/** Un pion est « de joueur » tant qu'il n'est pas marqué PNJ. */
const estPionJoueur = (pion) => !pion.pnj;

function brouillardActif(carte) {
    return !!(carte && carte.brouillard && carte.brouillard.actif);
}

function rayonVision(carte) {
    const r = Number(carte?.brouillard?.rayonVision);
    return Number.isFinite(r) && r >= 1 ? Math.min(Math.round(r), RAYON_VISION_MAX) : RAYON_VISION_PAR_DEFAUT;
}

/**
 * Cases actuellement visibles : celles du rayon de vision de chaque pion de joueur,
 * sans bord opaque sur le trajet. Renvoie un Set de clés « q,r ».
 */
function calculerVisibles(carte) {
    const visibles = new Set();
    const rayon = rayonVision(carte);

    for (const pion of carte.pions || []) {
        if (!estPionJoueur(pion)) continue;
        for (let dq = -rayon; dq <= rayon; dq++) {
            const rMin = Math.max(-rayon, -dq - rayon);
            const rMax = Math.min(rayon, -dq + rayon);
            for (let dr = rMin; dr <= rMax; dr++) {
                const q = pion.q + dq;
                const r = pion.r + dr;
                if (!geo.estDansLaGrille(q, r, carte.rayon)) continue;
                if (visibles.has(cle(q, r))) continue;
                if (geo.ligneDeVue(carte, pion.q, pion.r, q, r)) visibles.add(cle(q, r));
            }
        }
    }
    return visibles;
}

/**
 * Ajoute les cases visibles à la mémoire des cases révélées.
 * Renvoie true si la mémoire a changé (il faut alors sauvegarder).
 */
function mettreAJourRevelees(carte) {
    if (!brouillardActif(carte)) return false;
    const revelees = new Set(carte.brouillard.revelees || []);
    const avant = revelees.size;
    for (const k of calculerVisibles(carte)) revelees.add(k);
    if (revelees.size === avant) return false;
    carte.brouillard.revelees = [...revelees];
    return true;
}

/** Révèle toutes les cases à moins de `rayon` cases de (q, r) (le MJ montre une salle, une carte au trésor…). */
function reveler(carte, q, r, rayon) {
    if (!carte.brouillard) carte.brouillard = { actif: false, rayonVision: RAYON_VISION_PAR_DEFAUT, revelees: [] };
    const revelees = new Set(carte.brouillard.revelees || []);
    const avant = revelees.size;
    const rayonEffectif = Math.max(0, Math.min(Math.round(Number(rayon) || 0), RAYON_VISION_MAX));
    for (let dq = -rayonEffectif; dq <= rayonEffectif; dq++) {
        const rMin = Math.max(-rayonEffectif, -dq - rayonEffectif);
        const rMax = Math.min(rayonEffectif, -dq + rayonEffectif);
        for (let dr = rMin; dr <= rMax; dr++) {
            if (geo.estDansLaGrille(q + dq, r + dr, carte.rayon)) revelees.add(cle(q + dq, r + dr));
        }
    }
    carte.brouillard.revelees = [...revelees];
    return revelees.size !== avant;
}

/**
 * La carte telle qu'un JOUEUR a le droit de la voir :
 *  - sans brouillard : la carte complète, mais sans les PV des PNJ et sans les PNJ cachés ;
 *  - avec brouillard : seulement les décors et murs des cases révélées ou visibles, les pions
 *    de joueurs, et les PNJ qui se tiennent sur une case visible.
 * Le brouillard est joint à la carte (cases visibles et révélées) pour que le client l'affiche.
 */
function vueJoueur(carte) {
    const pionsVisibles = (visibles) => (carte.pions || [])
        .filter(p => estPionJoueur(p) || (p.visible !== false && (!visibles || visibles.has(cle(p.q, p.r)))))
        .map(p => {
            if (!p.pnj) return p;
            const { pv, pvMax, dex, ...publics } = p;
            return publics;
        });

    const { brouillard, ...base } = carte;

    if (!brouillardActif(carte)) {
        return { ...base, pions: pionsVisibles(null), combat: vueCombatJoueur(carte) };
    }

    const visibles = calculerVisibles(carte);
    const connues = new Set([...(brouillard.revelees || []), ...visibles]);

    return {
        ...base,
        decors: (carte.decors || []).filter(d => connues.has(cle(d.q, d.r))),
        murs: (carte.murs || []).filter(m => {
            if (connues.has(cle(m.q, m.r))) return true;
            const d = geo.DIRECTIONS[m.cote];
            return !!d && connues.has(cle(m.q + d.q, m.r + d.r));
        }),
        pions: pionsVisibles(visibles),
        combat: vueCombatJoueur(carte),
        brouillard: {
            actif: true,
            rayonVision: rayonVision(carte),
            revelees: [...connues].filter(k => !visibles.has(k)),
            visibles: [...visibles]
        }
    };
}

/** La carte vue par le MJ : tout, plus l'état du brouillard (ce que voient les joueurs en ce moment). */
function vueMJ(carte) {
    if (!carte.brouillard) return carte;
    return {
        ...carte,
        brouillard: {
            ...carte.brouillard,
            rayonVision: rayonVision(carte),
            visibles: brouillardActif(carte) ? [...calculerVisibles(carte)] : []
        }
    };
}

/**
 * L'ordre de passage est public ; seuls les PNJ cachés (« visible: false ») en sont retirés.
 * On envoie le NOM de celui qui joue (et non un indice) : l'indice ne serait plus bon une fois
 * l'ordre filtré.
 */
function vueCombatJoueur(carte) {
    const combat = carte.combat;
    if (!combat || !combat.actif) return combat ? { actif: false } : undefined;

    const cache = (c) => {
        const pion = (carte.pions || []).find(p => p.nomPersonnage === c.nom);
        return !!pion && !!pion.pnj && pion.visible === false;
    };
    const courant = combat.ordre[combat.tour];
    return {
        actif: true,
        round: combat.round,
        courant: courant && !cache(courant) ? courant.nom : null,
        ordre: combat.ordre.filter(c => !cache(c)).map(c => ({ nom: c.nom, pnj: !!c.pnj }))
    };
}

module.exports = {
    RAYON_VISION_PAR_DEFAUT,
    RAYON_VISION_MAX,
    cle,
    brouillardActif,
    rayonVision,
    calculerVisibles,
    mettreAJourRevelees,
    reveler,
    vueJoueur,
    vueMJ
};
