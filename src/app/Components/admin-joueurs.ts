import { Component, computed, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PersonnageService, Personnage, Competence, Pouvoir } from '../service/personnageService';
import { AuthService } from '../service/authService';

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
  private authService = inject(AuthService);

  /** Tous les personnages qui ont une fiche complète (joueurs et PNJ confondus). */
  private readonly avecFiche = computed(() =>
    this.personnageService.personnagesSignal().filter(p => p.fiche)
  );

  /**
   * Joueurs : personnages jouables (ceux proposés sur l'écran de connexion).
   * Tant que le serveur n'a pas envoyé la liste, on affiche tout comme avant.
   */
  readonly joueurs = computed(() => {
    const noms = this.authService.nomsJoueurs();
    const liste = this.avecFiche();
    return noms ? liste.filter(p => noms.includes(p.nom)) : liste;
  });

  /** PNJ : personnages avec une fiche renseignée qui ne sont pas jouables. */
  readonly pnj = computed(() => {
    const noms = this.authService.nomsJoueurs();
    if (!noms) return [];
    return this.avecFiche().filter(p => !noms.includes(p.nom));
  });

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

  /**
   * Habiletés d'un personnage : compétences réellement développées
   * (score actuel supérieur au score de base), de la plus haute à la plus basse.
   */
  habiletes(p: Personnage): Competence[] {
    const comps = p.fiche?.competences ?? [];
    return comps
      .filter(c => Number(c.valeur) > Number(c.base))
      .sort((a, b) => Number(b.valeur) - Number(a.valeur));
  }

  /** Pouvoirs / sorts / capacités spéciales renseignés sur la fiche. */
  pouvoirs(p: Personnage): Pouvoir[] {
    return p.fiche?.pouvoirs ?? [];
  }

  /** Il y a quelque chose à afficher dans le bloc « Habiletés et pouvoirs » ? */
  aDesHabiletes(p: Personnage): boolean {
    return this.habiletes(p).length > 0
      || this.pouvoirs(p).length > 0
      || (p.fiche?.armes?.length ?? 0) > 0;
  }
}