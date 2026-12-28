import { Component, computed, inject, signal, untracked, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { CarteService } from '../../core/services/carte.service';
import { AuthService } from '../../core/auth/auth.service';
import { calquesCarte, estTerrain, rendreCaseDecor, rendreMurs, SegmentMur } from '../../shared/decors/decors.service';
import { CielCarteComponent } from '../../shared/ciel/ciel-carte';
import { lumiere, lumieresDesDecors } from '../../shared/ciel/lumieres';

const TAILLE_HEX = 40;
const RACINE_3 = Math.sqrt(3);

/** Ce qui ne change que si la carte est modifiée (décors, murs, taille) : dessiné une fois, hors de la couche vive. */
interface Plateau {
  html: SafeHtml;
  /** Libellé de chaque case décorée, par clé « q,r » (ex. « Prairie (Coffre, Tonneau) »). */
  labels: Map<string, string>;
  /** Cases portant au moins un objet ou une structure : le pion y est dessiné petit, en bas. */
  avecObjets: Set<string>;
}

interface PionAffiche {
  nom: string;
  initiales: string;
  estMoi: boolean;
  pnj: boolean;
  courant: boolean;
  cx: number;
  cy: number;
  r: number;
  police: number;
}

interface CaseSurbrillance {
  q: number;
  r: number;
  points: string;
}

/** Une entrée de la légende : initiale(s) affichée(s) sur la carte -> nom complet du personnage. */
interface EntreeLegende {
  initiales: string;
  nomComplet: string;
  estMoi: boolean;
  pnj: boolean;
}

const cle = (q: number, r: number): string => `${q},${r}`;

@Component({
  standalone: true,
  selector: 'app-carte',
  imports: [CommonModule, CielCarteComponent],
  templateUrl: './carte.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./carte.css', './carte-combat.css']
})
export class CarteComponent {
  private carteService = inject(CarteService);
  private authService = inject(AuthService);
  private sanitizer = inject(DomSanitizer);

  readonly carte = computed(() => this.carteService.carteActive());

  readonly monNom = computed(() => this.authService.nomPersonnage());

  readonly monPion = computed(() => {
    const carte = this.carte();
    const nom = this.monNom();
    if (!carte || !nom) return null;
    return carte.pions.find(p => p.nomPersonnage.toLowerCase() === nom.toLowerCase()) ?? null;
  });

  // --- Combat ---

  readonly combatActif = computed(() => !!this.carte()?.combat?.actif);

  /** Nom de celui dont c'est le tour (null hors combat). */
  readonly combattantCourant = computed(() => this.carteService.combattantCourant(this.carte()));

  readonly monTour = computed(() => this.carteService.estMonTour(this.carte(), this.monNom()));

  readonly ordreCombat = computed(() => {
    const c = this.carte()?.combat;
    if (!c?.actif) return [];
    const courant = this.combattantCourant();
    const moi = this.monNom()?.toLowerCase();
    return (c.ordre ?? []).map(o => ({
      nom: o.nom,
      pnj: o.pnj,
      courant: o.nom === courant,
      moi: o.nom.toLowerCase() === moi
    }));
  });

  readonly round = computed(() => this.carte()?.combat?.round ?? 0);

  // --- Brouillard de guerre ---

  readonly brouillardActif = computed(() => !!this.carte()?.brouillard?.actif);

  /** Le rayon seul : ne notifie que s'il change réellement, pas à chaque mise à jour de la carte. */
  private readonly rayonCarte = computed(() => this.carte()?.rayon ?? null);

  readonly dimensionsSvg = computed(() => {
    const rayon = this.rayonCarte();
    if (rayon === null) return { largeur: 200, hauteur: 200, offsetX: 100, offsetY: 100 };
    return this.carteService.getDimensionsViewBox(rayon, TAILLE_HEX);
  });

  /**
   * Brume : cases jamais vues (opaques) et cases connues mais hors de vue (voilées).
   * Le serveur n'envoie déjà au joueur ni les décors ni les pions qu'il n'a pas découverts ;
   * la brume en est la représentation visuelle.
   */
  readonly brume = computed<{ connues: string; memoire: string } | null>(() => {
    const carte = this.carte();
    const b = carte?.brouillard;
    if (!carte || !b?.actif) return null;

    // Le serveur envoie des clés « q,r ».
    const visibles = new Set(b.visibles ?? []);
    const revelees = new Set(b.revelees ?? []);
    const { offsetX, offsetY } = this.dimensionsSvg();

    let connues = '';
    let memoire = '';
    for (const { q, r } of this.carteService.genererCasesGrille(carte.rayon)) {
      const k = cle(q, r);
      if (!visibles.has(k) && !revelees.has(k)) continue;
      const { x, y } = this.carteService.axialVersPixel(q, r, TAILLE_HEX);
      // Rayon légèrement plus grand que la case : pas de fine ligne claire entre deux cases.
      const contour = 'M' + this.carteService.pointsHexagone(x + offsetX, y + offsetY, TAILLE_HEX + 2).split(' ').join('L') + 'Z';
      connues += contour;
      if (!visibles.has(k)) memoire += contour;
    }
    return { connues, memoire };
  });

  /**
   * Empreinte de ce qui compose le plateau (taille, décors, murs). Une chaîne : tant qu'elle est identique,
   * un déplacement de pion ne déclenche aucun redessin du décor, même si le serveur renvoie la carte entière.
   */
  private readonly signaturePlateau = computed(() => {
    const c = this.carte();
    if (!c) return '';
    const decors = (c.decors ?? []).map(d => `${d.q},${d.r},${d.type}`).join(';');
    const murs = (c.murs ?? []).map(m => `${m.q},${m.r},${m.cote},${m.type ?? ''}`).join(';');
    return `${c.id}|${c.rayon}|${decors}|${murs}`;
  });

  /** Dessins de cases déjà générés (le décor d'une case ne change pas tant que ses types ne changent pas). */
  private readonly cacheCases = new Map<string, { svg: string; label: string | null }>();

  /** Fond, grille, décors et murs : UN seul bloc SVG, régénéré seulement quand la carte est modifiée. */
  readonly plateau = computed<Plateau>(() => {
    this.signaturePlateau();
    const carte = untracked(() => this.carte());
    if (!carte) return { html: '', labels: new Map(), avecObjets: new Set() };

    const { largeur, hauteur, offsetX, offsetY } = this.dimensionsSvg();
    const cases = this.carteService.genererCasesGrille(carte.rayon);

    // Décors regroupés par case.
    const parCase = new Map<string, string[]>();
    for (const d of carte.decors ?? []) {
      const k = cle(d.q, d.r);
      const liste = parCase.get(k);
      if (liste) liste.push(d.type); else parCase.set(k, [d.type]);
    }

    if (this.cacheCases.size > 4000) this.cacheCases.clear();

    const labels = new Map<string, string>();
    const avecObjets = new Set<string>();
    let dVides = '';
    let dDecor = '';
    let decors = '';

    for (const { q, r } of cases) {
      const { x, y } = this.carteService.axialVersPixel(q, r, TAILLE_HEX);
      const cx = x + offsetX;
      const cy = y + offsetY;
      const contour = 'M' + this.carteService.pointsHexagone(cx, cy, TAILLE_HEX - 2).split(' ').join('L') + 'Z';
      const k = cle(q, r);
      const types = parCase.get(k);

      if (!types) {
        dVides += contour;
        continue;
      }
      dDecor += contour;

      const cleCache = `${carte.rayon}|${k}|${types.join('+')}`;
      let dessin = this.cacheCases.get(cleCache);
      if (!dessin) {
        dessin = rendreCaseDecor(types, cx, cy, TAILLE_HEX * 0.6, q, r);
        this.cacheCases.set(cleCache, dessin);
      }
      decors += dessin.svg;
      if (dessin.label) labels.set(k, dessin.label);
      if (types.some(t => !estTerrain(t))) avecObjets.add(k);
    }

    // Murs, portes, fenêtres : bords typés, dessinés par rendreMurs.
    const segments: SegmentMur[] = (carte.murs ?? []).map(m => {
      const { x, y } = this.carteService.axialVersPixel(m.q, m.r, TAILLE_HEX);
      return { ...this.carteService.segmentCote(x + offsetX, y + offsetY, TAILLE_HEX, m.cote), type: m.type };
    });

    const html =
      calquesCarte(largeur, hauteur) +
      `<path class="hexagone" d="${dVides}"/>` +
      `<path class="hexagone hexagone-avec-decor" d="${dDecor}"/>` +
      decors +
      rendreMurs(segments, { brouillard: !!carte.brouillard?.actif });

    return { html: this.sanitizer.bypassSecurityTrustHtml(html), labels, avecObjets };
  });

  /** Position d'une case en pixels dans le viewBox. */
  private centre(q: number, r: number): { x: number; y: number } {
    const { offsetX, offsetY } = this.dimensionsSvg();
    const { x, y } = this.carteService.axialVersPixel(q, r, TAILLE_HEX);
    return { x: x + offsetX, y: y + offsetY };
  }

  /** Pions : couche vive, recalculée à chaque mouvement mais pour une poignée d'éléments seulement. */
  readonly pions = computed<PionAffiche[]>(() => {
    const carte = this.carte();
    if (!carte) return [];
    const { avecObjets } = this.plateau();
    const monNom = this.monNom()?.toLowerCase();
    const courant = this.combattantCourant();

    return carte.pions.map(p => {
      const { x, y } = this.centre(p.q, p.r);
      const place = this.carteService.placerPion(x, y, TAILLE_HEX, avecObjets.has(cle(p.q, p.r)));
      return {
        nom: p.nomPersonnage,
        initiales: this.getNomAffiche(p.nomPersonnage),
        estMoi: p.nomPersonnage.toLowerCase() === monNom,
        pnj: !!p.pnj,
        courant: courant !== null && p.nomPersonnage === courant,
        ...place
      };
    });
  });

  /** Feux, cheminées, lave… et la lanterne que porte chaque personnage-joueur. */
  readonly lumieres = computed(() => {
    const carte = this.carte();
    if (!carte) return [];
    const lanternes = carte.pions.filter(p => !p.pnj && !p.lanterneEteinte).map(p => {
      const { x, y } = this.centre(p.q, p.r);
      return lumiere('lanterne', x, y, TAILLE_HEX, `lanterne:${p.nomPersonnage}`);
    });
    return [...lumieresDesDecors(carte.decors ?? [], TAILLE_HEX, (q, r) => this.centre(q, r)), ...lanternes];
  });

  /** Les (au plus 6) cases où je peux aller : libres, voisines de mon pion et sans mur entre nous. Aucune si ce n'est pas mon tour. */
  readonly casesAccessibles = computed<CaseSurbrillance[]>(() => {
    const carte = this.carte();
    const moi = this.monPion();
    if (!carte || !moi || !this.monTour()) return [];

    return this.carteService.getVoisins(moi.q, moi.r)
      .filter(v => this.carteService.estDansLaGrille(v.q, v.r, carte.rayon)
        && this.carteService.caseLibre(carte, v.q, v.r)
        && !this.carteService.existeMurEntre(carte, moi.q, moi.r, v.q, v.r))
      .map(v => {
        const { x, y } = this.centre(v.q, v.r);
        return { q: v.q, r: v.r, points: this.carteService.pointsHexagone(x, y, TAILLE_HEX - 2) };
      });
  });

  private readonly survol = signal<{ q: number; r: number } | null>(null);
  private readonly selection = signal<{ q: number; r: number } | null>(null);

  /** Case mise en évidence : celle sous le doigt/la souris, sinon la dernière touchée. */
  readonly caseMiseEnAvant = computed<CaseSurbrillance | null>(() => {
    const cible = this.survol() ?? this.selection();
    const carte = this.carte();
    if (!cible || !carte || !this.carteService.estDansLaGrille(cible.q, cible.r, carte.rayon)) return null;
    const { x, y } = this.centre(cible.q, cible.r);
    return { q: cible.q, r: cible.r, points: this.carteService.pointsHexagone(x, y, TAILLE_HEX - 2) };
  });

  /** Texte de la barre d'info : nom de la case survolée/touchée (par défaut, celle de mon pion). */
  readonly infoCase = computed<{ label: string; pion: string | null } | null>(() => {
    const carte = this.carte();
    if (!carte) return null;
    const moi = this.monPion();
    const cible = this.survol() ?? this.selection() ?? (moi ? { q: moi.q, r: moi.r } : null);
    if (!cible) return null;
    const label = this.plateau().labels.get(cle(cible.q, cible.r)) ?? 'Case vide';
    const pion = carte.pions.find(p => p.q === cible.q && p.r === cible.r);
    return { label, pion: pion?.nomPersonnage ?? null };
  });

  /** Curseur « main » quand la case sous la souris est un déplacement possible. */
  readonly curseurMain = computed(() => {
    const s = this.survol();
    return !!s && this.casesAccessibles().some(c => c.q === s.q && c.r === s.r);
  });

  /**
   * Légende statique : pour chaque pion réellement présent sur la carte active,
   * associe les initiales affichées dans l'hexagone à son nom complet.
   */
  readonly legendePions = computed<EntreeLegende[]>(() => {
    const carte = this.carte();
    if (!carte) return [];

    const monNom = this.monNom()?.toLowerCase();

    const nomsVus = new Set<string>();
    const entrees: EntreeLegende[] = [];

    for (const pion of carte.pions) {
      if (nomsVus.has(pion.nomPersonnage)) continue;
      nomsVus.add(pion.nomPersonnage);

      entrees.push({
        initiales: this.getNomAffiche(pion.nomPersonnage),
        nomComplet: pion.nomPersonnage,
        estMoi: pion.nomPersonnage.toLowerCase() === monNom,
        pnj: !!pion.pnj
      });
    }

    return entrees;
  });

  getNomAffiche(nomPersonnage: string | null): string {
    if (!nomPersonnage) return '';
    return nomPersonnage
      .split(' ')
      .map(part => part.charAt(0).toUpperCase())
      .join('');
  }

  /**
   * Retrouve la case sous le pointeur par le calcul (pas d'écouteur par case : 700 cases = 0 écouteur de plus).
   * Pointeur -> coordonnées du viewBox -> coordonnées axiales (formule inverse d'axialVersPixel) -> arrondi cubique.
   */
  private caseSousPointeur(ev: MouseEvent): { q: number; r: number } | null {
    const carte = this.carte();
    const svg = ev.currentTarget as SVGSVGElement | null;
    if (!carte || !svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0) return null;

    const { largeur, offsetX, offsetY } = this.dimensionsSvg();
    const echelle = largeur / rect.width;
    const x = (ev.clientX - rect.left) * echelle - offsetX;
    const y = (ev.clientY - rect.top) * echelle - offsetY;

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

    return this.carteService.estDansLaGrille(q, r, carte.rayon) ? { q, r } : null;
  }

  onSurvol(ev: MouseEvent): void {
    const c = this.caseSousPointeur(ev);
    const actuelle = this.survol();
    if (c?.q === actuelle?.q && c?.r === actuelle?.r) return;
    this.survol.set(c);
  }

  onSortie(): void {
    this.survol.set(null);
  }

  onClickPlateau(ev: MouseEvent): void {
    const c = this.caseSousPointeur(ev);
    if (!c) return;

    const nom = this.monNom();
    if (nom && this.casesAccessibles().some(a => a.q === c.q && a.r === c.r)) {
      this.carteService.deplacerMonPion(nom, c.q, c.r);
      this.selection.set(null);
      return;
    }
    this.selection.set(c);
  }
}
