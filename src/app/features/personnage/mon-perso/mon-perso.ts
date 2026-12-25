import { Component, computed, effect, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { PersonnageService, FicheCthulhu, Competence } from '../../../core/services/personnage.service';
import { AuthService } from '../../../core/auth/auth.service';
import { DesService } from '../../../core/services/des.service';
import { ChargeurComponent } from '../chargeur/chargeur';
import { ficheACompleter } from '../creation-fiche/creation-fiche';

/** Sections de la fiche, pour la navigation rapide (collante) sur téléphone. */
const SECTIONS_FICHE = [
  { id: 'fiche-carac', libelle: 'Caract.' },
  { id: 'fiche-vitalite', libelle: 'Vitalité' },
  { id: 'fiche-competences', libelle: 'Compét.' },
  { id: 'fiche-armes', libelle: 'Armes' },
  { id: 'fiche-equipement', libelle: 'Équip.' },
  { id: 'fiche-profil', libelle: 'Profil' }
];

type Jauge = 'pv' | 'pm' | 'sm';

@Component({
  standalone: true,
  selector: 'app-mon-personnage',
  templateUrl: './mon-perso.html',
  styleUrls: ['../../../../styles/personnage-detail.css', './fiche-personnage.css', './fiche-mobile.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, FormsModule, ChargeurComponent]
})
export class MonPersonnageComponent {
  private personnageService = inject(PersonnageService);
  private authService = inject(AuthService);
  private router = inject(Router);
  protected des = inject(DesService);

  protected readonly sections = SECTIONS_FICHE;

  /** Bascule entre la vue résumé (existante) et la fiche complète. */
  readonly afficherFicheComplete = signal(true);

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

  /** Teste une compétence ou une caractéristique : le serveur tire les dés et partage le résultat. */
  tester(nom: string): void {
    this.des.lancerCompetence(nom);
  }

  /** Dés bonus/malus appliqués au prochain test. */
  ajusterBonus(delta: number): void {
    this.des.bonusCourant.set(Math.max(-2, Math.min(2, this.des.bonusCourant() + delta)));
  }

  libelleBonus(): string {
    const b = this.des.bonusCourant();
    if (b === 0) return 'Aucun dé bonus/malus';
    return b > 0 ? `${b} dé${b > 1 ? 's' : ''} bonus` : `${-b} dé${-b > 1 ? 's' : ''} malus`;
  }

  allerA(id: string): void {
    if (typeof document === 'undefined') return;
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  nouvelObjet = '';

  ajouterObjet(): void {
    const objet = this.nouvelObjet.trim();
    const nom = this.personnage()?.nom;
    if (!objet || !nom) return;
    this.personnageService.joueurAjouterObjet(nom, objet);
    this.nouvelObjet = '';
  }

  retirerObjet(index: number, objet: string): void {
    if (typeof window !== 'undefined' && !window.confirm(`Retirer « ${objet} » de votre inventaire ?`)) return;
    const nom = this.personnage()?.nom;
    if (nom) this.personnageService.joueurRetirerObjet(nom, index, objet);
  }

  // --- Modification rapide des jauges (PV / PM / SAN), comme sur l'écran du MJ ---

  /** Bouton −/+ : 1 point par clic, 5 points avec Maj enfoncé. */
  ajuster(jauge: Jauge, sens: 1 | -1, event: MouseEvent): void {
    this.definir(jauge, this.valeurDe(jauge) + sens * (event.shiftKey ? 5 : 1));
  }

  /** Saisie directe (validée par Entrée ou en quittant le champ). */
  saisir(jauge: Jauge, champ: HTMLInputElement): void {
    const brut = champ.value.trim();
    // On remet la valeur connue : la diffusion du serveur mettra l'affichage à jour.
    champ.value = String(this.valeurDe(jauge));
    if (brut !== '') this.definir(jauge, Number(brut));
  }

  private valeurDe(jauge: Jauge): number {
    const f = this.fiche();
    if (!f) return 0;
    return jauge === 'pv' ? f.pv : jauge === 'pm' ? f.pm : f.santeMentale;
  }

  /** Borne la valeur entre 0 et le maximum, puis envoie les trois jauges au serveur. */
  private definir(jauge: Jauge, valeur: number): void {
    const p = this.personnage();
    const f = this.fiche();
    if (!p || !f || !Number.isFinite(valeur)) return;

    const max = jauge === 'pv' ? f.pvMax : jauge === 'pm' ? f.pmMax : f.santeMentaleMax;
    const borne = Math.max(0, Math.min(max, Math.round(valeur)));
    if (borne === this.valeurDe(jauge)) return;

    this.personnageService.mettreAJourStats(
      p.nom,
      jauge === 'pv' ? borne : f.pv,
      jauge === 'pm' ? borne : f.pm,
      jauge === 'sm' ? borne : f.santeMentale
    );
  }
}
