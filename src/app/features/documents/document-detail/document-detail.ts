import { Component, computed, inject, input, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { DocumentService } from '../../../core/services/document.service';
import { apparenceDocument } from '../../../shared/documents/apparence';

@Component({
  standalone: true,
  selector: 'app-document-detail',
  templateUrl: './document-detail.html',
  styleUrls: ['../../../../styles/documents.css', './document-detail.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, RouterLink]
})
export class DocumentDetailComponent {
  private documentService = inject(DocumentService);

  id = input<string>();

  readonly doc = computed(() => {
    const idSaisi = this.id();
    return this.documentService.documentsSignal()
      .find(d => d.id.toString() === idSaisi);
  });

  readonly apparence = computed(() => apparenceDocument(this.doc()?.titre));
}