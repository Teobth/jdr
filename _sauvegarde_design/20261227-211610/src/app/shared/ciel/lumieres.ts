/** Ambiance lumineuse d'une carte, réglée par le MJ (même liste que cartesStore.js). */
export type Ambiance = 'jour' | 'crepuscule' | 'nuit';

export const AMBIANCES: { id: Ambiance; label: string }[] = [
  { id: 'jour', label: 'Jour' },
  { id: 'crepuscule', label: 'Crépuscule' },
  { id: 'nuit', label: 'Nuit' }
];

export type TypeLumiere = 'feu' | 'cheminee' | 'lave' | 'village' | 'lanterne';

export interface SourceLumiere {
  cle: string;
  type: TypeLumiere;
  /** Position et portée, dans les unités du viewBox de la carte. */
  x: number;
  y: number;
  rayon: number;
}

/** Portée de chaque lumière, en rayons de case. */
const PORTEES: Record<TypeLumiere, number> = { feu: 2.6, cheminee: 2.2, lave: 1.6, village: 1.3, lanterne: 2.4 };

export function lumiere(type: TypeLumiere, x: number, y: number, tailleHex: number, cle: string): SourceLumiere {
  return { cle, type, x, y, rayon: PORTEES[type] * tailleHex };
}

/** Les décors qui éclairent. */
export function lumieresDesDecors(
  decors: { q: number; r: number; type: string }[],
  tailleHex: number,
  centre: (q: number, r: number) => { x: number; y: number }
): SourceLumiere[] {
  return decors
    .filter(d => d.type === 'feu' || d.type === 'cheminee' || d.type === 'lave' || d.type === 'village')
    .map(d => {
      const { x, y } = centre(d.q, d.r);
      return lumiere(d.type as TypeLumiere, x, y, tailleHex, `${d.type}:${d.q},${d.r}`);
    });
}

const n = (v: number): string => String(Math.round(v * 10) / 10);

const enveloppe = (l: number, h: number, contenu: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${n(l)}" height="${n(h)}" viewBox="0 0 ${n(l)} ${n(h)}" preserveAspectRatio="none">${contenu}</svg>`;

/** Masque de brume : les cases données, aux bords fondus. */
export function masqueBrume(largeur: number, hauteur: number, chemin: string, flou: number): string {
  if (!chemin) return '';
  return enveloppe(largeur, hauteur,
    `<filter id="f" filterUnits="userSpaceOnUse" x="0" y="0" width="${n(largeur)}" height="${n(hauteur)}"><feGaussianBlur stdDeviation="${flou}"/></filter>` +
    `<path d="${chemin}" fill="#fff" stroke="#fff" stroke-width="7" stroke-linejoin="round" filter="url(#f)"/>`);
}

/** Masque de l'inexploré : tout le plateau, jusqu'aux bords, sauf les cases connues. */
export function masqueInexplore(largeur: number, hauteur: number, connues: string): string {
  const large = `x="-40" y="-40" width="${n(largeur + 80)}" height="${n(hauteur + 80)}"`;
  return enveloppe(largeur, hauteur,
    `<filter id="f" filterUnits="userSpaceOnUse" ${large}><feGaussianBlur stdDeviation="8"/></filter>` +
    `<mask id="m" maskUnits="userSpaceOnUse" ${large}><g filter="url(#f)"><rect ${large} fill="#fff"/><path d="${connues}" fill="#000"/></g></mask>` +
    `<rect width="${n(largeur)}" height="${n(hauteur)}" fill="#fff" mask="url(#m)"/>`);
}

/** Masque d'obscurité : toute la carte, percée d'un halo autour de chaque lumière. */
export function masqueNuit(largeur: number, hauteur: number, sources: SourceLumiere[]): string {
  const rect = `x="0" y="0" width="${n(largeur)}" height="${n(hauteur)}"`;
  const trous = sources.map(s => `<circle cx="${n(s.x)}" cy="${n(s.y)}" r="${n(s.rayon)}" fill="url(#t)"/>`).join('');
  return enveloppe(largeur, hauteur,
    `<radialGradient id="t"><stop offset="0.1" stop-color="#000"/><stop offset="0.55" stop-color="#000" stop-opacity="0.75"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>` +
    `<mask id="m" maskUnits="userSpaceOnUse" ${rect}><rect ${rect} fill="#fff"/>${trous}</mask>` +
    `<rect ${rect} fill="#fff" mask="url(#m)"/>`);
}
