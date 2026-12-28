import { Component, computed, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Doc, DocumentService } from '../../../core/services/document.service';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { apparenceDocument } from '../../../shared/documents/apparence';

@Component({
  standalone: true,
  selector: 'app-document-list',
  imports: [
    CommonModule, 
    RouterLink
  ],
  templateUrl: './document-list.html',
  styleUrls: ['../../../../styles/documents.css', './document-list.css'],
  changeDetection: ChangeDetectionStrategy.Eager
})

export class DocumentListComponent {
  constructor(private documentService: DocumentService) { }

  readonly documentsFiltres = computed(() => {
    return this.documentService.documentsSignal().filter(d => d.accessible);
  });
  
  readonly apparence = apparenceDocument;

  /** Chaque document est posé un peu de travers, toujours de la même façon. */
  angle(id: number): string {
    return `${((id * 37) % 7 - 3) * 0.7}deg`;
  }

  onToggleAcces(doc: Doc): void {
      this.documentService.toggleAcces(doc);
  }
}