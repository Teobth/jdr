import { Component, computed, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PersonnageService, Personnage, Competence, Pouvoir, Arme } from '../../../core/services/personnage.service';
import { AuthService } from '../../../core/auth/auth.service';
import { DesService } from '../../../core/services/des.service';
import { capaciteDe } from '../../personnage/chargeur/chargeur';

/** Jauges modifiables rapidement par le MJ : points de vie, points de magie, santé mentale. */
type Jauge = 'pv' | 'pm' | 'sm';

@Component({
  standalone: true,
  selector: 'app-admin-joueurs',
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './admin-joueurs.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./admin-joueurs.css']
})
export class AdminJoueursComponent {
  protected readonly capaciteDe = capaciteDe;
  /** Les jets des PNJ restent entre les mains du MJ, sauf s'il coche la case. */
  jetsPnjVisibles = false;

  protected restantes(a: Arme): number {
    return Math.min(a.restantes ?? capaciteDe(a), capaciteDe(a));
  }

  protected barres(a: Arme): boolean[] {
    return Array.from({ length: capaciteDe(a) }, (_, i) => i < this.restantes(a));
  }

  /** Les compétences de combat d'abord (même à leur valeur de base), puis celles qu'il a travaillées. */
  protected competencesPnj(p: Personnage): Competence[] {
    const combat = (p.fiche?.competences ?? []).filter(c => /^(combat|corps [aà] corps|bagarre|armes? [aà] feu|esquive)/i.test(c.nom));
    return [...combat, ...this.habiletes(p).filter(c => !combat.includes(c))];
  }

  protected lancerAutre(p: Personnage, liste: HTMLSelectElement): void {
    if (liste.value) this.lancerPourPnj(p, liste.value);
    liste.value = '';
  }

  protected lancerPourPnj(p: Personnage, carac: string): void {
    this.des.lancer({ jet: carac, nomPersonnage: p.nom, secret: !this.jetsPnjVisibles });
  }
  private personnageService = inject(PersonnageService);
  private authService = inject(AuthService);
  private des = inject(DesService);

  // --- Jet de groupe et expérience ---
  jetGroupe = 'Trouver Objet Caché';
  jetSecret = false;

  /** Ce qu'on peut demander : caractéristiques, Chance et compétences des joueurs. */
  readonly choixJets = computed(() => {
    const noms = new Set(this.joueurs().flatMap(p => p.fiche?.competences.map(c => c.nom) ?? []));
    return ['FOR', 'CON', 'DEX', 'APP', 'POU', 'TAI', 'INT', 'EDU', 'Chance', ...[...noms].sort((a, b) => a.localeCompare(b, 'fr'))];
  });

  readonly competencesCochees = computed(() =>
    this.joueurs().reduce((n, p) => n + (p.fiche?.competences.filter(c => c.cochee).length ?? 0), 0));

  lancerJetGroupe(): void {
    const jet = this.jetGroupe.trim();
    if (jet) this.des.mjJetGroupe(jet, this.jetSecret);
  }

  faireExperience(): void {
    if (window.confirm(`Lancer les jets d'expérience (${this.competencesCochees()} compétence(s) cochée(s)) ?`)) this.des.mjExperience();
  }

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

  // --- Modification rapide des jauges (PV / PM / SM) ---

  private valeurDe(p: Personnage, jauge: Jauge): number {
    const f = p.fiche;
    if (!f) return 0;
    return jauge === 'pv' ? f.pv : jauge === 'pm' ? f.pm : f.santeMentale;
  }

  private maxDe(p: Personnage, jauge: Jauge): number {
    const f = p.fiche;
    if (!f) return 0;
    return jauge === 'pv' ? f.pvMax : jauge === 'pm' ? f.pmMax : f.santeMentaleMax;
  }

  /** Bouton −/+ : 1 point par clic, 5 points avec Maj enfoncé. */
  ajuster(p: Personnage, jauge: Jauge, sens: 1 | -1, event: MouseEvent): void {
    const pas = event.shiftKey ? 5 : 1;
    this.definir(p, jauge, this.valeurDe(p, jauge) + sens * pas);
  }

  /** Saisie directe dans le champ numérique (validée par Entrée ou en quittant le champ). */
  saisir(p: Personnage, jauge: Jauge, champ: HTMLInputElement): void {
    const brut = champ.value.trim();
    // On remet l'affichage sur la valeur connue : la diffusion du serveur le mettra à jour.
    champ.value = String(this.valeurDe(p, jauge));
    if (brut === '') return;
    this.definir(p, jauge, Number(brut));
  }

  /** Fixe une jauge (bornée entre 0 et son maximum) et envoie les trois valeurs au serveur. */
  definir(p: Personnage, jauge: Jauge, valeur: number): void {
    const f = p.fiche;
    if (!f || !Number.isFinite(valeur)) return;

    const borne = Math.max(0, Math.min(this.maxDe(p, jauge), Math.round(valeur)));
    if (borne === this.valeurDe(p, jauge)) return;

    this.personnageService.mettreAJourStats(
      p.nom,
      jauge === 'pv' ? borne : f.pv,
      jauge === 'pm' ? borne : f.pm,
      jauge === 'sm' ? borne : f.santeMentale
    );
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