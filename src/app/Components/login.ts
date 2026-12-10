import { Component, inject, effect, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../service/authService';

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
  private router = inject(Router);

  pinSaisi = '';

  constructor() {
    // Si la connexion réussit (signal mis à jour par le service), on redirige :
    // le MJ vers l'administration, un joueur vers la fiche de son personnage.
    effect(() => {
      if (this.authService.estConnecte()) {
        this.router.navigateByUrl(this.authService.estMJ() ? '/admin' : '/');
      }
    });
  }

  onValider(): void {
    if (!this.pinSaisi) return;
    this.authService.seConnecter(this.pinSaisi.trim());
  }
}