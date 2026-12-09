import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { webSocket, WebSocketSubject } from 'rxjs/webSocket';
import { WS_BASE_URL } from '../constante';

export interface DescriptionItem {
  balise: string;
  contenu: string;
}

export interface Lieu {
  id: number;
  nom: string;
  imageUrl?: string;
  description?: DescriptionItem[];
  [key: string]: any;
}

/** Champs nécessaires pour créer une nouvelle affiche/lieu. */
export interface NouveauLieu {
  nom: string;
  imageUrl?: string;
  description?: DescriptionItem[];
}

export interface DonneesServeur {
  affiches: Lieu[];
  [key: string]: any;
}

@Injectable({ providedIn: 'root' })
export class LieuService {
  private platformId = inject(PLATFORM_ID);
  private socket$: WebSocketSubject<any> | null = null;

  // Signal pour la liste complète des données
  readonly donneesServeur = signal<DonneesServeur>({ affiches: [] });
  // Id de l'affiche actuellement diffusée aux joueurs (source de vérité : le serveur)
  readonly displayId = signal<number>(1);
  // Signal pour le lieu actuellement sélectionné
  readonly lieuActuel = signal<Lieu | null>(null);

  readonly optionsSignal = computed(() => this.donneesServeur().affiches ?? []);

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.socket$ = webSocket(WS_BASE_URL);
      this.socket$.subscribe({
        next: (message) => {
          if (!message) return;

          if (message.type === 'INITIAL_STATE') {
            const rawPayload = message.payload;
            const payload: DonneesServeur = Array.isArray(rawPayload)
              ? { affiches: rawPayload }
              : { ...(rawPayload ?? {}), affiches: rawPayload?.affiches ?? [] };

            this.donneesServeur.set(payload);

            // Le serveur envoie displayId DANS le payload (et non à la racine du message)
            const cibleId = Number(payload['displayId'] ?? message.displayId ?? 1);
            this.displayId.set(cibleId);
            this.appliquerAffiche(cibleId);
          } else if (message.type === 'UPDATE_DISPLAY_ID') {
            // Le serveur diffuse { type, payload: { displayId } }
            const id = Number(message.payload?.displayId ?? message.displayId);
            if (Number.isNaN(id)) return;
            this.displayId.set(id);
            this.appliquerAffiche(id);
          } else if (message.type === 'UPDATE_AFFICHES') {
            const liste = Array.isArray(message.payload)
              ? message.payload
              : message.payload?.affiches ?? [];
            this.donneesServeur.set({ ...this.donneesServeur(), affiches: liste });

            // On conserve l'affiche diffusée (displayId), on ne retombe sur la 1ère qu'en dernier recours
            this.appliquerAffiche(this.displayId());
          }
        },
        error: (err) => console.error('Erreur WebSocket LieuService :', err)
      });
    }
  }

  /** Sélectionne l'affiche d'id donné ; sinon le 1er lieu disponible. */
  private appliquerAffiche(id: number): void {
    const affiches = this.donneesServeur().affiches ?? [];
    const trouve = affiches.find((a) => Number(a.id) === Number(id)) ?? affiches[0] ?? null;
    this.lieuActuel.set(trouve);
  }

  sendDisplayChoice(payload: any): void {
    this.socket$?.next(payload);
  }

  /** Crée une nouvelle affiche/lieu (accessible depuis l'onglet Scénario). */
  creerLieu(champs: NouveauLieu): void {
    if (this.socket$) {
      // ImageBuilderService concatène directement baseUrl + imageUrl : sans "/" initial
      // (ni ":port"), l'URL obtenue est invalide (ex: http://192.168.1.49assets/...).
      let imageUrl = (champs.imageUrl ?? '').trim();
      if (imageUrl && !imageUrl.startsWith('/') && !imageUrl.startsWith(':')) {
        imageUrl = '/' + imageUrl;
      }

      this.socket$.next({
        type: 'MJ_CREER_LIEU_COMMAND',
        ...champs,
        imageUrl
      });
    } else {
      console.error('Tentative de création de lieu sans connexion WebSocket.');
    }
  }
}