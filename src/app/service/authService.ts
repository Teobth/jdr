import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { webSocket, WebSocketSubject } from 'rxjs/webSocket';
import { WS_BASE_URL } from '../constante';
import { CLE_JETON, lireJeton } from './sessionWs';

const SESSION_STORAGE_KEY = 'jdr_nomPersonnage';
const SESSION_STORAGE_ROLE_KEY = 'jdr_role';

export type Role = 'joueur' | 'mj';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private platformId = inject(PLATFORM_ID);
  private socket$: WebSocketSubject<any> | null = null;

  // Nom du personnage actuellement connecté (null si MJ ou déconnecté)
  readonly nomPersonnage = signal<string | null>(this.getStoredNom());

  // Rôle de la session actuelle ('joueur' ou 'mj'), null si déconnecté
  readonly role = signal<Role | null>(this.getStoredRole());

  // Message d'erreur affiché sur l'écran de connexion (ex: "PIN invalide")
  readonly erreurConnexion = signal<string | null>(null);

  // Indique si une tentative de connexion est en cours (en attente de réponse serveur)
  readonly enCoursDeConnexion = signal<boolean>(false);

  /**
   * Noms des personnages que l'on peut choisir sur l'écran de connexion (envoyés par le serveur).
   * null tant que le serveur n'a pas répondu (chargement en cours).
   */
  readonly nomsJoueurs = signal<string[] | null>(null);

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.socket$ = webSocket(WS_BASE_URL);
      this.socket$.subscribe({
        next: (msg) => this.dispatchMessage(msg),
        error: (err) => console.error('Erreur WebSocket (Auth):', err),
      });
    }
  }

  private dispatchMessage(msg: any): void {
    if (msg.type === 'INITIAL_STATE') {
      const noms = msg.payload?.nomsJoueurs;
      this.nomsJoueurs.set(Array.isArray(noms) ? noms : []);
    }
    // Le MJ a débloqué ou rebloqué un personnage jouable : l'écran de connexion se met à jour en direct.
    if (msg.type === 'UPDATE_NOMS_JOUEURS') {
      this.nomsJoueurs.set(Array.isArray(msg.payload) ? msg.payload : []);
    }
    // Le MJ a changé d'histoire : les personnages des joueurs n'existent plus, ils doivent se reconnecter.
    if (msg.type === 'HISTOIRE_CHANGEE' && this.role() === 'joueur') {
      this.seDeconnecter();
    }
    // Le serveur ne reconnaît plus notre jeton (redémarrage, histoire changée) : retour à la connexion.
    if (msg.type === 'SESSION_INVALIDE') {
      this.effacerSession();
      this.aller('/login');
    }
    if (msg.type === 'LOGIN_SUCCESS') {
      const nomPersonnage = msg.payload?.nomPersonnage ?? null;
      const role: Role = msg.payload?.role === 'mj' ? 'mj' : 'joueur';
      this.enregistrerConnexion(nomPersonnage, role, msg.payload?.jeton ?? null);
    }
    if (msg.type === 'LOGIN_FAILED') {
      this.enCoursDeConnexion.set(false);
      this.erreurConnexion.set(msg.payload?.message ?? 'Code invalide');
    }
  }

  /**
   * Envoie le PIN saisi au serveur pour vérification (utilisé pour le code du MJ).
   */
  seConnecter(pin: string): void {
    if (!this.socket$) {
      this.erreurConnexion.set('Connexion au serveur indisponible.');
      return;
    }
    this.erreurConnexion.set(null);
    this.enCoursDeConnexion.set(true);
    this.socket$.next({ type: 'LOGIN_COMMAND', pin });
  }

  /** MJ : débloque (ou rebloque) un personnage pour l'écran de connexion — un PNJ qu'un joueur pourra incarner. */
  mjBasculerJouable(nom: string): void {
    this.socket$?.next({ type: 'MJ_BASCULER_JOUABLE_COMMAND', nom });
  }

  /**
   * Connexion d'un joueur en choisissant son personnage dans la liste, sans code.
   */
  seConnecterEnTantQuePersonnage(nomPersonnage: string): void {
    if (!this.socket$) {
      this.erreurConnexion.set('Connexion au serveur indisponible.');
      return;
    }
    this.erreurConnexion.set(null);
    this.enCoursDeConnexion.set(true);
    this.socket$.next({ type: 'LOGIN_PERSONNAGE_COMMAND', nomPersonnage });
  }

  private enregistrerConnexion(nomPersonnage: string | null, role: Role, jeton: string | null): void {
    this.enCoursDeConnexion.set(false);
    this.nomPersonnage.set(nomPersonnage);
    this.role.set(role);
    if (isPlatformBrowser(this.platformId)) {
      if (nomPersonnage) {
        sessionStorage.setItem(SESSION_STORAGE_KEY, nomPersonnage);
      } else {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
      }
      sessionStorage.setItem(SESSION_STORAGE_ROLE_KEY, role);
      if (jeton) sessionStorage.setItem(CLE_JETON, jeton);
    }
    // Toutes les WebSockets de la page ont été ouvertes sans jeton : on recharge pour qu'elles
    // repartent avec la session (et reçoivent les données auxquelles ce rôle a droit).
    this.aller(role === 'mj' ? '/admin' : '/');
  }

  /**
   * Déconnecte l'utilisateur courant (efface la session locale et prévient le serveur).
   */
  seDeconnecter(): void {
    this.socket$?.next({ type: 'DECONNEXION_COMMAND' });
    this.effacerSession();
    this.aller('/login');
  }

  private effacerSession(): void {
    this.nomPersonnage.set(null);
    this.role.set(null);
    if (isPlatformBrowser(this.platformId)) {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      sessionStorage.removeItem(SESSION_STORAGE_ROLE_KEY);
      sessionStorage.removeItem(CLE_JETON);
    }
  }

  /** Chargement complet d'une page (et non navigation du routeur) : voir enregistrerConnexion. */
  private aller(chemin: string): void {
    if (!isPlatformBrowser(this.platformId)) return;
    // Petit délai : laisse partir DECONNEXION_COMMAND avant que le rechargement ferme les sockets.
    setTimeout(() => window.location.assign(chemin), 50);
  }

  estConnecte(): boolean {
    return this.role() !== null;
  }

  estMJ(): boolean {
    return this.role() === 'mj';
  }

  private getStoredNom(): string | null {
    if (isPlatformBrowser(this.platformId)) {
      return sessionStorage.getItem(SESSION_STORAGE_KEY);
    }
    return null;
  }

  private getStoredRole(): Role | null {
    if (isPlatformBrowser(this.platformId)) {
      const stored = sessionStorage.getItem(SESSION_STORAGE_ROLE_KEY);
      return stored === 'mj' || stored === 'joueur' ? stored : null;
    }
    return null;
  }
}
