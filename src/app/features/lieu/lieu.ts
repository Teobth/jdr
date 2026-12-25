import { Component, inject, computed, signal, effect, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Lieu, LieuService } from '../../core/services/lieu.service';
import { ImageBuilderService } from '../../core/services/image-builder.service';
import { PersonnageService } from '../../core/services/personnage.service';
import { AuthService } from '../../core/auth/auth.service';
import { CarteService } from '../../core/services/carte.service';
import { NotesPriveesComponent } from '../../shared/components/notes-privees/notes-privees';

@Component({
  standalone: true,
  selector: 'app-home',
  templateUrl: './lieu.html',
  styleUrls: ['./lieu.css', './lieu-scene.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, RouterModule, NotesPriveesComponent]
})

export class LieuComponent {
  private lieuService = inject(LieuService);
  private imageBuilder = inject(ImageBuilderService);
  private personnageService = inject(PersonnageService);
  private carteService = inject(CarteService);
  private auth = inject(AuthService);

  protected readonly estJoueur = computed(() => this.auth.role() === 'joueur');

  /** Lieu relu par le joueur ; null = celui que le MJ affiche. */
  private readonly consulteId = signal<number | null>(null);
  protected readonly personneOuverte = signal<string | null>(null);

  private readonly affiches = computed(() => this.lieuService.optionsSignal());

  readonly detailsAffiche = computed(() => {
    const id = this.consulteId() ?? this.lieuService.lieuActuel()?.id;
    return this.affiches().find((a: Lieu) => Number(a.id) === Number(id));
  });

  protected readonly estIci = computed(() => Number(this.detailsAffiche()?.id) === Number(this.lieuService.lieuActuel()?.id));

  protected readonly trouvailles = computed(() => (this.detailsAffiche()?.indices ?? []).filter(i => i.trouve));

  protected readonly visites = computed(() => this.affiches().filter((a: Lieu) => a.visite));

  protected readonly presents = computed(() => {
    if (!this.estIci()) return [];
    const noms = this.detailsAffiche()?.presents ?? [];
    return this.personnageService.personnagesSignal().filter(p => noms.includes(p.nom) && p.rencontre);
  });

  protected readonly fiche = computed(() => this.presents().find(p => p.nom === this.personneOuverte()) ?? null);

  /** Les joueurs ne reçoivent que la carte active : le bouton n'apparaît que si c'est celle du lieu. */
  protected readonly carteDisponible = computed(() => {
    const carteId = this.detailsAffiche()?.carteId;
    return this.estIci() && carteId != null && this.carteService.cartesSignal().some(c => c.active && c.id === carteId);
  });

  constructor() {
    // Quand le MJ change de lieu, tout le monde y revient.
    effect(() => {
      this.lieuService.displayId();
      this.consulteId.set(null);
      this.personneOuverte.set(null);
    });
  }

  protected consulter(id: number): void {
    this.consulteId.set(Number(id) === Number(this.lieuService.lieuActuel()?.id) ? null : id);
    this.personneOuverte.set(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected basculerPersonne(nom: string): void {
    this.personneOuverte.update(n => n === nom ? null : nom);
  }

  protected fouiller(lieu: Lieu, competence: string): void {
    this.lieuService.fouiller(lieu.id, competence);
  }

  protected getUrl(l: Lieu) {
    return this.imageBuilder.generateImageUrl(l.imageUrl || '');
  }
}
