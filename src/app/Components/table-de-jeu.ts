import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../service/authService';
import { DesService, EntreeJournal } from '../service/desService';

type Onglet = 'des' | 'journal';

const LIBELLES_NIVEAU: Record<string, string> = {
  critique: 'Réussite critique',
  extreme: 'Réussite extrême',
  difficile: 'Réussite difficile',
  normal: 'Réussite',
  echec: 'Échec',
  maladresse: 'Maladresse'
};

/** Panneau flottant : jets de dés partagés et journal de séance. Affiché sur toutes les pages une fois connecté. */
@Component({
  standalone: true,
  selector: 'app-table-de-jeu',
  imports: [FormsModule],
  templateUrl: '../html/table-de-jeu.html',
  styleUrls: ['../css/table-de-jeu.css'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class TableDeJeuComponent {
  protected auth = inject(AuthService);
  protected des = inject(DesService);

  protected readonly ouvert = signal(false);
  protected readonly onglet = signal<Onglet>('des');

  // Formulaire de jet
  protected expression = '1D6';
  protected competence = '';
  protected valeurABattre: number | null = null;
  protected nomCible = '';
  protected secret = false;
  protected perteReussite = '0';
  protected perteEchec = '1D6';

  // Note du MJ
  protected texteNote = '';
  protected noteVisibilite: 'tous' | 'mj' = 'tous';

  private liste = viewChild<ElementRef<HTMLElement>>('liste');

  /** Nombre d'entrées arrivées pendant que le panneau était fermé. */
  protected readonly nonLus = signal(0);
  private derniereTaille = 0;

  /** Le journal tel qu'on l'affiche : le plus récent en haut. */
  protected readonly entrees = computed(() => [...this.des.entrees()].reverse());
  protected readonly estMJ = computed(() => this.auth.estMJ());
  protected readonly visible = computed(() => this.auth.estConnecte());

  constructor() {
    effect(() => {
      const taille = this.des.entrees().length;
      if (taille > this.derniereTaille && !this.ouvert() && this.derniereTaille > 0) {
        this.nonLus.update(n => n + (taille - this.derniereTaille));
      }
      this.derniereTaille = taille;
      // Retour en haut (le plus récent) à chaque nouvelle entrée.
      queueMicrotask(() => {
        const el = this.liste()?.nativeElement;
        if (el) el.scrollTop = 0;
      });
    });
  }

  protected basculer(): void {
    this.ouvert.update(v => !v);
    if (this.ouvert()) this.nonLus.set(0);
  }

  protected choisirOnglet(o: Onglet): void {
    this.onglet.set(o);
    this.nonLus.set(0);
  }

  protected bonus(delta: number): void {
    const v = Math.max(-2, Math.min(2, this.des.bonusCourant() + delta));
    this.des.bonusCourant.set(v);
  }

  protected libelleBonus(): string {
    const b = this.des.bonusCourant();
    if (b === 0) return 'Aucun dé bonus/malus';
    return b > 0 ? `${b} dé${b > 1 ? 's' : ''} bonus` : `${-b} dé${-b > 1 ? 's' : ''} malus`;
  }

  protected lancerD100(): void {
    const mj = this.estMJ();
    this.des.lancer({
      bonus: this.des.bonusCourant(),
      label: mj ? undefined : 'd100',
      valeur: mj && this.valeurABattre ? this.valeurABattre : undefined,
      secret: mj ? this.secret : undefined
    });
    this.des.bonusCourant.set(0);
  }

  protected lancerCompetence(): void {
    const jet = this.competence.trim();
    if (!jet) return;
    this.des.lancer({
      jet,
      bonus: this.des.bonusCourant(),
      nomPersonnage: this.estMJ() ? this.nomCible.trim() || undefined : undefined,
      secret: this.estMJ() ? this.secret : undefined
    });
    this.des.bonusCourant.set(0);
  }

  protected lancerExpression(): void {
    const expression = this.expression.trim();
    if (!expression) return;
    this.des.lancer({ expression, secret: this.estMJ() ? this.secret : undefined });
  }

  protected lancerSan(): void {
    this.des.lancerSan(this.perteReussite.trim() || '0', this.perteEchec.trim() || '1D6', this.estMJ() ? this.nomCible.trim() || undefined : undefined);
  }

  protected ajouterNote(): void {
    const texte = this.texteNote.trim();
    if (!texte) return;
    this.des.mjAjouterNote(texte, this.noteVisibilite);
    this.texteNote = '';
  }

  protected supprimer(e: EntreeJournal): void {
    this.des.mjSupprimerEntree(e.id);
  }

  protected heure(e: EntreeJournal): string {
    const d = new Date(e.date);
    return isNaN(d.getTime()) ? '' : d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  protected libelleNiveau(niveau: string | null | undefined): string {
    return niveau ? LIBELLES_NIVEAU[niveau] ?? niveau : '';
  }

  protected classeNiveau(e: EntreeJournal): string {
    const n = e.jet?.niveau;
    if (!n) return '';
    if (n === 'echec') return 'niveau-echec';
    if (n === 'maladresse') return 'niveau-maladresse';
    if (n === 'critique' || n === 'extreme') return 'niveau-top';
    return 'niveau-ok';
  }
}
