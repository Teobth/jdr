import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Connexion, connexionPartagee } from '../websocket/socket-partage';
import { toSignal } from '@angular/core/rxjs-interop';
import { ImageBuilderService } from './image-builder.service';

export interface Doc {
  id: number;
  titre: string;
  contenu: string;
  accessible: boolean;
  imageUrl: string;
}

/** Champs nécessaires pour créer un document vierge. */
export interface NouveauDocument {
  titre: string;
  contenu?: string;
  imageUrl?: string;
}

/** Patch partiel applicable à un document existant. */
export interface PatchDocument {
  titre?: string;
  contenu?: string;
  imageUrl?: string;
}

@Injectable({
  providedIn: 'root' 
})
export class DocumentService {
  private imageBuilder = inject(ImageBuilderService)

  private documentsDataSource: Doc[] = [];
  private socket$: Connexion | null = null
  private documentsSubject = new BehaviorSubject<Doc[]>([]);

  documents$ = this.documentsSubject.asObservable();

  readonly documentsRawSignal = toSignal(this.documents$, { initialValue: [] as Doc[]})

  readonly documentsSignal = computed(() => {
    return this.documentsRawSignal().map(d => ({
      ...d,
      fullImageUrl: this.imageBuilder.generateImageUrl(d.imageUrl)
    }));
  });

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {
    if (isPlatformBrowser(this.platformId)) {
      this.socket$ = connexionPartagee();
      this.socket$.subscribe({
        next: (message) => {
          let newDocumentsData: Doc[] | undefined;

          if (message.type === 'INITIAL_STATE') {
            newDocumentsData = message.payload?.documents;
          } else if (message.type === 'UPDATE_DOCUMENTS') {
            newDocumentsData = message.payload;
          }

          if (newDocumentsData) {
            this.documentsDataSource = newDocumentsData;
            this.documentsSubject.next(this.documentsDataSource);
          }
        }
      });
    }
  }

  getDocumentParNom(nom: string): Doc | undefined {
    return this.documentsDataSource.find(d => d.titre.toLowerCase() === nom.toLowerCase());
  }

  getDocumentsAcces(): Doc[] {
    return this.documentsDataSource.filter(d => d.accessible);
  }

  toggleAcces(doc: Doc): void {
    if (this.socket$) {
      this.socket$.next({ 
        type: 'TOGGLE_ACCES_COMMAND',
        documentTitre: doc.titre
      });
    } else {
        console.error("Tentative de toggleRencontre sans connexion WebSocket (Serveur ou non connecté).");
    }
  }

  /** MJ : affiche un document (par id) ou un portrait (par nom) en grand chez tous les joueurs. */
  montrer(genre: 'document' | 'personnage', id: number | string): void {
    this.socket$?.next({ type: 'MJ_MONTRER_COMMAND', genre, id });
  }

  /** Crée un nouveau document vierge (accessible=false par défaut). */
  creerDocument(champs: NouveauDocument): void {
    if (this.socket$) {
      this.socket$.next({
        type: 'MJ_CREER_DOCUMENT_COMMAND',
        ...champs
      });
    } else {
      console.error("Tentative de création de document sans connexion WebSocket.");
    }
  }

  /** Supprime un document (et, côté serveur, ses liens et sa position sur le board). */
  supprimerDocument(id: number): void {
    if (this.socket$) {
      this.socket$.next({
        type: 'MJ_SUPPRIMER_DOCUMENT_COMMAND',
        id
      });
    } else {
      console.error("Tentative de suppression de document sans connexion WebSocket.");
    }
  }

  /** Met à jour uniquement le chemin de l'image d'un document existant. */
  modifierImage(id: number, imageUrl: string): void {
    if (this.socket$) {
      this.socket$.next({
        type: 'MJ_MODIFIER_IMAGE_DOCUMENT_COMMAND',
        id,
        imageUrl
      });
    } else {
      console.error("Tentative de modification d'image sans connexion WebSocket.");
    }
  }

  /** Met à jour le titre et/ou le contenu (et éventuellement l'image) d'un document existant. */
  modifierDocument(id: number, champs: PatchDocument): void {
    if (this.socket$) {
      this.socket$.next({
        type: 'MJ_MODIFIER_DOCUMENT_COMMAND',
        id,
        ...champs
      });
    } else {
      console.error("Tentative de modification de document sans connexion WebSocket.");
    }
  }
}