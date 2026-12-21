import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { HistoireService } from '../service/histoireService';

@Component({
  standalone: true,
  selector: 'app-admin',
  imports: [RouterModule],
  templateUrl: '../html/admin.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['../css/admin.css']
})
export class AdminComponent {
  protected histoireService = inject(HistoireService);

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