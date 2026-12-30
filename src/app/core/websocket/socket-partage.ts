import { Subject, Subscription } from 'rxjs';
import { webSocket, WebSocketSubject } from 'rxjs/webSocket';
import { WS_BASE_URL } from '../config/constante';

/** Ce qu'un service fait de la connexion : envoyer des commandes et écouter les messages. */
export interface Connexion {
  next(message: any): void;
  subscribe(observateur: { next?: (message: any) => void; error?: (erreur: any) => void }): Subscription;
}

/** Attente avant chaque nouvel essai quand la liaison est perdue ; le dernier délai se répète. */
const DELAIS_MS = [500, 1000, 2000, 4000, 8000];
/** Au-delà de ce temps en arrière-plan (téléphone en veille), la liaison est refaite au retour. */
const VEILLE_MS = 20000;

/** Ce que les services écoutent : ce flux survit aux coupures, contrairement à la WebSocket. */
const flux = new Subject<any>();
let socket: WebSocketSubject<any> | null = null;
let liaison: Subscription | null = null;
let relance: ReturnType<typeof setTimeout> | undefined;
let essais = 0;
let demarre = false;
let etatRecu = false;
let demandeEnCours = false;

/** Ouvre la WebSocket. Le serveur envoie de lui-même l'état complet à chaque connexion. */
function connecter(): WebSocketSubject<any> {
  clearTimeout(relance);
  relance = undefined;
  const nouvelle = webSocket<any>({ url: WS_BASE_URL, openObserver: { next: () => (essais = 0) } });
  socket = nouvelle;
  liaison = nouvelle.subscribe({
    next: (msg) => {
      if (msg.type === 'INITIAL_STATE') etatRecu = true;
      flux.next(msg);
    },
    error: () => perdre(),
    complete: () => perdre()
  });
  return nouvelle;
}

function perdre(): void {
  console.warn('Liaison avec le serveur perdue : nouvel essai…');
  socket = null;
  liaison = null;
  relance ??= setTimeout(connecter, DELAIS_MS[Math.min(essais++, DELAIS_MS.length - 1)]);
}

/** Ferme la liaison en cours, peut-être morte sans le savoir, et en ouvre une neuve. */
function reconnecter(): void {
  liaison?.unsubscribe();
  essais = 0;
  connecter();
}

function demarrer(): void {
  if (demarre) return;
  demarre = true;
  connecter();
  if (typeof document === 'undefined') return;

  let cacheDepuis = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cacheDepuis = Date.now();
    else if (!socket || (cacheDepuis && Date.now() - cacheDepuis > VEILLE_MS)) reconnecter();
  });
  window.addEventListener('online', reconnecter);
}

/**
 * UNE seule WebSocket pour toute la page, partagée par les services. Un service créé après la
 * réception de l'état initial le redemande, et lui seul le traite.
 */
export function connexionPartagee(): Connexion {
  demarrer();
  // Un envoi pendant une coupure relance la liaison sans attendre ; il partira dès qu'elle s'ouvre.
  const envoyer = (message: any) => (socket ?? connecter()).next(message);
  return {
    next: envoyer,
    subscribe: (observateur) => {
      let attendEtat = etatRecu;
      const abonnement = flux.subscribe({
        next: (msg) => {
          if (msg.type !== 'ETAT_ACTUEL') observateur.next?.(msg);
          else if (attendEtat) {
            attendEtat = false;
            observateur.next?.({ type: 'INITIAL_STATE', payload: msg.payload });
          }
        }
      });
      if (attendEtat && !demandeEnCours) {
        demandeEnCours = true;
        // Regroupe les services créés au même moment en une seule demande.
        queueMicrotask(() => {
          demandeEnCours = false;
          envoyer({ type: 'DEMANDER_ETAT_COMMAND' });
        });
      }
      return abonnement;
    }
  };
}
