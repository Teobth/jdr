import { Component, computed, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common'; 
import { RouterLink } from '@angular/router';
import { PersonnageService, Personnage } from '../../../core/services/personnage.service';
import { ImageBuilderService } from '../../../core/services/image-builder.service';

@Component({
  standalone: true, 
  imports: [CommonModule, RouterLink], 
  selector: 'app-personnage-list',
  templateUrl: './personnage-list.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./personnage-list.css']
})

export class PersonnageListComponent {
  private personnageService = inject(PersonnageService);
  private imageService = inject(ImageBuilderService);

  readonly personnagesFiltres = computed(() => {
    return this.personnageService.personnagesSignal().filter(p => p.rencontre);
  });

  getUrl(p: Personnage): string {
    return this.imageService.generateImageUrl(p.portraitUrl);
  }

  onToggleRencontre(p: Personnage): void {
      this.personnageService.toggleRencontre(p);
  }
}