import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { webSocket, WebSocketSubject } from 'rxjs/webSocket';
import { WS_BASE_URL } from '../constante';

/** Clé du carnet général du joueur. Les notes d'une carte du board : « personnage:Nom », « document:id ». */
export const CLE_CARNET = 'carnet:general';

export function clePersonnage(nom: string): string {
  return `personnage:${nom}`;
}

export function cleDocument(id: string | number): string {
  return `document:${id}`;
}

/** Notes privées du joueur connecté. Le serveur ne les envoie qu'à lui, jamais au MJ. */
@Injectable({ providedIn: 'root' })
export class NotesPriveesService {
  private platformId = inject(PLATFORM_ID);
  private socket$: WebSocketSubject<any> | null = null;

  readonly notes = signal<Record<string, string>>({});

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.socket$ = webSocket(WS_BASE_URL);
      this.socket$.subscribe({
        next: (msg) => {
          if (msg.type === 'INITIAL_STATE') {
            this.notes.set(msg.payload?.notesPrivees?.notes ?? msg.payload?.notesPrivees ?? {});
          } else if (msg.type === 'UPDATE_NOTES_PRIVEES') {
            this.notes.set(msg.payload?.notes ?? {});
          }
        },
        error: (err) => console.error('WS Notes privées:', err)
      });
    }
  }

  lire(cle: string): string {
    return this.notes()[cle] ?? '';
  }

  aUneNote(cle: string): boolean {
    return (this.notes()[cle] ?? '').trim().length > 0;
  }

  enregistrer(cle: string, texte: string): void {
    // Mise à jour locale immédiate : le serveur renvoie ensuite la version de référence.
    this.notes.update(n => ({ ...n, [cle]: texte }));
    this.socket$?.next({ type: 'JOUEUR_NOTE_PRIVEE_COMMAND', cle, texte });
  }
}
