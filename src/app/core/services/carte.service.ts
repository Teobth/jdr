import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, PLATFORM_ID } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Connexion, connexionPartagee } from '../websocket/socket-partage';
import { toSignal } from '@angular/core/rxjs-interop';
import { estBordFranchissable } from '../../shared/decors/decors.service';

export interface Pion {
  nomPersonnage: string;
  q: number;
  r: number;
  /** Pion de PNJ / monstre posé par le MJ. */
  pnj?: boolean;
  /** Points de vie : envoyés au MJ seulement. */
  pv?: number;
  pvMax?: number;
  dex?: number;
  /** false : caché aux joueurs. */
  visible?: boolean;
  /** true : le MJ a éteint la lanterne de ce personnage-joueur. */
  lanterneEteinte?: boolean;
}

export interface Decor {
  q: number;
  r: number;
  type: string;
}

export interface Mur {
  q: number;
  r: number;
  /** Côté de l'hexagone (0 à 5), dans le même ordre que DIRECTIONS. */
  cote: number;
  /** Type de bord : 'mur' (défaut), 'porte', 'porte_fermee', 'fenetre', 'fenetre_ouverte' (ancien : 'tableau'). */
  type?: string;
}

export interface Brouillard {
  actif: boolean;
  rayonVision: number;
  /** Cases déjà découvertes (mémoire), au format « q,r ». */
  revelees?: string[];
  /** Cases visibles en ce moment (calculées par le serveur), au format « q,r ». */
  visibles?: string[];
}

export interface CombattantOrdre {
  nom: string;
  initiative?: number;
  pnj: boolean;
}

export interface Combat {
  actif: boolean;
  round: number;
  /** MJ : indice dans `ordre`. Joueur : voir `courant`. */
  tour?: number;
  /** Joueur : nom du combattant dont c'est le tour. */
  courant?: string | null;
  ordre: CombattantOrdre[];
}

export interface Carte {
  id: number;
  nom: string;
  rayon: number;
  active: boolean;
  pions: Pion[];
  decors?: Decor[];
  murs?: Mur[];
  combat?: Combat;
  brouillard?: Brouillard;
  /** Éclairage choisi par le MJ (jour par défaut). */
  ambiance?: 'jour' | 'crepuscule' | 'nuit';
}

/** Les 6 directions axiales d'une grille hexagonale (flat-top). */
const DIRECTIONS: { q: number; r: number }[] = [
  { q: 1, r: 0 },
  { q: -1, r: 0 },
  { q: 0, r: 1 },
  { q: 0, r: -1 },
  { q: 1, r: -1 },
  { q: -1, r: 1 }
];

export interface ChampsPnj {
  nom: string;
  q?: number;
  r?: number;
  pv?: number;
  pvMax?: number;
  dex?: number;
  visible?: boolean;
}

@Injectable({ providedIn: 'root' })
export class CarteService {
  private platformId = inject(PLATFORM_ID);
  private socket$: Connexion | null = null;

  private cartesSubject = new BehaviorSubject<Carte[]>([]);
  cartes$ = this.cartesSubject.asObservable();

  readonly cartesSignal = toSignal(this.cartes$, { initialValue: [] as Carte[] });

  /** La carte visible des joueurs (la seule marquée "active"). */
  readonly carteActive = computed(() => {
    return this.cartesSignal().find(c => c.active) ?? null;
  });

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.socket$ = connexionPartagee();
      this.socket$.subscribe({
        next: (message) => {
          let nouvellesCartes: Carte[] | undefined;

          if (message.type === 'INITIAL_STATE') {
            nouvellesCartes = message.payload?.cartes;
          } else if (message.type === 'UPDATE_CARTES') {
            nouvellesCartes = message.payload;
          } else if (message.type === 'UPDATE_CARTE') {
            // Une seule carte a changé (pion, décor, mur) : on la remplace, les autres gardent
            // la même référence, donc rien n'est recalculé pour elles.
            const maj: Carte | undefined = message.payload;
            if (maj) {
              const actuelles = this.cartesSubject.value;
              nouvellesCartes = actuelles.some(c => c.id === maj.id)
                ? actuelles.map(c => (c.id === maj.id ? maj : c))
                : [...actuelles, maj];
            }
          }

          if (nouvellesCartes) {
            this.cartesSubject.next(nouvellesCartes);
          }
        },
        error: (err) => console.error('Erreur WebSocket (Carte):', err),
      });
    }
  }

  /** Renvoie les 6 cases voisines (axiales) d'une case donnée. */
  getVoisins(q: number, r: number): { q: number; r: number }[] {
    return DIRECTIONS.map(d => ({ q: q + d.q, r: r + d.r }));
  }

  /** Vérifie si deux cases sont adjacentes. */
  sontAdjacentes(q1: number, r1: number, q2: number, r2: number): boolean {
    return this.getVoisins(q1, r1).some(v => v.q === q2 && v.r === r2);
  }

  /** Indice du côté opposé (paires 0-1, 2-3, 4-5), cohérent avec DIRECTIONS. */
  private readonly OPPOSES = [1, 0, 3, 2, 5, 4];

  /** Renvoie l'indice de direction (0-5) de (q1,r1) vers son voisin (q2,r2), ou -1. */
  getDirectionVers(q1: number, r1: number, q2: number, r2: number): number {
    return this.getVoisins(q1, r1).findIndex(v => v.q === q2 && v.r === r2);
  }

  /**
   * Vérifie si un mur bloque le passage entre deux cases adjacentes, qu'il ait
   * été posé du côté de l'une ou de l'autre case (mur "miroir"). Logique
   * identique à celle du serveur, pour anticiper visuellement le blocage.
   */
  existeMurEntre(carte: Carte, q1: number, r1: number, q2: number, r2: number): boolean {
    // Une porte ouverte ou une fenêtre ouverte ne bloque pas le passage.
    const murs = (carte.murs ?? []).filter(m => !estBordFranchissable(m.type));
    const direction = this.getDirectionVers(q1, r1, q2, r2);
    if (direction === -1) return false;

    const directionOpposee = this.OPPOSES[direction];
    const murCoteA = murs.some(m => m.q === q1 && m.r === r1 && m.cote === direction);
    const murCoteB = murs.some(m => m.q === q2 && m.r === r2 && m.cote === directionOpposee);

    return murCoteA || murCoteB;
  }

  /** Vérifie si une case (q, r) est libre sur une carte donnée. */
  caseLibre(carte: Carte, q: number, r: number): boolean {
    return !carte.pions.some(p => p.q === q && p.r === r);
  }

  /** Vérifie qu'une case est dans les limites de la grille hexagonale de rayon donné. */
  estDansLaGrille(q: number, r: number, rayon: number): boolean {
    const s = -q - r;
    return Math.abs(q) <= rayon && Math.abs(r) <= rayon && Math.abs(s) <= rayon;
  }

  /**
   * Convertit des coordonnées axiales (q, r) en position pixel (x, y)
   * pour un hexagone "flat-top" (côtés plats en haut/bas), relative au centre (0,0).
   */
  axialVersPixel(q: number, r: number, tailleHex: number): { x: number; y: number } {
    const x = tailleHex * (3 / 2 * q);
    const y = tailleHex * (Math.sqrt(3) / 2 * q + Math.sqrt(3) * r);
    return { x, y };
  }

  /**
   * Calcule la taille totale du SVG et le décalage (offset) à appliquer à
   * axialVersPixel pour que toute la grille hexagonale de rayon donné soit
   * visible et centrée dans le viewBox, quelle que soit la taille de hexagone.
   */
  getDimensionsViewBox(rayon: number, tailleHex: number): { largeur: number; hauteur: number; offsetX: number; offsetY: number } {
    if (rayon <= 0) {
      const marge = tailleHex * 1.5;
      return { largeur: marge * 2, hauteur: marge * 2, offsetX: marge, offsetY: marge };
    }

    // Les coins les plus extrêmes d'une grille hexagonale flat-top de rayon R
    // sont atteints aux 6 sommets du grand hexagone : (R,0), (R,-R), (0,-R),
    // (-R,0), (-R,R), (0,R). On calcule leur position pixel pour englober
    // précisément la grille, puis on ajoute la moitié d'un hexagone de marge
    // pour que les bords des cases extrêmes ne soient pas coupés.
    const sommets = [
      { q: rayon, r: 0 }, { q: rayon, r: -rayon }, { q: 0, r: -rayon },
      { q: -rayon, r: 0 }, { q: -rayon, r: rayon }, { q: 0, r: rayon }
    ];

    const positions = sommets.map(s => this.axialVersPixel(s.q, s.r, tailleHex));
    const xs = positions.map(p => p.x);
    const ys = positions.map(p => p.y);

    const marge = tailleHex; // marge de sécurité (rayon du cercle circonscrit d'un hex)
    const minX = Math.min(...xs) - marge;
    const maxX = Math.max(...xs) + marge;
    const minY = Math.min(...ys) - marge;
    const maxY = Math.max(...ys) + marge;

    return {
      largeur: maxX - minX,
      hauteur: maxY - minY,
      offsetX: -minX,
      offsetY: -minY
    };
  }

  /** Génère les 6 points du contour d'un hexagone flat-top centré sur (cx, cy). */
  pointsHexagone(cx: number, cy: number, tailleHex: number): string {
    const points: string[] = [];
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 180) * (60 * i);
      const x = cx + tailleHex * Math.cos(angle);
      const y = cy + tailleHex * Math.sin(angle);
      points.push(`${x.toFixed(2)},${y.toFixed(2)}`);
    }
    return points.join(' ');
  }

  /** Calcule un sommet (parmi les 6) du contour d'un hexagone flat-top centré sur (cx, cy). */
  private sommetHexagone(cx: number, cy: number, tailleHex: number, indice: number): { x: number; y: number } {
    const angle = (Math.PI / 180) * (60 * indice);
    return { x: cx + tailleHex * Math.cos(angle), y: cy + tailleHex * Math.sin(angle) };
  }

  /**
   * Pour chaque direction (0 à 5, dans l'ordre de DIRECTIONS), indique la paire
   * de sommets (indices 0-5 de pointsHexagone) qui forme le côté correspondant.
   */
  private readonly SOMMETS_PAR_COTE: [number, number][] = [
    [0, 1], // direction 0 : (q+1, r)
    [3, 4], // direction 1 : (q-1, r)
    [1, 2], // direction 2 : (q, r+1)
    [4, 5], // direction 3 : (q, r-1)
    [5, 0], // direction 4 : (q+1, r-1)
    [2, 3], // direction 5 : (q-1, r+1)
  ];

  /**
   * Calcule les deux points (x1,y1)-(x2,y2) du segment représentant le côté
   * `cote` (0-5) de l'hexagone situé en (cx, cy) [déjà en pixels, offset inclus].
   */
  segmentCote(cx: number, cy: number, tailleHex: number, cote: number): { x1: number; y1: number; x2: number; y2: number } {
    const [iA, iB] = this.SOMMETS_PAR_COTE[cote];
    const a = this.sommetHexagone(cx, cy, tailleHex, iA);
    const b = this.sommetHexagone(cx, cy, tailleHex, iB);
    return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
  }

  /** Renvoie les 6 côtés (index 0-5) avec leur segment, pour affichage des poignées de pose de mur. */
  tousLesCotes(cx: number, cy: number, tailleHex: number): { cote: number; x1: number; y1: number; x2: number; y2: number; xMid: number; yMid: number }[] {
    return [0, 1, 2, 3, 4, 5].map(cote => {
      const seg = this.segmentCote(cx, cy, tailleHex, cote);
      return { cote, ...seg, xMid: (seg.x1 + seg.x2) / 2, yMid: (seg.y1 + seg.y2) / 2 };
    });
  }

  /**
   * Position et taille d'un pion dans sa case (x, y = centre de la case en pixels).
   * Sans objet sur la case : gros pion centré. Avec des objets : petit pion posé en bas de la case,
   * pour ne pas les cacher.
   */
  placerPion(x: number, y: number, tailleHex: number, caseAvecObjets: boolean): { cx: number; cy: number; r: number; police: number } {
    if (!caseAvecObjets) {
      return { cx: x, cy: y, r: tailleHex * 0.45, police: Math.max(9, Math.round(tailleHex * 0.3)) };
    }
    return { cx: x, cy: y + tailleHex * 0.55, r: tailleHex * 0.27, police: Math.max(7, Math.round(tailleHex * 0.2)) };
  }

  /** Génère toutes les cases (q, r) d'une grille hexagonale de rayon donné. */
  genererCasesGrille(rayon: number): { q: number; r: number }[] {
    const cases: { q: number; r: number }[] = [];
    for (let q = -rayon; q <= rayon; q++) {
      const rMin = Math.max(-rayon, -q - rayon);
      const rMax = Math.min(rayon, -q + rayon);
      for (let r = rMin; r <= rMax; r++) {
        cases.push({ q, r });
      }
    }
    return cases;
  }

  // --- Combat (lecture) ---

  /** Nom du combattant dont c'est le tour, ou null hors combat. Fonctionne pour le MJ et pour les joueurs. */
  combattantCourant(carte: Carte | null | undefined): string | null {
    const c = carte?.combat;
    if (!c?.actif) return null;
    if (c.courant !== undefined) return c.courant;
    return c.ordre?.[c.tour ?? 0]?.nom ?? null;
  }

  /** true si un joueur peut déplacer son pion maintenant (pas de combat, ou c'est son tour). */
  estMonTour(carte: Carte | null | undefined, nomPersonnage: string | null): boolean {
    if (!carte || !nomPersonnage) return false;
    if (!carte.combat?.actif) return true;
    return this.combattantCourant(carte) === nomPersonnage;
  }

  // --- Actions Joueur ---

  /** Déplace son propre pion vers une case adjacente (le serveur revalide tout, y compris le tour). */
  deplacerMonPion(nomPersonnage: string, q: number, r: number): void {
    this.envoyer({ type: 'DEPLACER_PION_COMMAND', nomPersonnage, q, r });
  }

  // --- Actions MJ ---

  mjDeplacerPion(carteId: number, nomPersonnage: string, q: number, r: number): void {
    this.envoyer({ type: 'MJ_DEPLACER_PION_COMMAND', carteId, nomPersonnage, q, r });
  }

  mjAjouterPion(carteId: number, nomPersonnage: string, q = 0, r = 0): void {
    this.envoyer({ type: 'MJ_AJOUTER_PION_COMMAND', carteId, nomPersonnage, q, r });
  }

  mjRetirerPion(carteId: number, nomPersonnage: string): void {
    this.envoyer({ type: 'MJ_RETIRER_PION_COMMAND', carteId, nomPersonnage });
  }

  mjCreerCarte(nom: string, rayon: number): void {
    this.envoyer({ type: 'MJ_CREER_CARTE_COMMAND', nom, rayon });
  }

  mjActiverCarte(carteId: number): void {
    this.envoyer({ type: 'MJ_ACTIVER_CARTE_COMMAND', carteId });
  }

  mjSupprimerCarte(carteId: number): void {
    this.envoyer({ type: 'MJ_SUPPRIMER_CARTE_COMMAND', carteId });
  }

  /**
   * Ajoute un décor sur une case. Un terrain remplace l'ancien terrain, un objet s'ajoute aux autres
   * (4 au maximum). Avec decorType null, la case est entièrement vidée.
   */
  mjPeindreDecor(carteId: number, q: number, r: number, decorType: string | null): void {
    this.envoyer({ type: 'MJ_PEINDRE_DECOR_COMMAND', carteId, q, r, decorType });
  }

  /** Retire un seul décor (terrain ou objet) d'une case, sans toucher aux autres. */
  mjRetirerDecor(carteId: number, q: number, r: number, decorType: string): void {
    this.envoyer({ type: 'MJ_RETIRER_DECOR_COMMAND', carteId, q, r, decorType });
  }

  /** Bascule la présence d'un mur sur un côté donné (0-5) d'une case. */
  mjToggleMur(carteId: number, q: number, r: number, cote: number): void {
    this.envoyer({ type: 'MJ_TOGGLE_MUR_COMMAND', carteId, q, r, cote });
  }

  /** Pose (ou remplace) un bord typé sur un côté : mur, porte, porte_fermee, fenetre, fenetre_ouverte. */
  mjPoserMur(carteId: number, q: number, r: number, cote: number, murType: string): void {
    this.envoyer({ type: 'MJ_POSER_MUR_COMMAND', carteId, q, r, cote, murType });
  }

  /** Retire le bord posé sur un côté (quelle que soit la case voisine qui le porte). */
  mjRetirerMur(carteId: number, q: number, r: number, cote: number): void {
    this.envoyer({ type: 'MJ_RETIRER_MUR_COMMAND', carteId, q, r, cote });
  }

  // --- PNJ ---

  mjAjouterPnj(carteId: number, champs: ChampsPnj): void {
    this.envoyer({ type: 'MJ_AJOUTER_PNJ_COMMAND', carteId, ...champs });
  }

  /** `nom` désigne le PNJ ; les autres champs (pv, pvMax, dex, visible) sont ceux à changer. */
  mjModifierPnj(carteId: number, nom: string, champs: Partial<ChampsPnj>): void {
    this.envoyer({ type: 'MJ_MODIFIER_PNJ_COMMAND', carteId, ...champs, nom });
  }

  // --- Combat ---

  mjDemarrerCombat(carteId: number): void {
    this.envoyer({ type: 'MJ_DEMARRER_COMBAT_COMMAND', carteId });
  }

  mjModifierInitiative(carteId: number, nom: string, valeur: number): void {
    this.envoyer({ type: 'MJ_MODIFIER_INITIATIVE_COMMAND', carteId, nom, valeur });
  }

  mjTourSuivant(carteId: number): void {
    this.envoyer({ type: 'MJ_TOUR_SUIVANT_COMMAND', carteId });
  }

  mjTourPrecedent(carteId: number): void {
    this.envoyer({ type: 'MJ_TOUR_PRECEDENT_COMMAND', carteId });
  }

  mjTerminerCombat(carteId: number): void {
    this.envoyer({ type: 'MJ_TERMINER_COMBAT_COMMAND', carteId });
  }

  mjReglerAmbiance(carteId: number, ambiance: 'jour' | 'crepuscule' | 'nuit'): void {
    this.envoyer({ type: 'MJ_REGLER_AMBIANCE_COMMAND', carteId, ambiance });
  }

  /** nomPersonnage null : toutes les lanternes de la carte. */
  mjReglerLanterne(carteId: number, nomPersonnage: string | null, allumee: boolean): void {
    this.envoyer({ type: 'MJ_REGLER_LANTERNE_COMMAND', carteId, nomPersonnage, allumee });
  }

  // --- Brouillard de guerre ---

  mjConfigurerBrouillard(carteId: number, actif: boolean, rayonVision: number): void {
    this.envoyer({ type: 'MJ_CONFIGURER_BROUILLARD_COMMAND', carteId, actif, rayonVision });
  }

  mjReinitialiserBrouillard(carteId: number): void {
    this.envoyer({ type: 'MJ_REINITIALISER_BROUILLARD_COMMAND', carteId });
  }

  mjRevelerZone(carteId: number, q: number, r: number, rayon: number): void {
    this.envoyer({ type: 'MJ_REVELER_ZONE_COMMAND', carteId, q, r, rayon });
  }

  private envoyer(payload: any): void {
    if (this.socket$) {
      this.socket$.next(payload);
    } else {
      console.error('Tentative d\'envoi sans connexion WebSocket (Carte).');
    }
  }
}
