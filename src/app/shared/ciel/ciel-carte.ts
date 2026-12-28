import { Component, ChangeDetectionStrategy, computed, input } from '@angular/core';
import { VoileComponent } from './voile';
import { Ambiance, SourceLumiere, masqueBrume, masqueInexplore } from './lumieres';

/** Tout ce qui flotte au-dessus du plateau : obscurité, halos vacillants et brouillard de guerre. */
@Component({
  standalone: true,
  selector: 'app-ciel-carte',
  imports: [VoileComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'ambiance()', '[class.apercu]': 'apercu()', 'aria-hidden': 'true' },
  template: `
    <!-- Obscurité : un voile percé d'un halo autour de chaque lumière -->
    <svg class="obscurite" [attr.viewBox]="'0 0 ' + largeur() + ' ' + hauteur()" preserveAspectRatio="none">
      <defs>
        <radialGradient id="ciel-trou">
          <stop offset="0.1" stop-color="#000" />
          <stop offset="0.55" stop-color="#000" stop-opacity="0.75" />
          <stop offset="1" stop-color="#000" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="ciel-soir" x1="0" y1="0" x2="1" y2="0.45">
          <stop offset="0" stop-color="#963e14" stop-opacity="0.34" />
          <stop offset="0.55" stop-color="#3e183e" stop-opacity="0.5" />
          <stop offset="1" stop-color="#0e1034" stop-opacity="0.62" />
        </linearGradient>
        <mask id="ciel-masque" maskUnits="userSpaceOnUse" x="0" y="0" [attr.width]="largeur()" [attr.height]="hauteur()">
          <rect x="0" y="0" [attr.width]="largeur()" [attr.height]="hauteur()" fill="#fff" />
          @for (s of sources(); track s.cle) {
            <circle class="trou" [attr.r]="s.rayon" [style.transform]="'translate(' + s.x + 'px, ' + s.y + 'px)'" fill="url(#ciel-trou)" />
          }
        </mask>
      </defs>
      <g mask="url(#ciel-masque)">
        <rect class="soir" x="0" y="0" [attr.width]="largeur()" [attr.height]="hauteur()" fill="url(#ciel-soir)" />
        <rect class="nuit-noire" x="0" y="0" [attr.width]="largeur()" [attr.height]="hauteur()" fill="#05091e" />
      </g>
    </svg>

    <!-- Fissures et pourriture : invisibles tant que le monde est intact (voir deperissement.css) -->
    <div class="usure"></div>

    @for (h of halos(); track h.cle) {
      <div class="halo" [class]="'halo ' + h.type" [style.left.%]="h.gauche" [style.top.%]="h.haut"
           [style.width.%]="h.largeur" [style.animation-delay.s]="h.delai"></div>
    }

    <app-voile class="memoire" [masque]="masqueMemoire()" />
    <app-voile class="inconnu" [masque]="masqueInconnu()" />
  `,
  styleUrls: ['./ciel-carte.css']
})
export class CielCarteComponent {
  readonly largeur = input.required<number>();
  readonly hauteur = input.required<number>();
  readonly ambiance = input<Ambiance>('jour');
  readonly sources = input<SourceLumiere[]>([]);
  /**
   * Brouillard de guerre : tracés SVG des cases connues (vues ou mémorisées) et, parmi elles,
   * des cases hors de vue. null = pas de brouillard.
   */
  readonly connues = input<string | null>(null);
  readonly memoire = input('');
  /** Vue du MJ : voiles atténués pour qu'il continue de voir ce qu'il édite. */
  readonly apercu = input(false);

  readonly masqueInconnu = computed(() => {
    const connues = this.connues();
    return connues === null ? '' : masqueInexplore(this.largeur(), this.hauteur(), connues);
  });
  readonly masqueMemoire = computed(() => masqueBrume(this.largeur(), this.hauteur(), this.memoire(), 6));

  readonly halos = computed(() => {
    const l = this.largeur();
    const h = this.hauteur();
    // La lanterne d'un personnage ne se voit que dans l'obscurité.
    const jour = this.ambiance() === 'jour';
    return this.sources()
      .filter(s => !jour || (s.type !== 'lanterne' && s.type !== 'village'))
      .map((s, i) => ({
        cle: s.cle,
        type: s.type,
        gauche: (s.x / l) * 100,
        haut: (s.y / h) * 100,
        largeur: ((s.rayon * 2) / l) * 100,
        delai: -((i * 0.73) % 3)
      }));
  });
}
