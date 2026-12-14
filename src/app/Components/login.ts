import { Component, inject, effect, computed, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../service/authService';
import { Personnage, PersonnageService } from '../service/personnageService';
import { MODE_DEMO, PINS_DEMO } from '../constante';

@Component({
  standalone: true,
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: '../html/login.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['../css/login.css']
})
export class LoginComponent {
  protected authService = inject(AuthService);
  private personnageService = inject(PersonnageService);
  private router = inject(Router);

  /** Code saisi : sert uniquement au MJ. */
  pinSaisi = '';

  /** Vrai quand l'écran affiche la saisie du code MJ au lieu de la liste des personnages. */
  readonly modeMJ = signal(false);

  /** Noms des personnages dont la photo n'a pas pu se charger (on affiche alors les initiales). */
  private readonly imagesEnErreur = signal<string[]>([]);

  protected readonly modeDemo = MODE_DEMO;
  protected readonly pinsDemo = PINS_DEMO;

  /** Vrai tant que le serveur n'a pas envoyé la liste des personnages. */
  readonly chargement = computed(() => this.authService.nomsJoueurs() === null);

  /** Les personnages jouables, avec leur photo et leur métier, dans l'ordre du serveur. */
  readonly personnagesJoueurs = computed<Personnage[]>(() => {
    const noms = this.authService.nomsJoueurs() ?? [];
    const tous = this.personnageService.personnagesSignal();
    return noms
      .map(nom => tous.find(p => p.nom === nom))
      .filter((p): p is Personnage => !!p);
  });

  constructor() {
    // Si la connexion réussit (signal mis à jour par le service), on redirige :
    // le MJ vers l'administration, un joueur vers la fiche de son personnage.
    effect(() => {
      if (this.authService.estConnecte()) {
        this.router.navigateByUrl(this.authService.estMJ() ? '/admin' : '/');
      }
    });
  }

  /** Un clic sur une carte : le joueur entre directement avec ce personnage. */
  choisirPersonnage(nom: string): void {
    if (this.authService.enCoursDeConnexion()) return;
    this.authService.seConnecterEnTantQuePersonnage(nom);
  }

  /** Validation du code MJ. */
  onValider(): void {
    if (!this.pinSaisi) return;
    this.authService.seConnecter(this.pinSaisi.trim());
  }

  afficherCodeMJ(): void {
    this.authService.erreurConnexion.set(null);
    this.modeMJ.set(true);
  }

  afficherPersonnages(): void {
    this.authService.erreurConnexion.set(null);
    this.pinSaisi = '';
    this.modeMJ.set(false);
  }

  /** Démo : un clic sur le code MJ le saisit et lance la connexion. */
  utiliserPinDemo(pin: string): void {
    this.pinSaisi = pin;
    this.onValider();
  }

  // --- Affichage des cartes ---

  /** Métier affiché sous le nom : profession du personnage, sinon occupation de sa fiche. */
  metier(p: Personnage): string {
    return p.profession?.trim() || p.fiche?.occupation?.trim() || 'Profession à définir';
  }

  initiales(nom: string): string {
    return nom
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(mot => mot[0].toUpperCase())
      .join('');
  }

  aUnePhoto(p: Personnage): boolean {
    return !!p.fullImageUrl && !this.imagesEnErreur().includes(p.nom);
  }

  onImageErreur(nom: string): void {
    this.imagesEnErreur.update(liste => (liste.includes(nom) ? liste : [...liste, nom]));
  }
}