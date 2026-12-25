import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Arme, PersonnageService } from '../../../core/services/personnage.service';
import { DesService } from '../../../core/services/des.service';

/** Nombre de balles d'une arme d'après sa capacité (« 6 », « 30 coups »…) ; 0 = pas une arme à feu. */
export const capaciteDe = (arme: Arme): number => Math.min(parseInt(arme.capacite, 10) || 0, 200);

/** Au-delà, dessiner chaque balle n'aide plus : on montre seulement le compte. */
const BALLES_DESSINEES_MAX = 60;

/** Une arme : attaque et dégâts ; pour une arme à feu, un clic sur une balle la tire, sur une douille la remet. */
@Component({
  standalone: true,
  selector: 'app-chargeur',
  templateUrl: './chargeur.html',
  styleUrls: ['./chargeur.css'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class ChargeurComponent {
  private service = inject(PersonnageService);
  private des = inject(DesService);

  readonly personnage = input.required<string>();
  readonly arme = input.required<Arme>();
  readonly index = input.required<number>();

  protected readonly capacite = computed(() => capaciteDe(this.arme()));
  protected readonly restantes = computed(() => Math.min(this.arme().restantes ?? this.capacite(), this.capacite()));
  protected readonly balles = computed(() =>
    this.capacite() > BALLES_DESSINEES_MAX ? [] : Array.from({ length: this.capacite() }, (_, i) => i < this.restantes()));

  /** La dernière attaque de ce personnage avec cette arme. */
  protected readonly derniere = computed(() => this.des.entrees()
    .filter(e => e.jet?.perso === this.personnage() && e.jet?.arme === this.arme().nom)
    .pop()?.jet ?? null);
  protected readonly touche = computed(() => ['critique', 'extreme', 'difficile', 'normal'].includes(this.derniere()?.niveau ?? ''));

  protected attaquer(): void {
    this.des.attaquer(this.index(), this.arme().nom);
  }

  protected degats(): void {
    this.des.lancerExpression(this.arme().degats, this.arme().nom);
  }

  protected agir(action: 'tirer' | 'remettre' | 'recharger' | 'debloquer'): void {
    this.service.munitions(this.personnage(), this.index(), this.arme().nom, action);
  }
}
