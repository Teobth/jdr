/**
 * MODE DÉMO — faux serveur WebSocket qui tourne DANS LE NAVIGATEUR.
 *
 * Pourquoi : la vitrine (Netlify) n'a pas de serveur Node. Ce fichier remplace `window.WebSocket`
 * par une implémentation locale qui rejoue la logique de `server.js` / `commandRouter.js`
 * avec des données fictives en mémoire. Les services Angular (`webSocket(WS_BASE_URL)`) ne
 * voient aucune différence : mêmes messages INITIAL_STATE / UPDATE_*, mêmes commandes.
 *
 * Les modifications vivent en mémoire : tout est réinitialisé au rechargement de la page.
 * Activé par constante.ts (voir MODE_DEMO).
 *
 * ⚠ Ne doit importer AUCUN autre fichier de l'appli (constante.ts l'importe : cycle sinon).
 */

/* ───────────────────────── Images générées (SVG, aucun fichier à héberger) ───────────────────────── */

const uri = (svg: string): string => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

function portrait(initiales: string, couleur: string): string {
  return uri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">` +
    `<defs><radialGradient id="g" cx="50%" cy="30%" r="80%"><stop offset="0" stop-color="${couleur}"/><stop offset="1" stop-color="#0d0d10"/></radialGradient></defs>` +
    `<rect width="300" height="300" fill="url(#g)"/>` +
    `<circle cx="150" cy="105" r="48" fill="#0d0d10" opacity="0.4"/>` +
    `<path d="M45 300c0-70 48-110 105-110s105 40 105 110z" fill="#0d0d10" opacity="0.4"/>` +
    `<text x="150" y="262" font-family="Georgia, serif" font-size="46" fill="#e8d9b0" text-anchor="middle" letter-spacing="4">${initiales}</text>` +
    `</svg>`
  );
}

function papier(titre: string, lignes: string[]): string {
  const texte = lignes
    .map((l, i) => `<text x="40" y="${130 + i * 30}" font-family="Georgia, serif" font-size="17" fill="#3b2f1c">${l}</text>`)
    .join('');
  return uri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="540" viewBox="0 0 420 540">` +
    `<defs><linearGradient id="p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eadfbd"/><stop offset="1" stop-color="#cdbb8c"/></linearGradient></defs>` +
    `<rect width="420" height="540" fill="url(#p)"/>` +
    `<rect x="14" y="14" width="392" height="512" fill="none" stroke="#8a7447" stroke-width="2" stroke-dasharray="6 4"/>` +
    `<text x="210" y="76" font-family="Georgia, serif" font-size="25" font-weight="bold" fill="#2a1f10" text-anchor="middle">${titre}</text>` +
    `<line x1="60" y1="92" x2="360" y2="92" stroke="#8a7447" stroke-width="1.5"/>` +
    texte +
    `</svg>`
  );
}

function scene(titre: string, c1: string, c2: string): string {
  return uri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="420" viewBox="0 0 900 420">` +
    `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>` +
    `<rect width="900" height="420" fill="url(#s)"/>` +
    `<circle cx="720" cy="95" r="46" fill="#f1e6c0" opacity="0.9"/>` +
    `<path d="M0 330 L120 250 L200 300 L330 200 L450 290 L560 230 L690 310 L800 250 L900 320 L900 420 L0 420Z" fill="#0b0d12" opacity="0.85"/>` +
    `<rect x="380" y="215" width="60" height="110" fill="#05060a"/><polygon points="370,215 410,160 450,215" fill="#05060a"/>` +
    `<rect x="402" y="240" width="14" height="22" fill="#d9b650" opacity="0.8"/>` +
    `<text x="450" y="385" font-family="Georgia, serif" font-size="34" fill="#e8d9b0" text-anchor="middle" letter-spacing="3">${titre}</text>` +
    `</svg>`
  );
}

/* ───────────────────────── Règles (L'Appel de Cthulhu 7e) — mêmes que le vrai serveur ───────────────────────── */

const CARACS = ['FOR', 'CON', 'DEX', 'APP', 'POU', 'TAI', 'INT', 'EDU'];
const PLAFOND_COMPETENCE = 75;

const clamp = (v: any, min: number, max: number): number => Math.max(min, Math.min(max, Math.round(Number(v) || 0)));
const txt = (v: any, max = 2000): string => String(v ?? '').slice(0, max);

function calculerDerives(c: any) {
  const pvMax = Math.floor((c.CON + c.TAI) / 10);
  const pmMax = Math.floor(c.POU / 5);

  let mvt = 8;
  if (c.DEX < c.TAI && c.FOR < c.TAI) mvt = 7;
  else if (c.DEX > c.TAI && c.FOR > c.TAI) mvt = 9;

  const somme = c.FOR + c.TAI;
  let impact: string, carrure: number;
  if (somme <= 64)       { impact = '-2';   carrure = -2; }
  else if (somme <= 84)  { impact = '-1';   carrure = -1; }
  else if (somme <= 124) { impact = '0';    carrure = 0;  }
  else if (somme <= 164) { impact = '+1D4'; carrure = 1;  }
  else                   { impact = '+1D6'; carrure = 2;  }

  return { pvMax, pmMax, san: c.POU, mvt, impact, carrure };
}

/** Sous-ensemble de compétences utilisé pour les fiches de démonstration. */
const BASES_DEMO: { nom: string; base: number }[] = [
  { nom: 'Baratin', base: 5 }, { nom: 'Bibliothèque', base: 20 }, { nom: 'Charme', base: 15 },
  { nom: 'Combat à distance (armes de poing)', base: 20 }, { nom: 'Combat rapproché (corps à corps)', base: 25 },
  { nom: 'Conduite', base: 20 }, { nom: 'Discrétion', base: 20 }, { nom: 'Droit', base: 5 },
  { nom: 'Écouter', base: 20 }, { nom: 'Esquive', base: 0 }, { nom: 'Histoire', base: 5 },
  { nom: 'Intimidation', base: 15 }, { nom: 'Langue maternelle', base: 0 }, { nom: 'Médecine', base: 1 },
  { nom: 'Mythe de Cthulhu', base: 0 }, { nom: 'Occultisme', base: 5 }, { nom: 'Persuasion', base: 10 },
  { nom: 'Premiers soins', base: 30 }, { nom: 'Psychologie', base: 10 }, { nom: 'Sciences', base: 1 },
  { nom: 'Trouver Objet Caché', base: 25 }
];

function competencesDemo(valeurs: Record<string, number>, c: any) {
  return BASES_DEMO.map(b => {
    let base = b.base;
    if (b.nom === 'Esquive') base = Math.floor(c.DEX / 2);
    if (b.nom === 'Langue maternelle') base = c.EDU;
    return { nom: b.nom, base, valeur: Math.max(base, valeurs[b.nom] ?? base) };
  });
}

function ficheDemo(o: any): any {
  const d = calculerDerives(o.c);
  const competences = competencesDemo(o.valeurs, o.c);
  return {
    residence: o.residence, lieuNaissance: o.lieuNaissance, sexe: o.sexe,
    caracteristiques: { ...o.c, MVT: d.mvt },
    pv: o.pv ?? d.pvMax, pvMax: d.pvMax, blessureGrave: false,
    pm: o.pm ?? d.pmMax, pmMax: d.pmMax,
    santeMentale: o.san ?? d.san, santeMentaleMax: 99, santeMentaleInitiale: d.san,
    folieTemporaire: false, foliePersistante: false,
    chance: o.chance,
    impact: d.impact, carrure: d.carrure,
    esquive: competences.find(x => x.nom === 'Esquive')?.valeur ?? Math.floor(o.c.DEX / 2),
    competences,
    armes: o.armes ?? [],
    equipement: o.equipement,
    richesse: { depensesCourantes: o.richesse[0], especes: o.richesse[1], capital: o.richesse[2] },
    profil: {
      description: o.profil.description, ideologieCroyances: o.profil.ideologieCroyances,
      personnesImportantes: o.profil.personnesImportantes, lieuxSignificatifs: o.profil.lieuxSignificatifs,
      biensPrecieux: o.profil.biensPrecieux, traits: o.profil.traits,
      sequellesCicatrices: o.profil.sequellesCicatrices ?? '', phobiesManies: o.profil.phobiesManies ?? '',
      ouvragesOccultes: '', rencontresEntites: ''
    }
  };
}

/* ───────────────────────── Données fictives ───────────────────────── */

function creerEtat(): any {
  const elise = ficheDemo({
    residence: 'Ravenmoor', lieuNaissance: 'Rouen', sexe: 'Femme',
    c: { FOR: 50, CON: 60, DEX: 65, APP: 70, POU: 65, TAI: 55, INT: 80, EDU: 75 },
    chance: 60,
    valeurs: { 'Baratin': 55, 'Bibliothèque': 60, 'Charme': 45, 'Écouter': 55, 'Histoire': 40, 'Persuasion': 50, 'Psychologie': 55, 'Trouver Objet Caché': 55, 'Discrétion': 40 },
    equipement: ['Carnet de notes', 'Appareil photo à soufflet', 'Lampe de poche', 'Laissez-passer de presse'],
    richesse: ['Aisée', '35 $', '1 200 $'],
    profil: {
      description: 'Trentenaire sûre d\'elle, toujours un crayon dans les cheveux.',
      traits: 'Tenace, curieuse, parfois imprudente.',
      ideologieCroyances: 'La vérité finit toujours par sortir.',
      personnesImportantes: 'Son rédacteur en chef, M. Aubry.',
      lieuxSignificatifs: 'La salle des archives du journal.',
      biensPrecieux: 'La plume de son père.'
    }
  });

  const victor = ficheDemo({
    residence: 'Ravenmoor', lieuNaissance: 'Lyon', sexe: 'Homme',
    c: { FOR: 55, CON: 55, DEX: 50, APP: 45, POU: 60, TAI: 70, INT: 75, EDU: 85 },
    chance: 45, pv: 8, pm: 9, san: 48,
    valeurs: { 'Médecine': 70, 'Premiers soins': 65, 'Psychologie': 50, 'Sciences': 45, 'Bibliothèque': 40, 'Écouter': 40, 'Persuasion': 35, 'Occultisme': 15 },
    armes: [{ nom: 'Revolver .32', ordinaire: '20', majeur: '10', extreme: '4', degats: '1D8', portee: '15 m', cadence: '1', capacite: '6', panne: '100' }],
    equipement: ['Trousse de médecin', 'Revolver .32', 'Montre à gousset', 'Flasque de cognac'],
    richesse: ['Moyenne', '20 $', '900 $'],
    profil: {
      description: 'Quarante ans, barbe poivre et sel, regard fatigué.',
      traits: 'Rationnel, dévoué, hanté par ce qu\'il a vu.',
      ideologieCroyances: 'La science explique tout… presque.',
      personnesImportantes: 'Sa sœur Clémence.',
      lieuxSignificatifs: 'Le dispensaire du village.',
      biensPrecieux: 'Un microscope hérité de son maître.',
      phobiesManies: 'Se lave les mains compulsivement.'
    }
  });

  const personnages: any[] = [
    { nom: 'Élise Marchand', age: 29, profession: 'Journaliste', rencontre: true, mort: false, portraitUrl: portrait('EM', '#6b3f4a'), secrets: [], fiche: elise },
    { nom: 'Victor Delmas', age: 41, profession: 'Médecin de campagne', rencontre: true, mort: false, portraitUrl: portrait('VD', '#3f5a6b'), secrets: [], fiche: victor },
    // Pas de fiche : à la connexion, le joueur est invité à créer son personnage.
    { nom: 'Margaux Rivière', age: 0, profession: '', rencontre: true, mort: false, portraitUrl: portrait('MR', '#4d6b3f'), secrets: [] },
    {
      nom: 'Abbé Sorel', age: 63, profession: 'Curé de Ravenmoor', rencontre: true, mort: false, portraitUrl: portrait('AS', '#5b4a6b'),
      secrets: [
        { cle: 'Le registre', valeur: 'Il a arraché trois pages du registre des baptêmes.', debloque: true },
        { cle: 'La crypte', valeur: 'Il possède la clé de la crypte sous le presbytère.', debloque: false }
      ]
    },
    {
      nom: 'Inspecteur Lenoir', age: 52, profession: 'Police locale', rencontre: true, mort: true, portraitUrl: portrait('IL', '#6b5a3f'),
      secrets: [{ cle: 'Dernier rapport', valeur: 'Il suivait quelqu\'un du village la nuit de sa mort.', debloque: true }]
    },
    {
      nom: 'Capitaine Roux', age: 58, profession: 'Marin retraité', rencontre: false, mort: false, portraitUrl: portrait('CR', '#3f6b63'),
      secrets: [{ cle: 'Le phare', valeur: 'Il a vu une lumière dans le phare abandonné.', debloque: false }]
    }
  ];

  const documents: any[] = [
    {
      id: 1, titre: 'Lettre anonyme', accessible: true,
      contenu: 'Quittez Ravenmoor avant la prochaine nouvelle lune. Ce qui dort sous l\'église ne dort plus.',
      imageUrl: papier('Lettre anonyme', ['Quittez Ravenmoor', 'avant la prochaine', 'nouvelle lune.', '', 'Ce qui dort sous l\'église', 'ne dort plus.'])
    },
    {
      id: 2, titre: 'Journal du docteur', accessible: true,
      contenu: 'Troisième nuit sans sommeil. Les patients parlent tous du même rêve : une porte noire au fond de l\'eau.',
      imageUrl: papier('Journal du docteur', ['3e nuit sans sommeil.', 'Les patients rêvent', 'tous de la même chose :', 'une porte noire', 'au fond de l\'eau.'])
    },
    {
      id: 3, titre: 'Plan du presbytère', accessible: false,
      contenu: 'Un plan à l\'encre sépia. Une pièce n\'apparaît sur aucun relevé officiel, sous la sacristie.',
      imageUrl: papier('Plan du presbytère', ['Nef · Sacristie · Cloître', '', '  ?  Pièce non répertoriée', '     sous la sacristie', '', 'Escalier : cave nord'])
    },
    {
      id: 4, titre: 'Coupure de presse', accessible: false,
      contenu: 'Disparition de trois pêcheurs au large de Ravenmoor. La marine ne retrouve aucune épave.',
      imageUrl: papier('Gazette de Ravenmoor', ['Trois pêcheurs', 'disparus en mer.', '', 'Aucune épave', 'retrouvée.'])
    }
  ];

  const affiches: any[] = [
    {
      id: 1, nom: 'Ravenmoor', imageUrl: scene('RAVENMOOR', '#2b3a55', '#0d1018'),
      description: [
        { balise: 'h1', contenu: 'Ravenmoor, 1926' },
        { balise: 'p', contenu: 'Un village côtier battu par les vents, où les pêcheurs ne parlent plus des disparitions.' },
        { balise: 'p', contenu: 'Vous arrivez par la dernière diligence. La brume avale déjà les toits.' }
      ]
    },
    {
      id: 2, nom: 'Le presbytère', imageUrl: scene('LE PRESBYTÈRE', '#4a3b2a', '#120d08'),
      description: [
        { balise: 'h1', contenu: 'Le presbytère' },
        { balise: 'p', contenu: 'Une bâtisse froide accolée à l\'église. Une odeur de cire et d\'algues flotte dans le couloir.' }
      ]
    },
    {
      id: 3, nom: 'Le phare abandonné', imageUrl: scene('LE PHARE', '#233b3a', '#070d0d'),
      description: [
        { balise: 'h1', contenu: 'Le phare abandonné' },
        { balise: 'p', contenu: 'Personne n\'y est monté depuis dix ans. Pourtant, une lumière y brille certaines nuits.' }
      ]
    }
  ];

  const scenario: any[] = [
    { id: 1, chapter: 'Acte I — L\'arrivée', title: 'Arrivée au village', summary: 'Premier contact avec les habitants.', description: 'Les investigateurs arrivent à Ravenmoor et découvrent un village méfiant.', status: 'COMPLÉTÉ', personnagesLies: ['Élise Marchand', 'Victor Delmas'], documentsLies: [] },
    { id: 2, chapter: 'Acte I — L\'arrivée', title: 'La lettre anonyme', summary: 'Un message les avertit de partir.', description: 'Quelqu\'un a glissé une lettre sous la porte de l\'auberge. Qui savait qu\'ils viendraient ?', status: 'COMPLÉTÉ', personnagesLies: ['Élise Marchand'], documentsLies: [1] },
    { id: 3, chapter: 'Acte I — L\'arrivée', title: 'Rencontre avec l\'abbé', summary: 'Un curé évasif.', description: 'L\'abbé Sorel refuse de parler des pages manquantes du registre.', status: 'EN COURS', personnagesLies: ['Abbé Sorel'], documentsLies: [] },
    { id: 4, chapter: 'Acte II — Sous l\'église', title: 'Le presbytère', summary: 'Fouiller sans se faire voir.', description: 'Le plan révèle une pièce inconnue sous la sacristie.', status: 'BLOQUÉ', personnagesLies: ['Abbé Sorel'], documentsLies: [3] },
    { id: 5, chapter: 'Acte II — Sous l\'église', title: 'Les disparus', summary: 'Enquêter sur les pêcheurs.', description: 'Trois pêcheurs ont disparu. Le capitaine Roux a peut-être vu quelque chose.', status: 'BLOQUÉ', personnagesLies: ['Capitaine Roux'], documentsLies: [4] },
    { id: 6, chapter: 'Acte III — La lumière', title: 'Le phare', summary: 'Monter au phare de nuit.', description: 'Une lumière y brille. Y aller, c\'est risquer sa santé mentale.', status: 'BLOQUÉ', personnagesLies: [], documentsLies: [] }
  ];

  const decors: any[] = [
    { q: 0, r: 0, type: 'route' }, { q: 1, r: 0, type: 'route' }, { q: -1, r: 0, type: 'route' },
    { q: 0, r: -1, type: 'foret' }, { q: 1, r: -1, type: 'foret' }, { q: -2, r: 2, type: 'foret' },
    { q: -1, r: 1, type: 'herbe' }, { q: 0, r: 1, type: 'herbe' },
    { q: 2, r: -1, type: 'eau' }, { q: 2, r: -2, type: 'eau' },
    { q: -2, r: 1, type: 'roche' }, { q: 0, r: 2, type: 'coffre' }, { q: -1, r: -1, type: 'loupe' },
    // Une case avec plusieurs objets (démonstration)
    { q: -1, r: 1, type: 'coffre' }, { q: -1, r: 1, type: 'tonneau' }, { q: -1, r: 1, type: 'feu' }
  ];

  const cartes: any[] = [
    {
      id: 1, nom: 'Le village', rayon: 3, active: true,
      pions: [
        { nomPersonnage: 'Élise Marchand', q: 0, r: 1 },
        { nomPersonnage: 'Victor Delmas', q: -1, r: 0 },
        { nomPersonnage: 'Margaux Rivière', q: 1, r: 0 }
      ],
      decors,
      murs: [{ q: 1, r: 0, cote: 0 }, { q: 1, r: -1, cote: 4, type: 'porte' }, { q: -1, r: 0, cote: 3, type: 'fenetre' }, { q: 0, r: 1, cote: 5, type: 'tableau' }]
    },
    { id: 2, nom: 'La crypte', rayon: 2, active: false, pions: [], decors: [], murs: [] }
  ];

  return {
    personnages, documents, scenario, affiches, cartes,
    actes: [] as number[],
    niveauDeperissement: 1,
    displayId: 1,
    liens: [
      { id: 1, sourceType: 'document', sourceId: 1, cibleType: 'personnage', cibleId: 'Abbé Sorel', note: 'Même encre que le registre ?' },
      { id: 2, sourceType: 'document', sourceId: 4, cibleType: 'personnage', cibleId: 'Capitaine Roux', note: 'Il connaît les pêcheurs disparus.' }
    ],
    positions: {} as Record<string, { x: number; y: number }>,
    liensJoueurs: [{ id: 1, sourceType: 'personnage', sourceId: 'Abbé Sorel', cibleType: 'document', cibleId: 1, note: 'Suspect n°1' }],
    positionsJoueurs: {} as Record<string, { x: number; y: number }>,
    sons: [] as any[],
    sonActifId: null as number | null,
    joueurs: [
      { pin: '0000', role: 'mj' },
      { pin: '1111', role: 'joueur', nomPersonnage: 'Élise Marchand' },
      { pin: '2222', role: 'joueur', nomPersonnage: 'Victor Delmas' },
      { pin: '3333', role: 'joueur', nomPersonnage: 'Margaux Rivière' }
    ]
  };
}

let etat: any = creerEtat();

/** Équivalent de AuthStore.getNomsJoueurs : personnages choisissables sur l'écran de connexion (jamais les codes). */
function nomsJoueurs(): string[] {
  const noms = etat.joueurs
    .filter((j: any) => j.role === 'joueur' && j.nomPersonnage)
    .map((j: any) => j.nomPersonnage);
  const debloques = etat.personnages.filter((p: any) => p.jouable === true).map((p: any) => p.nom);
  const bloques = new Set(etat.personnages.filter((p: any) => p.jouable === false).map((p: any) => p.nom));
  return [...new Set<string>([...noms, ...debloques])].filter(nom => !bloques.has(nom));
}

/* ───────────────────────── Géométrie hexagonale (copie de hexGeometry.js) ───────────────────────── */

const DIRECTIONS = [{ q: 1, r: 0 }, { q: -1, r: 0 }, { q: 0, r: 1 }, { q: 0, r: -1 }, { q: 1, r: -1 }, { q: -1, r: 1 }];
const OPPOSES = [1, 0, 3, 2, 5, 4];
const voisins = (q: number, r: number) => DIRECTIONS.map(d => ({ q: q + d.q, r: r + d.r }));
const dansLaGrille = (q: number, r: number, rayon: number) => {
  const s = -q - r;
  return Math.abs(q) <= rayon && Math.abs(r) <= rayon && Math.abs(s) <= rayon;
};
function murEntre(carte: any, q1: number, r1: number, q2: number, r2: number): boolean {
  const murs: any[] = (carte.murs || []).filter((m: any) => (m.type || 'mur') !== 'porte');
  const dir = voisins(q1, r1).findIndex(v => v.q === q2 && v.r === r2);
  if (dir === -1) return false;
  return murs.some(m => m.q === q1 && m.r === r1 && m.cote === dir) ||
         murs.some(m => m.q === q2 && m.r === r2 && m.cote === OPPOSES[dir]);
}

/* ───────────────────────── "WebSocket" local ───────────────────────── */

const sockets = new Set<FauxWebSocket>();

function diffuser(type: string, payload: any): void {
  sockets.forEach(s => s.recevoir({ type, payload }));
}

function etatInitial(): any {
  return {
    personnages: etat.personnages, documents: etat.documents, scenario: etat.scenario,
    affiches: etat.affiches, cartes: etat.cartes, actesActifs: etat.actes, displayId: etat.displayId,
    liens: etat.liens, positions: etat.positions, liensJoueurs: etat.liensJoueurs,
    positionsJoueurs: etat.positionsJoueurs, sons: etat.sons, sonActifId: etat.sonActifId,
    niveauDeperissement: etat.niveauDeperissement,
    nomsJoueurs: nomsJoueurs(),
    // Démo : une seule histoire disponible (le sélecteur de l'écran admin est donc figé).
    histoire: { id: 1, nom: 'Ravenmoor (démo)', histoires: [{ id: 1, nom: 'Ravenmoor (démo)', existe: true }] }
  };
}

const nextId = (liste: any[]): number => (liste.length > 0 ? Math.max(...liste.map(x => x.id)) + 1 : 1);

/** Équivalent de liensStore.js (utilisé pour le board MJ et le board joueurs). */
function gererLiens(cle: 'liens' | 'liensJoueurs', evenement: string) {
  const sauver = () => diffuser(evenement, etat[cle]);
  return {
    creer(c: any) {
      if (!c || !c.sourceType || c.sourceId === undefined || !c.cibleType || c.cibleId === undefined) return;
      if (c.sourceType === c.cibleType && String(c.sourceId) === String(c.cibleId)) return;
      const existe = etat[cle].some((l: any) =>
        (l.sourceType === c.sourceType && String(l.sourceId) === String(c.sourceId) && l.cibleType === c.cibleType && String(l.cibleId) === String(c.cibleId)) ||
        (l.sourceType === c.cibleType && String(l.sourceId) === String(c.cibleId) && l.cibleType === c.sourceType && String(l.cibleId) === String(c.sourceId)));
      if (existe) return;
      etat[cle].push({ id: nextId(etat[cle]), sourceType: c.sourceType, sourceId: c.sourceId, cibleType: c.cibleType, cibleId: c.cibleId, note: c.note || '' });
      sauver();
    },
    note(id: number, note: string) {
      const l = etat[cle].find((x: any) => x.id === id);
      if (!l) return;
      l.note = note || '';
      sauver();
    },
    supprimer(id: number) {
      const avant = etat[cle].length;
      etat[cle] = etat[cle].filter((l: any) => l.id !== id);
      if (etat[cle].length !== avant) sauver();
    },
    supprimerDe(type: string, id: any) {
      const avant = etat[cle].length;
      etat[cle] = etat[cle].filter((l: any) =>
        !((l.sourceType === type && String(l.sourceId) === String(id)) || (l.cibleType === type && String(l.cibleId) === String(id))));
      if (etat[cle].length !== avant) sauver();
    }
  };
}

const liensMJ = gererLiens('liens', 'UPDATE_LIENS');
const liensJoueurs = gererLiens('liensJoueurs', 'UPDATE_LIENS_JOUEURS');

function majPosition(cle: 'positions' | 'positionsJoueurs', evenement: string, type: string, id: any, x: any, y: any): void {
  if (!type || id === undefined || typeof x !== 'number' || typeof y !== 'number') return;
  etat[cle][`${type}:${id}`] = { x, y };
  diffuser(evenement, etat[cle]);
}

function supprimerPosition(cle: 'positions' | 'positionsJoueurs', evenement: string, type: string, id: any): void {
  const k = `${type}:${id}`;
  if (etat[cle][k] !== undefined) {
    delete etat[cle][k];
    diffuser(evenement, etat[cle]);
  }
}

/** Équivalent de PersonnagesStore.creerFicheJoueur (le serveur recalcule tout, y compris en démo). */
function creerFicheJoueur(personnageNom: string, saisie: any): void {
  const personnage = etat.personnages.find((p: any) => p.nom === personnageNom);
  if (!personnage || (personnage.fiche && personnage.fiche.pvMax)) return;
  if (!saisie || typeof saisie !== 'object' || !saisie.caracteristiques) return;

  const c: any = {};
  for (const k of CARACS) c[k] = clamp(saisie.caracteristiques[k], 15, 90);
  const d = calculerDerives(c);

  const budget = c.EDU * 4 + c.INT * 2;
  let depense = 0;
  const competences = (Array.isArray(saisie.competences) ? saisie.competences : []).slice(0, 100)
    .map((x: any) => {
      const nom = txt(x && x.nom, 80).trim();
      let base = clamp(x && x.base, 0, 100);
      if (nom === 'Esquive') base = Math.floor(c.DEX / 2);
      if (nom === 'Langue maternelle') base = c.EDU;
      let valeur = Math.max(base, Math.min(PLAFOND_COMPETENCE, clamp(x && x.valeur, 0, 100)));
      if (nom === 'Mythe de Cthulhu') { base = 0; valeur = 0; }
      depense += valeur - base;
      return { nom, base, valeur };
    })
    .filter((x: any) => x.nom);
  if (depense > budget) return;

  const p = saisie.profil || {};
  personnage.fiche = {
    residence: txt(saisie.residence, 200),
    lieuNaissance: txt(saisie.lieuNaissance, 200), sexe: txt(saisie.sexe, 50),
    caracteristiques: { ...c, MVT: d.mvt },
    pv: d.pvMax, pvMax: d.pvMax, blessureGrave: false,
    pm: d.pmMax, pmMax: d.pmMax,
    santeMentale: d.san, santeMentaleMax: 99, santeMentaleInitiale: d.san,
    folieTemporaire: false, foliePersistante: false,
    chance: clamp(saisie.chance, 15, 90),
    impact: d.impact, carrure: d.carrure,
    esquive: competences.find((x: any) => x.nom === 'Esquive')?.valeur ?? Math.floor(c.DEX / 2),
    competences, armes: [],
    equipement: (Array.isArray(saisie.equipement) ? saisie.equipement : []).slice(0, 100).map((e: any) => txt(e, 200).trim()).filter((e: string) => e.length > 0),
    richesse: { depensesCourantes: '', especes: '', capital: '' },
    profil: {
      description: txt(p.description), ideologieCroyances: txt(p.ideologieCroyances),
      personnesImportantes: txt(p.personnesImportantes), lieuxSignificatifs: txt(p.lieuxSignificatifs),
      biensPrecieux: txt(p.biensPrecieux), traits: txt(p.traits), sequellesCicatrices: '',
      phobiesManies: txt(p.phobiesManies), ouvragesOccultes: '', rencontresEntites: ''
    }
  };
  const age = clamp(saisie.age, 0, 120);
  if (age > 0) personnage.age = age;
  const profession = txt(saisie.profession, 200).trim();
  if (profession) personnage.profession = profession;
  diffuser('UPDATE_PERSONNAGES', etat.personnages);
}

const ficheDe = (nom: string) => etat.personnages.find((p: any) => p.nom === nom)?.fiche;

/** Équivalent de CartesStore.synchroniserPions : seuls les personnages-joueurs sont des pions « joueurs ». */
function enPnj(pion: any): void {
  const f = ficheDe(pion.nomPersonnage);
  const pvMax = f?.pvMax || 10;
  Object.assign(pion, { pnj: true, pv: f?.pv ?? pvMax, pvMax, dex: f?.caracteristiques?.DEX || 50, visible: true });
}

function synchroniserPions(): void {
  const joueurs = new Set(nomsJoueurs());
  for (const c of etat.cartes) {
    for (const pion of c.pions) {
      if (joueurs.has(pion.nomPersonnage) === !pion.pnj) continue;
      if (!pion.pnj) enPnj(pion);
      else for (const cle of ['pnj', 'pv', 'pvMax', 'dex', 'visible']) delete pion[cle];
    }
  }
  diffuser('UPDATE_CARTES', etat.cartes);
}

const majPersonnages = () => diffuser('UPDATE_PERSONNAGES', etat.personnages);
const majDocuments = () => diffuser('UPDATE_DOCUMENTS', etat.documents);
const majScenario = () => diffuser('UPDATE_SCENARIO', etat.scenario);
const majCartes = () => diffuser('UPDATE_CARTES', etat.cartes);
const majSons = () => diffuser('UPDATE_SONS', etat.sons);

const carte = (id: number): any => etat.cartes.find((c: any) => c.id === id);

/** Terrains (couche du dessous d'une case) — même liste que cartesStore.js. */
const TERRAINS_DEMO = new Set(['herbe', 'foret', 'eau', 'marais', 'montagne', 'route', 'sable', 'roche', 'neige', 'lave', 'village', 'parquet', 'carrelage']);

const TYPES_MUR_DEMO = new Set(['mur', 'porte', 'porte_fermee', 'fenetre', 'tableau']);

/** Table de routage — équivalent de commandRouter.js. */
const HANDLERS: Record<string, (d: any, ws: FauxWebSocket) => void> = {
  // --- Scénario ---
  UPDATE_STATUS_COMMAND: d => { const e = etat.scenario.find((s: any) => s.id === d.stepId); if (e) { e.status = d.newStatus; majScenario(); } },
  MJ_CREER_ETAPE_COMMAND: d => {
    if (!d.title || !d.chapter) return;
    etat.scenario.push({
      id: nextId(etat.scenario), chapter: d.chapter, title: d.title, summary: d.summary || '', description: d.description || '',
      status: d.status || 'BLOQUÉ',
      personnagesLies: Array.isArray(d.personnagesLies) ? d.personnagesLies : [],
      documentsLies: Array.isArray(d.documentsLies) ? d.documentsLies : []
    });
    majScenario();
  },
  MJ_MODIFIER_ETAPE_COMMAND: d => {
    const e = etat.scenario.find((s: any) => s.id === d.stepId);
    if (!e) return;
    for (const k of ['title', 'chapter', 'summary', 'description', 'status']) if (d[k] !== undefined) e[k] = d[k];
    if (Array.isArray(d.personnagesLies)) e.personnagesLies = d.personnagesLies;
    if (Array.isArray(d.documentsLies)) e.documentsLies = d.documentsLies;
    majScenario();
  },
  MJ_SUPPRIMER_ETAPE_COMMAND: d => { etat.scenario = etat.scenario.filter((s: any) => s.id !== d.stepId); majScenario(); },

  // --- Personnages ---
  TOGGLE_RENCONTRE_COMMAND: d => { const p = etat.personnages.find((x: any) => x.nom === d.personnageNom); if (p) { p.rencontre = !p.rencontre; majPersonnages(); } },
  TOGGLE_MORT_COMMAND: d => { const p = etat.personnages.find((x: any) => x.nom === d.personnageNom); if (p) { p.mort = !p.mort; majPersonnages(); } },
  TOGGLE_SECRET_COMMAND: d => {
    const p = etat.personnages.find((x: any) => x.nom === d.personnageNom);
    const s = p?.secrets?.find((x: any) => x.cle === d.secretCle);
    if (s) { s.debloque = !s.debloque; majPersonnages(); }
  },
  UPDATE_FICHE_COMMAND: d => { const p = etat.personnages.find((x: any) => x.nom === d.personnageNom); if (p && d.fiche) { p.fiche = d.fiche; majPersonnages(); } },
  JOUEUR_CREER_FICHE_COMMAND: d => creerFicheJoueur(d.personnageNom, d.fiche),
  MJ_CREER_PERSONNAGE_COMMAND: d => {
    const nom = (d.nom || '').trim();
    if (!nom || etat.personnages.some((p: any) => p.nom.toLowerCase() === nom.toLowerCase())) return;
    etat.personnages.push({
      nom, age: d.age ?? 0, profession: d.profession || '', rencontre: false, mort: false, portraitUrl: d.portraitUrl || '',
      secrets: (Array.isArray(d.secrets) ? d.secrets : []).filter((s: any) => s && s.cle && s.cle.trim())
        .map((s: any) => ({ cle: s.cle.trim(), valeur: s.valeur || '', debloque: !!s.debloque }))
    });
    majPersonnages();
  },
  MJ_MODIFIER_PROFESSION_COMMAND: d => { const p = etat.personnages.find((x: any) => x.nom === d.nom); if (p) { p.profession = txt(d.profession, 200).trim(); majPersonnages(); } },
  MJ_MODIFIER_PORTRAIT_COMMAND: d => { const p = etat.personnages.find((x: any) => x.nom === d.nom); if (p) { p.portraitUrl = d.portraitUrl || ''; majPersonnages(); } },
  MJ_MODIFIER_SECRETS_COMMAND: d => {
    const p = etat.personnages.find((x: any) => x.nom === d.nom);
    if (!p || !Array.isArray(d.secrets)) return;
    p.secrets = d.secrets.filter((s: any) => s && s.cle && s.cle.trim()).map((s: any) => ({ cle: s.cle.trim(), valeur: s.valeur || '', debloque: !!s.debloque }));
    majPersonnages();
  },
  MJ_SUPPRIMER_PERSONNAGE_COMMAND: d => {
    etat.personnages = etat.personnages.filter((p: any) => p.nom !== d.nom);
    majPersonnages();
    liensMJ.supprimerDe('personnage', d.nom); supprimerPosition('positions', 'UPDATE_POSITIONS', 'personnage', d.nom);
    liensJoueurs.supprimerDe('personnage', d.nom); supprimerPosition('positionsJoueurs', 'UPDATE_POSITIONS_JOUEURS', 'personnage', d.nom);
  },
  JOUEUR_MODIFIER_STATS_COMMAND: d => {
    const p = etat.personnages.find((x: any) => x.nom === d.personnageNom);
    if (!p || !p.fiche) return;
    p.fiche.pv = d.pv; p.fiche.pm = d.pm; p.fiche.santeMentale = d.santeMentale;
    majPersonnages();
  },

  JOUEUR_AJOUTER_OBJET_COMMAND: d => {
    const f = ficheDe(d.nomPersonnage);
    const objet = txt(d.objet, 200).trim();
    if (!f || !objet) return;
    f.equipement = [...(f.equipement || []), objet].slice(0, 100);
    majPersonnages();
  },
  JOUEUR_RETIRER_OBJET_COMMAND: d => {
    const f = ficheDe(d.nomPersonnage);
    const i = f?.equipement?.[d.index] === d.objet ? d.index : f?.equipement?.indexOf(d.objet) ?? -1;
    if (i < 0) return;
    f.equipement.splice(i, 1);
    majPersonnages();
  },

  MJ_BASCULER_JOUABLE_COMMAND: d => {
    const p = etat.personnages.find((x: any) => x.nom === d.nom);
    if (!p) return;
    const nouveau = !nomsJoueurs().includes(d.nom);
    const deBase = etat.joueurs.some((j: any) => j.role === 'joueur' && j.nomPersonnage === d.nom);
    if (nouveau === deBase) delete p.jouable; else p.jouable = nouveau;
    majPersonnages();
    diffuser('UPDATE_NOMS_JOUEURS', nomsJoueurs());
    synchroniserPions();
  },

  // --- Documents ---
  TOGGLE_ACCES_COMMAND: d => { const x = etat.documents.find((doc: any) => doc.titre === d.documentTitre); if (x) { x.accessible = !x.accessible; majDocuments(); } },
  MJ_CREER_DOCUMENT_COMMAND: d => {
    if (!d.titre || !d.titre.trim()) return;
    etat.documents.push({ id: nextId(etat.documents), titre: d.titre.trim(), contenu: d.contenu || '', accessible: false, imageUrl: d.imageUrl || '' });
    majDocuments();
  },
  MJ_MODIFIER_IMAGE_DOCUMENT_COMMAND: d => { const x = etat.documents.find((doc: any) => doc.id === d.id); if (x) { x.imageUrl = d.imageUrl || ''; majDocuments(); } },
  MJ_MODIFIER_DOCUMENT_COMMAND: d => {
    const x = etat.documents.find((doc: any) => doc.id === d.id);
    if (!x) return;
    if (d.titre !== undefined && d.titre.trim()) x.titre = d.titre.trim();
    if (d.contenu !== undefined) x.contenu = d.contenu;
    if (d.imageUrl !== undefined) x.imageUrl = d.imageUrl;
    majDocuments();
  },
  MJ_SUPPRIMER_DOCUMENT_COMMAND: d => {
    etat.documents = etat.documents.filter((doc: any) => doc.id !== d.id);
    majDocuments();
    liensMJ.supprimerDe('document', d.id); supprimerPosition('positions', 'UPDATE_POSITIONS', 'document', d.id);
    liensJoueurs.supprimerDe('document', d.id); supprimerPosition('positionsJoueurs', 'UPDATE_POSITIONS_JOUEURS', 'document', d.id);
  },

  // --- Liens / positions (board MJ puis board joueurs) ---
  MJ_CREER_LIEN_COMMAND: d => liensMJ.creer(d),
  MJ_MODIFIER_NOTE_LIEN_COMMAND: d => liensMJ.note(d.lienId, d.note),
  MJ_SUPPRIMER_LIEN_COMMAND: d => liensMJ.supprimer(d.lienId),
  JOUEUR_CREER_LIEN_COMMAND: d => liensJoueurs.creer(d),
  JOUEUR_MODIFIER_NOTE_LIEN_COMMAND: d => liensJoueurs.note(d.lienId, d.note),
  JOUEUR_SUPPRIMER_LIEN_COMMAND: d => liensJoueurs.supprimer(d.lienId),
  MJ_DEPLACER_CARTE_BOARD_COMMAND: d => majPosition('positions', 'UPDATE_POSITIONS', d.entiteType, d.entiteId, d.x, d.y),
  JOUEUR_DEPLACER_CARTE_BOARD_COMMAND: d => majPosition('positionsJoueurs', 'UPDATE_POSITIONS_JOUEURS', d.entiteType, d.entiteId, d.x, d.y),

  // --- Actes (non utilisé par l'interface) ---
  TOGGLE_ACTE_ACTIF_COMMAND: d => {
    if (typeof d.acte !== 'number') return;
    const i = etat.actes.indexOf(d.acte);
    if (i !== -1) etat.actes.splice(i, 1); else etat.actes.push(d.acte);
    diffuser('UPDATE_ACTES', etat.actes);
  },

  // --- Atmosphère ---
  MJ_REGLER_ATMOSPHERE_COMMAND: d => {
    if (![1, 2, 3, 4].includes(d.niveau)) return;
    etat.niveauDeperissement = d.niveau;
    diffuser('UPDATE_ATMOSPHERE', { niveau: d.niveau });
  },

  // --- Lieu / affiche ---
  UPDATE_DISPLAY_ID_COMMAND: d => { if (typeof d.displayId !== 'number') return; etat.displayId = d.displayId; diffuser('UPDATE_DISPLAY_ID', { displayId: etat.displayId }); },
  MJ_CREER_LIEU_COMMAND: d => {
    if (!d.nom || !d.nom.trim()) return;
    etat.affiches.push({
      id: nextId(etat.affiches), nom: d.nom.trim(), imageUrl: d.imageUrl || '',
      description: Array.isArray(d.description) && d.description.length > 0 ? d.description : [{ balise: 'h1', contenu: d.nom.trim() }]
    });
    diffuser('UPDATE_AFFICHES', etat.affiches);
  },

  // --- Authentification (réponse uniquement à l'émetteur) ---
  DEMANDER_ETAT_COMMAND: (_d, ws) => { ws.recevoir({ type: 'ETAT_ACTUEL', payload: etatInitial() }); },
  LOGIN_COMMAND: (d, ws) => {
    const entree = etat.joueurs.find((j: any) => String(j.pin) === String(d.pin));
    if (!entree) { ws.recevoir({ type: 'LOGIN_FAILED', payload: { message: 'PIN invalide' } }); return; }
    ws.recevoir({ type: 'LOGIN_SUCCESS', payload: { nomPersonnage: entree.nomPersonnage || null, role: entree.role, pin: d.pin } });
  },
  // Connexion d'un joueur par choix de son personnage dans la liste (sans code) : jamais le rôle MJ.
  LOGIN_PERSONNAGE_COMMAND: (d, ws) => {
    if (!nomsJoueurs().includes(d.nomPersonnage)) { ws.recevoir({ type: 'LOGIN_FAILED', payload: { message: 'Personnage inconnu' } }); return; }
    ws.recevoir({ type: 'LOGIN_SUCCESS', payload: { nomPersonnage: d.nomPersonnage, role: 'joueur' } });
  },

  // --- Cartes (joueur) ---
  DEPLACER_PION_COMMAND: d => {
    const c = etat.cartes.find((x: any) => x.active);
    const pion = c?.pions.find((p: any) => p.nomPersonnage === d.nomPersonnage);
    if (!c || !pion) return;
    if (!dansLaGrille(d.q, d.r, c.rayon)) return;
    if (!voisins(pion.q, pion.r).some(v => v.q === d.q && v.r === d.r)) return;
    if (murEntre(c, pion.q, pion.r, d.q, d.r)) return;
    if (c.pions.some((p: any) => p.q === d.q && p.r === d.r)) return;
    pion.q = d.q; pion.r = d.r;
    majCartes();
  },

  // --- Cartes (MJ) ---
  MJ_DEPLACER_PION_COMMAND: d => {
    const c = carte(d.carteId);
    const pion = c?.pions.find((p: any) => p.nomPersonnage === d.nomPersonnage);
    if (!c || !pion || !dansLaGrille(d.q, d.r, c.rayon)) return;
    if (c.pions.some((p: any) => p.q === d.q && p.r === d.r && p.nomPersonnage !== d.nomPersonnage)) return;
    pion.q = d.q; pion.r = d.r;
    majCartes();
  },
  MJ_AJOUTER_PION_COMMAND: d => {
    const c = carte(d.carteId);
    const q = d.q ?? 0, r = d.r ?? 0;
    if (!c || c.pions.some((p: any) => p.nomPersonnage === d.nomPersonnage) || c.pions.some((p: any) => p.q === q && p.r === r)) return;
    const pion = { nomPersonnage: d.nomPersonnage, q, r };
    if (!nomsJoueurs().includes(d.nomPersonnage)) enPnj(pion);
    c.pions.push(pion);
    majCartes();
  },
  MJ_RETIRER_PION_COMMAND: d => { const c = carte(d.carteId); if (!c) return; c.pions = c.pions.filter((p: any) => p.nomPersonnage !== d.nomPersonnage); majCartes(); },
  MJ_CREER_CARTE_COMMAND: d => { etat.cartes.push({ id: nextId(etat.cartes), nom: d.nom, rayon: d.rayon, active: false, pions: [], decors: [], murs: [] }); majCartes(); },
  MJ_ACTIVER_CARTE_COMMAND: d => { etat.cartes.forEach((c: any) => { c.active = c.id === d.carteId; }); majCartes(); },
  MJ_REGLER_AMBIANCE_COMMAND: d => { const c = carte(d.carteId); if (!c) return; c.ambiance = d.ambiance; majCartes(); },
  MJ_REGLER_LANTERNE_COMMAND: d => {
    const c = carte(d.carteId);
    if (!c) return;
    for (const p of c.pions) if (!p.pnj && (!d.nomPersonnage || p.nomPersonnage === d.nomPersonnage)) p.lanterneEteinte = !d.allumee;
    majCartes();
  },
  MJ_SUPPRIMER_CARTE_COMMAND: d => { etat.cartes = etat.cartes.filter((c: any) => c.id !== d.carteId); majCartes(); },
  // Même logique que cartesStore.js : un terrain par case (remplacé) + jusqu'à 4 objets (un de chaque type).
  MJ_PEINDRE_DECOR_COMMAND: d => {
    const c = carte(d.carteId);
    if (!c || !dansLaGrille(d.q, d.r, c.rayon)) return;
    c.decors = c.decors || [];
    const surCase = (x: any) => x.q === d.q && x.r === d.r;
    if (!d.decorType) {
      c.decors = c.decors.filter((x: any) => !surCase(x));
    } else if (TERRAINS_DEMO.has(d.decorType)) {
      const ancien = c.decors.find((x: any) => surCase(x) && TERRAINS_DEMO.has(x.type));
      if (ancien) ancien.type = d.decorType; else c.decors.push({ q: d.q, r: d.r, type: d.decorType });
    } else {
      const objets = c.decors.filter((x: any) => surCase(x) && !TERRAINS_DEMO.has(x.type));
      if (objets.some((x: any) => x.type === d.decorType) || objets.length >= 4) return;
      c.decors.push({ q: d.q, r: d.r, type: d.decorType });
    }
    majCartes();
  },
  MJ_RETIRER_DECOR_COMMAND: d => {
    const c = carte(d.carteId);
    if (!c || !c.decors || !d.decorType) return;
    const i = c.decors.findIndex((x: any) => x.q === d.q && x.r === d.r && x.type === d.decorType);
    if (i === -1) return;
    c.decors.splice(i, 1);
    majCartes();
  },
  MJ_TOGGLE_MUR_COMMAND: d => {
    const c = carte(d.carteId);
    if (!c || !dansLaGrille(d.q, d.r, c.rayon)) return;
    c.murs = c.murs || [];
    const i = c.murs.findIndex((m: any) => m.q === d.q && m.r === d.r && m.cote === d.cote);
    if (i !== -1) c.murs.splice(i, 1); else c.murs.push({ q: d.q, r: d.r, cote: d.cote });
    majCartes();
  },

  // Bords typés (mur, porte, porte_fermee, fenetre, tableau) : même logique que cartesStore.js.
  MJ_POSER_MUR_COMMAND: d => {
    const c = carte(d.carteId);
    const type = d.murType || 'mur';
    if (!c || !TYPES_MUR_DEMO.has(type) || !(d.cote >= 0 && d.cote <= 5) || !dansLaGrille(d.q, d.r, c.rayon)) return;
    c.murs = c.murs || [];
    const memeBord = (m: any) =>
      (m.q === d.q && m.r === d.r && m.cote === d.cote) ||
      (m.q === d.q + DIRECTIONS[d.cote].q && m.r === d.r + DIRECTIONS[d.cote].r && m.cote === OPPOSES[d.cote]);
    if (c.murs.some((m: any) => memeBord(m) && (m.type || 'mur') === type)) return;
    c.murs = c.murs.filter((m: any) => !memeBord(m));
    c.murs.push({ q: d.q, r: d.r, cote: d.cote, type });
    majCartes();
  },
  MJ_RETIRER_MUR_COMMAND: d => {
    const c = carte(d.carteId);
    if (!c || !c.murs || !(d.cote >= 0 && d.cote <= 5)) return;
    const avant = c.murs.length;
    c.murs = c.murs.filter((m: any) => !(
      (m.q === d.q && m.r === d.r && m.cote === d.cote) ||
      (m.q === d.q + DIRECTIONS[d.cote].q && m.r === d.r + DIRECTIONS[d.cote].r && m.cote === OPPOSES[d.cote])));
    if (c.murs.length !== avant) majCartes();
  },

  // --- Sons (pas de fichiers audio dans la démo) ---
  MJ_JOUER_SON_COMMAND: d => {
    if (etat.sonActifId === d.id) etat.sonActifId = null;
    else if (etat.sons.some((s: any) => s.id === d.id)) etat.sonActifId = d.id;
    else return;
    diffuser('UPDATE_SON_ACTIF', { sonActifId: etat.sonActifId });
  },
  MJ_ARRETER_SON_COMMAND: () => { etat.sonActifId = null; diffuser('UPDATE_SON_ACTIF', { sonActifId: null }); },
  MJ_CREER_SON_COMMAND: d => {
    if (!d?.nom?.trim() || !d?.fichier?.trim()) return;
    etat.sons.push({ id: nextId(etat.sons), nom: d.nom.trim(), categorie: d.categorie?.trim() || 'Divers', fichier: d.fichier.trim(), volume: typeof d.volume === 'number' ? Math.min(1, Math.max(0, d.volume)) : 0.7 });
    majSons();
  },
  MJ_MODIFIER_SON_COMMAND: d => {
    const s = etat.sons.find((x: any) => x.id === d.id);
    if (!s) return;
    if (d.nom !== undefined) s.nom = d.nom.trim();
    if (d.categorie !== undefined) s.categorie = d.categorie.trim();
    if (d.fichier !== undefined) s.fichier = d.fichier.trim();
    if (typeof d.volume === 'number') s.volume = Math.min(1, Math.max(0, d.volume));
    majSons();
  },
  MJ_SUPPRIMER_SON_COMMAND: d => {
    etat.sons = etat.sons.filter((s: any) => s.id !== d.id);
    if (etat.sonActifId === d.id) { etat.sonActifId = null; diffuser('UPDATE_SON_ACTIF', { sonActifId: null }); }
    majSons();
  }
};

function traiter(ws: FauxWebSocket, brut: any): void {
  let data: any;
  try { data = JSON.parse(typeof brut === 'string' ? brut : String(brut)); } catch { return; }
  const handler = HANDLERS[data?.type];
  if (!handler) return;
  try { handler(data, ws); } catch (e) { console.error(`[démo] Erreur sur ${data.type}:`, e); }
}

/** Implémentation minimale de l'API WebSocket du navigateur, branchée sur le faux serveur. */
class FauxWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;

  readonly url: string;
  readonly protocol = '';
  readonly extensions = '';
  bufferedAmount = 0;
  binaryType: string = 'blob';
  readyState = 0;

  onopen: ((e: any) => void) | null = null;
  onmessage: ((e: any) => void) | null = null;
  onerror: ((e: any) => void) | null = null;
  onclose: ((e: any) => void) | null = null;

  constructor(url: string, _protocols?: string | string[]) {
    this.url = url;
    // Asynchrone, comme une vraie connexion : rxjs a le temps d'attacher ses callbacks.
    setTimeout(() => {
      if (this.readyState !== 0) return;
      this.readyState = 1;
      sockets.add(this);
      this.onopen?.({ type: 'open', target: this });
      this.recevoir({ type: 'INITIAL_STATE', payload: etatInitial() });
    }, 0);
  }

  send(data: any): void {
    if (this.readyState !== 1) return;
    // Petit délai : le traitement (et donc la diffusion) n'a jamais lieu dans le clic lui-même.
    setTimeout(() => traiter(this, data), 0);
  }

  close(code?: number, reason?: string): void {
    if (this.readyState >= 2) return;
    this.readyState = 3;
    sockets.delete(this);
    setTimeout(() => this.onclose?.({ type: 'close', code: code ?? 1000, reason: reason ?? '', wasClean: true, target: this }), 0);
  }

  /** Reçoit un message "du serveur" (copie JSON, comme sur le réseau). */
  recevoir(msg: any): void {
    const data = JSON.stringify(msg);
    setTimeout(() => this.onmessage?.({ type: 'message', data, target: this }), 0);
  }

  addEventListener(): void { /* non utilisé par rxjs */ }
  removeEventListener(): void { /* non utilisé par rxjs */ }
}

/** Remplace window.WebSocket. À appeler AVANT la création de tout service (voir constante.ts). */
export function installerFauxServeur(): void {
  if (typeof window === 'undefined') return;
  (window as any).WebSocket = FauxWebSocket;
  console.info('%c[Mode démo] Serveur simulé dans le navigateur — données fictives, remises à zéro au rechargement.', 'color:#d4af37');
}