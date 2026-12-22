import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Carte, CarteService, Pion } from '../service/carteService';

/** Outils du MJ sur la carte en cours d'édition : PNJ, combat (initiative, tours) et brouillard de guerre. */
@Component({
  standalone: true,
  selector: 'app-admin-combat',
  imports: [FormsModule],
  templateUrl: '../html/admin-combat.html',
  styleUrls: ['../css/admin-combat.css'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class AdminCombatComponent {
  private carteService = inject(CarteService);

  readonly carte = input.required<Carte>();

  /** true : le prochain clic sur la carte révèle une zone au lieu de sélectionner un pion. */
  readonly modeReveler = model(false);
  readonly rayonReveler = model(2);

  // Formulaire PNJ
  nom = '';
  pv = 10;
  dex = 50;
  q = 0;
  r = 0;
  visible = true;

  protected readonly pnjs = computed<Pion[]>(() => this.carte().pions.filter(p => p.pnj));
  protected readonly combat = computed(() => this.carte().combat);
  protected readonly combatActif = computed(() => !!this.combat()?.actif);
  protected readonly courant = computed(() => this.carteService.combattantCourant(this.carte()));
  protected readonly brouillard = computed(() => this.carte().brouillard);

  protected ajouterPnj(): void {
    const nom = this.nom.trim();
    if (!nom) return;
    this.carteService.mjAjouterPnj(this.carte().id, {
      nom, pv: this.pv, pvMax: this.pv, dex: this.dex, q: this.q, r: this.r, visible: this.visible
    });
    this.nom = '';
  }

  protected retirer(nom: string): void {
    this.carteService.mjRetirerPion(this.carte().id, nom);
  }

  protected changerPv(p: Pion, delta: number): void {
    const pvMax = p.pvMax ?? 1;
    this.carteService.mjModifierPnj(this.carte().id, p.nomPersonnage, { pv: Math.max(0, Math.min(pvMax, (p.pv ?? 0) + delta)) });
  }

  protected fixerPv(p: Pion, valeur: string): void {
    const n = Number(valeur);
    if (Number.isFinite(n)) this.carteService.mjModifierPnj(this.carte().id, p.nomPersonnage, { pv: n });
  }

  protected basculerVisible(p: Pion): void {
    this.carteService.mjModifierPnj(this.carte().id, p.nomPersonnage, { visible: p.visible === false });
  }

  // --- Combat ---

  protected demarrer(): void { this.carteService.mjDemarrerCombat(this.carte().id); }
  protected terminer(): void { this.carteService.mjTerminerCombat(this.carte().id); }
  protected suivant(): void { this.carteService.mjTourSuivant(this.carte().id); }
  protected precedent(): void { this.carteService.mjTourPrecedent(this.carte().id); }

  protected changerInitiative(nom: string, valeur: string): void {
    const n = Number(valeur);
    if (Number.isFinite(n)) this.carteService.mjModifierInitiative(this.carte().id, nom, n);
  }

  // --- Brouillard ---

  protected basculerBrouillard(actif: boolean): void {
    this.carteService.mjConfigurerBrouillard(this.carte().id, actif, this.brouillard()?.rayonVision ?? 4);
  }

  protected changerRayonVision(valeur: string): void {
    const n = Math.max(1, Math.min(30, Number(valeur) || 4));
    this.carteService.mjConfigurerBrouillard(this.carte().id, !!this.brouillard()?.actif, n);
  }

  protected reinitialiser(): void {
    this.carteService.mjReinitialiserBrouillard(this.carte().id);
  }
}
