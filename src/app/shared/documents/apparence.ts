/** Sous quelle forme « physique » présenter un document, d'après son titre. */
export type Apparence = 'lettre' | 'coupure' | 'carnet' | 'plan' | 'photo' | 'feuillet';

const REGLES: [Apparence, RegExp][] = [
  ['photo', /\b(photo(graphie)?|portrait|cliche|daguerreotype)s?\b/],
  ['coupure', /\b(gazette|coupure|article|presse|quotidien|hebdo(madaire)?|chronique|affiche|avis)s?\b/],
  ['carnet', /\b(carnet|cahier|registre|notes?|memoires|journal)s?\b/],
  ['plan', /\b(plan|carte|schema|croquis|itineraire)s?\b/],
  ['lettre', /\b(lettre|billet|message|courrier|missive|mot|telegramme|invitation)s?\b/]
];

export function apparenceDocument(titre: string | null | undefined): Apparence {
  const texte = (titre ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return REGLES.find(([, motif]) => motif.test(texte))?.[0] ?? 'feuillet';
}
