import { Component, computed, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Doc, DocumentService } from '../../../core/services/document.service';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  standalone: true,
  selector: 'app-document-list',
  imports: [
    CommonModule, 
    RouterLink
  ],
  templateUrl: './document-list.html',
  changeDetection: ChangeDetectionStrategy.Eager
})

export class DocumentListComponent {
  constructor(private documentService: DocumentService) { }

  readonly documentsFiltres = computed(() => {
    return this.documentService.documentsSignal().filter(d => d.accessible);
  });
  
  onToggleAcces(doc: Doc): void {
      this.documentService.toggleAcces(doc);
  }
}