import { ChangeDetectionStrategy, Component, computed, inject, input, model, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Carte, CarteService, ChampsPnj, Pion } from '../../../core/services/carte.service';
import { AuthService } from '../../../core/auth/auth.service';
import { PersonnageService } from '../../../core/services/personnage.service';

/** Outils du MJ sur la carte en cours d'édition : PNJ, combat (initiative, tours) et brouillard de guerre. */
@Component({
  standalone: true,
  selector: 'app-admin-combat',
  imports: [FormsModule],
  templateUrl: './admin-combat.html',
  styleUrls: ['./admin-combat.css'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class AdminCombatComponent {
  private carteService = inject(CarteService);
  private authService = inject(AuthService);
  private personnageService = inject(PersonnageService);

  readonly carte = input.required<Carte>();

  /** true : le prochain clic sur la carte révèle une zone au lieu de sélectionner un pion. */
  readonly modeReveler = model(false);
  readonly rayonReveler = model(2);

  /** Le PNJ est prêt : la carte attend le clic qui dira où le poser. */
  readonly placerPnj = output<ChampsPnj>();

  // Formulaire PNJ
  /** Personnage non joueur choisi ("" = monstre ou créature, au nom libre). */
  personnage = '';
  nom = '';
  pv = 10;
  dex = 50;
  visible = true;

  /** Les personnages non joueurs qui ne sont pas encore sur cette carte. */
  protected readonly personnagesPnj = computed(() => {
    const joueurs = new Set(this.authService.nomsJoueurs() ?? []);
    const poses = new Set(this.carte().pions.map(p => p.nomPersonnage));
    return this.personnageService.personnagesSignal().filter(p => !joueurs.has(p.nom) && !poses.has(p.nom));
  });

  /** Choisir un personnage reprend les PV et la DEX de sa fiche. */
  protected choisirPersonnage(nom: string): void {
    this.personnage = nom;
    const fiche = this.personnageService.personnagesSignal().find(p => p.nom === nom)?.fiche;
    this.pv = fiche?.pvMax || 10;
    this.dex = fiche?.caracteristiques?.DEX || 50;
  }

  protected readonly pnjs = computed<Pion[]>(() => this.carte().pions.filter(p => p.pnj));
  protected readonly combat = computed(() => this.carte().combat);
  protected readonly combatActif = computed(() => !!this.combat()?.actif);
  protected readonly courant = computed(() => this.carteService.combattantCourant(this.carte()));
  protected readonly brouillard = computed(() => this.carte().brouillard);

  protected ajouterPnj(): void {
    const nom = this.personnage || this.nom.trim();
    if (!nom) return;
    this.placerPnj.emit({ nom, pv: this.pv, pvMax: this.pv, dex: this.dex, visible: this.visible });
    this.personnage = '';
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
