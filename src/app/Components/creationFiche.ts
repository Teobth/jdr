import { Component, computed, effect, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../service/authService';
import { COMPETENCES_BASE, FicheCthulhu, PersonnageService } from '../service/personnageService';
import { CreationFicheService } from '../service/creationFicheService';

/** Une fiche est "à compléter" tant qu'elle n'existe pas ou que ses PV max ne sont pas renseignés. */
export function ficheACompleter(fiche?: FicheCthulhu | null): boolean {
  return !fiche || !fiche.pvMax;
}

const CARACS = ['FOR', 'CON', 'DEX', 'APP', 'POU', 'TAI', 'INT', 'EDU'] as const;
const PLAFOND_COMPETENCE = 75;

const de = (faces: number) => 1 + Math.floor(Math.random() * faces);
const lancer3d6x5 = () => (de(6) + de(6) + de(6)) * 5;
const lancer2d6plus6x5 = () => (de(6) + de(6) + 6) * 5;

@Component({
  standalone: true,
  selector: 'app-creation-fiche',
  templateUrl: '../html/creationFiche.html',
  styleUrls: ['../css/creationFiche.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, FormsModule]
})
export class CreationFicheComponent {
  private router = inject(Router);
  private authService = inject(AuthService);
  private personnageService = inject(PersonnageService);
  private creationService = inject(CreationFicheService);

  readonly caracs = CARACS;
  readonly plafond = PLAFOND_COMPETENCE;

  readonly personnage = computed(() => {
    const nom = this.authService.nomPersonnage();
    if (!nom) return undefined;
    return this.personnageService.personnagesSignal()
      .find(p => p.nom.toLowerCase() === nom.toLowerCase());
  });

  // --- Saisie ---
  age = 25;
  occupation = '';
  residence = '';
  lieuNaissance = '';
  sexe = '';

  carac: Record<string, number> = { FOR: 0, CON: 0, DEX: 0, APP: 0, POU: 0, TAI: 0, INT: 0, EDU: 0 };
  chance = 0;

  /** Points ajoutés par le joueur à chaque compétence, par nom. */
  ajouts: Record<string, number> = {};

  equipementTexte = '';
  profil: Record<string, string> = {
    description: '',
    traits: '',
    ideologieCroyances: '',
    personnesImportantes: '',
    lieuxSignificatifs: '',
    biensPrecieux: '',
    phobiesManies: ''
  };

  envoye = false;
  private initialise = false;

  constructor() {
    effect(() => {
      const p = this.personnage();

      // Le MJ n'a pas de fiche à créer
      if (this.authService.role() === 'mj') {
        this.router.navigateByUrl('/');
        return;
      }
      if (!p) return;

      // Fiche créée (par ce joueur, ou déjà existante) : retour à la page du personnage
      if (!ficheACompleter(p.fiche)) {
        this.router.navigateByUrl('/');
        return;
      }

      if (!this.initialise) {
        this.initialise = true;
        if (p.age) this.age = p.age;
        if (p.profession) this.occupation = p.profession;
      }
    });
  }

  // --- Dés ---

  lancerCarac(k: string): void {
    this.carac[k] = (k === 'TAI' || k === 'INT' || k === 'EDU') ? lancer2d6plus6x5() : lancer3d6x5();
  }

  lancerToutes(): void {
    for (const k of CARACS) this.lancerCarac(k);
    this.lancerChance();
  }

  lancerChance(): void {
    this.chance = lancer3d6x5();
  }

  formuleDe(k: string): string {
    return (k === 'TAI' || k === 'INT' || k === 'EDU') ? '(2D6+6)×5' : '3D6×5';
  }

  // --- Valeurs dérivées (mêmes règles que le serveur, qui recalcule de toute façon) ---

  get pvMax(): number { return Math.floor((this.carac['CON'] + this.carac['TAI']) / 10); }
  get pmMax(): number { return Math.floor(this.carac['POU'] / 5); }
  get santeMentale(): number { return this.carac['POU']; }

  get mouvement(): number {
    const { DEX, FOR, TAI } = this.carac;
    if (DEX < TAI && FOR < TAI) return 7;
    if (DEX > TAI && FOR > TAI) return 9;
    return 8;
  }

  get impactEtCarrure(): { impact: string; carrure: number } {
    const s = this.carac['FOR'] + this.carac['TAI'];
    if (s <= 64) return { impact: '-2', carrure: -2 };
    if (s <= 84) return { impact: '-1', carrure: -1 };
    if (s <= 124) return { impact: '0', carrure: 0 };
    if (s <= 164) return { impact: '+1D4', carrure: 1 };
    return { impact: '+1D6', carrure: 2 };
  }

  get caracsTirees(): boolean {
    return CARACS.every(k => this.carac[k] >= 15);
  }

  // --- Compétences ---

  /** Compétences avec leur base réelle (Esquive = DEX/2, Langue maternelle = ÉDU). Le Mythe de Cthulhu est exclu. */
  get competences(): { nom: string; base: number }[] {
    return COMPETENCES_BASE
      .filter(c => c.nom !== 'Mythe de Cthulhu')
      .map(c => {
        if (c.nom === 'Esquive') return { nom: c.nom, base: Math.floor(this.carac['DEX'] / 2) };
        if (c.nom === 'Langue maternelle') return { nom: c.nom, base: this.carac['EDU'] };
        return { nom: c.nom, base: c.base };
      });
  }

  valeurCompetence(c: { nom: string; base: number }): number {
    return Math.max(c.base, Math.min(PLAFOND_COMPETENCE, c.base + (this.ajouts[c.nom] ?? 0)));
  }

  /** Fixe la valeur totale voulue pour une compétence (en %), bornée entre sa base et le plafond. */
  definirValeur(c: { nom: string; base: number }, valeur: number | string): void {
    const v = Math.round(Number(valeur) || 0);
    const borne = Math.max(c.base, Math.min(PLAFOND_COMPETENCE, v));
    this.ajouts[c.nom] = borne - c.base;
  }

  ajusterCompetence(c: { nom: string; base: number }, delta: number): void {
    this.definirValeur(c, this.valeurCompetence(c) + delta);
  }

  /** Points de compétences disponibles : métier (ÉDU×4) + intérêts personnels (INT×2). */
  get budget(): number { return this.carac['EDU'] * 4 + this.carac['INT'] * 2; }

  get depense(): number {
    return this.competences.reduce((total, c) => total + (this.valeurCompetence(c) - c.base), 0);
  }

  get restant(): number { return this.budget - this.depense; }

  // --- Validation / envoi ---

  get erreurs(): string[] {
    const e: string[] = [];
    if (!this.occupation.trim()) e.push('Renseigne ton occupation.');
    if (!this.caracsTirees) e.push('Tire (ou saisis) toutes tes caractéristiques (15 minimum chacune).');
    if (this.chance < 15) e.push('Tire ta Chance.');
    if (this.restant < 0) e.push(`Tu as dépensé ${-this.restant} point(s) de compétences de trop.`);
    return e;
  }

  get peutValider(): boolean {
    return this.erreurs.length === 0 && !this.envoye;
  }

  valider(): void {
    const p = this.personnage();
    if (!p || !this.peutValider) return;

    const caracteristiques: Record<string, number> = {};
    for (const k of CARACS) caracteristiques[k] = this.carac[k];

    this.creationService.creerFiche(p.nom, {
      age: this.age,
      occupation: this.occupation.trim(),
      residence: this.residence.trim(),
      lieuNaissance: this.lieuNaissance.trim(),
      sexe: this.sexe.trim(),
      caracteristiques,
      chance: this.chance,
      competences: this.competences.map(c => ({ nom: c.nom, base: c.base, valeur: this.valeurCompetence(c) })),
      equipement: this.equipementTexte.split('\n').map(l => l.trim()).filter(l => l.length > 0),
      profil: { ...this.profil }
    });

    // La redirection vers la fiche se fait via l'effet du constructeur, dès que le serveur confirme.
    this.envoye = true;
  }
}