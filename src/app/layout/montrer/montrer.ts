import { ChangeDetectionStrategy, Component, HostListener, inject, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { connexionPartagee } from '../../core/websocket/socket-partage';
import { ImageBuilderService } from '../../core/services/image-builder.service';
import { AuthService } from '../../core/auth/auth.service';

interface Montre { titre: string; texte: string; imageUrl: string; }

/** Ce que le MJ montre à la table, en grand, par-dessus l'écran du joueur. */
@Component({
  standalone: true,
  selector: 'app-montrer',
  imports: [RouterLink],
  templateUrl: './montrer.html',
  styleUrls: ['./montrer.css'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class MontrerComponent {
  private images = inject(ImageBuilderService);
  private auth = inject(AuthService);
  protected readonly montre = signal<Montre | null>(null);

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    connexionPartagee().subscribe({
      next: (message) => {
        if (message.type !== 'MONTRER' || this.auth.role() !== 'joueur') return;
        const m = message.payload as Montre;
        this.montre.set({ ...m, imageUrl: m.imageUrl ? this.images.generateImageUrl(m.imageUrl) : '' });
      }
    });
  }

  @HostListener('document:keydown.escape')
  protected fermer(): void {
    this.montre.set(null);
  }
}
