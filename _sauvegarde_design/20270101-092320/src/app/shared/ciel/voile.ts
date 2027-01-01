import { Component, ChangeDetectionStrategy, effect, input, signal, untracked, OnDestroy } from '@angular/core';

interface Couche { id: number; url: string; sortante: boolean; }

const DUREE_FONDU_MS = 900;

/**
 * Un voile posé sur la carte (brume ou obscurité), découpé par un masque SVG.
 * Quand le masque change, l'ancien s'efface pendant que le nouveau apparaît : aucune bascule brutale.
 */
@Component({
  standalone: true,
  selector: 'app-voile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (c of couches(); track c.id) {
      <div class="couche" [class.sortante]="c.sortante" [style.mask-image]="c.url" [style.-webkit-mask-image]="c.url">
        <div class="nappe nappe-a"></div>
        <div class="nappe nappe-b"></div>
      </div>
    }
  `,
  styleUrls: ['./voile.css']
})
export class VoileComponent implements OnDestroy {
  /** SVG du masque (partie opaque = voile visible). Chaîne vide = pas de voile. */
  readonly masque = input('');
  readonly couches = signal<Couche[]>([]);

  private compteur = 0;
  private menage: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      const svg = this.masque();
      untracked(() => this.changer(svg));
    });
  }

  ngOnDestroy(): void {
    if (this.menage) clearTimeout(this.menage);
  }

  private changer(svg: string): void {
    // Au plus deux couches : celle qui s'en va et celle qui arrive.
    const anciennes = this.couches().filter(c => !c.sortante).map(c => ({ ...c, sortante: true }));
    const nouvelle = svg
      ? [{ id: ++this.compteur, url: `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`, sortante: false }]
      : [];
    this.couches.set([...anciennes, ...nouvelle]);
    if (this.menage) clearTimeout(this.menage);
    this.menage = setTimeout(() => this.couches.update(l => l.filter(c => !c.sortante)), DUREE_FONDU_MS);
  }
}
