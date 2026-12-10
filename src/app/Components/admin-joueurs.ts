import { Component, computed, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PersonnageService } from '../service/personnageService';

@Component({
  standalone: true,
  selector: 'app-admin-joueurs',
  imports: [CommonModule, RouterLink],
  templateUrl: '../html/admin-joueurs.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['../css/admin-joueurs.css']
})
export class AdminJoueursComponent {
  private personnageService = inject(PersonnageService);

  /** Uniquement les personnages qui ont une fiche complète. */
  readonly joueurs = computed(() =>
    this.personnageService.personnagesSignal().filter(p => p.fiche)
  );

  /** Pourcentage de PV restants, pour la barre de vie. */
  pvPct(pv: number, pvMax: number): number {
    if (!pvMax) return 0;
    return Math.max(0, Math.min(100, Math.round((pv / pvMax) * 100)));
  }

  /** Pourcentage de santé mentale restante. */
  smPct(sm: number, smMax: number): number {
    if (!smMax) return 0;
    return Math.max(0, Math.min(100, Math.round((sm / smMax) * 100)));
  }

  /** Couleur de la barre selon le niveau restant. */
  couleurBarre(pct: number): string {
    if (pct > 50) return '#5cb85c';
    if (pct > 25) return '#f0ad4e';
    return '#a00000';
  }
}