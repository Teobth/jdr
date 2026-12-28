import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { CarteService, Carte } from '../../../core/services/carte.service';
import { PersonnageService } from '../../../core/services/personnage.service';
import { TYPES_DECOR, LABELS_CATEGORIES, CategorieDecor, MAX_OBJETS_PAR_CASE, calquesCarte, estTerrain, rendreCaseDecor, rendreMurs, SegmentMur, TYPES_MUR } from '../../../shared/decors/decors.service';
import { CielCarteComponent } from '../../../shared/ciel/ciel-carte';
import { AMBIANCES, Ambiance, lumiere, lumieresDesDecors } from '../../../shared/ciel/lumieres';
import { AdminCombatComponent } from '../admin-combat/admin-combat';
import { AuthService } from '../../../core/auth/auth.service';
import { ChampsPnj } from '../../../core/services/carte.service';

const TAILLE_HEX = 36;

/** Un bord d'hexagone désigné par le pointeur (pour poser ou retirer un mur). */
interface AretePointee {
  q: number;
  r: number;
  cote: number;
  /** Identité unique du bord : le même pour les deux cases voisines qui le partagent. */
  cle: string;
  x1: number; y1: number;
  x2: number; y2: number;
}

const DIRECTIONS = [{ q: 1, r: 0 }, { q: -1, r: 0 }, { q: 0, r: 1 }, { q: 0, r: -1 }, { q: 1, r: -1 }, { q: -1, r: 1 }];
const OPPOSES = [1, 0, 3, 2, 5, 4];
const RACINE_3 = Math.sqrt(3);

/** Distance d'un point (px, py) au segment (x1,y1)-(x2,y2). */
function distanceSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

interface CaseAffichee {
  q: number;
  r: number;
  x: number;
  y: number;
  points: string;
  nomPersonnageSurCase: string | null;
  /** Le pion est un PNJ / monstre, et s'il est caché aux joueurs. */
  pnj: boolean;
  pnjCache: boolean;
  /** Position et taille du pion (petit et en bas de la case s'il y a des objets). */
  pion: { cx: number; cy: number; r: number; police: number } | null;
  decorSvg: SafeHtml | null;
  /** Types de décor posés sur la case (au plus un terrain + les objets). */
  types: string[];
  /** Ex. « Prairie (Coffre, Tonneau) », affiché au survol. */
  label: string | null;
}

@Component({
  standalone: true,
  selector: 'app-admin-carte',
  imports: [CommonModule, FormsModule, AdminCombatComponent, CielCarteComponent],
  templateUrl: './admin-carte.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./admin-carte.css', './admin-carte-combat.css']
})
export class AdminCarteComponent {
  protected carteService = inject(CarteService);
  private personnageService = inject(PersonnageService);
  private sanitizer = inject(DomSanitizer);
  private authService = inject(AuthService);

  readonly cartes = computed(() => this.carteService.cartesSignal());

  // Carte actuellement sélectionnée pour édition dans cette vue (pas forcément la carte "active")
  readonly carteEditeeId = signal<number | null>(null);

  readonly carteEditee = computed<Carte | null>(() => {
    const id = this.carteEditeeId();
    return this.cartes().find(c => c.id === id) ?? null;
  });

  // Pion sélectionné pour déplacement libre (clic 1 = sélection, clic 2 = destination)
  readonly pionSelectionne = signal<string | null>(null);

  // Pinceau de décor actuellement sélectionné dans la palette (null = aucun, "GOMME" = effacer)
  readonly decorSelectionne = signal<string | null>(null);

  // Mode "pose de murs" activé indépendamment (les deux peuvent être actifs, le mur a priorité sur clic de bord)
  readonly modeMur = signal<boolean>(false);

  /** Brouillard : le clic sur une case révèle une zone (réglé depuis le panneau « Brouillard de guerre »). */
  readonly modeReveler = signal<boolean>(false);
  readonly rayonReveler = signal<number>(2);

  /** Types de bord proposés en mode Murs (mur, porte, fenêtre, fenêtre ouverte…) et pinceau choisi. */
  readonly typesMur = TYPES_MUR;
  readonly murSelectionne = signal<string>('mur');

  choisirTypeMur(id: string): void {
    this.murSelectionne.set(id);
    this.areteSurvol.set(null);
  }

  // Peinture au survol : quand elle est activée, passer la souris sur une case applique le pinceau
  // (ou la gomme) sans cliquer. Désactivée, la peinture reste au clic.
  readonly peintureSurvol = signal<boolean>(false);

  readonly categoriesDecors = computed(() => {
    const groupes = new Map<CategorieDecor, typeof TYPES_DECOR>();
    for (const decor of TYPES_DECOR) {
      const liste = groupes.get(decor.categorie) ?? [];
      liste.push(decor);
      groupes.set(decor.categorie, liste);
    }
    return Array.from(groupes.entries()).map(([categorie, decors]) => ({
      categorie,
      label: LABELS_CATEGORIES[categorie],
      decors
    }));
  });

  // Formulaire de création de carte
  nouveauNomCarte = '';
  nouveauRayonCarte = 4;

  /** Personnage choisi dans la liste : le prochain clic sur une case libre l'y place ("" = aucun). */
  readonly personnageAAjouter = signal('');

  readonly personnagesDisponibles = computed(() => {
    const carte = this.carteEditee();
    if (!carte) return [];
    const nomsDejaPlaces = new Set(carte.pions.map(p => p.nomPersonnage));
    const joueurs = new Set(this.authService.nomsJoueurs() ?? []);
    return this.personnageService.personnagesSignal()
      .filter(p => joueurs.has(p.nom) && !nomsDejaPlaces.has(p.nom));
  });

  /** PNJ ou monstre préparé dans la barre PNJ : le prochain clic sur une case libre l'y pose. */
  readonly pnjAPlacer = signal<ChampsPnj | null>(null);

  choisirPnjAPlacer(pnj: ChampsPnj | null): void {
    this.pnjAPlacer.set(pnj);
    if (pnj) this.choisirPersonnageAAjouter('');
    this.pionSelectionne.set(null);
  }

  /** Un placement est en attente : les clics vont aux cases, pas aux murs ni aux pions. */
  private enPlacement(): boolean {
    return !!this.personnageAAjouter() || !!this.pnjAPlacer();
  }

  /** Le rayon seul : un signal « primitif » ne notifie que s'il change réellement (pas à chaque peinture). */
  private readonly rayonEdite = computed(() => this.carteEditee()?.rayon ?? null);

  readonly dimensionsSvg = computed(() => {
    const rayon = this.rayonEdite();
    if (rayon === null) return { largeur: 200, hauteur: 200, offsetX: 100, offsetY: 100 };
    return this.carteService.getDimensionsViewBox(rayon, TAILLE_HEX);
  });

  /** Filtres, dégradés et fond de parchemin (style aquarelle), insérés une fois dans le <svg>. */
  readonly calques = computed<SafeHtml>(() => {
    const { largeur, hauteur } = this.dimensionsSvg();
    return this.sanitizer.bypassSecurityTrustHtml(calquesCarte(largeur, hauteur));
  });

  /** Géométrie de la grille (positions, contours, côtés) : ne dépend que du rayon, calculée une seule fois. */
  private readonly geometrie = computed(() => {
    const rayon = this.rayonEdite();
    if (rayon === null) return [];
    const { offsetX, offsetY } = this.dimensionsSvg();
    return this.carteService.genererCasesGrille(rayon).map(({ q, r }) => {
      const { x, y } = this.carteService.axialVersPixel(q, r, TAILLE_HEX);
      const cx = x + offsetX;
      const cy = y + offsetY;
      return {
        q, r, x: cx, y: cy,
        points: this.carteService.pointsHexagone(cx, cy, TAILLE_HEX - 2)
      };
    });
  });

  // Une case inchangée garde exactement le même objet d'une mise à jour à l'autre : Angular ne
  // retouche alors pas son DOM (en particulier le décor SVG aquarellé, coûteux à recréer).
  private cacheCases = new Map<string, { signature: string; valeur: CaseAffichee }>();
  private geometrieEnCache: unknown = null;

  readonly cases = computed<CaseAffichee[]>(() => {
    const carte = this.carteEditee();
    if (!carte) return [];

    const geo = this.geometrie();
    if (this.geometrieEnCache !== geo) {
      this.cacheCases.clear();
      this.geometrieEnCache = geo;
    }

    const pions = new Map(carte.pions.map(p => [`${p.q},${p.r}`, p]));
    const decors = new Map<string, string[]>();
    for (const d of carte.decors ?? []) {
      const k = `${d.q},${d.r}`;
      const liste = decors.get(k);
      if (liste) liste.push(d.type); else decors.set(k, [d.type]);
    }
    return geo.map(g => {
      const cle = `${g.q},${g.r}`;
      const pionCase = pions.get(cle) ?? null;
      const pion = pionCase?.nomPersonnage ?? null;
      const pnj = !!pionCase?.pnj;
      const pnjCache = pnj && pionCase?.visible === false;
      const types = decors.get(cle) ?? [];
      const signature = `${pion}|${pnj}|${pnjCache}|${types.join('+')}`;

      const enCache = this.cacheCases.get(cle);
      if (enCache && enCache.signature === signature) return enCache.valeur;

      const dessin = types.length > 0 ? rendreCaseDecor(types, g.x, g.y, TAILLE_HEX * 0.6, g.q, g.r) : null;
      const valeur: CaseAffichee = {
        q: g.q, r: g.r, x: g.x, y: g.y,
        points: g.points,
        nomPersonnageSurCase: pion,
        pnj, pnjCache,
        pion: pion ? this.carteService.placerPion(g.x, g.y, TAILLE_HEX, types.some(t => !estTerrain(t))) : null,
        decorSvg: dessin ? this.sanitizer.bypassSecurityTrustHtml(dessin.svg) : null,
        types,
        label: dessin?.label ?? null
      };
      this.cacheCases.set(cle, { signature, valeur });
      return valeur;
    });
  });

  readonly ambiances = AMBIANCES;

  choisirAmbiance(ambiance: Ambiance): void {
    const carte = this.carteEditee();
    if (carte) this.carteService.mjReglerAmbiance(carte.id, ambiance);
  }

  /** Les personnages-joueurs posés sur la carte : chacun porte une lanterne. */
  readonly porteurs = computed(() => this.carteEditee()?.pions.filter(p => !p.pnj) ?? []);

  reglerLanterne(nomPersonnage: string | null, allumee: boolean): void {
    const carte = this.carteEditee();
    if (carte) this.carteService.mjReglerLanterne(carte.id, nomPersonnage, allumee);
  }

  /** Aperçu des lumières de la carte éditée (mêmes sources que chez les joueurs). */
  readonly lumieres = computed(() => {
    const carte = this.carteEditee();
    if (!carte) return [];
    const { offsetX, offsetY } = this.dimensionsSvg();
    const centre = (q: number, r: number) => {
      const { x, y } = this.carteService.axialVersPixel(q, r, TAILLE_HEX);
      return { x: x + offsetX, y: y + offsetY };
    };
    const lanternes = carte.pions.filter(p => !p.pnj && !p.lanterneEteinte).map(p => {
      const { x, y } = centre(p.q, p.r);
      return lumiere('lanterne', x, y, TAILLE_HEX, `lanterne:${p.nomPersonnage}`);
    });
    return [...lumieresDesDecors(carte.decors ?? [], TAILLE_HEX, centre), ...lanternes];
  });

  /** Brouillard vu du MJ : les cases que les joueurs n'ont pas (encore) découvertes sont assombries. */
  readonly brumeMJ = computed<string>(() => {
    const carte = this.carteEditee();
    const b = carte?.brouillard;
    if (!carte || !b?.actif) return '';
    // Le serveur envoie des clés « q,r ».
    const revelees = new Set(b.revelees ?? []);
    const visibles = new Set(b.visibles ?? []);
    let d = '';
    for (const g of this.geometrie()) {
      const k = `${g.q},${g.r}`;
      if (revelees.has(k) || visibles.has(k)) continue;
      d += 'M' + g.points.split(' ').join('L') + 'Z';
    }
    return d;
  });

  // ───────────── Murs : sélection d'un bord au pointeur, tracé en glissant ─────────────

  /** Identité unique d'un bord : un mur noté depuis la case A ou depuis sa voisine B est le même mur. */
  private cleArete(q: number, r: number, cote: number): string {
    const d = DIRECTIONS[cote];
    const q2 = q + d.q;
    const r2 = r + d.r;
    return q < q2 || (q === q2 && r <= r2) ? `${q},${r},${cote}` : `${q2},${r2},${OPPOSES[cote]}`;
  }

  /** Bords posés : clé unique du bord -> type ('mur' par défaut). */
  private readonly mursActifs = computed(() => {
    const m = new Map<string, string>();
    for (const mur of this.carteEditee()?.murs ?? []) m.set(this.cleArete(mur.q, mur.r, mur.cote), mur.type ?? 'mur');
    return m;
  });

  /** Tous les bords typés (murs, portes, fenêtres) en un seul bloc SVG. */
  readonly mursSvg = computed<SafeHtml>(() => {
    const carte = this.carteEditee();
    if (!carte) return '';
    const { offsetX, offsetY } = this.dimensionsSvg();
    const vus = new Set<string>();
    const segments: SegmentMur[] = [];
    for (const m of carte.murs ?? []) {
      const k = this.cleArete(m.q, m.r, m.cote);
      if (vus.has(k)) continue;
      vus.add(k);
      const { x, y } = this.carteService.axialVersPixel(m.q, m.r, TAILLE_HEX);
      segments.push({ ...this.carteService.segmentCote(x + offsetX, y + offsetY, TAILLE_HEX, m.cote), type: m.type });
    }
    return this.sanitizer.bypassSecurityTrustHtml(rendreMurs(segments, { brouillard: !!carte.brouillard?.actif }));
  });

  /** Bord sous le pointeur (aperçu avant de cliquer). actif = ce bord porte déjà le type choisi (il sera retiré). */
  readonly areteSurvol = signal<{ x1: number; y1: number; x2: number; y2: number; actif: boolean } | null>(null);

  /** Tracé en cours (bouton enfoncé) : pose ou retire, selon l'état du premier bord touché. */
  private traceMur: { mode: 'poser' | 'retirer'; vus: Set<string> } | null = null;

  /**
   * Trouve le bord le plus proche du pointeur, par le calcul (aucun élément par bord : une carte de
   * rayon 15 en aurait 4 000). Pointeur -> viewBox -> case (arrondi cubique) -> bord le plus proche.
   */
  private areteSousPointeur(ev: PointerEvent): AretePointee | null {
    const carte = this.carteEditee();
    const svg = ev.currentTarget as SVGSVGElement | null;
    if (!carte || !svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0) return null;

    const { largeur, offsetX, offsetY } = this.dimensionsSvg();
    const echelle = largeur / rect.width;
    const px = (ev.clientX - rect.left) * echelle;
    const py = (ev.clientY - rect.top) * echelle;

    const x = px - offsetX;
    const y = py - offsetY;
    const qf = (2 / 3) * x / TAILLE_HEX;
    const rf = y / (TAILLE_HEX * RACINE_3) - qf / 2;
    const sf = -qf - rf;
    let q = Math.round(qf);
    let r = Math.round(rf);
    const s = Math.round(sf);
    const dq = Math.abs(q - qf);
    const dr = Math.abs(r - rf);
    const ds = Math.abs(s - sf);
    if (dq > dr && dq > ds) q = -r - s;
    else if (dr > ds) r = -q - s;

    if (!this.carteService.estDansLaGrille(q, r, carte.rayon)) return null;

    const c = this.carteService.axialVersPixel(q, r, TAILLE_HEX);
    let meilleure: AretePointee | null = null;
    let distanceMin = TAILLE_HEX * 0.45; // zone morte au centre de la case : pas de mur posé par accident
    for (const cote of this.carteService.tousLesCotes(c.x + offsetX, c.y + offsetY, TAILLE_HEX)) {
      const dist = distanceSegment(px, py, cote.x1, cote.y1, cote.x2, cote.y2);
      if (dist < distanceMin) {
        distanceMin = dist;
        meilleure = { q, r, cote: cote.cote, cle: this.cleArete(q, r, cote.cote), x1: cote.x1, y1: cote.y1, x2: cote.x2, y2: cote.y2 };
      }
    }
    return meilleure;
  }

  onPointerDownCarte(ev: PointerEvent): void {
    if (!this.modeMur() || this.enPlacement() || ev.button !== 0) return;
    const arete = this.areteSousPointeur(ev);
    if (!arete) return;

    (ev.currentTarget as Element).setPointerCapture(ev.pointerId); // le tracé continue même hors de la carte
    ev.preventDefault();
    // Même type déjà posé : le glissé retire. Sinon (vide ou autre type) : il pose / remplace.
    this.traceMur = { mode: this.mursActifs().get(arete.cle) === this.murSelectionne() ? 'retirer' : 'poser', vus: new Set() };
    this.appliquerMur(arete);
  }

  onPointerMoveCarte(ev: PointerEvent): void {
    if (!this.modeMur() || this.enPlacement()) return;
    const arete = this.areteSousPointeur(ev);
    const survol = this.areteSurvol();
    if (!arete) {
      if (survol) this.areteSurvol.set(null);
    } else {
      const actif = this.mursActifs().get(arete.cle) === this.murSelectionne();
      if (!survol || survol.x1 !== arete.x1 || survol.y1 !== arete.y1 || survol.x2 !== arete.x2 || survol.y2 !== arete.y2 || survol.actif !== actif) {
        this.areteSurvol.set({ x1: arete.x1, y1: arete.y1, x2: arete.x2, y2: arete.y2, actif });
      }
      if (this.traceMur) this.appliquerMur(arete);
    }
  }

  onPointerFinCarte(): void {
    this.traceMur = null;
  }

  onPointerSortieCarte(): void {
    if (!this.traceMur) this.areteSurvol.set(null);
  }

  /** Pose ou retire le mur sur ce bord, une seule fois par bord pendant un même tracé. */
  private appliquerMur(arete: AretePointee): void {
    const trace = this.traceMur;
    const carte = this.carteEditee();
    if (!trace || !carte || trace.vus.has(arete.cle)) return;
    trace.vus.add(arete.cle);

    const existant = this.mursActifs().get(arete.cle);
    const pinceau = this.murSelectionne();
    if (trace.mode === 'poser') {
      if (existant !== pinceau) this.carteService.mjPoserMur(carte.id, arete.q, arete.r, arete.cote, pinceau);
    } else if (existant !== undefined) {
      // Le serveur retire le bord quelle que soit la case voisine qui le porte.
      this.carteService.mjRetirerMur(carte.id, arete.q, arete.r, arete.cote);
    }
  }

  /** Infobulle d'une case : le personnage qui s'y trouve, puis le décor. */
  titreCase(c: CaseAffichee): string {
    return [c.nomPersonnageSurCase, c.label].filter(Boolean).join(' — ');
  }

  getNomAffiche(nomPersonnage: string | null): string {
    if (!nomPersonnage) return '';
    return nomPersonnage
      .split(' ')
      .map(part => part.charAt(0).toUpperCase())
      .join('');
  }

  selectionnerCarteEditee(id: number): void {
    this.carteEditeeId.set(id);
    this.pionSelectionne.set(null);
    this.personnageAAjouter.set('');
    this.pnjAPlacer.set(null);
    this.modeReveler.set(false);
  }

  /** Entre (ou sort, avec "") en mode placement : ce mode passe avant les pinceaux, les murs et le brouillard. */
  choisirPersonnageAAjouter(nom: string): void {
    this.personnageAAjouter.set(nom);
    if (nom) this.pnjAPlacer.set(null);
    this.pionSelectionne.set(null);
    this.areteSurvol.set(null);
    this.traceMur = null;
  }

  onClickCase(c: CaseAffichee): void {
    const carte = this.carteEditee();
    if (!carte) return;

    // Placement d'un investigateur : le clic sur une case libre le pose là.
    const aPlacer = this.personnageAAjouter();
    if (aPlacer) {
      if (!c.nomPersonnageSurCase) {
        this.carteService.mjAjouterPion(carte.id, aPlacer, c.q, c.r);
        this.personnageAAjouter.set('');
      }
      return;
    }

    const pnj = this.pnjAPlacer();
    if (pnj) {
      if (!c.nomPersonnageSurCase) {
        this.carteService.mjAjouterPnj(carte.id, { ...pnj, q: c.q, r: c.r });
        this.pnjAPlacer.set(null);
      }
      return;
    }

    // En mode pose de murs, le clic sur le centre de la case ne fait rien :
    // seules les poignées de bord (onClickCote) sont actives.
    if (this.modeMur()) return;

    // Brouillard : le clic révèle une zone autour de la case.
    if (this.modeReveler()) {
      this.carteService.mjRevelerZone(carte.id, c.q, c.r, this.rayonReveler());
      return;
    }

    // Si un pinceau de décor est actif, on peint/efface en priorité sur cette case.
    const pinceau = this.decorSelectionne();
    if (pinceau) {
      if (pinceau === 'GOMME') {
        if (c.types.length > 0) this.carteService.mjPeindreDecor(carte.id, c.q, c.r, null); // vide toute la case
      } else if (c.types.includes(pinceau)) {
        this.carteService.mjRetirerDecor(carte.id, c.q, c.r, pinceau); // cliquer à nouveau retire cet objet
      } else {
        this.carteService.mjPeindreDecor(carte.id, c.q, c.r, pinceau);
      }
      return;
    }

    const enCoursDeSelection = this.pionSelectionne();

    if (enCoursDeSelection) {
      // Deuxième clic : on déplace le pion sélectionné vers cette case (si elle est libre)
      if (!c.nomPersonnageSurCase) {
        this.carteService.mjDeplacerPion(carte.id, enCoursDeSelection, c.q, c.r);
      }
      this.pionSelectionne.set(null);
      return;
    }

    // Premier clic : si la case a un pion, on le sélectionne pour le déplacer
    if (c.nomPersonnageSurCase) {
      this.pionSelectionne.set(c.nomPersonnageSurCase);
    }
  }

  /** Survol d'une case : peint seulement si la peinture au survol est activée et qu'un pinceau est choisi. */
  onSurvolCase(c: CaseAffichee): void {
    if (!this.peintureSurvol() || this.modeMur() || this.modeReveler() || this.enPlacement()) return;
    const pinceau = this.decorSelectionne();
    const carte = this.carteEditee();
    if (!pinceau || !carte) return;

    // Au survol on ne fait qu'AJOUTER (jamais retirer, sinon repasser sur une case l'effacerait) :
    // déjà dans l'état voulu = aucune commande envoyée.
    if (pinceau === 'GOMME') {
      if (c.types.length > 0) this.carteService.mjPeindreDecor(carte.id, c.q, c.r, null);
      return;
    }
    if (c.types.includes(pinceau)) return;
    if (!estTerrain(pinceau) && c.types.filter(t => !estTerrain(t)).length >= MAX_OBJETS_PAR_CASE) return;

    this.carteService.mjPeindreDecor(carte.id, c.q, c.r, pinceau);
  }

  togglePeintureSurvol(): void {
    this.peintureSurvol.set(!this.peintureSurvol());
  }

  /** Clic direct sur le pion : sélection pour déplacement, même si un pinceau est actif. */
  onClickPion(event: Event, nomPersonnage: string): void {
    if (this.modeReveler() || this.enPlacement()) return; // le clic remonte à la case
    event.stopPropagation();
    this.pionSelectionne.set(
      this.pionSelectionne() === nomPersonnage ? null : nomPersonnage
    );
  }

  choisirPinceau(decorId: string): void {
    this.decorSelectionne.set(this.decorSelectionne() === decorId ? null : decorId);
    this.pionSelectionne.set(null);
  }

  choisirGomme(): void {
    this.decorSelectionne.set(this.decorSelectionne() === 'GOMME' ? null : 'GOMME');
    this.pionSelectionne.set(null);
  }

  toggleModeMur(): void {
    this.modeMur.set(!this.modeMur());
    this.pionSelectionne.set(null);
    this.areteSurvol.set(null);
    this.traceMur = null;
  }

  annulerSelection(): void {
    this.pionSelectionne.set(null);
  }

  onCreerCarte(): void {
    if (!this.nouveauNomCarte.trim() || this.nouveauRayonCarte < 1) return;
    this.carteService.mjCreerCarte(this.nouveauNomCarte.trim(), this.nouveauRayonCarte);
    this.nouveauNomCarte = '';
    this.nouveauRayonCarte = 4;
  }

  onActiverCarte(carteId: number): void {
    this.carteService.mjActiverCarte(carteId);
  }

  onSupprimerCarte(carteId: number): void {
    this.carteService.mjSupprimerCarte(carteId);
    if (this.carteEditeeId() === carteId) {
      this.carteEditeeId.set(null);
    }
  }

  onRetirerPion(nomPersonnage: string): void {
    const carte = this.carteEditee();
    if (!carte) return;
    this.carteService.mjRetirerPion(carte.id, nomPersonnage);
    if (this.pionSelectionne() === nomPersonnage) {
      this.pionSelectionne.set(null);
    }
  }
}
