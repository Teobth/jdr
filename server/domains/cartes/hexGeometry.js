/**
 * Géométrie d'une grille hexagonale en coordonnées axiales (q, r).
 *
 * Ce fichier ne contient AUCUN état : uniquement des fonctions pures de
 * calcul, dans le même ordre/convention que `src/app/core/services/carte.service.ts`
 * côté client (DIRECTIONS, OPPOSES). Si vous changez une formule ici,
 * vérifiez si l'équivalent côté client doit changer aussi.
 */

/** Les 6 directions axiales d'une grille hexagonale (flat-top). */
const DIRECTIONS = [
    { q: 1, r: 0 },
    { q: -1, r: 0 },
    { q: 0, r: 1 },
    { q: 0, r: -1 },
    { q: 1, r: -1 },
    { q: -1, r: 1 }
];

/**
 * Indice du côté opposé (le côté `i` d'une case correspond au côté
 * `OPPOSES[i]` de la case voisine adjacente dans cette direction).
 */
const OPPOSES = [1, 0, 3, 2, 5, 4];

/** Renvoie les 6 voisins axiaux (q, r) d'une case donnée. */
function getVoisins(q, r) {
    return DIRECTIONS.map(d => ({ q: q + d.q, r: r + d.r }));
}

/**
 * Renvoie l'indice de direction (0-5, dans l'ordre de DIRECTIONS) allant de
 * (q1,r1) vers la case adjacente (q2,r2), ou -1 si elles ne sont pas adjacentes.
 */
function getDirectionVers(q1, r1, q2, r2) {
    return getVoisins(q1, r1).findIndex(v => v.q === q2 && v.r === r2);
}

/** Types de bord qui laissent passer les pions (porte ouverte, fenêtre ouverte). Les autres (mur, fenêtre fermée, porte fermée, tableau) bloquent. */
const BORDS_FRANCHISSABLES = new Set(['porte', 'fenetre_ouverte']);

/**
 * Types de bord qui arrêtent le REGARD. Une fenêtre bloque le passage mais pas la vue ; une porte
 * ouverte ne bloque ni l'un ni l'autre. Un bord sans type est un mur (anciennes cartes).
 */
const BORDS_OPAQUES = new Set(['mur', 'porte_fermee', 'tableau']);

/** Y a-t-il, entre deux cases adjacentes, un bord (posé d'un côté ou de l'autre) qui satisfait `bloque` ? */
function bordEntre(carte, q1, r1, q2, r2, bloque) {
    const murs = carte.murs || [];
    const direction = getDirectionVers(q1, r1, q2, r2);
    if (direction === -1) return false; // pas adjacentes

    const directionOpposee = OPPOSES[direction];
    const test = m => bloque(m.type || 'mur');
    const murCoteA = murs.some(m => m.q === q1 && m.r === r1 && m.cote === direction && test(m));
    const murCoteB = murs.some(m => m.q === q2 && m.r === r2 && m.cote === directionOpposee && test(m));

    return murCoteA || murCoteB;
}

/**
 * Vérifie si un mur bloque le passage entre deux cases adjacentes,
 * qu'il ait été posé du côté de l'une ou de l'autre case (mur "miroir").
 * Un bord sans type est un mur ; une porte ouverte ne bloque pas.
 */
function existeMurEntre(carte, q1, r1, q2, r2) {
    return bordEntre(carte, q1, r1, q2, r2, type => !BORDS_FRANCHISSABLES.has(type));
}

/** Un bord arrête-t-il le regard entre ces deux cases adjacentes ? */
function bordOpaqueEntre(carte, q1, r1, q2, r2) {
    return bordEntre(carte, q1, r1, q2, r2, type => BORDS_OPAQUES.has(type));
}

/** Vérifie que (q, r) est bien à l'intérieur d'une grille hexagonale de rayon donné. */
function estDansLaGrille(q, r, rayon) {
    const s = -q - r;
    return Math.abs(q) <= rayon && Math.abs(r) <= rayon && Math.abs(s) <= rayon;
}

/** Distance en nombre de cases entre deux cases. */
function distance(q1, r1, q2, r2) {
    const dq = q1 - q2;
    const dr = r1 - r2;
    return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

function arrondirCube(x, y, z) {
    let rx = Math.round(x);
    let ry = Math.round(y);
    let rz = Math.round(z);
    const dx = Math.abs(rx - x);
    const dy = Math.abs(ry - y);
    const dz = Math.abs(rz - z);
    if (dx > dy && dx > dz) rx = -ry - rz;
    else if (dy > dz) ry = -rx - rz;
    else rz = -rx - ry;
    return { q: rx, r: rz };
}

/**
 * Les cases traversées par le segment qui va du centre de (q1,r1) au centre de (q2,r2), extrémités
 * comprises. Deux cases consécutives de la liste sont toujours adjacentes.
 */
function ligne(q1, r1, q2, r2) {
    const n = distance(q1, r1, q2, r2);
    const cases = [];
    // Petit décalage pour que les cas d'égalité tombent toujours du même côté.
    const ax = q1 + 1e-6, az = r1 + 2e-6, ay = -ax - az;
    const bx = q2 + 1e-6, bz = r2 + 2e-6, by = -bx - bz;
    for (let i = 0; i <= n; i++) {
        const t = n === 0 ? 0 : i / n;
        cases.push(arrondirCube(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t));
    }
    return cases;
}

/**
 * Peut-on voir la case (q2,r2) depuis (q1,r1) ? Oui si aucun bord opaque ne coupe le trajet.
 * Une case est vue dès que le regard y entre : on voit donc la face d'un mur, pas ce qu'il y a derrière.
 */
function ligneDeVue(carte, q1, r1, q2, r2) {
    const trajet = ligne(q1, r1, q2, r2);
    for (let i = 0; i < trajet.length - 1; i++) {
        const a = trajet[i];
        const b = trajet[i + 1];
        if (bordOpaqueEntre(carte, a.q, a.r, b.q, b.r)) return false;
    }
    return true;
}

module.exports = {
    DIRECTIONS,
    OPPOSES,
    getVoisins,
    getDirectionVers,
    existeMurEntre,
    bordOpaqueEntre,
    estDansLaGrille,
    distance,
    ligne,
    ligneDeVue
};
