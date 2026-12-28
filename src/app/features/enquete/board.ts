import { Component, computed, ElementRef, HostListener, inject, signal, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DragDropModule, CdkDragEnd } from '@angular/cdk/drag-drop';
import { PersonnageService, Personnage } from '../../core/services/personnage.service';
import { DocumentService, Doc } from '../../core/services/document.service';
import { LiensJoueursService, } from '../../core/services/liens-joueurs.service';
import { PositionsJoueursService } from '../../core/services/positions-joueurs.service';
import { TypeEntite } from '../../core/services/liens.service';
import { CLE_CARNET, cleDocument, clePersonnage, NotesPriveesService } from '../../core/services/notes-privees.service';
import { NotesPriveesComponent } from '../../shared/components/notes-privees/notes-privees';

interface CarteBoardJoueur {
  type: TypeEntite;
  id: string | number;
  titre: string;
  sousTitre: string;
  imageUrl: string;
  grise: boolean;
  x: number;
  y: number;
}

const LARGEUR_CARTE = 140;
const HAUTEUR_CARTE = 170;
const MARGE = 24;

@Component({
  standalone: true,
  selector: 'app-carte-board',
  imports: [CommonModule, DragDropModule, NotesPriveesComponent],
  templateUrl: './board.html',
  styleUrls: ['../../../styles/admin-board.css', './board-notes.css']
})
export class CarteBoardComponent {
  private personnageService = inject(PersonnageService);
  private documentService = inject(DocumentService);
  private liensJoueursService = inject(LiensJoueursService);
  private positionsJoueursService = inject(PositionsJoueursService);
  protected notesService = inject(NotesPriveesService);

  protected readonly CLE_CARNET = CLE_CARNET;

  @ViewChild('boardZone') boardZoneRef!: ElementRef<HTMLDivElement>;

  @ViewChild('panneau') panneauRef?: ElementRef<HTMLDivElement>;

  private largeurBoard = signal(900);

  // Seules les entités déjà révélées aux joueurs apparaissent ici.
  readonly cartesPersonnages = computed<CarteBoardJoueur[]>(() => {
    return this.personnageService.personnagesSignal()
      .filter(p => p.rencontre)
      .map((p, index) => this.construireCarte('personnage', p.nom, p, index));
  });

  readonly cartesDocuments = computed<CarteBoardJoueur[]>(() => {
    const decalage = this.cartesPersonnages().length;
    return this.documentService.documentsSignal()
      .filter(d => d.accessible)
      .map((d, index) => this.construireCarte('document', d.id, d, decalage + index));
  });

  readonly toutesLesCartes = computed<CarteBoardJoueur[]>(() => [
    ...this.cartesPersonnages(),
    ...this.cartesDocuments()
  ]);

  private construireCarte(type: TypeEntite, id: string | number, source: any, indexGlobal: number): CarteBoardJoueur {
    const positionSauvee = this.positionsJoueursService.getPosition(type, id);
    const colonnes = Math.max(1, Math.floor(this.largeurBoard() / (LARGEUR_CARTE + MARGE)));
    const rangementAuto = {
      x: MARGE + (indexGlobal % colonnes) * (LARGEUR_CARTE + MARGE),
      y: MARGE + Math.floor(indexGlobal / colonnes) * (HAUTEUR_CARTE + MARGE)
    };

    if (type === 'personnage') {
      const p = source as Personnage;
      return {
        type, id, titre: p.nom, sousTitre: p.profession,
        imageUrl: (p as any).fullImageUrl, grise: p.mort,
        x: positionSauvee?.x ?? rangementAuto.x,
        y: positionSauvee?.y ?? rangementAuto.y
      };
    } else {
      const d = source as Doc;
      return {
        type, id, titre: d.titre, sousTitre: 'Document',
        imageUrl: (d as any).fullImageUrl, grise: !d.accessible,
        x: positionSauvee?.x ?? rangementAuto.x,
        y: positionSauvee?.y ?? rangementAuto.y
      };
    }
  }

  private cle(type: TypeEntite, id: string | number): string {
    return `${type}:${id}`;
  }

  /** Clé de la note privée associée à une carte (« personnage:Nom », « document:id »). */
  cleNote(carte: CarteBoardJoueur): string {
    return carte.type === 'personnage' ? clePersonnage(String(carte.id)) : cleDocument(carte.id);
  }

  aUneNote(carte: CarteBoardJoueur): boolean {
    return this.notesService.aUneNote(this.cleNote(carte));
  }

  // --- Déplacement ---

  readonly positionTemporaire = signal<{ cle: string; x: number; y: number } | null>(null);

  onDragMoved(carte: CarteBoardJoueur, event: { distance: { x: number; y: number } }): void {
    this.positionTemporaire.set({
      cle: this.cle(carte.type, carte.id),
      x: carte.x + event.distance.x,
      y: carte.y + event.distance.y
    });
  }

  onDragEnded(carte: CarteBoardJoueur, event: CdkDragEnd): void {
    const nouvelleX = carte.x + event.distance.x;
    const nouvelleY = carte.y + event.distance.y;

    this.positionsJoueursService.enregistrerPosition(carte.type, carte.id, nouvelleX, nouvelleY);

    event.source.reset();
    this.positionTemporaire.set(null);
  }

  positionAffichee(carte: CarteBoardJoueur): { x: number; y: number } {
    const temp = this.positionTemporaire();
    if (temp && temp.cle === this.cle(carte.type, carte.id)) {
      return { x: temp.x, y: temp.y };
    }
    return { x: carte.x, y: carte.y };
  }

  // --- Sélection / liaison ---

  readonly carteSelectionneeCle = signal<string | null>(null);

  readonly carteSelectionnee = computed<CarteBoardJoueur | null>(() => {
    const cle = this.carteSelectionneeCle();
    if (!cle) return null;
    return this.toutesLesCartes().find(c => this.cle(c.type, c.id) === cle) ?? null;
  });

  // --- Détail affiché dans le panneau ---

  readonly detailPersonnage = computed<Personnage | null>(() => {
    const carte = this.carteSelectionnee();
    if (carte?.type !== 'personnage') return null;
    return this.personnageService.personnagesSignal().find(p => p.nom === carte.id) ?? null;
  });

  /** Uniquement ce que le MJ a débloqué. */
  readonly secretsReveles = computed(() => this.detailPersonnage()?.secrets.filter(s => s.debloque) ?? []);

  readonly detailDocument = computed<Doc | null>(() => {
    const carte = this.carteSelectionnee();
    if (carte?.type !== 'document') return null;
    return this.documentService.documentsSignal().find(d => d.id === carte.id) ?? null;
  });

  readonly imageAgrandie = signal<{ url: string; titre: string } | null>(null);

  agrandir(carte: CarteBoardJoueur): void {
    this.imageAgrandie.set({ url: carte.imageUrl, titre: carte.titre });
  }

  @HostListener('document:keydown.escape')
  fermerImage(): void {
    this.imageAgrandie.set(null);
  }

  readonly carteEnAttenteDeLien = signal<CarteBoardJoueur | null>(null);

  readonly carteEnAttenteCle = computed(() => {
    const c = this.carteEnAttenteDeLien();
    return c ? this.cle(c.type, c.id) : null;
  });

  cliquerCarte(carte: CarteBoardJoueur): void {
    const enAttente = this.carteEnAttenteDeLien();

    if (enAttente) {
      const memeCarte = enAttente.type === carte.type && String(enAttente.id) === String(carte.id);
      if (!memeCarte) {
        this.liensJoueursService.creerLien(enAttente.type, enAttente.id, carte.type, carte.id);
      }
      this.carteEnAttenteDeLien.set(null);
      return;
    }

    this.carteSelectionneeCle.set(this.cle(carte.type, carte.id));
    // Une nouvelle fiche se lit depuis le début.
    if (this.panneauRef) this.panneauRef.nativeElement.scrollTop = 0;
  }

  demarrerLien(carte: CarteBoardJoueur, event: Event): void {
    event.stopPropagation();
    this.carteEnAttenteDeLien.set(carte);
  }

  annulerLien(): void {
    this.carteEnAttenteDeLien.set(null);
  }

  fermerPanneau(): void {
    this.carteSelectionneeCle.set(null);
  }

  // --- Connexions affichées ---

  readonly connexionsAffichees = computed(() => {
    const cartesParCle = new Map(this.toutesLesCartes().map(c => [this.cle(c.type, c.id), c]));

    return this.liensJoueursService.liensSignal()
      .map(lien => {
        const source = cartesParCle.get(this.cle(lien.sourceType, lien.sourceId));
        const cible = cartesParCle.get(this.cle(lien.cibleType, lien.cibleId));
        if (!source || !cible) return null;

        const posSource = this.positionAffichee(source);
        const posCible = this.positionAffichee(cible);

        return {
          lien,
          x1: posSource.x + LARGEUR_CARTE / 2,
          y1: posSource.y + HAUTEUR_CARTE / 2,
          x2: posCible.x + LARGEUR_CARTE / 2,
          y2: posCible.y + HAUTEUR_CARTE / 2
        };
      })
      .filter((c): c is NonNullable<typeof c> => c !== null);
  });

  /** Largeur réellement occupée par les cartes : les fils doivent se voir aussi hors de l'écran. */
  readonly largeurContenu = computed(() => {
    const cartes = this.toutesLesCartes();
    if (cartes.length === 0) return 0;
    // Position enregistrée OU en cours de glissé : le tableau ne rétrécit pas sous le doigt pendant qu'on déplace.
    return Math.max(...cartes.map(c => Math.max(c.x, this.positionAffichee(c).x))) + LARGEUR_CARTE + MARGE * 2;
  });

  readonly hauteurBoard = computed(() => {
    const cartes = this.toutesLesCartes();
    if (cartes.length === 0) return 400;
    const maxY = Math.max(...cartes.map(c => this.positionAffichee(c).y));
    return maxY + HAUTEUR_CARTE + MARGE * 2;
  });

  // --- Liens de la sélection ---

  readonly liensDeLaSelection = computed(() => {
    const carte = this.carteSelectionnee();
    if (!carte) return [];

    const cartesParCle = new Map(this.toutesLesCartes().map(c => [this.cle(c.type, c.id), c]));

    return this.liensJoueursService.liensSignal()
      .filter(l =>
        (l.sourceType === carte.type && String(l.sourceId) === String(carte.id)) ||
        (l.cibleType === carte.type && String(l.cibleId) === String(carte.id))
      )
      .map(lien => {
        const estSource = lien.sourceType === carte.type && String(lien.sourceId) === String(carte.id);
        const autreCle = estSource ? this.cle(lien.cibleType, lien.cibleId) : this.cle(lien.sourceType, lien.sourceId);
        return { lien, autreCarte: cartesParCle.get(autreCle) ?? null };
      })
      .filter(l => l.autreCarte !== null);
  });

  modifierNoteLien(lienId: number, note: string): void {
    this.liensJoueursService.modifierNote(lienId, note);
  }

  supprimerLien(lienId: number): void {
    this.liensJoueursService.supprimerLien(lienId);
  }
}
