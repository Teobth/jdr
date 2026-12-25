import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LieuService } from '../../../core/services/lieu.service';
import { AdminLieuComponent } from '../admin-lieu/admin-lieu';

@Component({
  standalone: true,
  selector: 'app-admin-affiche',
  imports: [RouterModule, FormsModule, AdminLieuComponent],
  templateUrl: './admin-affiche.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['../../../../styles/admin.css']
})
export class AfficheComponent {
  private lieuService = inject(LieuService);

  // Liste des affiches (réactive : se met à jour à la création d'une nouvelle affiche)
  readonly options = this.lieuService.optionsSignal;

  // L'affiche diffusée vient du serveur (et non du sessionStorage, qui pouvait être périmé
  // après un redémarrage du serveur ou un changement de MJ/onglet).
  readonly selectedDisplayId = this.lieuService.displayId;

  onDisplayChange(newId: number | string | undefined | null): void {
    if (newId === undefined || newId === null || newId === '') return;
    const id = Number(newId);
    if (Number.isNaN(id)) return;

    this.lieuService.displayId.set(id);
    this.lieuService.sendDisplayChoice({
      type: 'UPDATE_DISPLAY_ID_COMMAND',
      displayId: id
    });
  }
}