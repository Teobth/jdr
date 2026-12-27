import { Component, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { RouterModule } from '@angular/router';
import { HistoireService } from '../../core/services/histoire.service';
import { AtmosphereService, NIVEAUX_DEPERISSEMENT } from '../../core/services/atmosphere.service';
import { AdminHistoiresComponent } from './admin-histoires/admin-histoires';

@Component({
  standalone: true,
  selector: 'app-admin',
  imports: [RouterModule, AdminHistoiresComponent],
  templateUrl: './admin.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['../../../styles/admin.css', './admin-histoires-bouton.css', './admin-atmosphere.css']
})
export class AdminComponent {
  protected histoireService = inject(HistoireService);

  protected atmosphere = inject(AtmosphereService);
  protected readonly niveaux = NIVEAUX_DEPERISSEMENT;

  /** Affiche le panneau de gestion des histoires (créer, dupliquer, renommer, supprimer). */
  protected gestionHistoires = signal(false);

  onChoisirHistoire(ev: Event): void {
    const id = Number((ev.target as HTMLSelectElement).value);
    const nom = this.histoireService.histoires().find(h => h.id === id)?.nom ?? '';
    if (!id) return;
    if (confirm(`Passer à l'histoire « ${nom} » ?\n\nToutes les données affichées seront remplacées par celles de cette histoire, et les joueurs connectés seront déconnectés.`)) {
      this.histoireService.choisirHistoire(id);
    } else {
      // Annulé : on remet la liste sur l'histoire en cours.
      (ev.target as HTMLSelectElement).value = String(this.histoireService.histoireId());
    }
  }
}
