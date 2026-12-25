import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { HistoireDisponible, HistoireService } from '../../../core/services/histoire.service';

/** Gestion des histoires : créer, dupliquer, renommer, supprimer (la suppression passe par une corbeille côté serveur). */
@Component({
  standalone: true,
  selector: 'app-admin-histoires',
  imports: [FormsModule, DatePipe],
  templateUrl: './admin-histoires.html',
  styleUrls: ['./admin-histoires.css'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class AdminHistoiresComponent {
  protected service = inject(HistoireService);

  protected nouveauNom = '';

  /** Histoire en cours d'édition (renommage ou duplication) et ce qu'on veut en faire. */
  protected readonly action = signal<{ id: number; genre: 'renommer' | 'dupliquer' } | null>(null);
  protected nomSaisi = '';
  protected copierMedias = true;
  protected remiseAZero = false;

  protected readonly enCours = computed(() => this.service.histoireId());

  protected creer(): void {
    const nom = this.nouveauNom.trim();
    if (!nom) return;
    this.service.creer(nom);
    this.nouveauNom = '';
  }

  protected ouvrir(id: number, genre: 'renommer' | 'dupliquer', nomActuel: string): void {
    this.action.set({ id, genre });
    this.nomSaisi = genre === 'dupliquer' ? `${nomActuel} (copie)` : nomActuel;
    this.copierMedias = true;
    this.remiseAZero = false;
  }

  protected annuler(): void {
    this.action.set(null);
  }

  protected valider(): void {
    const a = this.action();
    const nom = this.nomSaisi.trim();
    if (!a || !nom) return;
    if (a.genre === 'renommer') this.service.renommer(a.id, nom);
    else this.service.dupliquer(a.id, nom, { copierMedias: this.copierMedias, remiseAZero: this.remiseAZero });
    this.action.set(null);
  }

  protected figerDepart(h: HistoireDisponible): void {
    if (h.depart && !confirm(`Remplacer l'état de départ de « ${h.nom} » par son état actuel ?\n\nL'ancien état de départ sera perdu.`)) return;
    this.service.figerDepart(h.id);
  }

  protected revenirDepart(h: HistoireDisponible): void {
    if (confirm(`Remettre « ${h.nom} » à son état de départ ?\n\nTout ce qui s'est passé depuis est annulé et les joueurs sont déconnectés. L'état actuel est gardé dans _sauvegardes.`)) {
      this.service.revenirDepart(h.id);
    }
  }

  protected supprimer(id: number, nom: string): void {
    if (confirm(`Supprimer l'histoire « ${nom} » ?\n\nSon dossier est déplacé dans la corbeille du serveur : il peut être récupéré à la main.`)) {
      this.service.supprimer(id);
    }
  }
}
