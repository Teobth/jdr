import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { webSocket, WebSocketSubject } from 'rxjs/webSocket';
import { WS_BASE_URL } from '../constante';

/** Ce que le joueur saisit lors de la création de son personnage (le serveur recalcule les valeurs dérivées). */
export interface SaisieFicheJoueur {
  age: number;
  occupation: string;
  residence: string;
  lieuNaissance: string;
  sexe: string;
  caracteristiques: Record<string, number>;
  chance: number;
  competences: { nom: string; base: number; valeur: number }[];
  equipement: string[];
  profil: Record<string, string>;
}

@Injectable({ providedIn: 'root' })
export class CreationFicheService {
  private platformId = inject(PLATFORM_ID);
  private socket$: WebSocketSubject<any> | null = null;

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.socket$ = webSocket(WS_BASE_URL);
      // Abonnement nécessaire pour ouvrir la connexion ; les réponses (UPDATE_PERSONNAGES)
      // sont traitées par PersonnageService.
      this.socket$.subscribe({
        error: (err) => console.error('Erreur WebSocket (Création de fiche):', err)
      });
    }
  }

  /** Envoie la fiche du joueur. Le serveur refuse si une fiche existe déjà (pvMax renseigné). */
  creerFiche(personnageNom: string, fiche: SaisieFicheJoueur): void {
    if (this.socket$) {
      this.socket$.next({
        type: 'JOUEUR_CREER_FICHE_COMMAND',
        personnageNom,
        fiche
      });
    } else {
      console.error('Tentative de création de fiche sans connexion WebSocket.');
    }
  }
}