export type CategorieDecor = 'terrain' | 'structure' | 'objet';

export interface TypeDecor {
  id: string;
  label: string;
  /** Label court affiché aux joueurs comme nom de terrain */
  labelTerrain?: string;
  categorie: CategorieDecor;
  /** Couleur dominante utilisée pour l'aperçu dans la palette. */
  couleur: string;
  /**
   * Génère le markup SVG interne centré sur (cx, cy) avec un rayon approximatif e.
   * (q, r) = coordonnées de la case : elles servent de graine pour que chaque case
   * ait un dessin légèrement différent, mais toujours le même pour tous les joueurs.
   * surTerrain = true : structure/objet posé par-dessus un terrain, donc sans fond de parchemin.
   */
  rendu: (cx: number, cy: number, echelle: number, q?: number, r?: number, surTerrain?: boolean) => string;
}

export const LABELS_CATEGORIES: Record<CategorieDecor, string> = {
  terrain: 'Terrains',
  structure: 'Structures',
  objet: 'Objets'
};

/* ══════════════════════════════════════════════════════════════════════
 *  STYLE « AQUARELLE SUR PARCHEMIN »
 *  - calquesCarte() : filtres, dégradés et papier, à injecter UNE fois par carte
 *    (voir carte.html / admin-carte.html : <g [innerHTML]="calques()"></g>)
 *  - chaque décor = un lavis (aplat aquarellé aux bords irréguliers) + des détails
 *    à l'encre, avec des variations déterministes selon la case (q, r).
 * ══════════════════════════════════════════════════════════════════════ */

const ENCRE = '#4a3622';

/**
 * Filtres SVG (bords irréguliers, grain, trait tremblé) : très beaux mais coûteux sur une grande carte.
 * Réglé à l'exécution par QualiteCarteService (qualité « légère » = sans filtres).
 * Les composants appellent reglerFiltres(...) avant de générer le SVG, et vident leurs caches quand la qualité change.
 */
let filtresActifs = true;
export function reglerFiltres(actifs: boolean): void {
  filtresActifs = actifs;
}
const flt = (id: string): string => (filtresActifs ? ` filter="url(#${id})"` : '');

/** Nombre maximum de structures/objets par case (le serveur applique la même limite : cartesStore.js). */
export const MAX_OBJETS_PAR_CASE = 4;

type Alea = () => number;

/** Nombre arrondi à 0,1 : garde le SVG compact. */
const f = (n: number): string => String(Math.round(n * 10) / 10);

/** Générateur pseudo-aléatoire déterministe (mulberry32) initialisé par la case. */
function alea(q: number, r: number, sel = 0): Alea {
  let a = (Math.imul(q | 0, 374761393) ^ Math.imul(r | 0, 668265263) ^ Math.imul(sel + 1, 2147483647)) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const choisir = <T>(rnd: Alea, liste: T[]): T => liste[Math.floor(rnd() * liste.length) % liste.length];
const entre = (rnd: Alea, min: number, max: number): number => min + rnd() * (max - min);

/** Point uniformément réparti dans un disque. */
function pointDansDisque(rnd: Alea, cx: number, cy: number, rayon: number): [number, number] {
  const a = rnd() * Math.PI * 2;
  const d = rayon * Math.sqrt(rnd());
  return [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
}

/** Décale légèrement les canaux d'une couleur #rrggbb (variation de teinte par case). */
function varier(couleur: string, rnd: Alea, amplitude = 8): string {
  const n = parseInt(couleur.slice(1), 16);
  const d = Math.round((rnd() - 0.5) * 2 * amplitude);
  const c = (v: number) => Math.max(0, Math.min(255, v + d)).toString(16).padStart(2, '0');
  return `#${c((n >> 16) & 255)}${c((n >> 8) & 255)}${c(n & 255)}`;
}

// Génère les 6 points d'un hexagone flat-top
function hexPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i);
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
}

/**
 * Défs partagées + fond de parchemin. À insérer une seule fois, en premier enfant du <svg>.
 * `largeur`/`hauteur` = taille du viewBox de la carte.
 */
export function calquesCarte(largeur: number, hauteur: number): string {
  return `
    <defs>
      <!-- Bords irréguliers d'un lavis : le même champ de bruit s'applique à toutes les cases,
           donc deux cases voisines se raccordent sans trou. -->
      <filter id="aq-bord" x="-20%" y="-20%" width="140%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="4" result="bruit"/>
        <feDisplacementMap in="SourceGraphic" in2="bruit" scale="9" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <!-- Léger tremblement du trait à l'encre -->
      <filter id="aq-trait" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="9" result="bruit"/>
        <feDisplacementMap in="SourceGraphic" in2="bruit" scale="2.2" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <filter id="aq-flaque" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="4"/>
      </filter>
      <filter id="aq-flou" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="1.4"/>
      </filter>
      <!-- Granulation du pigment -->
      <filter id="aq-grain" x="0%" y="0%" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" result="b"/>
        <feColorMatrix in="b" type="matrix" values="0 0 0 0 0.3  0 0 0 0 0.22  0 0 0 0 0.12  2.6 0 0 0 -0.95" result="g"/>
        <feComposite in="g" in2="SourceGraphic" operator="in"/>
      </filter>
      <!-- Taches du papier -->
      <filter id="aq-papier" x="0%" y="0%" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves="3" seed="12" result="b"/>
        <feColorMatrix in="b" type="matrix" values="0 0 0 0 0.55  0 0 0 0 0.4  0 0 0 0 0.2  1.9 0 0 0 -0.7" result="t"/>
        <feComposite in="t" in2="SourceGraphic" operator="in"/>
      </filter>
      <!-- Pigment qui s'accumule au bord d'un lavis -->
      <radialGradient id="aq-bordure" cx="50%" cy="50%" r="55%">
        <stop offset="62%" stop-color="#3b2a16" stop-opacity="0"/>
        <stop offset="100%" stop-color="#3b2a16" stop-opacity="0.34"/>
      </radialGradient>
      <!-- Ombre douce sous un objet et pastille claire sous un objet posé sur un terrain :
           de simples dégradés, bien moins coûteux qu'un flou gaussien répété sur chaque case. -->
      <radialGradient id="aq-ombre">
        <stop offset="0%" stop-color="#4a3622" stop-opacity="0.42"/>
        <stop offset="60%" stop-color="#4a3622" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="#4a3622" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="aq-pastille">
        <stop offset="0%" stop-color="#f3e8c8" stop-opacity="0.9"/>
        <stop offset="65%" stop-color="#f3e8c8" stop-opacity="0.78"/>
        <stop offset="100%" stop-color="#f3e8c8" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="aq-coins" cx="50%" cy="50%" r="75%">
        <stop offset="60%" stop-color="#5a3f1c" stop-opacity="0"/>
        <stop offset="100%" stop-color="#5a3f1c" stop-opacity="0.32"/>
      </radialGradient>
      <!-- Pavage de la zone pavée (motif unique, remplace des dizaines de rectangles par case) -->
      <pattern id="aq-pave" width="20" height="14" patternUnits="userSpaceOnUse">
        <rect width="20" height="14" fill="#a8946f"/>
        <rect x="0.6" y="0.6" width="8.8" height="5.8" rx="1.6" fill="#d3c29f" stroke="#7d6a48" stroke-width="0.7"/>
        <rect x="10.6" y="0.6" width="8.8" height="5.8" rx="1.6" fill="#cdbb97" stroke="#7d6a48" stroke-width="0.7"/>
        <rect x="-4.4" y="7.6" width="8.8" height="5.8" rx="1.6" fill="#cdbb97" stroke="#7d6a48" stroke-width="0.7"/>
        <rect x="5.6" y="7.6" width="8.8" height="5.8" rx="1.6" fill="#d6c6a4" stroke="#7d6a48" stroke-width="0.7"/>
        <rect x="15.6" y="7.6" width="8.8" height="5.8" rx="1.6" fill="#cdbb97" stroke="#7d6a48" stroke-width="0.7"/>
      </pattern>
    </defs>
    <rect width="${f(largeur)}" height="${f(hauteur)}" fill="#e3d3a9"/>
    <rect width="${f(largeur)}" height="${f(hauteur)}" fill="#000"${flt('aq-papier')}/>
    <rect width="${f(largeur)}" height="${f(hauteur)}" fill="#000" opacity="0.45"${flt('aq-grain')}/>
    <rect width="${f(largeur)}" height="${f(hauteur)}" fill="url(#aq-coins)"/>
  `;
}

/** Rayon du lavis : un peu plus grand que la case pour que les bords se recouvrent. */
const rayonLavis = (e: number): number => e * 1.63;

/** Détails à l'encre : groupe légèrement « tremblé » pour un rendu dessiné à la main. */
const details = (contenu: string): string => `<g${flt('aq-trait')}>${contenu}</g>`;

/** Contour de case très discret (garde la grille lisible malgré le lavis). */
function contourCase(cx: number, cy: number, e: number): string {
  return `<polygon points="${hexPoints(cx, cy, e * 1.58)}" fill="none" stroke="${ENCRE}" stroke-opacity="0.3" stroke-width="1"${flt('aq-trait')}/>`;
}

/**
 * Aplat aquarellé qui remplit la case : fond + flaque plus claire décalée + pigment
 * accumulé sur les bords + granulation, le tout aux bords déformés.
 * `motif` : id d'un <pattern> à utiliser à la place de la couleur unie.
 */
function lavis(cx: number, cy: number, e: number, rnd: Alea, base: string, clair: string, motif?: string): string {
  const R = rayonLavis(e);
  const pts = hexPoints(cx, cy, R);
  const dx = (rnd() - 0.5) * e * 0.8;
  const dy = (rnd() - 0.5) * e * 0.8;
  const fond = motif ? `url(#${motif})` : varier(base, rnd, 7);
  return `
    <g${flt('aq-bord')}>
      <polygon points="${pts}" fill="${fond}"/>
      <polygon points="${hexPoints(cx + dx, cy + dy, R * 0.66)}" fill="${clair}" opacity="${motif ? 0.18 : 0.55}"${flt('aq-flaque')}/>
      <polygon points="${pts}" fill="url(#aq-bordure)"/>
      <polygon points="${pts}" fill="#000" opacity="0.5"${flt('aq-grain')}/>
    </g>
    ${contourCase(cx, cy, e)}
  `;
}

/** Fond de parchemin nu, derrière les structures et objets. */
const papier = (cx: number, cy: number, e: number, rnd: Alea): string =>
  lavis(cx, cy, e, rnd, '#e6d7ae', '#f3e8c8');

/** Ombre portée douce sous un objet. */
const ombre = (cx: number, cy: number, rx: number, ry: number): string =>
  `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx * 1.25)}" ry="${f(ry * 1.5)}" fill="url(#aq-ombre)"/>`;

/** Disque clair et doux sous un objet posé sur un terrain (lisibilité, sans filtre). */
const pastille = (cx: number, cy: number, e: number): string =>
  `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(e * 0.9)}" fill="url(#aq-pastille)"/>`;

/** Enveloppe commune des structures et objets : parchemin + ombre + dessin. */
function surPapier(cx: number, cy: number, e: number, q: number, r: number, dessin: string, sur = false): string {
  // Les dessins sont agrandis de 25 % autour du centre pour mieux remplir la case.
  const agrandi = `<g transform="translate(${f(cx)} ${f(cy)}) scale(1.25) translate(${f(-cx)} ${f(-cy)})">${dessin}</g>`;
  // Posé sur un terrain : pas de parchemin, une pastille claire détache l'objet du terrain.
  return (sur ? pastille(cx, cy, e) : papier(cx, cy, e, alea(q, r, 99))) + details(agrandi);
}

/* ─────────────── Éléments de dessin réutilisables ─────────────── */

const FEUILLAGES: string[][] = [
  ['#4b7747', '#5d8c55', '#78a569'],
  ['#587b43', '#6b9253', '#88ad68'],
  ['#44704f', '#568560', '#72a077']
];

/** Un arbre dont (x, y) est le pied du tronc ; t = taille de la couronne. */
function arbre(x: number, y: number, t: number, rnd: Alea): string {
  const [c1, c2, c3] = choisir(rnd, FEUILLAGES);
  const hautCouronne = y - t * 1.05;
  const cercle = (dx: number, dy: number, rr: number, col: string): string =>
    `<circle cx="${f(x + dx)}" cy="${f(hautCouronne + dy)}" r="${f(rr)}" fill="${col}" stroke="${ENCRE}" stroke-opacity="0.55" stroke-width="0.9"/>`;
  return `
    <ellipse cx="${f(x)}" cy="${f(y + 1)}" rx="${f(t * 0.85)}" ry="${f(t * 0.3)}" fill="url(#aq-ombre)"/>
    <path d="M${f(x - t * 0.09)} ${f(y)} L${f(x - t * 0.05)} ${f(y - t * 0.8)} L${f(x + t * 0.05)} ${f(y - t * 0.8)} L${f(x + t * 0.09)} ${f(y)}Z" fill="#7d5a36" stroke="${ENCRE}" stroke-opacity="0.7" stroke-width="0.8"/>
    ${cercle(-t * 0.42, t * 0.3, t * 0.52, c1)}
    ${cercle(t * 0.42, t * 0.3, t * 0.52, c1)}
    ${cercle(0, 0, t * 0.62, c2)}
    ${cercle(-t * 0.18, -t * 0.2, t * 0.3, c3)}
  `;
}

/** Une touffe d'herbe : trois brins courbes. */
function touffe(x: number, y: number, h: number, col: string, ep: number): string {
  return `<path d="M${f(x - h * 0.3)} ${f(y)} Q${f(x - h * 0.2)} ${f(y - h * 0.6)} ${f(x - h * 0.5)} ${f(y - h)} M${f(x)} ${f(y)} Q${f(x)} ${f(y - h * 0.7)} ${f(x + h * 0.05)} ${f(y - h * 1.15)} M${f(x + h * 0.3)} ${f(y)} Q${f(x + h * 0.25)} ${f(y - h * 0.6)} ${f(x + h * 0.55)} ${f(y - h * 0.95)}" stroke="${col}" stroke-width="${f(ep)}" fill="none" stroke-linecap="round"/>`;
}

/** Polygone irrégulier (rocher / dalle) autour de (x, y). */
function rocher(x: number, y: number, s: number, rnd: Alea, claire: string, sombre: string): string {
  const pts: [number, number][] = [];
  const n = 6;
  const rot = rnd() * 60;
  for (let i = 0; i < n; i++) {
    const a = ((rot + i * (360 / n) + (rnd() - 0.5) * 22) * Math.PI) / 180;
    const rr = s * entre(rnd, 0.72, 1.08);
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.82]);
  }
  const liste = (p: [number, number][]) => p.map(([px, py]) => `${f(px)},${f(py)}`).join(' ');
  return `
    <polygon points="${liste(pts)}" fill="${claire}" stroke="${ENCRE}" stroke-opacity="0.75" stroke-width="1" stroke-linejoin="round"/>
    <polygon points="${liste([pts[0], pts[1], pts[2], pts[3], [x, y]])}" fill="${sombre}" opacity="0.55"/>
    <line x1="${f(pts[4][0])}" y1="${f(pts[4][1])}" x2="${f(pts[5][0] + s * 0.15)}" y2="${f(pts[5][1] - s * 0.1)}" stroke="#fff" stroke-opacity="0.5" stroke-width="1"/>
  `;
}

export const TYPES_DECOR: TypeDecor[] = [

  // ═══════════════════════════════════════════
  // TERRAINS — remplissent l'hexagone entier
  // ═══════════════════════════════════════════

  {
    id: 'herbe',
    label: 'Prairie',
    labelTerrain: 'Prairie',
    categorie: 'terrain',
    couleur: '#8fa862',
    rendu: (cx, cy, e, q = 0, r = 0) => {
      const rnd = alea(q, r, 1);
      let d = '';
      const n = 9 + Math.floor(rnd() * 6);
      for (let i = 0; i < n; i++) {
        const [x, y] = pointDansDisque(rnd, cx, cy + e * 0.15, e * 1.05);
        d += touffe(x, y, e * entre(rnd, 0.17, 0.33), choisir(rnd, ['#6e8f45', '#7da052', '#5d7d3c']), e * 0.05 + 0.4);
      }
      // quelques fleurs, une case sur trois
      if (rnd() < 0.35) {
        const col = choisir(rnd, ['#e3c75e', '#d98f8f', '#f1ecd9']);
        for (let i = 0; i < 3; i++) {
          const [x, y] = pointDansDisque(rnd, cx, cy, e * 0.9);
          d += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(e * 0.07)}" fill="${col}" stroke="${ENCRE}" stroke-opacity="0.4" stroke-width="0.5"/>`;
        }
      }
      return lavis(cx, cy, e, rnd, '#a9bb74', '#c6d28f') + details(d);
    }
  },

  {
    id: 'foret',
    label: 'Forêt',
    labelTerrain: 'Forêt',
    categorie: 'terrain',
    couleur: '#5d7f4e',
    rendu: (cx, cy, e, q = 0, r = 0) => {
      const rnd = alea(q, r, 2);
      const emplacements: [number, number][] = [[-0.62, 0.05], [0.62, 0.05], [0, 0.62], [-0.3, -0.28], [0.34, -0.3]];
      const nb = 4 + Math.floor(rnd() * 2);
      const retenus = emplacements
        .map(p => [p[0] + (rnd() - 0.5) * 0.24, p[1] + (rnd() - 0.5) * 0.2] as [number, number])
        .slice(0, nb)
        .sort((a, b) => a[1] - b[1]); // les arbres du fond d'abord
      let d = '';
      for (const [px, py] of retenus) {
        d += arbre(cx + px * e, cy + py * e + e * 0.45, e * entre(rnd, 0.34, 0.44), rnd);
      }
      return lavis(cx, cy, e, rnd, '#86a068', '#9db67b') + details(d);
    }
  },

  {
    id: 'eau',
    label: 'Eau',
    labelTerrain: 'Eau',
    categorie: 'terrain',
    couleur: '#6fa3b5',
    rendu: (cx, cy, e, q = 0, r = 0) => {
      const rnd = alea(q, r, 3);
      let d = '';
      const vague = (x: number, y: number, w: number, col: string, op: number, ep: number): string =>
        `<path d="M${f(x)} ${f(y)} q${f(w * 0.25)} ${f(-w * 0.18)} ${f(w * 0.5)} 0 t${f(w * 0.5)} 0" stroke="${col}" stroke-width="${f(ep)}" stroke-opacity="${op}" fill="none" stroke-linecap="round"/>`;
      for (let i = 0; i < 4; i++) {
        const [x, y] = pointDansDisque(rnd, cx, cy, e * 0.8);
        d += vague(x - e * 0.4, y, e * entre(rnd, 0.6, 1.0), '#5f93a6', 0.55, 1.3);
      }
      for (let i = 0; i < 4; i++) {
        const [x, y] = pointDansDisque(rnd, cx, cy, e * 0.8);
        d += vague(x - e * 0.35, y - 3, e * entre(rnd, 0.5, 0.9), '#eef7f8', 0.8, 1.4);
      }
      return lavis(cx, cy, e, rnd, '#8cb9c8', '#b3d7e1') + details(d);
    }
  },

  {
    id: 'marais',
    label: 'Marais',
    labelTerrain: 'Marais',
    categorie: 'terrain',
    couleur: '#7d8a5b',
    rendu: (cx, cy, e, q = 0, r = 0) => {
      const rnd = alea(q, r, 4);
      let d = '';
      // mares d'eau stagnante
      for (let i = 0; i < 3; i++) {
        const [x, y] = pointDansDisque(rnd, cx, cy, e * 0.7);
        d += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(e * entre(rnd, 0.3, 0.55))}" ry="${f(e * entre(rnd, 0.14, 0.24))}" fill="#6f9693" opacity="0.6"${flt('aq-flou')}/>`;
      }
      // nénuphars
      for (let i = 0; i < 3; i++) {
        const [x, y] = pointDansDisque(rnd, cx, cy, e * 0.8);
        d += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(e * 0.11)}" ry="${f(e * 0.07)}" fill="#6e8f4a" stroke="${ENCRE}" stroke-opacity="0.45" stroke-width="0.6"/>`;
      }
      // roseaux
      for (let i = 0; i < 3; i++) {
        const [x, y] = pointDansDisque(rnd, cx, cy + e * 0.2, e * 0.8);
        const h = e * entre(rnd, 0.55, 0.85);
        d += `<line x1="${f(x)}" y1="${f(y)}" x2="${f(x + h * 0.08)}" y2="${f(y - h)}" stroke="#5b6b3a" stroke-width="${f(e * 0.045 + 0.4)}" stroke-linecap="round"/>
              <ellipse cx="${f(x + h * 0.08)}" cy="${f(y - h)}" rx="${f(e * 0.05)}" ry="${f(e * 0.13)}" fill="#8a6a3a" stroke="${ENCRE}" stroke-opacity="0.5" stroke-width="0.6"/>`;
      }
      d += touffe(cx - e * 0.5, cy + e * 0.55, e * 0.25, '#5d7a3c', e * 0.04 + 0.4);
      return lavis(cx, cy, e, rnd, '#8e9a69', '#a7b080') + details(d);
    }
  },

  {
    id: 'montagne',
    label: 'Montagne',
    labelTerrain: 'Montagne',
    categorie: 'terrain',
    couleur: '#9a9285',
    rendu: (cx, cy, e, q = 0, r = 0) => {
      const rnd = alea(q, r, 5);
      const emplacements: [number, number][] = [
              [-0.54, -0.16],
              [0.52, -0.14],
              [-0.04, 0.14],
              [-0.62, 0.48],
              [0.58, 0.52]
            ];
      const nb = 2 + Math.floor(rnd() * 3); // entre 2 et 4 sommets
      const retenus = emplacements
        .map(p => [p[0] + (rnd() - 0.5) * 0.2, p[1] + (rnd() - 0.5) * 0.16] as [number, number])
        .slice(0, nb)
        .sort((a, b) => a[1] - b[1]); // ceux de l'arrière en premier

      const sommet = (x: number, y: number, t: number, avecNeige: boolean): string => {
        const w = t * 1.32;
        const h = t * 1.15;
        const picY = y - h;
        const neigeH = h * 0.34;
        const neigeW = w * 0.25;

        return `
          ${ombre(x + w * 0.08, y + 1, w * 0.55, t * 0.14)}
          <polygon points="${f(x)},${f(picY)} ${f(x - w * 0.5)},${f(y)} ${f(x + w * 0.5)},${f(y)}"
                   fill="#beb5a6" stroke="${ENCRE}" stroke-opacity="0.72" stroke-width="0.95" stroke-linejoin="round"/>
          <polygon points="${f(x)},${f(picY)} ${f(x + w * 0.5)},${f(y)} ${f(x + w * 0.05)},${f(y)}"
                   fill="#8f8677" opacity="0.45"/>
          ${avecNeige ? `
            <polygon points="${f(x)},${f(picY)} ${f(x - neigeW)},${f(picY + neigeH)} ${f(x)},${f(picY + neigeH * 0.78)} ${f(x + neigeW)},${f(picY + neigeH)}"
                     fill="#f6f3ec" stroke="${ENCRE}" stroke-opacity="0.48" stroke-width="0.75" stroke-linejoin="round"/>
          ` : ''}
        `;
      };

      let d = '';
      for (const [px, py] of retenus) {
        const taille = e * entre(rnd, 0.68, 1.25);
        d += sommet(cx + px * e, cy + py * e + e * 0.3, taille, rnd() < 0.7);
      }

      return lavis(cx, cy, e, rnd, '#b3ab9c', '#cbc3b4') + details(d);
    }
  },

  {
    id: 'route',
    label: 'Place Pavée',
    labelTerrain: 'Zone Pavée',
    categorie: 'terrain',
    couleur: '#b7a582',
    rendu: (cx, cy, e, q = 0, r = 0) => {
      const rnd = alea(q, r, 6);
      // quelques pavés abîmés ou mousseux pour casser la régularité
      let d = '';
      for (let i = 0; i < 4; i++) {
        const [x, y] = pointDansDisque(rnd, cx, cy, e * 0.95);
        d += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(e * entre(rnd, 0.1, 0.2))}" ry="${f(e * 0.08)}" fill="${choisir(rnd, ['#8a9a60', '#8b7a5a'])}" opacity="0.4"${flt('aq-flou')}/>`;
      }
      return lavis(cx, cy, e, rnd, '#c9b793', '#e0d2b1', 'aq-pave') + details(d);
    }
  },

  {
    id: 'sable',
    label: 'Sable',
    labelTerrain: 'Sable',
    categorie: 'terrain',
    couleur: '#d6bd7e',
    rendu: (cx, cy, e, q = 0, r = 0) => {
      const rnd = alea(q, r, 7);
      let d = '';
      for (let i = 0; i < 3; i++) {
        const y = cy + (i - 1) * e * 0.55 + (rnd() - 0.5) * e * 0.2;
        const x = cx - e * 0.9 + (rnd() - 0.5) * e * 0.2;
        const w = e * entre(rnd, 1.5, 1.8);
        d += `<path d="M${f(x)} ${f(y)} q${f(w * 0.25)} ${f(-e * 0.3)} ${f(w * 0.5)} 0 t${f(w * 0.5)} 0" stroke="#c4a35c" stroke-width="${f(e * 0.07)}" stroke-opacity="0.55" fill="none" stroke-linecap="round"/>
              <path d="M${f(x)} ${f(y - 3)} q${f(w * 0.25)} ${f(-e * 0.3)} ${f(w * 0.5)} 0 t${f(w * 0.5)} 0" stroke="#f7ebc9" stroke-width="${f(e * 0.04)}" stroke-opacity="0.8" fill="none" stroke-linecap="round"/>`;
      }
      for (let i = 0; i < 18; i++) {
        const [x, y] = pointDansDisque(rnd, cx, cy, e * 1.1);
        d += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(e * 0.025 + 0.2)}" fill="#a9873f" opacity="0.55"/>`;
      }
      return lavis(cx, cy, e, rnd, '#e4cf96', '#f1e2b8') + details(d);
    }
  },

  {
    id: 'colline',
    label: 'Collines',
    labelTerrain: 'Collines',
    categorie: 'terrain',
    couleur: '#9aa878',
    rendu: (cx, cy, e, q = 0, r = 0) => {
      const rnd = alea(q, r, 8);
      const palettes = [
        ['#99ad75', '#b3c38b'],
        ['#8fa478', '#a9bc8f'],
        ['#a5a976', '#c0c28e']
      ];
      const [colSombre, colClair] = choisir(rnd, palettes);
      const collines: [number, number, number, number][] = [
        [-0.55, 0.12, 0.85, 0.55],
        [0.52, 0.18, 0.82, 0.52],
        [-0.04, 0.55, 1.05, 0.62]
      ];
      let d = '';
      for (const [dx, dy, rx, ry] of collines) {
        const x = cx + (dx + (rnd() - 0.5) * 0.14) * e;
        const y = cy + (dy + (rnd() - 0.5) * 0.08) * e;
        const w = rx * e;
        const h = ry * e;
        d += `
          ${ombre(x, y + h * 0.42, w * 0.72, h * 0.16)}
          <path d="M${f(x - w)} ${f(y + h * 0.4)} Q${f(x)} ${f(y - h * 1.15)} ${f(x + w)} ${f(y + h * 0.4)} Z"
                fill="${colClair}" stroke="${ENCRE}" stroke-opacity="0.65" stroke-width="0.95" stroke-linejoin="round"/>
          <path d="M${f(x)} ${f(y - h * 0.55)} Q${f(x + w * 0.55)} ${f(y - h * 0.05)} ${f(x + w)} ${f(y + h * 0.4)} L${f(x)} ${f(y + h * 0.4)} Z"
                fill="${colSombre}" opacity="0.42"/>
        `;
      }
      d += touffe(cx - e * 0.35, cy + e * 0.42, e * 0.2, '#6b8848', 0.9);
      return lavis(cx, cy, e, rnd, '#b4c08d', '#ced8a6') + details(d);
    }
  },

  {
    id: 'neige',
    label: 'Neige',
    labelTerrain: 'Neige',
    categorie: 'terrain',
    couleur: '#d3e1e8',
    rendu: (cx, cy, e, q = 0, r = 0) => {
      const rnd = alea(q, r, 9);
      let d = '';
      // ombres bleutées des congères
      for (let i = 0; i < 3; i++) {
        const [x, y] = pointDansDisque(rnd, cx, cy + e * 0.2, e * 0.75);
        d += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(e * entre(rnd, 0.35, 0.6))}" ry="${f(e * 0.14)}" fill="#a9bfce" opacity="0.5"${flt('aq-flou')}/>`;
        d += `<ellipse cx="${f(x - 2)}" cy="${f(y - e * 0.1)}" rx="${f(e * entre(rnd, 0.3, 0.5))}" ry="${f(e * 0.08)}" fill="#fff" opacity="0.9"/>`;
      }
      // éclats de givre
      for (let i = 0; i < 4; i++) {
        const [x, y] = pointDansDisque(rnd, cx, cy, e * 1.0);
        const s = e * entre(rnd, 0.06, 0.12);
        d += `<path d="M${f(x - s)} ${f(y)}H${f(x + s)}M${f(x)} ${f(y - s)}V${f(y + s)}" stroke="#8fb0c6" stroke-width="0.9" stroke-linecap="round"/>`;
      }
      return lavis(cx, cy, e, rnd, '#e6edf0', '#ffffff') + details(d);
    }
  },

  {
    id: 'lave',
    label: 'Lave',
    labelTerrain: 'Lave',
    categorie: 'terrain',
    couleur: '#b9502b',
    rendu: (cx, cy, e, q = 0, r = 0) => {
      const rnd = alea(q, r, 10);
      let lueur = '';
      let coeur = '';
      for (let i = 0; i < 2; i++) {
        const pts: [number, number][] = [];
        const a0 = rnd() * Math.PI * 2;
        for (let k = 0; k < 5; k++) {
          const a = a0 + k * 0.1 + (i ? Math.PI : 0);
          const dist = e * (1.3 - k * 0.55 + (rnd() - 0.5) * 0.3);
          pts.push([cx + Math.cos(a) * dist + (rnd() - 0.5) * e * 0.3, cy + Math.sin(a) * dist + (rnd() - 0.5) * e * 0.3]);
        }
        const chemin = 'M' + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L');
        lueur += `<path d="${chemin}" stroke="#f08a3a" stroke-width="${f(e * 0.34)}" stroke-opacity="0.6" fill="none" stroke-linecap="round" stroke-linejoin="round"${flt('aq-flou')}/>`;
        coeur += `<path d="${chemin}" stroke="#ffc46a" stroke-width="${f(e * 0.09)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
      }
      for (let i = 0; i < 3; i++) {
        const [x, y] = pointDansDisque(rnd, cx, cy, e * 0.8);
        coeur += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(e * entre(rnd, 0.05, 0.1))}" fill="#ffb35a"/>`;
      }
      return lavis(cx, cy, e, rnd, '#4a2f27', '#6c3d2c') + lueur + details(coeur);
    }
  },

  {
    id: 'village',
    label: 'Village',
    labelTerrain: 'Village',
    categorie: 'terrain',
    couleur: '#b89468',
    rendu: (cx, cy, e, q = 0, r = 0) => {
      const rnd = alea(q, r, 8);
      const emplacements: [number, number][] = [
        [-0.62, 0.05],
        [0.62, 0.05],
        [0, 0.62],
        [-0.3, -0.28],
        [0.34, -0.3]
      ];
      const nb = 3 + Math.floor(rnd() * 3); // entre 3 et 5 maisons
      const retenus = emplacements
        .map(p => [p[0] + (rnd() - 0.5) * 0.24, p[1] + (rnd() - 0.5) * 0.2] as [number, number])
        .slice(0, nb)
        .sort((a, b) => a[1] - b[1]); // les maisons du fond d'abord

      const toits = ['#b85d43', '#9e4c38', '#8c6d46'];

      const maison = (x: number, y: number, t: number, toitCol: string): string => {
        const w = t * 1.15;
        const h = t * 1.1;
        const hw = w * 0.5;
        const murHaut = y - h * 0.55;
        const pic = y - h;
        return `
          ${ombre(x + w * 0.08, y + 1, hw * 1.15, h * 0.16)}
          <rect x="${f(x - hw)}" y="${f(murHaut)}" width="${f(w)}" height="${f(h * 0.55)}"
                fill="#ebd9b5" stroke="${ENCRE}" stroke-opacity="0.75" stroke-width="0.9" stroke-linejoin="round"/>
          <rect x="${f(x)}" y="${f(murHaut)}" width="${f(hw)}" height="${f(h * 0.55)}"
                fill="${ENCRE}" opacity="0.14"/>
          <rect x="${f(x - hw * 0.22)}" y="${f(y - h * 0.28)}" width="${f(w * 0.22)}" height="${f(h * 0.28)}"
                fill="#7c5636" stroke="${ENCRE}" stroke-opacity="0.65" stroke-width="0.7"/>
          <polygon points="${f(x)},${f(pic)} ${f(x - hw * 1.18)},${f(murHaut + 1)} ${f(x + hw * 1.18)},${f(murHaut + 1)}"
                   fill="${toitCol}" stroke="${ENCRE}" stroke-opacity="0.78" stroke-width="0.95" stroke-linejoin="round"/>
          <polygon points="${f(x)},${f(pic)} ${f(x + hw * 1.18)},${f(murHaut + 1)} ${f(x)},${f(murHaut + 1)}"
                   fill="${ENCRE}" opacity="0.18"/>
        `;
      };

      let d = '';
      for (const [px, py] of retenus) {
        d += maison(
          cx + px * e,
          cy + py * e + e * 0.12,
          e * entre(rnd, 0.45, 0.6),
          choisir(rnd, toits)
        );
      }

      return lavis(cx, cy, e, rnd, '#e6d7ae', '#f3e8c8') + details(d);
    }
  },

  // ═══════════════════════════════════════════
  // SOLS D'INTÉRIEUR
  // ═══════════════════════════════════════════

  {
    id: 'parquet',
    label: 'Parquet',
    labelTerrain: 'Parquet',
    categorie: 'terrain',
    couleur: '#b98a58',
    rendu: (cx, cy, e, q = 0, r = 0) => {
      const rnd = alea(q, r, 11);
      let d = '';
      // lames horizontales + joints décalés
      for (let k = -3; k <= 3; k++) {
        const y = cy + k * e * 0.34;
        const demi = Math.min(e * 1.45, e * 0.95 + (3 - Math.abs(k)) * e * 0.25);
        d += `<line x1="${f(cx - demi)}" y1="${f(y)}" x2="${f(cx + demi)}" y2="${f(y)}" stroke="#7a5230" stroke-opacity="0.55" stroke-width="0.9"/>`;
        const joint = cx + (rnd() - 0.5) * e * 1.2;
        d += `<line x1="${f(joint)}" y1="${f(y)}" x2="${f(joint)}" y2="${f(y + e * 0.34)}" stroke="#7a5230" stroke-opacity="0.4" stroke-width="0.8"/>`;
      }
      return lavis(cx, cy, e, rnd, '#c79c68', '#dcb888') + details(d);
    }
  },

  {
    id: 'carrelage',
    label: 'Carrelage',
    labelTerrain: 'Carrelage',
    categorie: 'terrain',
    couleur: '#cfc9bb',
    rendu: (cx, cy, e, q = 0, r = 0) => {
      const rnd = alea(q, r, 12);
      let d = '';
      const pas = e * 0.55;
      for (let k = -2; k <= 2; k++) {
        d += `<line x1="${f(cx - e * 1.0)}" y1="${f(cy + k * pas)}" x2="${f(cx + e * 1.0)}" y2="${f(cy + k * pas)}" stroke="#8d877a" stroke-opacity="0.6" stroke-width="0.9"/>`;
        d += `<line x1="${f(cx + k * pas)}" y1="${f(cy - e * 0.85)}" x2="${f(cx + k * pas)}" y2="${f(cy + e * 0.85)}" stroke="#8d877a" stroke-opacity="0.6" stroke-width="0.9"/>`;
      }
      // quelques dalles plus sombres, un damier irrégulier
      for (let i = 0; i < 4; i++) {
        const kx = Math.floor(rnd() * 4) - 2;
        const ky = Math.floor(rnd() * 4) - 2;
        d += `<rect x="${f(cx + kx * pas)}" y="${f(cy + ky * pas)}" width="${f(pas)}" height="${f(pas)}" fill="#8d877a" opacity="0.22"/>`;
      }
      return lavis(cx, cy, e, rnd, '#dcd7ca', '#efebe0') + details(d);
    }
  },

  // ═══════════════════════════════════════════
  // STRUCTURES — éléments construits
  // ═══════════════════════════════════════════

  {
    id: 'pont',
    label: 'Pont',
    categorie: 'structure',
    couleur: '#a89d8e',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => surPapier(cx, cy, e, q, r, `
      ${ombre(cx, cy + e * 0.43, e * 0.66, e * 0.1)}
      <path d="
        M ${f(cx - e * 0.8)} ${f(cy + e * 0.14)}
        Q ${f(cx)} ${f(cy - e * 0.42)} ${f(cx + e * 0.8)} ${f(cy + e * 0.14)}
        L ${f(cx + e * 0.75)} ${f(cy + e * 0.36)}
        L ${f(cx + e * 0.38)} ${f(cy + e * 0.36)}
        A ${f(e * 0.38)} ${f(e * 0.34)} 0 0 0 ${f(cx - e * 0.38)} ${f(cy + e * 0.36)}
        L ${f(cx - e * 0.75)} ${f(cy + e * 0.36)}
        Z
      " fill="#c2b8a8" stroke="${ENCRE}" stroke-opacity="0.82" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="
        M ${f(cx - e * 0.38)} ${f(cy + e * 0.36)}
        A ${f(e * 0.38)} ${f(e * 0.34)} 0 0 1 ${f(cx + e * 0.38)} ${f(cy + e * 0.36)}
        Q ${f(cx)} ${f(cy + e * 0.12)} ${f(cx - e * 0.38)} ${f(cy + e * 0.36)}
        Z
      " fill="#7c7162" opacity="0.6"/>
      <path d="
        M ${f(cx - e * 0.78)} ${f(cy + e * 0.12)}
        Q ${f(cx)} ${f(cy - e * 0.44)} ${f(cx + e * 0.78)} ${f(cy + e * 0.12)}
      " fill="none" stroke="#f5eee0" stroke-opacity="0.75" stroke-width="1.15" stroke-linecap="round"/>
      <path d="
        M ${f(cx - e * 0.8)} ${f(cy + e * 0.14)}
        Q ${f(cx)} ${f(cy - e * 0.42)} ${f(cx + e * 0.8)} ${f(cy + e * 0.14)}
      " fill="none" stroke="${ENCRE}" stroke-opacity="0.88" stroke-width="1.35" stroke-linecap="round"/>
      <path d="
        M ${f(cx - e * 0.38)} ${f(cy + e * 0.36)}
        A ${f(e * 0.38)} ${f(e * 0.34)} 0 0 1 ${f(cx + e * 0.38)} ${f(cy + e * 0.36)}
      " fill="none" stroke="${ENCRE}" stroke-opacity="0.7" stroke-width="1.05"/>
      <line x1="${f(cx - e * 0.58)}" y1="${f(cy - e * 0.02)}" x2="${f(cx - e * 0.58)}" y2="${f(cy + e * 0.36)}" stroke="${ENCRE}" stroke-opacity="0.4" stroke-width="0.85"/>
      <line x1="${f(cx + e * 0.58)}" y1="${f(cy - e * 0.02)}" x2="${f(cx + e * 0.58)}" y2="${f(cy + e * 0.36)}" stroke="${ENCRE}" stroke-opacity="0.4" stroke-width="0.85"/>
      ${touffe(cx - e * 0.68, cy + e * 0.38, e * 0.16, '#6e8f45', 0.9)}
    `, sur)
  },

  {
    id: 'tente',
    label: 'Tente',
    categorie: 'structure',
    couleur: '#2e6f40',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => surPapier(cx, cy, e, q, r, `
      ${ombre(cx, cy + e * 0.34, e * 0.6, e * 0.12)}
      <polygon points="${cx},${cy - e * 0.4} ${cx - e * 0.5},${cy + e * 0.3} ${cx},${cy + e * 0.35}" fill="#6f9a6a" stroke="${ENCRE}" stroke-opacity="0.8" stroke-width="1"/>
      <polygon points="${cx},${cy - e * 0.4} ${cx + e * 0.5},${cy + e * 0.3} ${cx},${cy + e * 0.35}" fill="#4f7a52" stroke="${ENCRE}" stroke-opacity="0.8" stroke-width="1"/>
      <polygon points="${cx},${cy - e * 0.05} ${cx - e * 0.2},${cy + e * 0.35} ${cx + e * 0.2},${cy + e * 0.35}" fill="#2c4a31" />
      <line x1="${cx}" y1="${cy - e * 0.4}" x2="${cx}" y2="${cy - e * 0.55}" stroke="#a08050" stroke-width="${e * 0.06}"/>
    `, sur)
  },

  {
    id: 'echelle',
    label: 'Échelle',
    categorie: 'structure',
    couleur: '#b08050',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => surPapier(cx, cy, e, q, r, `
      ${ombre(cx + e * 0.1, cy + e * 0.58, e * 0.35, e * 0.07)}
      <line x1="${cx - e * 0.22}" y1="${cy - e * 0.55}" x2="${cx - e * 0.22}" y2="${cy + e * 0.55}" stroke="#8a5a32" stroke-width="${e * 0.08}" stroke-linecap="round" />
      <line x1="${cx + e * 0.22}" y1="${cy - e * 0.55}" x2="${cx + e * 0.22}" y2="${cy + e * 0.55}" stroke="#8a5a32" stroke-width="${e * 0.08}" stroke-linecap="round" />
      <line x1="${cx - e * 0.22}" y1="${cy - e * 0.35}" x2="${cx + e * 0.22}" y2="${cy - e * 0.35}" stroke="#b08050" stroke-width="${e * 0.06}" />
      <line x1="${cx - e * 0.22}" y1="${cy - e * 0.12}" x2="${cx + e * 0.22}" y2="${cy - e * 0.12}" stroke="#b08050" stroke-width="${e * 0.06}" />
      <line x1="${cx - e * 0.22}" y1="${cy + e * 0.11}" x2="${cx + e * 0.22}" y2="${cy + e * 0.11}" stroke="#b08050" stroke-width="${e * 0.06}" />
      <line x1="${cx - e * 0.22}" y1="${cy + e * 0.34}" x2="${cx + e * 0.22}" y2="${cy + e * 0.34}" stroke="#b08050" stroke-width="${e * 0.06}" />
    `, sur)
  },

  {
    id: 'tonneau',
    label: 'Tonneau',
    categorie: 'structure',
    couleur: '#9a6a32',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => surPapier(cx, cy, e, q, r, `
      ${ombre(cx, cy + e * 0.47, e * 0.42, e * 0.09)}
      <rect x="${cx - e * 0.32}" y="${cy - e * 0.45}" width="${e * 0.64}" height="${e * 0.9}" rx="${e * 0.18}" fill="#a97a3e" stroke="${ENCRE}" stroke-width="1.5" />
      <line x1="${cx - e * 0.32}" y1="${cy - e * 0.2}" x2="${cx + e * 0.32}" y2="${cy - e * 0.2}" stroke="${ENCRE}" stroke-width="1.5" />
      <line x1="${cx - e * 0.32}" y1="${cy + e * 0.2}" x2="${cx + e * 0.32}" y2="${cy + e * 0.2}" stroke="${ENCRE}" stroke-width="1.5" />
      <line x1="${cx}" y1="${cy - e * 0.45}" x2="${cx}" y2="${cy + e * 0.45}" stroke="#7a5020" stroke-width="1" opacity="0.5"/>
    `, sur)
  },

  {
    id: 'table',
    label: 'Table',
    categorie: 'structure',
    couleur: '#8a6238',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => surPapier(cx, cy, e, q, r, `
      ${ombre(cx, cy + e * 0.45, e * 0.5, e * 0.09)}
      <line x1="${cx - e * 0.35}" y1="${cy}" x2="${cx - e * 0.3}" y2="${cy + e * 0.4}" stroke="#7a532c" stroke-width="${e * 0.08}" />
      <line x1="${cx + e * 0.35}" y1="${cy}" x2="${cx + e * 0.3}" y2="${cy + e * 0.4}" stroke="#7a532c" stroke-width="${e * 0.08}" />
      <ellipse cx="${cx}" cy="${cy - e * 0.1}" rx="${e * 0.5}" ry="${e * 0.2}" fill="#9a6f3e" stroke="${ENCRE}" stroke-width="1.5" />
      <circle cx="${cx - e * 0.15}" cy="${cy - e * 0.15}" r="${e * 0.06}" fill="#c0a060"/>
      <rect x="${cx + e * 0.05}" y="${cy - e * 0.25}" width="${e * 0.12}" height="${e * 0.15}" fill="#d0b070" rx="${e * 0.02}"/>
    `, sur)
  },

  // ═══════════════════════════════════════════
  // OBJETS — éléments interactifs / notables
  // ═══════════════════════════════════════════

  {
    id: 'coffre',
    label: 'Coffre',
    categorie: 'objet',
    couleur: '#7a5a32',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => surPapier(cx, cy, e, q, r, `
      ${ombre(cx, cy + e * 0.55, e * 0.5, e * 0.1)}
      <rect x="${cx - e * 0.4}" y="${cy - e * 0.05}" width="${e * 0.8}" height="${e * 0.4}" fill="#7a5a32" stroke="${ENCRE}" stroke-width="1.5" />
      <rect x="${cx - e * 0.4}" y="${cy - e * 0.3}" width="${e * 0.8}" height="${e * 0.28}" rx="${e * 0.04}" fill="#8f6a3c" stroke="${ENCRE}" stroke-width="1.5" />
      <rect x="${cx - e * 0.42}" y="${cy - e * 0.08}" width="${e * 0.84}" height="${e * 0.07}" fill="#c0a050" stroke="#8a7030" stroke-width="0.8"/>
      <rect x="${cx - e * 0.07}" y="${cy - e * 0.12}" width="${e * 0.14}" height="${e * 0.18}" fill="#d4af37" stroke="#8a7020" stroke-width="1"/>
      <circle cx="${cx}" cy="${cy - e * 0.06}" r="${e * 0.045}" fill="#2e1f12" />
      <circle cx="${cx - e * 0.32}" cy="${cy - e * 0.24}" r="${e * 0.04}" fill="#c0a050"/>
      <circle cx="${cx + e * 0.32}" cy="${cy - e * 0.24}" r="${e * 0.04}" fill="#c0a050"/>
      <circle cx="${cx - e * 0.32}" cy="${cy + e * 0.28}" r="${e * 0.04}" fill="#c0a050"/>
      <circle cx="${cx + e * 0.32}" cy="${cy + e * 0.28}" r="${e * 0.04}" fill="#c0a050"/>
    `, sur)
  },

  {
    id: 'voiture_ancienne',
    label: 'Voiture',
    categorie: 'objet',
    couleur: '#8a2b25',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => surPapier(cx, cy, e, q, r, `
      ${ombre(cx, cy + e * 0.42, e * 0.62, e * 0.13)}
      <circle cx="${f(cx - e * 0.34)}" cy="${f(cy + e * 0.34)}" r="${f(e * 0.17)}" fill="#382618" stroke="${ENCRE}" stroke-width="1.2"/>
      <circle cx="${f(cx - e * 0.34)}" cy="${f(cy + e * 0.34)}" r="${f(e * 0.07)}" fill="#d4af37"/>
      <circle cx="${f(cx + e * 0.36)}" cy="${f(cy + e * 0.34)}" r="${f(e * 0.17)}" fill="#382618" stroke="${ENCRE}" stroke-width="1.2"/>
      <circle cx="${f(cx + e * 0.36)}" cy="${f(cy + e * 0.34)}" r="${f(e * 0.07)}" fill="#d4af37"/>
      <path d="M${f(cx - e * 0.56)} ${f(cy + e * 0.24)} L${f(cx - e * 0.54)} ${f(cy + e * 0.02)} L${f(cx - e * 0.12)} ${f(cy - e * 0.04)} L${f(cx - e * 0.08)} ${f(cy - e * 0.34)} L${f(cx + e * 0.36)} ${f(cy - e * 0.34)} L${f(cx + e * 0.56)} ${f(cy + e * 0.05)} L${f(cx + e * 0.56)} ${f(cy + e * 0.25)} Z" fill="#8a2b25" stroke="${ENCRE}" stroke-width="1.3" stroke-linejoin="round"/>
      <path d="M${f(cx - e * 0.04)} ${f(cy - e * 0.04)} L${f(cx - e * 0.01)} ${f(cy - e * 0.28)} L${f(cx + e * 0.3)} ${f(cy - e * 0.28)} L${f(cx + e * 0.33)} ${f(cy - e * 0.04)} Z" fill="#d9eef2" fill-opacity="0.65" stroke="${ENCRE}" stroke-width="0.9"/>
      <rect x="${f(cx - e * 0.61)}" y="${f(cy + e * 0.02)}" width="${f(e * 0.08)}" height="${f(e * 0.22)}" rx="${f(e * 0.02)}" fill="#d4af37" stroke="${ENCRE}" stroke-width="0.9"/>
      <circle cx="${f(cx - e * 0.55)}" cy="${f(cy + e * 0.07)}" r="${f(e * 0.055)}" fill="#f0d468" stroke="${ENCRE}" stroke-width="0.8"/>
    `, sur)
  },

  {
    id: 'ossements',
    label: 'Ossements',
    categorie: 'objet',
    couleur: '#d8d2c0',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => surPapier(cx, cy, e, q, r, `
      ${ombre(cx, cy + e * 0.65, e * 0.55, e * 0.08)}
      <ellipse cx="${cx}" cy="${cy - e * 0.15}" rx="${e * 0.28}" ry="${e * 0.32}" fill="#f0eadb" stroke="${ENCRE}" stroke-width="1.2" />
      <rect x="${cx - e * 0.1}" y="${cy + e * 0.14}" width="${e * 0.2}" height="${e * 0.12}" rx="${e * 0.03}" fill="#f0eadb" stroke="${ENCRE}" stroke-width="1"/>
      <circle cx="${cx - e * 0.1}" cy="${cy - e * 0.2}" r="${e * 0.07}" fill="#2a2520" />
      <circle cx="${cx + e * 0.1}" cy="${cy - e * 0.2}" r="${e * 0.07}" fill="#2a2520" />
      <path d="M ${cx - e * 0.04} ${cy - e * 0.08} L ${cx} ${cy + e * 0.02} L ${cx + e * 0.04} ${cy - e * 0.08}" stroke="${ENCRE}" stroke-width="1" fill="none"/>
      <line x1="${cx - e * 0.4}" y1="${cy + e * 0.35}" x2="${cx + e * 0.4}" y2="${cy + e * 0.35}" stroke="#f0eadb" stroke-width="${e * 0.14}" stroke-linecap="round" />
      <line x1="${cx - e * 0.4}" y1="${cy + e * 0.55}" x2="${cx + e * 0.4}" y2="${cy + e * 0.55}" stroke="#f0eadb" stroke-width="${e * 0.14}" stroke-linecap="round" />
      <circle cx="${cx - e * 0.4}" cy="${cy + e * 0.35}" r="${e * 0.1}" fill="#f0eadb" stroke="${ENCRE}" stroke-width="1" />
      <circle cx="${cx + e * 0.4}" cy="${cy + e * 0.35}" r="${e * 0.1}" fill="#f0eadb" stroke="${ENCRE}" stroke-width="1" />
      <circle cx="${cx - e * 0.4}" cy="${cy + e * 0.55}" r="${e * 0.1}" fill="#f0eadb" stroke="${ENCRE}" stroke-width="1" />
      <circle cx="${cx + e * 0.4}" cy="${cy + e * 0.55}" r="${e * 0.1}" fill="#f0eadb" stroke="${ENCRE}" stroke-width="1" />
    `, sur)
  },

  {
    id: 'feu',
    label: 'Feu',
    categorie: 'objet',
    couleur: '#c4561f',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => (sur ? '' : papier(cx, cy, e, alea(q, r, 99))) +
      `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(e * 0.95)}" fill="#f2a03a" opacity="0.35"${flt('aq-flaque')}/>` +
      details(`
      ${ombre(cx, cy + e * 0.55, e * 0.6, e * 0.1)}
      <path d="M ${cx} ${cy + e * 0.55}
               C ${cx - e * 0.55} ${cy + e * 0.55}, ${cx - e * 0.65} ${cy + e * 0.05}, ${cx - e * 0.4} ${cy - e * 0.15}
               Q ${cx - e * 0.3} ${cy - e * 0.25}, ${cx - e * 0.35} ${cy - e * 0.1}
               C ${cx - e * 0.4} ${cy - e * 0.45}, ${cx - e * 0.2} ${cy - e * 0.35}, ${cx - e * 0.25} ${cy - e * 0.2}
               C ${cx - e * 0.3} ${cy - e * 0.65}, ${cx - e * 0.05} ${cy - e * 0.6}, ${cx - e * 0.05} ${cy - e * 0.8}
               C ${cx + e * 0.15} ${cy - e * 0.6}, ${cx + e * 0.15} ${cy - e * 0.4}, ${cx + e * 0.35} ${cy - e * 0.35}
               Q ${cx + e * 0.45} ${cy - e * 0.3}, ${cx + e * 0.35} ${cy - e * 0.15}
               C ${cx + e * 0.55} ${cy - e * 0.2}, ${cx + e * 0.65} ${cy + e * 0.1}, ${cx + e * 0.55} ${cy + e * 0.35}
               C ${cx + e * 0.45} ${cy + e * 0.55}, ${cx} ${cy + e * 0.55}, ${cx} ${cy + e * 0.55} Z"
            fill="#d9622a" stroke="#8a3010" stroke-width="1.5" stroke-linejoin="round" />
      <path d="M ${cx} ${cy + e * 0.5}
               C ${cx - e * 0.3} ${cy + e * 0.5}, ${cx - e * 0.35} ${cy + e * 0.2}, ${cx - e * 0.2} ${cy + e * 0.1}
               Q ${cx - e * 0.1} ${cy + e * 0.05}, ${cx} ${cy - e * 0.15}
               Q ${cx + e * 0.1} ${cy + e * 0.05}, ${cx + e * 0.2} ${cy + e * 0.1}
               C ${cx + e * 0.35} ${cy + e * 0.2}, ${cx + e * 0.3} ${cy + e * 0.5}, ${cx} ${cy + e * 0.5} Z"
            fill="#f6b640" />
    `)
  },

  {
    id: 'loupe',
    label: 'Loupe',
    categorie: 'objet',
    couleur: '#2f6f8f',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => surPapier(cx, cy, e, q, r, `
      ${ombre(cx + e * 0.1, cy + e * 0.55, e * 0.5, e * 0.08)}
      <line x1="${cx + e * 0.15}" y1="${cy + e * 0.15}" x2="${cx + e * 0.5}" y2="${cy + e * 0.5}" stroke="#1c4a60" stroke-width="${e * 0.15}" stroke-linecap="round" />
      <circle cx="${cx - e * 0.1}" cy="${cy - e * 0.1}" r="${e * 0.3}" fill="#ffffff" fill-opacity="0.35" stroke="#1c4a60" stroke-width="${e * 0.12}" />
    `, sur)
  },

  {
    id: 'piege',
    label: 'Piège',
    categorie: 'objet',
    couleur: '#8a3030',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => surPapier(cx, cy, e, q, r, `
      ${ombre(cx, cy + e * 0.35, e * 0.55, e * 0.09)}
      <path d="M ${cx - e * 0.5} ${cy + e * 0.1} L ${cx - e * 0.1} ${cy - e * 0.4} L ${cx} ${cy + e * 0.05}" fill="#7d3a2e" stroke="${ENCRE}" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M ${cx + e * 0.5} ${cy + e * 0.1} L ${cx + e * 0.1} ${cy - e * 0.4} L ${cx} ${cy + e * 0.05}" fill="#7d3a2e" stroke="${ENCRE}" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M ${cx - e * 0.5} ${cy + e * 0.1} L ${cx - e * 0.4} ${cy - e * 0.1} L ${cx - e * 0.3} ${cy + e * 0.1} L ${cx - e * 0.2} ${cy - e * 0.15} L ${cx - e * 0.1} ${cy + e * 0.1}" stroke="#c04040" stroke-width="${e * 0.06}" fill="none"/>
      <path d="M ${cx + e * 0.1} ${cy + e * 0.1} L ${cx + e * 0.2} ${cy - e * 0.15} L ${cx + e * 0.3} ${cy + e * 0.1} L ${cx + e * 0.4} ${cy - e * 0.1} L ${cx + e * 0.5} ${cy + e * 0.1}" stroke="#c04040" stroke-width="${e * 0.06}" fill="none"/>
      <circle cx="${cx}" cy="${cy + e * 0.25}" r="${e * 0.12}" fill="#8a6a30" stroke="#5a4020" stroke-width="1.2"/>
      <ellipse cx="${cx}" cy="${cy + e * 0.08}" rx="${e * 0.2}" ry="${e * 0.08}" fill="#a08040" stroke="#605020" stroke-width="1"/>
    `, sur)
  },

  {
    id: 'note',
    label: 'Note',
    categorie: 'objet',
    couleur: '#d4b878',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => surPapier(cx, cy, e, q, r, `
      ${ombre(cx + e * 0.04, cy + e * 0.52, e * 0.48, e * 0.08)}
      <path d="M${f(cx - e * 0.36)} ${f(cy - e * 0.46)} H${f(cx + e * 0.24)} L${f(cx + e * 0.42)} ${f(cy - e * 0.28)} V${f(cy + e * 0.46)} H${f(cx - e * 0.36)} Z" fill="#f3e2b0" stroke="${ENCRE}" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M${f(cx + e * 0.24)} ${f(cy - e * 0.46)} V${f(cy - e * 0.28)} H${f(cx + e * 0.42)} Z" fill="#d9c082" stroke="${ENCRE}" stroke-width="1" stroke-linejoin="round"/>
      <line x1="${f(cx - e * 0.22)}" y1="${f(cy - e * 0.2)}" x2="${f(cx + e * 0.14)}" y2="${f(cy - e * 0.2)}" stroke="${ENCRE}" stroke-width="1.1" stroke-linecap="round" opacity="0.7"/>
      <line x1="${f(cx - e * 0.22)}" y1="${f(cy - e * 0.02)}" x2="${f(cx + e * 0.26)}" y2="${f(cy - e * 0.02)}" stroke="${ENCRE}" stroke-width="1" stroke-linecap="round" opacity="0.65"/>
      <line x1="${f(cx - e * 0.22)}" y1="${f(cy + e * 0.16)}" x2="${f(cx + e * 0.24)}" y2="${f(cy + e * 0.16)}" stroke="${ENCRE}" stroke-width="1" stroke-linecap="round" opacity="0.65"/>
      <line x1="${f(cx - e * 0.22)}" y1="${f(cy + e * 0.32)}" x2="${f(cx + e * 0.08)}" y2="${f(cy + e * 0.32)}" stroke="${ENCRE}" stroke-width="1" stroke-linecap="round" opacity="0.5"/>
      <circle cx="${f(cx + e * 0.26)}" cy="${f(cy + e * 0.32)}" r="${f(e * 0.075)}" fill="#a63a32" stroke="${ENCRE}" stroke-width="0.8"/>
    `, sur)
  },

  {
    id: 'ruines',
    label: 'Ruines',
    categorie: 'objet',
    couleur: '#9a9285',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => surPapier(cx, cy, e, q, r, `
      ${ombre(cx, cy + e * 0.48, e * 0.6, e * 0.1)}
      <polygon points="${f(cx - e * 0.48)},${f(cy + e * 0.36)} ${f(cx - e * 0.48)},${f(cy - e * 0.24)} ${f(cx - e * 0.22)},${f(cy - e * 0.38)} ${f(cx - e * 0.04)},${f(cy - e * 0.2)} ${f(cx - e * 0.04)},${f(cy + e * 0.36)}" fill="#b3aba0" stroke="${ENCRE}" stroke-width="1.2" stroke-linejoin="round"/>
      <polygon points="${f(cx - e * 0.04)},${f(cy + e * 0.36)} ${f(cx - e * 0.04)},${f(cy - e * 0.04)} ${f(cx + e * 0.26)},${f(cy - e * 0.12)} ${f(cx + e * 0.26)},${f(cy + e * 0.36)}" fill="#9c9488" stroke="${ENCRE}" stroke-width="1.1" stroke-linejoin="round"/>
      <line x1="${f(cx - e * 0.48)}" y1="${f(cy + e * 0.06)}" x2="${f(cx - e * 0.04)}" y2="${f(cy + e * 0.06)}" stroke="${ENCRE}" stroke-opacity="0.55" stroke-width="0.9"/>
      <line x1="${f(cx - e * 0.48)}" y1="${f(cy - e * 0.12)}" x2="${f(cx - e * 0.18)}" y2="${f(cy - e * 0.12)}" stroke="${ENCRE}" stroke-opacity="0.55" stroke-width="0.9"/>
      <polygon points="${f(cx + e * 0.22)},${f(cy + e * 0.38)} ${f(cx + e * 0.32)},${f(cy + e * 0.14)} ${f(cx + e * 0.54)},${f(cy + e * 0.2)} ${f(cx + e * 0.48)},${f(cy + e * 0.38)}" fill="#c4bcb0" stroke="${ENCRE}" stroke-width="1" stroke-linejoin="round"/>
      ${touffe(cx - e * 0.25, cy + e * 0.38, e * 0.16, '#6e8f45', 0.9)}
    `, sur)
  },

  // ═══════════════════════════════════════════
  // MOBILIER D'INTÉRIEUR (manoir, maison…)
  // ═══════════════════════════════════════════

  {
    id: 'lit',
    label: 'Lit',
    categorie: 'structure',
    couleur: '#6f8fa8',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => surPapier(cx, cy, e, q, r, `
      ${ombre(cx, cy + e * 0.52, e * 0.5, e * 0.09)}
      <rect x="${f(cx - e * 0.4)}" y="${f(cy - e * 0.5)}" width="${f(e * 0.8)}" height="${f(e * 1.0)}" rx="${f(e * 0.06)}" fill="#7a5a32" stroke="${ENCRE}" stroke-width="1.2"/>
      <rect x="${f(cx - e * 0.33)}" y="${f(cy - e * 0.42)}" width="${f(e * 0.66)}" height="${f(e * 0.86)}" rx="${f(e * 0.04)}" fill="#ece5d2"/>
      <rect x="${f(cx - e * 0.28)}" y="${f(cy - e * 0.38)}" width="${f(e * 0.24)}" height="${f(e * 0.2)}" rx="${f(e * 0.05)}" fill="#fbf7ea" stroke="${ENCRE}" stroke-opacity="0.5" stroke-width="0.7"/>
      <rect x="${f(cx + e * 0.04)}" y="${f(cy - e * 0.38)}" width="${f(e * 0.24)}" height="${f(e * 0.2)}" rx="${f(e * 0.05)}" fill="#fbf7ea" stroke="${ENCRE}" stroke-opacity="0.5" stroke-width="0.7"/>
      <rect x="${f(cx - e * 0.33)}" y="${f(cy - e * 0.08)}" width="${f(e * 0.66)}" height="${f(e * 0.52)}" fill="#6f8fa8" stroke="${ENCRE}" stroke-opacity="0.6" stroke-width="0.8"/>
      <line x1="${f(cx - e * 0.33)}" y1="${f(cy + e * 0.06)}" x2="${f(cx + e * 0.33)}" y2="${f(cy + e * 0.06)}" stroke="#f1ead6" stroke-width="1.2"/>
    `, sur)
  },

  {
    id: 'escalier',
    label: 'Escalier',
    categorie: 'structure',
    couleur: '#b09a74',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => {
      let marches = '';
      for (let i = 0; i < 6; i++) {
        marches += `<rect x="${f(cx - e * 0.36)}" y="${f(cy - e * 0.5 + i * e * 0.17)}" width="${f(e * 0.72)}" height="${f(e * 0.17)}" fill="${i % 2 ? '#c4b08a' : '#d6c5a2'}" stroke="${ENCRE}" stroke-opacity="0.75" stroke-width="0.9"/>`;
      }
      return surPapier(cx, cy, e, q, r, `
      ${ombre(cx, cy + e * 0.55, e * 0.5, e * 0.08)}
      <rect x="${f(cx - e * 0.44)}" y="${f(cy - e * 0.54)}" width="${f(e * 0.08)}" height="${f(e * 1.08)}" fill="#7a5a32" stroke="${ENCRE}" stroke-width="0.8"/>
      <rect x="${f(cx + e * 0.36)}" y="${f(cy - e * 0.54)}" width="${f(e * 0.08)}" height="${f(e * 1.08)}" fill="#7a5a32" stroke="${ENCRE}" stroke-width="0.8"/>
      ${marches}
      <path d="M${f(cx)} ${f(cy + e * 0.3)} V${f(cy - e * 0.3)} M${f(cx - e * 0.13)} ${f(cy - e * 0.16)} L${f(cx)} ${f(cy - e * 0.32)} L${f(cx + e * 0.13)} ${f(cy - e * 0.16)}" stroke="${ENCRE}" stroke-opacity="0.7" stroke-width="1.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    `, sur);
    }
  },

  {
    id: 'cheminee',
    label: 'Cheminée',
    categorie: 'structure',
    couleur: '#8c8478',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => surPapier(cx, cy, e, q, r, `
      ${ombre(cx, cy + e * 0.52, e * 0.58, e * 0.09)}
      <rect x="${f(cx - e * 0.52)}" y="${f(cy - e * 0.46)}" width="${f(e * 1.04)}" height="${f(e * 0.98)}" fill="#a39b8d" stroke="${ENCRE}" stroke-width="1.3"/>
      <rect x="${f(cx - e * 0.58)}" y="${f(cy - e * 0.54)}" width="${f(e * 1.16)}" height="${f(e * 0.12)}" fill="#7b7366" stroke="${ENCRE}" stroke-width="1"/>
      <rect x="${f(cx - e * 0.32)}" y="${f(cy - e * 0.28)}" width="${f(e * 0.64)}" height="${f(e * 0.66)}" fill="#2b1d14" stroke="${ENCRE}" stroke-width="1"/>
      <path d="M${f(cx)} ${f(cy + e * 0.36)} C${f(cx - e * 0.2)} ${f(cy + e * 0.3)} ${f(cx - e * 0.18)} ${f(cy + e * 0.08)} ${f(cx - e * 0.06)} ${f(cy - e * 0.02)} C${f(cx - e * 0.04)} ${f(cy + e * 0.1)} ${f(cx + e * 0.04)} ${f(cy + e * 0.04)} ${f(cx + e * 0.02)} ${f(cy - e * 0.12)} C${f(cx + e * 0.2)} ${f(cy)} ${f(cx + e * 0.24)} ${f(cy + e * 0.3)} ${f(cx)} ${f(cy + e * 0.36)}Z" fill="#e8872f" stroke="#8a3010" stroke-width="0.8"/>
      <path d="M${f(cx)} ${f(cy + e * 0.34)} C${f(cx - e * 0.08)} ${f(cy + e * 0.28)} ${f(cx - e * 0.06)} ${f(cy + e * 0.16)} ${f(cx)} ${f(cy + e * 0.1)} C${f(cx + e * 0.08)} ${f(cy + e * 0.18)} ${f(cx + e * 0.08)} ${f(cy + e * 0.28)} ${f(cx)} ${f(cy + e * 0.34)}Z" fill="#f6c24a"/>
    `, sur)
  },

  {
    id: 'bar',
    label: 'Bar',
    categorie: 'structure',
    couleur: '#7c5332',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => {
      const rnd = alea(q, r, 16);
      const chopes = [0, 1, 2]
        .filter(() => rnd() < 0.72)
        .map(i => {
          const x = cx - e * 0.34 + i * e * 0.34 + (rnd() - 0.5) * e * 0.06;
          const y = cy - e * 0.25;
          return `
            <rect x="${f(x - e * 0.06)}" y="${f(y - e * 0.12)}" width="${f(e * 0.12)}" height="${f(e * 0.14)}" rx="${f(e * 0.02)}" fill="#d9a441" stroke="${ENCRE}" stroke-width="0.7"/>
            <rect x="${f(x - e * 0.05)}" y="${f(y - e * 0.14)}" width="${f(e * 0.1)}" height="${f(e * 0.04)}" rx="${f(e * 0.015)}" fill="#f8f2e4"/>
          `;
        })
        .join('');

      return surPapier(cx, cy, e, q, r, `
        ${ombre(cx, cy + e * 0.44, e * 0.62, e * 0.1)}
        <!-- Façade du comptoir -->
        <rect x="${f(cx - e * 0.56)}" y="${f(cy - e * 0.12)}" width="${f(e * 1.12)}" height="${f(e * 0.44)}" rx="${f(e * 0.03)}" fill="#7c5332" stroke="${ENCRE}" stroke-width="1.2"/>
        <rect x="${f(cx - e * 0.48)}" y="${f(cy - e * 0.04)}" width="${f(e * 0.42)}" height="${f(e * 0.28)}" fill="#694528" stroke="${ENCRE}" stroke-opacity="0.65" stroke-width="0.8"/>
        <rect x="${f(cx + e * 0.06)}" y="${f(cy - e * 0.04)}" width="${f(e * 0.42)}" height="${f(e * 0.28)}" fill="#694528" stroke="${ENCRE}" stroke-opacity="0.65" stroke-width="0.8"/>
        <!-- Rebord supérieur -->
        <rect x="${f(cx - e * 0.62)}" y="${f(cy - e * 0.24)}" width="${f(e * 1.24)}" height="${f(e * 0.16)}" rx="${f(e * 0.03)}" fill="#a47445" stroke="${ENCRE}" stroke-width="1.3"/>
        <line x1="${f(cx - e * 0.58)}" y1="${f(cy - e * 0.19)}" x2="${f(cx + e * 0.58)}" y2="${f(cy - e * 0.19)}" stroke="#e3c699" stroke-opacity="0.55" stroke-width="0.9"/>
        ${chopes}
        <!-- Deux tabourets devant le bar -->
        <ellipse cx="${f(cx - e * 0.28)}" cy="${f(cy + e * 0.46)}" rx="${f(e * 0.13)}" ry="${f(e * 0.07)}" fill="#9b6d3f" stroke="${ENCRE}" stroke-width="1"/>
        <ellipse cx="${f(cx + e * 0.28)}" cy="${f(cy + e * 0.46)}" rx="${f(e * 0.13)}" ry="${f(e * 0.07)}" fill="#9b6d3f" stroke="${ENCRE}" stroke-width="1"/>
      `, sur);
    }
  },

  {
    id: 'bureau',
    label: 'Bureau',
    categorie: 'structure',
    couleur: '#7d5632',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => surPapier(cx, cy, e, q, r, `
      ${ombre(cx, cy + e * 0.48, e * 0.58, e * 0.09)}
      <!-- Pieds / caisson latéral -->
      <rect x="${f(cx - e * 0.46)}" y="${f(cy - e * 0.12)}" width="${f(e * 0.12)}" height="${f(e * 0.54)}" fill="#6a4728" stroke="${ENCRE}" stroke-width="1.1"/>
      <rect x="${f(cx + e * 0.34)}" y="${f(cy - e * 0.12)}" width="${f(e * 0.12)}" height="${f(e * 0.54)}" fill="#6a4728" stroke="${ENCRE}" stroke-width="1.1"/>
      <!-- Caisson tiroirs à droite -->
      <rect x="${f(cx + e * 0.12)}" y="${f(cy - e * 0.12)}" width="${f(e * 0.34)}" height="${f(e * 0.52)}" fill="#8a6038" stroke="${ENCRE}" stroke-width="1.1"/>
      <line x1="${f(cx + e * 0.12)}" y1="${f(cy + e * 0.05)}" x2="${f(cx + e * 0.46)}" y2="${f(cy + e * 0.05)}" stroke="${ENCRE}" stroke-width="0.9"/>
      <line x1="${f(cx + e * 0.12)}" y1="${f(cy + e * 0.22)}" x2="${f(cx + e * 0.46)}" y2="${f(cy + e * 0.22)}" stroke="${ENCRE}" stroke-width="0.9"/>
      <circle cx="${f(cx + e * 0.29)}" cy="${f(cy - e * 0.03)}" r="${f(e * 0.03)}" fill="#d4af37"/>
      <circle cx="${f(cx + e * 0.29)}" cy="${f(cy + e * 0.135)}" r="${f(e * 0.03)}" fill="#d4af37"/>
      <circle cx="${f(cx + e * 0.29)}" cy="${f(cy + e * 0.31)}" r="${f(e * 0.03)}" fill="#d4af37"/>
      <!-- Plateau -->
      <rect x="${f(cx - e * 0.54)}" y="${f(cy - e * 0.28)}" width="${f(e * 1.08)}" height="${f(e * 0.22)}" rx="${f(e * 0.03)}" fill="#9d7042" stroke="${ENCRE}" stroke-width="1.35"/>
      <!-- Buvard / feuille + encrier + plume -->
      <rect x="${f(cx - e * 0.38)}" y="${f(cy - e * 0.24)}" width="${f(e * 0.34)}" height="${f(e * 0.14)}" fill="#efe4c4" stroke="${ENCRE}" stroke-opacity="0.6" stroke-width="0.7"/>
      <circle cx="${f(cx + e * 0.08)}" cy="${f(cy - e * 0.17)}" r="${f(e * 0.055)}" fill="#3b4d5e" stroke="${ENCRE}" stroke-width="0.8"/>
      <path d="M${f(cx + e * 0.08)} ${f(cy - e * 0.19)} Q${f(cx + e * 0.22)} ${f(cy - e * 0.46)} ${f(cx + e * 0.36)} ${f(cy - e * 0.52)}" fill="none" stroke="#f5efe0" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M${f(cx + e * 0.08)} ${f(cy - e * 0.19)} Q${f(cx + e * 0.22)} ${f(cy - e * 0.46)} ${f(cx + e * 0.36)} ${f(cy - e * 0.52)}" fill="none" stroke="${ENCRE}" stroke-width="0.7" stroke-linecap="round"/>
    `, sur)
  },

  {
    id: 'etagere',
    label: 'Étagère',
    categorie: 'structure',
    couleur: '#9a6f40',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => {
      const rnd = alea(q, r, 14);
      const bibelots = ['#b85d43', '#5c7c8a', '#c49a45', '#7c8c5e', '#8c5a6b'];
      let contenu = '';

      for (let i = 0; i < 3; i++) {
        const yTablette = cy - e * 0.2 + i * e * 0.26;
        // Planche de l'étagère
        contenu += `<rect x="${f(cx - e * 0.5)}" y="${f(yTablette)}" width="${f(e * 1.0)}" height="${f(e * 0.08)}" fill="#8a6038" stroke="${ENCRE}" stroke-width="0.9"/>`;
        // 1 à 2 petits objets posés au-dessus de chaque planche
        const nb = 1 + Math.floor(rnd() * 2);
        for (let k = 0; k < nb; k++) {
          const ox = cx + entre(rnd, -0.34, 0.22) * e;
          const col = choisir(rnd, bibelots);
          if (rnd() < 0.55) {
            const h = e * entre(rnd, 0.11, 0.17);
            const w = e * entre(rnd, 0.09, 0.14);
            contenu += `<rect x="${f(ox)}" y="${f(yTablette - h)}" width="${f(w)}" height="${f(h)}" rx="${f(e * 0.02)}" fill="${col}" stroke="${ENCRE}" stroke-opacity="0.7" stroke-width="0.6"/>`;
          } else {
            const rr = e * entre(rnd, 0.05, 0.075);
            contenu += `<circle cx="${f(ox + rr)}" cy="${f(yTablette - rr)}" r="${f(rr)}" fill="${col}" stroke="${ENCRE}" stroke-opacity="0.7" stroke-width="0.6"/>`;
          }
        }
      }

      return surPapier(cx, cy, e, q, r, `
      ${ombre(cx, cy + e * 0.54, e * 0.55, e * 0.08)}
      <!-- Montants latéraux -->
      <rect x="${f(cx - e * 0.5)}" y="${f(cy - e * 0.48)}" width="${f(e * 0.09)}" height="${f(e * 1.0)}" fill="#7a5230" stroke="${ENCRE}" stroke-width="1.1"/>
      <rect x="${f(cx + e * 0.41)}" y="${f(cy - e * 0.48)}" width="${f(e * 0.09)}" height="${f(e * 1.0)}" fill="#7a5230" stroke="${ENCRE}" stroke-width="1.1"/>
      <!-- Corniche supérieure -->
      <rect x="${f(cx - e * 0.55)}" y="${f(cy - e * 0.55)}" width="${f(e * 1.1)}" height="${f(e * 0.09)}" rx="${f(e * 0.02)}" fill="#9d7042" stroke="${ENCRE}" stroke-width="1.1"/>
      ${contenu}
    `, sur);
    }
  },

  {
    id: 'bibliotheque',
    label: 'Bibliothèque',
    categorie: 'structure',
    couleur: '#7a5230',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => {
      const couleurs = ['#8c3b3b', '#3f5f7a', '#4c7a4f', '#a8843a', '#5b4a6b', '#7a3f2e'];
      const rnd = alea(q, r, 13);
      let livres = '';
      for (let rangee = 0; rangee < 3; rangee++) {
        let x = cx - e * 0.42;
        const y = cy - e * 0.42 + rangee * e * 0.3;
        while (x < cx + e * 0.36) {
          const w = e * entre(rnd, 0.07, 0.13);
          const h = e * entre(rnd, 0.17, 0.25);
          livres += `<rect x="${f(x)}" y="${f(y + e * 0.25 - h)}" width="${f(w)}" height="${f(h)}" fill="${choisir(rnd, couleurs)}" stroke="${ENCRE}" stroke-opacity="0.6" stroke-width="0.5"/>`;
          x += w + e * 0.01;
        }
      }
      return surPapier(cx, cy, e, q, r, `
      ${ombre(cx, cy + e * 0.5, e * 0.58, e * 0.09)}
      <rect x="${f(cx - e * 0.5)}" y="${f(cy - e * 0.48)}" width="${f(e * 1.0)}" height="${f(e * 0.98)}" fill="#7a5230" stroke="${ENCRE}" stroke-width="1.3"/>
      <rect x="${f(cx - e * 0.44)}" y="${f(cy - e * 0.42)}" width="${f(e * 0.88)}" height="${f(e * 0.86)}" fill="#4b3320"/>
      ${livres}
      <line x1="${f(cx - e * 0.44)}" y1="${f(cy - e * 0.17)}" x2="${f(cx + e * 0.44)}" y2="${f(cy - e * 0.17)}" stroke="#7a5230" stroke-width="2"/>
      <line x1="${f(cx - e * 0.44)}" y1="${f(cy + e * 0.13)}" x2="${f(cx + e * 0.44)}" y2="${f(cy + e * 0.13)}" stroke="#7a5230" stroke-width="2"/>
    `, sur);
    }
  },

  {
    id: 'armoire',
    label: 'Armoire',
    categorie: 'structure',
    couleur: '#8a6238',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => surPapier(cx, cy, e, q, r, `
      ${ombre(cx, cy + e * 0.55, e * 0.45, e * 0.08)}
      <rect x="${f(cx - e * 0.36)}" y="${f(cy - e * 0.52)}" width="${f(e * 0.72)}" height="${f(e * 1.06)}" fill="#8a6238" stroke="${ENCRE}" stroke-width="1.3"/>
      <rect x="${f(cx - e * 0.42)}" y="${f(cy - e * 0.58)}" width="${f(e * 0.84)}" height="${f(e * 0.1)}" fill="#6d4a28" stroke="${ENCRE}" stroke-width="1"/>
      <rect x="${f(cx - e * 0.3)}" y="${f(cy - e * 0.42)}" width="${f(e * 0.27)}" height="${f(e * 0.86)}" fill="#a07444" stroke="${ENCRE}" stroke-opacity="0.7" stroke-width="0.8"/>
      <rect x="${f(cx + e * 0.03)}" y="${f(cy - e * 0.42)}" width="${f(e * 0.27)}" height="${f(e * 0.86)}" fill="#a07444" stroke="${ENCRE}" stroke-opacity="0.7" stroke-width="0.8"/>
      <circle cx="${f(cx - e * 0.07)}" cy="${f(cy + e * 0.02)}" r="${f(e * 0.04)}" fill="#d4af37"/>
      <circle cx="${f(cx + e * 0.07)}" cy="${f(cy + e * 0.02)}" r="${f(e * 0.04)}" fill="#d4af37"/>
    `, sur)
  },

  {
    id: 'lavabo',
    label: 'Lavabo',
    categorie: 'structure',
    couleur: '#cfd6d8',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => surPapier(cx, cy, e, q, r, `
      ${ombre(cx, cy + e * 0.44, e * 0.52, e * 0.09)}
      <path d="M${f(cx - e * 0.52)} ${f(cy - e * 0.16)} H${f(cx + e * 0.52)} L${f(cx + e * 0.4)} ${f(cy + e * 0.28)} Q${f(cx)} ${f(cy + e * 0.42)} ${f(cx - e * 0.4)} ${f(cy + e * 0.28)} Z" fill="#e6e2d8" stroke="${ENCRE}" stroke-width="1.2" stroke-linejoin="round"/>
      <ellipse cx="${f(cx)}" cy="${f(cy - e * 0.16)}" rx="${f(e * 0.52)}" ry="${f(e * 0.14)}" fill="#f7f4ec" stroke="${ENCRE}" stroke-width="1.1"/>
      <ellipse cx="${f(cx)}" cy="${f(cy - e * 0.12)}" rx="${f(e * 0.34)}" ry="${f(e * 0.08)}" fill="#c8d2d4" stroke="${ENCRE}" stroke-opacity="0.6" stroke-width="0.8"/>
      <circle cx="${f(cx)}" cy="${f(cy - e * 0.11)}" r="${f(e * 0.04)}" fill="#6d6358"/>
      <path d="M${f(cx)} ${f(cy - e * 0.18)} V${f(cy - e * 0.46)} Q${f(cx + e * 0.14)} ${f(cy - e * 0.52)} ${f(cx + e * 0.18)} ${f(cy - e * 0.38)}" fill="none" stroke="#9ea6a8" stroke-width="${f(e * 0.08)}" stroke-linecap="round"/>
      <path d="M${f(cx)} ${f(cy - e * 0.18)} V${f(cy - e * 0.46)} Q${f(cx + e * 0.14)} ${f(cy - e * 0.52)} ${f(cx + e * 0.18)} ${f(cy - e * 0.38)}" fill="none" stroke="${ENCRE}" stroke-width="0.8" stroke-linecap="round"/>
    `, sur)
  },

  {
    id: 'fauteuil',
    label: 'Fauteuil',
    categorie: 'structure',
    couleur: '#8c3b3b',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => surPapier(cx, cy, e, q, r, `
      ${ombre(cx, cy + e * 0.5, e * 0.5, e * 0.09)}
      <rect x="${f(cx - e * 0.42)}" y="${f(cy - e * 0.42)}" width="${f(e * 0.84)}" height="${f(e * 0.3)}" rx="${f(e * 0.1)}" fill="#7a2f2f" stroke="${ENCRE}" stroke-width="1.2"/>
      <rect x="${f(cx - e * 0.42)}" y="${f(cy - e * 0.2)}" width="${f(e * 0.16)}" height="${f(e * 0.6)}" rx="${f(e * 0.06)}" fill="#8c3b3b" stroke="${ENCRE}" stroke-width="1.2"/>
      <rect x="${f(cx + e * 0.26)}" y="${f(cy - e * 0.2)}" width="${f(e * 0.16)}" height="${f(e * 0.6)}" rx="${f(e * 0.06)}" fill="#8c3b3b" stroke="${ENCRE}" stroke-width="1.2"/>
      <rect x="${f(cx - e * 0.26)}" y="${f(cy - e * 0.12)}" width="${f(e * 0.52)}" height="${f(e * 0.5)}" rx="${f(e * 0.06)}" fill="#a04848" stroke="${ENCRE}" stroke-width="1"/>
    `, sur)
  },

  {
    id: 'tapis',
    label: 'Tapis',
    categorie: 'objet',
    couleur: '#8c3b3b',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => surPapier(cx, cy, e, q, r, `
      <rect x="${f(cx - e * 0.55)}" y="${f(cy - e * 0.38)}" width="${f(e * 1.1)}" height="${f(e * 0.76)}" rx="${f(e * 0.05)}" fill="#8c3b3b" stroke="${ENCRE}" stroke-opacity="0.8" stroke-width="1"/>
      <rect x="${f(cx - e * 0.46)}" y="${f(cy - e * 0.29)}" width="${f(e * 0.92)}" height="${f(e * 0.58)}" fill="none" stroke="#d9b45a" stroke-width="1.4"/>
      <polygon points="${f(cx)},${f(cy - e * 0.2)} ${f(cx + e * 0.26)},${f(cy)} ${f(cx)},${f(cy + e * 0.2)} ${f(cx - e * 0.26)},${f(cy)}" fill="#d9b45a" opacity="0.85" stroke="${ENCRE}" stroke-opacity="0.6" stroke-width="0.7"/>
      <circle cx="${f(cx)}" cy="${f(cy)}" r="${f(e * 0.07)}" fill="#8c3b3b"/>
    `, sur)
  },

];

/** Place d'un objet dans une case : décalage du centre (en unités de e) et échelle, selon le nombre d'objets. */
const DISPOSITIONS: Record<number, { dx: number; dy: number; s: number }[]> = {
  1: [{ dx: 0, dy: -0.1, s: 1 }],
  2: [{ dx: -0.62, dy: -0.1, s: 0.66 }, { dx: 0.62, dy: -0.1, s: 0.66 }],
  3: [{ dx: 0, dy: -0.68, s: 0.55 }, { dx: -0.7, dy: 0.2, s: 0.55 }, { dx: 0.7, dy: 0.2, s: 0.55 }],
  4: [{ dx: -0.62, dy: -0.68, s: 0.5 }, { dx: 0.62, dy: -0.68, s: 0.5 }, { dx: -0.62, dy: 0.2, s: 0.5 }, { dx: 0.62, dy: 0.2, s: 0.5 }]
};

/** Un terrain (et non une structure ou un objet) ? Même liste que le serveur (cartesStore.js, TERRAINS). */
export function estTerrain(id: string | null | undefined): boolean {
  return getTypeDecor(id)?.categorie === 'terrain';
}

/**
 * Dessine une case : un terrain (en dessous) et jusqu'à MAX_OBJETS_PAR_CASE structures/objets (par-dessus),
 * rangés côte à côte selon leur nombre (1 centré, 2 côte à côte, 3 en triangle, 4 en carré).
 * Les objets sont décalés vers le haut pour laisser la place au pion, en bas de la case.
 * Dès 2 objets, le trait « tremblé » est retiré (rendu allégé) : à cette taille il ne se voit plus.
 * Renvoie le SVG à afficher et le libellé (ex. « Prairie (Coffre, Tonneau) »).
 */
export function rendreCaseDecor(types: string[], cx: number, cy: number, e: number, q: number, r: number): { svg: string; label: string | null } {
  const decors = types.map(t => getTypeDecor(t)).filter((t): t is TypeDecor => !!t);
  const terrain = decors.find(t => t.categorie === 'terrain');
  const objets = decors.filter(t => t.categorie !== 'terrain').slice(0, MAX_OBJETS_PAR_CASE);
  if (!terrain && objets.length === 0) return { svg: '', label: null };

  let svg = terrain ? terrain.rendu(cx, cy, e, q, r) : '';
  const dispo = DISPOSITIONS[objets.length] ?? [];

  if (objets.length === 1) {
    // Un seul objet : rendu complet, avec son propre parchemin s'il n'y a pas de terrain.
    const d = dispo[0];
    svg += objets[0].rendu(cx + d.dx * e, cy + d.dy * e, e, q, r, !!terrain);
  } else if (objets.length > 1) {
    // Plusieurs objets : un seul parchemin pour la case, puis chaque objet en petit.
    if (!terrain) svg += papier(cx, cy, e, alea(q, r, 99));
    objets.forEach((o, i) => {
      const d = dispo[i];
      svg += o.rendu(cx + d.dx * e, cy + d.dy * e, e * d.s, q, r, true).replace(/ filter="url\(#aq-trait\)"/g, '');
    });
  }

  const nomTerrain = terrain ? (terrain.labelTerrain ?? terrain.label) : null;
  const nomsObjets = objets.map(o => o.label).join(', ');
  const label = nomTerrain
    ? (nomsObjets ? `${nomTerrain} (${nomsObjets})` : nomTerrain)
    : (nomsObjets || null);
  return { svg, label };
}

export function getTypeDecor(id: string | null | undefined): TypeDecor | undefined {
  if (!id) return undefined;
  return TYPES_DECOR.find(t => t.id === id);
}

export * from './decorsMurs';

/** Retourne le label terrain d'un décor, ou son label par défaut */
export function getLabelTerrain(id: string | null | undefined): string | null {
  if (!id) return null;
  const type = TYPES_DECOR.find(t => t.id === id);
  return type?.labelTerrain ?? type?.label ?? null;
}