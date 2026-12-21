import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { webSocket, WebSocketSubject } from 'rxjs/webSocket';
import { WS_BASE_URL } from '../constante';

export interface HistoireDisponible {
  id: number;
  nom: string;
  /** Le dossier de l'histoire existe bien sur le disque du serveur. */
  existe: boolean;
}

interface InfosHistoire {
  id: number;
  nom: string;
  histoires: HistoireDisponible[];
}

/** Histoire (scénario/aventure) en cours, choisie par le MJ depuis l'écran admin. */
@Injectable({ providedIn: 'root' })
export class HistoireService {
  private platformId = inject(PLATFORM_ID);
  private socket$: WebSocketSubject<any> | null = null;

  private readonly infos = signal<InfosHistoire | null>(null);

  readonly histoires = computed(() => this.infos()?.histoires ?? []);
  readonly histoireId = computed(() => this.infos()?.id ?? null);
  readonly histoireNom = computed(() => this.infos()?.nom ?? '');

  /** true juste après l'envoi d'un changement, jusqu'à ce que le serveur ait rechargé les données. */
  readonly changementEnCours = signal(false);

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.socket$ = webSocket(WS_BASE_URL);
      this.socket$.subscribe({
        next: (msg) => {
          if (msg.type === 'INITIAL_STATE' && msg.payload?.histoire) this.infos.set(msg.payload.histoire);
          if (msg.type === 'HISTOIRE_CHANGEE' && msg.payload) {
            this.infos.set(msg.payload);
            this.changementEnCours.set(false);
          }
        },
        error: (err) => console.error('WS Histoire:', err)
      });
    }
  }

  /** Demande au serveur de basculer sur une autre histoire (il recharge toutes les données). */
  choisirHistoire(id: number): void {
    if (!this.socket$ || id === this.histoireId()) return;
    this.changementEnCours.set(true);
    this.socket$.next({ type: 'MJ_CHOISIR_HISTOIRE_COMMAND', histoireId: id });
    // Si le serveur refuse (dossier introuvable), aucun message ne revient : on débloque le sélecteur.
    setTimeout(() => this.changementEnCours.set(false), 4000);
  }
}