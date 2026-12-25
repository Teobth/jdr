import { Subscription } from 'rxjs';
import { webSocket, WebSocketSubject } from 'rxjs/webSocket';
import { WS_BASE_URL } from '../config/constante';

/** Ce qu'un service fait de la connexion : envoyer des commandes et écouter les messages. */
export interface Connexion {
  next(message: any): void;
  subscribe(observateur: { next?: (message: any) => void; error?: (erreur: any) => void }): Subscription;
}

let socket: WebSocketSubject<any> | null = null;
let etatRecu = false;
let demandeEnCours = false;

function ouvrir(): WebSocketSubject<any> {
  if (socket) return socket;
  socket = webSocket<any>(WS_BASE_URL);
  socket.subscribe({
    next: (msg) => { if (msg.type === 'INITIAL_STATE') etatRecu = true; },
    error: () => { /* chaque service signale l'erreur */ }
  });
  return socket;
}

/**
 * UNE seule WebSocket pour toute la page, partagée par les services. Un service créé après la
 * réception de l'état initial le redemande, et lui seul le traite.
 */
export function connexionPartagee(): Connexion {
  const s = ouvrir();
  return {
    next: (message) => s.next(message),
    subscribe: (observateur) => {
      let attendEtat = etatRecu;
      const abonnement = s.subscribe({
        next: (msg) => {
          if (msg.type !== 'ETAT_ACTUEL') observateur.next?.(msg);
          else if (attendEtat) {
            attendEtat = false;
            observateur.next?.({ type: 'INITIAL_STATE', payload: msg.payload });
          }
        },
        error: (err) => observateur.error?.(err)
      });
      if (attendEtat && !demandeEnCours) {
        demandeEnCours = true;
        // Regroupe les services créés au même moment en une seule demande.
        queueMicrotask(() => {
          demandeEnCours = false;
          s.next({ type: 'DEMANDER_ETAT_COMMAND' });
        });
      }
      return abonnement;
    }
  };
}
