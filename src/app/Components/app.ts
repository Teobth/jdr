import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../service/authService';
import { TableDeJeuComponent } from './table-de-jeu';
import { MontrerComponent } from './montrer';
import { NouveautesService } from '../service/nouveautesService';

@Component({
  standalone: true,
  selector: 'app-root',
  templateUrl: '../html/app.html',
  styleUrls: ['../css/app.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    FormsModule,
    TableDeJeuComponent,
    MontrerComponent
]
})
export class App {
  protected title = 'Jeu de Rôle';
  protected authService = inject(AuthService);
  protected nouveautes = inject(NouveautesService);

  /** La déconnexion recharge la page vers /login (voir AuthService) : les sockets repartent sans jeton. */
  onDeconnexion(): void {
    this.authService.seDeconnecter();
  }
}
