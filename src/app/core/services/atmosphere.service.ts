import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { Connexion, connexionPartagee } from '../websocket/socket-partage';

export const NIVEAUX_DEPERISSEMENT = [
  { niveau: 1, chiffre: 'I', nom: 'Intact' },
  { niveau: 2, chiffre: 'II', nom: 'Trouble' },
  { niveau: 3, chiffre: 'III', nom: 'Corruption' },
  { niveau: 4, chiffre: 'IV', nom: 'Ruine' }
] as const;

/**
 * Niveau de dépérissement du site, choisi par le MJ et partagé avec tous les écrans.
 * Il est posé sur <html data-deperissement="1..4"> : tout l'habillage est ensuite fait en CSS
 * (voir src/styles/deperissement.css).
 */
@Injectable({ providedIn: 'root' })
export class AtmosphereService {
  private platformId = inject(PLATFORM_ID);
  private document = inject(DOCUMENT);
  private socket$: Connexion | null = null;

  private readonly _niveau = signal(1);
  readonly niveau = this._niveau.asReadonly();

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.appliquer(1, false);
      this.socket$ = connexionPartagee();
      this.socket$.subscribe({
        next: (msg) => {
          if (msg.type === 'INITIAL_STATE') this.appliquer(msg.payload?.niveauDeperissement ?? 1);
          if (msg.type === 'UPDATE_ATMOSPHERE') this.appliquer(msg.payload.niveau);
        },
        error: (err) => console.error('WS Atmosphère:', err)
      });
    }
  }

  regler(niveau: number): void {
    this.socket$?.next({ type: 'MJ_REGLER_ATMOSPHERE_COMMAND', niveau });
  }

  /** true dès que le niveau du serveur est connu : le premier affichage se fait sans fondu. */
  private recu = false;
  private fondu: ViewTransition | null = null;

  private appliquer(niveau: number, duServeur = true): void {
    const change = niveau !== this._niveau();
    const enFondu = change && this.recu;
    if (duServeur) this.recu = true;
    this._niveau.set(niveau);

    const racine = this.document.documentElement;
    const poser = () => { racine.dataset['deperissement'] = String(this._niveau()); };
    if (!change) {
      // Rien de nouveau : on pose juste l'attribut s'il manque, sans interrompre un fondu en cours.
      if (!racine.dataset['deperissement']) poser();
      return;
    }
    const calme = this.document.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!enFondu || calme || !this.document.startViewTransition) {
      poser();
      return;
    }

    racine.classList.add('fondu');
    const fondu = this.fondu = this.document.startViewTransition(poser);
    // Rejetée si le fondu est sauté (onglet masqué, nouveau changement) : le niveau est posé quand même.
    fondu.ready.catch(() => {});
    fondu.finished.finally(() => {
      if (this.fondu === fondu) racine.classList.remove('fondu');
    });
  }
}
