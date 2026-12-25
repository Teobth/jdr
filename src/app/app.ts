import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { TableDeJeuComponent } from './layout/table-de-jeu/table-de-jeu';
import { MontrerComponent } from './layout/montrer/montrer';
import { NouveautesService } from './core/services/nouveautes.service';

@Component({
  standalone: true,
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrls: ['./app.css'],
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
