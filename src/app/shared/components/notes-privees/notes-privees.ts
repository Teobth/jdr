import { ChangeDetectionStrategy, Component, effect, inject, input, OnDestroy, signal } from '@angular/core';
import { NotesPriveesService } from '../../../core/services/notes-privees.service';

/** Zone de notes privées pour une clé donnée (carte du board, carnet général…). Enregistrement automatique. */
@Component({
  standalone: true,
  selector: 'app-notes-privees',
  templateUrl: './notes-privees.html',
  styleUrls: ['./notes-privees.css'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class NotesPriveesComponent implements OnDestroy {
  private service = inject(NotesPriveesService);

  readonly cle = input.required<string>();
  readonly placeholder = input('Vos notes (visibles de vous seul, pas du MJ)…');
  readonly lignes = input(5);

  protected readonly texte = signal('');
  protected readonly enregistre = signal(true);
  private enSaisie = false;
  private timer: any = null;
  private cleSauvee: string | null = null;

  constructor() {
    effect(() => {
      const cle = this.cle();
      const valeur = this.service.lire(cle);
      // On n'écrase pas ce que le joueur est en train de taper.
      if (!this.enSaisie || cle !== this.cleSauvee) {
        this.texte.set(valeur);
        this.enregistre.set(true);
      }
      this.cleSauvee = cle;
    });
  }

  protected saisie(valeur: string): void {
    this.enSaisie = true;
    this.texte.set(valeur);
    this.enregistre.set(false);
    clearTimeout(this.timer);
    const cle = this.cle();
    this.timer = setTimeout(() => this.sauver(cle, valeur), 700);
  }

  protected perteDeFocus(): void {
    if (!this.enregistre()) {
      clearTimeout(this.timer);
      this.sauver(this.cle(), this.texte());
    }
    this.enSaisie = false;
  }

  private sauver(cle: string, valeur: string): void {
    this.service.enregistrer(cle, valeur);
    this.enregistre.set(true);
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
    if (!this.enregistre()) this.service.enregistrer(this.cle(), this.texte());
  }
}
