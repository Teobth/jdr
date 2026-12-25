import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Indice, Lieu, LieuService } from '../../../core/services/lieu.service';
import { PersonnageService } from '../../../core/services/personnage.service';
import { DocumentService } from '../../../core/services/document.service';
import { SonsService } from '../../../core/services/sons.service';
import { CarteService } from '../../../core/services/carte.service';

interface Brouillon { id?: number; titre: string; competence: string; texte: string; documentId: number | null; }

const vierge = (): Brouillon => ({ titre: '', competence: '', texte: '', documentId: null });

const COMPETENCES_COURANTES = ['Trouver Objet Caché', 'Bibliothèque', 'Écouter', 'Psychologie', 'Occultisme', 'Histoire', 'Pister', 'Mythe de Cthulhu'];

/** Préparation d'un lieu : indices, personnes présentes, ambiance et carte. */
@Component({
  standalone: true,
  selector: 'app-admin-lieu',
  imports: [FormsModule],
  templateUrl: './admin-lieu.html',
  styleUrls: ['./admin-lieu.css'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class AdminLieuComponent {
  protected lieuService = inject(LieuService);
  private personnageService = inject(PersonnageService);
  protected documentService = inject(DocumentService);
  protected sonsService = inject(SonsService);
  protected carteService = inject(CarteService);

  protected readonly ouvert = signal(false);
  /** Lieu préparé ; null = celui affiché aux joueurs (on peut en préparer un autre sans le montrer). */
  protected readonly choisiId = signal<number | null>(null);
  protected readonly brouillon = signal<Brouillon | null>(null);

  protected readonly lieux = computed(() => this.lieuService.optionsSignal());
  protected readonly lieu = computed(() => {
    const id = this.choisiId() ?? this.lieuService.displayId();
    return this.lieux().find((a: Lieu) => Number(a.id) === Number(id)) ?? this.lieux()[0] ?? null;
  });

  protected readonly absents = computed(() => {
    const presents = new Set(this.lieu()?.presents ?? []);
    return this.personnageService.personnagesSignal().map(p => p.nom).filter(n => !presents.has(n)).sort((a, b) => a.localeCompare(b, 'fr'));
  });

  protected readonly competences = computed(() => {
    const noms = new Set(COMPETENCES_COURANTES);
    for (const p of this.personnageService.personnagesSignal()) {
      for (const c of p.fiche?.competences ?? []) noms.add(c.nom);
    }
    return [...noms].sort((a, b) => a.localeCompare(b, 'fr'));
  });

  protected choisir(id: number): void {
    this.choisiId.set(Number(id) === Number(this.lieuService.displayId()) ? null : Number(id));
    this.brouillon.set(null);
  }

  protected regler(lieu: Lieu, changement: { sonId?: number | null; carteId?: Lieu['carteId'] }): void {
    const { sonId, carteId } = { sonId: lieu.sonId ?? null, carteId: lieu.carteId ?? null, ...changement };
    this.lieuService.reglerLieu(lieu.id, sonId, carteId);
  }

  protected ajouterPersonne(lieu: Lieu, liste: HTMLSelectElement): void {
    if (liste.value) this.lieuService.definirPresence(lieu.id, liste.value, true);
    liste.value = '';
  }

  protected nouveau(): void {
    this.brouillon.set(vierge());
  }

  protected modifier(i: Indice): void {
    this.brouillon.set({ id: i.id, titre: i.titre, competence: i.competence ?? '', texte: i.texte, documentId: i.documentId });
  }

  protected enregistrer(lieu: Lieu): void {
    const b = this.brouillon();
    if (!b || !b.titre.trim() || !b.competence.trim()) return;
    this.lieuService.enregistrerIndice(lieu.id, b);
    this.brouillon.set(null);
  }

  protected supprimer(lieu: Lieu, i: Indice): void {
    if (confirm(`Supprimer l'indice « ${i.titre} » ?`)) this.lieuService.supprimerIndice(lieu.id, i.id);
  }

  protected activerCarte(id: Lieu['carteId']): void {
    this.carteService.mjActiverCarte(id as number);
  }
}
