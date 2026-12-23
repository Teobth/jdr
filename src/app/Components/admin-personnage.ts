import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Personnage, PersonnageService } from '../service/personnageService';
import { AuthService } from '../service/authService';
import { RouterModule } from '@angular/router';

@Component({
  standalone: true,
  selector: 'app-admin-personnages',
  imports: [CommonModule, RouterModule],
  templateUrl: '../html/admin-personnage.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['../css/admin.css']
})
export class AdminPersonnagesComponent {
  private personnageService = inject(PersonnageService);
  private authService = inject(AuthService);

  readonly afficherSeulementRencontre = signal(false);

  readonly personnageFiltre = computed(() => {
    const tous = this.personnageService.personnagesSignal();
    const filtre = this.afficherSeulementRencontre();
    return filtre ? tous.filter(p => p.rencontre) : tous;
  });

  basculerFiltre(): void {
    this.afficherSeulementRencontre.update(v => !v);
  }

  basculerRencontre(p: Personnage): void {
    this.personnageService.toggleRencontre(p);
  }

  basculerMort(p: Personnage): void {
    this.personnageService.toggleMort(p);
  }

  toggleSecret(personnageNom: string, secretCle: string): void {
    this.personnageService.toggleSecretDebloque(personnageNom, secretCle);
  }

  /** Ce personnage figure-t-il sur l'écran de connexion ? (les personnages de joueurs y sont toujours) */
  estSurEcranConnexion(p: Personnage): boolean {
    return (this.authService.nomsJoueurs() ?? []).includes(p.nom);
  }

  /** Débloque / rebloque le personnage pour qu'un joueur puisse l'incarner (PNJ, après une mort…). */
  basculerJouable(p: Personnage): void {
    this.authService.mjBasculerJouable(p.nom);
  }
}
