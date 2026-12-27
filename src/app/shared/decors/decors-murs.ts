/* ══════════════════════════════════════════════════════════════════════
 *  BORDS DE CASE : murs, portes, fenêtres
 *  Posés sur le côté d'un hexagone (pas sur la case). À garder synchronisé avec
 *  TYPES_MUR de cartesStore.js et BORDS_FRANCHISSABLES de hexGeometry.js (serveur).
 *  decorsService.ts réexporte ce fichier : les imports existants ne changent pas.
 * ══════════════════════════════════════════════════════════════════════ */

/** « tableau » n'est plus proposé dans l'éditeur mais reste dessiné : d'anciennes cartes en contiennent. */
export type TypeMur = 'mur' | 'porte' | 'porte_fermee' | 'fenetre' | 'fenetre_ouverte' | 'tableau';

export interface DefinitionMur {
  id: TypeMur;
  label: string;
  couleur: string;
}

export const TYPES_MUR: DefinitionMur[] = [
  { id: 'mur', label: 'Mur', couleur: '#2e1f12' },
  { id: 'porte', label: 'Porte ouverte', couleur: '#8a6238' },
  { id: 'porte_fermee', label: 'Porte fermée', couleur: '#a8552b' },
  { id: 'fenetre', label: 'Fenêtre', couleur: '#9ec4d4' },
  { id: 'fenetre_ouverte', label: 'Fenêtre ouverte', couleur: '#d8c9a0' }
];

/** Un bord de ce type laisse-t-il passer les pions ? (comme hexGeometry.js côté serveur) */
export function estBordFranchissable(type: string | null | undefined): boolean {
  return type === 'porte' || type === 'fenetre_ouverte';
}

export interface SegmentMur {
  x1: number; y1: number;
  x2: number; y2: number;
  /** Sans type = mur simple (anciennes cartes). */
  type?: string | null;
}

export interface OptionsRenduMurs {
  /**
   * Carte en brouillard de guerre : les portes fermées sont dessinées plus grosses, avec un halo clair
   * et une teinte rouge-brun, pour rester lisibles sur le voile sombre des zones non visibles.
   */
  brouillard?: boolean;
}

/** Nombre arrondi à 0,1 : garde le SVG compact. */
const f = (n: number): string => String(Math.round(n * 10) / 10);

/** Dessine tous les bords d'une carte : les murs en un seul tracé, puis les portes et fenêtres par-dessus. */
export function rendreMurs(segments: SegmentMur[], options: OptionsRenduMurs = {}): string {
  const TRAIT = '#2e1f12';
  const brouillard = !!options.brouillard;
  let mur = '';
  let dessus = '';

  for (const s of segments) {
    const type = s.type || 'mur';
    const dx = s.x2 - s.x1;
    const dy = s.y2 - s.y1;
    const L = Math.hypot(dx, dy) || 1;
    const ux = dx / L;
    const uy = dy / L;
    // point à la distance t le long du bord, décalé de n perpendiculairement
    const P = (t: number, n = 0): string => `${f(s.x1 + ux * t - uy * n)} ${f(s.y1 + uy * t + ux * n)}`;
    const segment = (t1: number, t2: number): string => `M${P(t1)}L${P(t2)}`;

    if (type === 'porte') {
      // Ouverture dans le mur : deux bouts de mur, un battant ouvert à angle droit
      mur += segment(0, L * 0.16) + segment(L * 0.84, L);
      dessus += `<path d="M${P(L * 0.16)}L${P(L * 0.16, L * 0.42)}" stroke="#8a6238" stroke-width="3.2" stroke-linecap="round" fill="none"/>` +
        `<path d="M${P(L * 0.16)}Q${P(L * 0.55, L * 0.34)} ${P(L * 0.84)}" stroke="#8a6238" stroke-opacity="0.45" stroke-width="1" stroke-dasharray="3 3" fill="none"/>`;
    } else if (type === 'porte_fermee') {
      if (brouillard) {
        // Brouillard : halo clair, bois rougeâtre épais, planches et gros loquet → se repère de loin.
        const a = L * 0.1;
        const b = L * 0.9;
        mur += segment(0, a) + segment(b, L);
        dessus += `<path d="${segment(a, b)}" stroke="#f6e7b8" stroke-opacity="0.9" stroke-width="16" stroke-linecap="round" fill="none"/>` +
          `<path d="${segment(a, b)}" stroke="${TRAIT}" stroke-width="11" stroke-linecap="butt" fill="none"/>` +
          `<path d="${segment(a, b)}" stroke="#b5532a" stroke-width="7.5" stroke-linecap="butt" fill="none"/>` +
          `<path d="${segment(a, b)}" stroke="#e29a5f" stroke-opacity="0.8" stroke-width="1.4" stroke-dasharray="6 5" fill="none"/>` +
          `<path d="M${P(L * 0.5, -6.5)}L${P(L * 0.5, 6.5)}" stroke="${TRAIT}" stroke-width="1.6" fill="none"/>` +
          `<circle cx="${f(s.x1 + ux * L * 0.68)}" cy="${f(s.y1 + uy * L * 0.68)}" r="3.6" fill="#f0cf50" stroke="${TRAIT}" stroke-width="1"/>`;
      } else {
        mur += segment(0, L * 0.12) + segment(L * 0.88, L);
        dessus += `<path d="${segment(L * 0.12, L * 0.88)}" stroke="${TRAIT}" stroke-width="8" stroke-linecap="butt" fill="none"/>` +
          `<path d="${segment(L * 0.12, L * 0.88)}" stroke="#8a6238" stroke-width="5" stroke-linecap="butt" fill="none"/>` +
          `<circle cx="${f(s.x1 + ux * L * 0.68)}" cy="${f(s.y1 + uy * L * 0.68)}" r="2.3" fill="#d4af37" stroke="${TRAIT}" stroke-width="0.7"/>`;
      }
    } else if (type === 'fenetre') {
      mur += segment(0, L);
      dessus += `<path d="${segment(L * 0.18, L * 0.82)}" stroke="${TRAIT}" stroke-width="7" stroke-linecap="butt" fill="none"/>` +
        `<path d="${segment(L * 0.18, L * 0.82)}" stroke="#bfe0ea" stroke-width="4" stroke-linecap="butt" fill="none"/>` +
        `<path d="M${P(L * 0.5, -4)}L${P(L * 0.5, 4)}" stroke="${TRAIT}" stroke-width="1.4" fill="none"/>`;
    } else if (type === 'fenetre_ouverte') {
      // Baie ouverte : deux bouts de mur, un rebord, et les deux volets rabattus vers l'extérieur
      mur += segment(0, L * 0.18) + segment(L * 0.82, L);
      dessus += `<path d="${segment(L * 0.18, L * 0.82)}" stroke="#d8c9a0" stroke-width="2.4" stroke-dasharray="5 3" stroke-linecap="butt" fill="none"/>` +
        `<path d="M${P(L * 0.18)}L${P(L * 0.12, L * 0.3)}" stroke="#8a6238" stroke-width="3" stroke-linecap="round" fill="none"/>` +
        `<path d="M${P(L * 0.82)}L${P(L * 0.88, L * 0.3)}" stroke="#8a6238" stroke-width="3" stroke-linecap="round" fill="none"/>` +
        `<path d="M${P(L * 0.18, -3)}L${P(L * 0.18, 3)}M${P(L * 0.82, -3)}L${P(L * 0.82, 3)}" stroke="${TRAIT}" stroke-width="1.6" fill="none"/>`;
    } else if (type === 'tableau') {
      // Ancien type, conservé pour les cartes déjà dessinées.
      mur += segment(0, L);
      const a = L * 0.25;
      const b = L * 0.75;
      const cadre = `${P(a, -6)} ${P(b, -6)} ${P(b, 6)} ${P(a, 6)}`;
      const toile = `${P(a + 3, -3.4)} ${P(b - 3, -3.4)} ${P(b - 3, 3.4)} ${P(a + 3, 3.4)}`;
      dessus += `<polygon points="${cadre}" fill="#b8923a" stroke="${TRAIT}" stroke-width="1"/>` +
        `<polygon points="${toile}" fill="#6f8b86" stroke="${TRAIT}" stroke-opacity="0.6" stroke-width="0.6"/>`;
    } else {
      mur += segment(0, L);
    }
  }

  // Muraille de pierre : ombre portée, contour sombre, moellons clairs puis joints.
  const trace = (couleur: string, largeur: number, extra = ''): string =>
    `<path d="${mur}" fill="none" stroke="${couleur}" stroke-width="${largeur}" stroke-linecap="round" pointer-events="none"${extra}/>`;
  const muraille = mur
    ? trace('#000', 9, ' stroke-opacity="0.4" transform="translate(2 3)"') +
      trace('#1d150d', 8.5) +
      trace('#b9ad94', 5.5) +
      trace('#5d5341', 5.5, ' stroke-dasharray="1.2 6.3" stroke-opacity="0.85"') +
      trace('#e6dcc4', 1.2, ' stroke-opacity="0.6" transform="translate(-0.8 -1)"')
    : '';
  return muraille + dessus;
}
