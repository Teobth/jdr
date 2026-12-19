import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { CarteService, Carte } from '../service/carteService';
import { PersonnageService } from '../service/personnageService';
import { QualiteCarteService } from '../service/qualiteCarteService';
import { TYPES_DECOR, LABELS_CATEGORIES, CategorieDecor, MAX_OBJETS_PAR_CASE, calquesCarte, estTerrain, rendreCaseDecor, reglerFiltres } from '../service/decorsService';

const TAILLE_HEX = 36;

interface CoteAffiche {
  cote: number;
  x1: number; y1: number;
  x2: number; y2: number;
  xMid: number; yMid: number;
  actif: boolean;
}

interface CaseAffichee {
  q: number;
  r: number;
  x: number;
  y: number;
  points: string;
  nomPersonnageSurCase: string | null;
  /** Position et taille du pion (petit et en bas de la case s'il y a des objets). */
  pion: { cx: number; cy: number; r: number; police: number } | null;
  decorSvg: SafeHtml | null;
  /** Types de décor posés sur la case (au plus un terrain + les objets). */
  types: string[];
  /** Ex. « Prairie (Coffre, Tonneau) », affiché au survol. */
  label: string | null;
  cotesMurs: CoteAffiche[];
}

@Component({
  standalone: true,
  selector: 'app-admin-carte',
  imports: [CommonModule, FormsModule],
  templateUrl: '../html/admin-carte.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['../css/admin-carte.css']
})
export class AdminCarteComponent {
  protected carteService = inject(CarteService);
  private personnageService = inject(PersonnageService);
  private sanitizer = inject(DomSanitizer);
  readonly qualite = inject(QualiteCarteService);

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

  // Formulaire d'ajout de pion
  personnageAAjouter = '';

  readonly personnagesDisponibles = computed(() => {
    const carte = this.carteEditee();
    if (!carte) return [];
    const nomsDejaPlaces = new Set(carte.pions.map(p => p.nomPersonnage));
    return this.personnageService.personnagesSignal()
      .filter(p => !nomsDejaPlaces.has(p.nom));
  });

  /** Le rayon seul : un signal « primitif » ne notifie que s'il change réellement (pas à chaque peinture). */
  private readonly rayonEdite = computed(() => this.carteEditee()?.rayon ?? null);

  readonly dimensionsSvg = computed(() => {
    const rayon = this.rayonEdite();
    if (rayon === null) return { largeur: 200, hauteur: 200, offsetX: 100, offsetY: 100 };
    return this.carteService.getDimensionsViewBox(rayon, TAILLE_HEX);
  });

  /** Filtres SVG actifs ? Selon le réglage de qualité (et la taille de la carte en mode Auto). */
  private readonly filtres = computed(() => {
    const rayon = this.rayonEdite() ?? 0;
    return this.qualite.filtresActifs(3 * rayon * rayon + 3 * rayon + 1);
  });

  /** Filtres, dégradés et fond de parchemin (style aquarelle), insérés une fois dans le <svg>. */
  readonly calques = computed<SafeHtml>(() => {
    reglerFiltres(this.filtres());
    const { largeur, hauteur } = this.dimensionsSvg();
    return this.sanitizer.bypassSecurityTrustHtml(calquesCarte(largeur, hauteur));
  });

  changerQualite(valeur: string): void {
    this.qualite.definir(valeur);
  }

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
        points: this.carteService.pointsHexagone(cx, cy, TAILLE_HEX - 2),
        cotes: this.carteService.tousLesCotes(cx, cy, TAILLE_HEX)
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

    const filtres = this.filtres();
    reglerFiltres(filtres); // avant de générer le moindre dessin

    const pions = new Map(carte.pions.map(p => [`${p.q},${p.r}`, p.nomPersonnage]));
    const decors = new Map<string, string[]>();
    for (const d of carte.decors ?? []) {
      const k = `${d.q},${d.r}`;
      const liste = decors.get(k);
      if (liste) liste.push(d.type); else decors.set(k, [d.type]);
    }
    const murs = new Set((carte.murs ?? []).map(m => `${m.q},${m.r},${m.cote}`));

    return geo.map(g => {
      const cle = `${g.q},${g.r}`;
      const pion = pions.get(cle) ?? null;
      const types = decors.get(cle) ?? [];
      const mursActifs = g.cotes.map(c => murs.has(`${g.q},${g.r},${c.cote}`));
      const signature = `${filtres ? 1 : 0}|${pion}|${types.join('+')}|${mursActifs.map(m => (m ? 1 : 0)).join('')}`;

      const enCache = this.cacheCases.get(cle);
      if (enCache && enCache.signature === signature) return enCache.valeur;

      const dessin = types.length > 0 ? rendreCaseDecor(types, g.x, g.y, TAILLE_HEX * 0.6, g.q, g.r) : null;
      const valeur: CaseAffichee = {
        q: g.q, r: g.r, x: g.x, y: g.y,
        points: g.points,
        nomPersonnageSurCase: pion,
        pion: pion ? this.carteService.placerPion(g.x, g.y, TAILLE_HEX, types.some(t => !estTerrain(t))) : null,
        decorSvg: dessin ? this.sanitizer.bypassSecurityTrustHtml(dessin.svg) : null,
        types,
        label: dessin?.label ?? null,
        cotesMurs: g.cotes.map((c, i) => ({ ...c, actif: mursActifs[i] }))
      };
      this.cacheCases.set(cle, { signature, valeur });
      return valeur;
    });
  });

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
  }

  onClickCase(c: CaseAffichee): void {
    const carte = this.carteEditee();
    if (!carte) return;

    // En mode pose de murs, le clic sur le centre de la case ne fait rien :
    // seules les poignées de bord (onClickCote) sont actives.
    if (this.modeMur()) return;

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
    if (!this.peintureSurvol() || this.modeMur()) return;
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
  }

  /** Clic sur une poignée de bord : pose ou retire un mur sur ce côté. */
  onClickCote(event: Event, c: CaseAffichee, cote: number): void {
    event.stopPropagation();
    const carte = this.carteEditee();
    if (!carte || !this.modeMur()) return;
    this.carteService.mjToggleMur(carte.id, c.q, c.r, cote);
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

  onAjouterPion(): void {
    const carte = this.carteEditee();
    if (!carte || !this.personnageAAjouter) return;
    this.carteService.mjAjouterPion(carte.id, this.personnageAAjouter, 0, 0);
    this.personnageAAjouter = '';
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