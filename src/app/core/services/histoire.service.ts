import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { Connexion, connexionPartagee } from '../websocket/socket-partage';

export interface HistoireDisponible {
  id: number;
  nom: string;
  /** Le dossier de l'histoire existe bien sur le disque du serveur. */
  existe: boolean;
  /** Date de l'état de départ enregistré (ISO), ou null. */
  depart?: string | null;
}

interface InfosHistoire {
  id: number;
  nom: string;
  histoires: HistoireDisponible[];
}

export interface OptionsDuplication {
  copierMedias: boolean;
  remiseAZero: boolean;
}

/** Histoire (scénario/aventure) en cours, choisie par le MJ depuis l'écran admin, et gestion des histoires. */
@Injectable({ providedIn: 'root' })
export class HistoireService {
  private platformId = inject(PLATFORM_ID);
  private socket$: Connexion | null = null;

  private readonly infos = signal<InfosHistoire | null>(null);

  readonly histoires = computed(() => this.infos()?.histoires ?? []);
  readonly histoireId = computed(() => this.infos()?.id ?? null);
  readonly histoireNom = computed(() => this.infos()?.nom ?? '');

  /** true juste après l'envoi d'un changement, jusqu'à ce que le serveur ait rechargé les données. */
  readonly changementEnCours = signal(false);

  /** Dernier message du serveur à propos d'une création/duplication/suppression (succès ou refus). */
  readonly retour = signal<{ niveau: string; message: string } | null>(null);

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.socket$ = connexionPartagee();
      this.socket$.subscribe({
        next: (msg) => {
          if (msg.type === 'INITIAL_STATE' && msg.payload?.histoire) this.infos.set(msg.payload.histoire);
          if (msg.type === 'HISTOIRE_CHANGEE' && msg.payload) {
            this.infos.set(msg.payload);
            this.changementEnCours.set(false);
          }
          if (msg.type === 'UPDATE_HISTOIRES' && msg.payload) this.infos.set(msg.payload);
          if (msg.type === 'NOTIFICATION' && msg.payload?.origine === 'histoire') this.retour.set(msg.payload);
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

  creer(nom: string): void {
    this.retour.set(null);
    this.socket$?.next({ type: 'MJ_CREER_HISTOIRE_COMMAND', nom });
  }

  dupliquer(histoireId: number, nom: string, options: OptionsDuplication): void {
    this.retour.set(null);
    this.socket$?.next({ type: 'MJ_DUPLIQUER_HISTOIRE_COMMAND', histoireId, nom, ...options });
  }

  renommer(histoireId: number, nom: string): void {
    this.retour.set(null);
    this.socket$?.next({ type: 'MJ_RENOMMER_HISTOIRE_COMMAND', histoireId, nom });
  }

  figerDepart(histoireId: number): void {
    this.retour.set(null);
    this.socket$?.next({ type: 'MJ_FIGER_DEPART_COMMAND', histoireId });
  }

  revenirDepart(histoireId: number): void {
    this.retour.set(null);
    this.socket$?.next({ type: 'MJ_REVENIR_DEPART_COMMAND', histoireId });
  }

  supprimer(histoireId: number): void {
    this.retour.set(null);
    this.socket$?.next({ type: 'MJ_SUPPRIMER_HISTOIRE_COMMAND', histoireId });
  }
}
