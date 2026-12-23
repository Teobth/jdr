// src/app/service/sonsService.ts
import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, PLATFORM_ID } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { webSocket, WebSocketSubject } from 'rxjs/webSocket';
import { toSignal } from '@angular/core/rxjs-interop';
import { WS_BASE_URL } from '../constante';

export interface Son {
  id: number;
  nom: string;
  categorie: string;
  fichier: string;
  volume: number;
}

@Injectable({ providedIn: 'root' })
export class SonsService {
  private platformId = inject(PLATFORM_ID);
  private socket$: WebSocketSubject<any> | null = null;

  private sonsSubject     = new BehaviorSubject<Son[]>([]);
  private sonActifSubject = new BehaviorSubject<number | null>(null);

  readonly sonsSignal     = toSignal(this.sonsSubject,     { initialValue: [] as Son[] });
  readonly sonActifSignal = toSignal(this.sonActifSubject, { initialValue: null as number | null });

  /** Son actuellement actif (objet complet), ou null. */
  readonly sonActif = computed(() => {
    const id = this.sonActifSignal();
    if (id === null) return null;
    return this.sonsSignal().find(s => s.id === id) ?? null;
  });

  /** Sons regroupés par catégorie, par ordre alphabétique au sein de chacune. */
  readonly parCategorie = computed(() => {
    const groupes = new Map<string, Son[]>();
    for (const son of this.sonsSignal()) {
      const liste = groupes.get(son.categorie) ?? [];
      liste.push(son);
      groupes.set(son.categorie, liste);
    }
    return Array.from(groupes.entries()).map(([categorie, sons]) => ({
      categorie,
      sons: sons.sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base', numeric: true }))
    }));
  });

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.socket$ = webSocket(WS_BASE_URL);
      this.socket$.subscribe({
        next: (msg) => {
          if (msg.type === 'INITIAL_STATE') {
            if (msg.payload?.sons)       this.sonsSubject.next(msg.payload.sons);
            if (msg.payload?.sonActifId !== undefined)
              this.sonActifSubject.next(msg.payload.sonActifId);
          }
          if (msg.type === 'UPDATE_SONS')      this.sonsSubject.next(msg.payload);
          if (msg.type === 'UPDATE_SON_ACTIF') this.sonActifSubject.next(msg.payload.sonActifId);
        },
        error: (err) => console.error('WS Sons:', err)
      });

      // Lecture audio réactive côté client
      this.sonActif; // déclenche l'abonnement computed — voir composant pour l'effet
    }
  }

  jouerSon(id: number): void { this.envoyer({ type: 'MJ_JOUER_SON_COMMAND', id }); }
  arreterSon(): void          { this.envoyer({ type: 'MJ_ARRETER_SON_COMMAND' }); }
  creerSon(champs: Omit<Son, 'id'>): void { this.envoyer({ type: 'MJ_CREER_SON_COMMAND', ...champs }); }
  modifierSon(id: number, champs: Partial<Omit<Son,'id'>>): void {
    this.envoyer({ type: 'MJ_MODIFIER_SON_COMMAND', id, ...champs });
  }
  supprimerSon(id: number): void { this.envoyer({ type: 'MJ_SUPPRIMER_SON_COMMAND', id }); }

  private envoyer(payload: any): void {
    if (this.socket$) this.socket$.next(payload);
    else console.error('WS Sons : pas de connexion.');
  }
}