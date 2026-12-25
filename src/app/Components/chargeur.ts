import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Arme, PersonnageService } from '../service/personnageService';

/** Nombre de balles d'une arme d'après sa capacité (« 6 », « 30 coups »…) ; 0 = pas une arme à feu. */
export const capaciteDe = (arme: Arme): number => Math.min(parseInt(arme.capacite, 10) || 0, 200);

/** Au-delà, dessiner chaque balle n'aide plus : on montre seulement le compte. */
const BALLES_DESSINEES_MAX = 60;

/** Les cartouches d'une arme à feu : un clic tire une balle, un clic sur une douille la remet. */
@Component({
  standalone: true,
  selector: 'app-chargeur',
  templateUrl: '../html/chargeur.html',
  styleUrls: ['../css/chargeur.css'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class ChargeurComponent {
  private service = inject(PersonnageService);

  readonly personnage = input.required<string>();
  readonly arme = input.required<Arme>();
  readonly index = input.required<number>();

  protected readonly capacite = computed(() => capaciteDe(this.arme()));
  protected readonly restantes = computed(() => Math.min(this.arme().restantes ?? this.capacite(), this.capacite()));
  protected readonly balles = computed(() =>
    this.capacite() > BALLES_DESSINEES_MAX ? [] : Array.from({ length: this.capacite() }, (_, i) => i < this.restantes()));

  protected agir(action: 'tirer' | 'remettre' | 'recharger'): void {
    this.service.munitions(this.personnage(), this.index(), this.arme().nom, action);
  }
}
