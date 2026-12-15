import { Component, computed, effect, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { PersonnageService, FicheCthulhu, Competence } from '../service/personnageService';
import { AuthService } from '../service/authService';
import { ficheACompleter } from './creationFiche';

@Component({
  standalone: true,
  selector: 'app-mon-personnage',
  templateUrl: '../html/monPerso.html',
  styleUrls: ['../css/personnage-detail.css', '../css/fiche-personnage.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, FormsModule]
})
export class MonPersonnageComponent {
  private personnageService = inject(PersonnageService);
  private authService = inject(AuthService);
  private router = inject(Router);

  /** Bascule entre la vue résumé (existante) et la fiche complète. */
  readonly afficherFicheComplete = signal(true);

  /** Mode d'édition des jauges : PV, PM, Santé mentale. */
  readonly editionStats = signal(false);

  /** Valeurs locales pendant l'édition (initialisées à l'ouverture). */
  pvEdition = 0;
  pmEdition = 0;
  smEdition = 0;

  readonly personnage = computed(() => {
    const nom = this.authService.nomPersonnage();
    if (!nom) return undefined;
    return this.personnageService.personnagesSignal()
      .find(p => p.nom.toLowerCase() === nom.toLowerCase());
  });

  constructor() {
    effect(() => {
      // Le MJ n'a pas de personnage : on l'envoie sur l'administration.
      if (this.authService.estMJ()) {
        this.router.navigateByUrl('/admin');
        return;
      }

      // Première connexion d'un joueur : tant que son personnage n'a pas de fiche (pvMax non renseigné),
      // on l'envoie sur la page de création.
      if (this.authService.role() !== 'joueur') return;
      const p = this.personnage();
      if (p && ficheACompleter(p.fiche)) {
        this.router.navigateByUrl('/creation-personnage');
      }
    });
  }

  readonly secretsDebloques = computed(() => {
    return this.personnage()?.secrets ?? [];
  });

  readonly fiche = computed<FicheCthulhu | undefined>(() => {
    return this.personnage()?.fiche;
  });

  /** Pourcentage de PV, pour la mini-barre de vie dans la vue résumé. */
  pvPct(pv: number, pvMax: number): number {
    if (!pvMax) return 0;
    return Math.max(0, Math.min(100, Math.round((pv / pvMax) * 100)));
  }

  couleurBarre(pct: number): string {
    if (pct > 50) return '#5cb85c';
    if (pct > 25) return '#f0ad4e';
    return '#a00000';
  }

  /** Regroupe les compétences en 3 colonnes équilibrées, comme sur la fiche papier. */
  competencesEnColonnes = computed(() => {
    const f = this.fiche();
    if (!f?.competences?.length) return [];

    const triees = [...f.competences].sort((a, b) =>
      a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' })
    );

    const nbColonnes = 3;
    const tailleColonne = Math.ceil(triees.length / nbColonnes);
    const colonnes: (typeof triees)[] = [];

    for (let i = 0; i < nbColonnes; i++) {
      const debut = i * tailleColonne;
      const tranche = triees.slice(debut, debut + tailleColonne);
      if (tranche.length > 0) {
        colonnes.push(tranche);
      }
    }

    return colonnes;
  });

  basculerVue(): void {
    this.afficherFicheComplete.update(v => !v);
  }

  /** Ouvre le panneau d'édition des jauges et initialise les valeurs courantes. */
  ouvrirEditionStats(): void {
    const f = this.fiche();
    if (!f) return;
    this.pvEdition = f.pv;
    this.pmEdition = f.pm;
    this.smEdition = f.santeMentale;
    this.editionStats.set(true);
  }

  fermerEditionStats(): void {
    this.editionStats.set(false);
  }

  /** Envoie les nouvelles valeurs au serveur et ferme le panneau. */
  enregistrerStats(): void {
    const p = this.personnage();
    const f = this.fiche();
    if (!p || !f) return;

    // Clamp : on ne peut pas dépasser le max ni descendre sous 0
    const pvFinal = Math.max(0, Math.min(this.pvEdition, f.pvMax));
    const pmFinal = Math.max(0, Math.min(this.pmEdition, f.pmMax));
    const smFinal = Math.max(0, Math.min(this.smEdition, f.santeMentaleMax));

    this.personnageService.mettreAJourStats(p.nom, pvFinal, pmFinal, smFinal);
    this.editionStats.set(false);
  }
}