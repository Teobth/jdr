import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { Connexion, connexionPartagee } from '../websocket/socket-partage';

export interface JetJournal {
  /** Attaque : arme utilisée, et si elle s'est enrayée. */
  arme?: string;
  enraye?: boolean;
  genre: 'd100' | 'expression' | 'san';
  label?: string;
  cible?: number | null;
  valeur?: number;
  niveau?: string | null;
  bonus?: number;
  dizaines?: number[];
  unites?: number;
  expression?: string;
  total?: number;
  details?: number[];
  perte?: number;
  avant?: number;
  apres?: number;
  /** Conséquences sur la santé mentale (réaction, folie, crise). */
  folie?: string;
  /** Personnage testé, jet redoublé, et jet d'origine (rachat ou redoublement). */
  perso?: string | null;
  pousse?: boolean;
  origine?: number | string;
}

export interface EntreeJournal {
  id: number | string;
  date: string;
  type: string;
  auteur: string;
  visibilite: 'tous' | 'mj';
  texte: string;
  jet?: JetJournal;
}

export interface Notification {
  niveau: string;
  message: string;
}

export interface DemandeJet {
  /** Nom de compétence/caractéristique de la fiche (ex. « Discrétion », « FOR »). */
  jet?: string;
  bonus?: number;
  expression?: string;
  label?: string;
  /** MJ uniquement. */
  valeur?: number;
  nomPersonnage?: string;
  secret?: boolean;
}

/** Jets de dés partagés et journal de séance. Les dés sont tirés par le serveur. */
@Injectable({ providedIn: 'root' })
export class DesService {
  private platformId = inject(PLATFORM_ID);
  private socket$: Connexion | null = null;

  readonly entrees = signal<EntreeJournal[]>([]);
  /** Dernier jet reçu, pour l'affichage en toast. */
  readonly dernierJet = signal<EntreeJournal | null>(null);
  readonly notification = signal<Notification | null>(null);
  /** Dés bonus (+) ou malus (-) appliqués au prochain jet : de -2 à 2. */
  readonly bonusCourant = signal(0);

  readonly jets = computed(() => this.entrees().filter(e => e.type === 'jet'));

  private chargementInitial = true;
  private timerToast: any = null;
  private timerNotif: any = null;

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.socket$ = connexionPartagee();
      this.socket$.subscribe({
        next: (msg) => this.traiter(msg),
        error: (err) => console.error('WS Dés/Journal:', err)
      });
    }
  }

  private traiter(msg: any): void {
    switch (msg.type) {
      case 'INITIAL_STATE':
        this.entrees.set(Array.isArray(msg.payload?.journal) ? msg.payload.journal : []);
        this.chargementInitial = false;
        break;
      case 'JOURNAL_ENTREE': {
        const e: EntreeJournal | undefined = msg.payload;
        if (!e) break;
        this.entrees.update(l => (l.some(x => x.id === e.id) ? l : [...l, e].slice(-500)));
        if (e.type === 'jet') this.afficherToast(e);
        break;
      }
      case 'JOURNAL_ENTREE_SUPPRIMEE':
        this.entrees.update(l => l.filter(e => e.id !== msg.payload?.id));
        break;
      case 'NOTIFICATION':
        if (msg.payload?.origine === 'histoire') break; // affichée par la gestion des histoires
        this.notification.set(msg.payload ?? null);
        clearTimeout(this.timerNotif);
        this.timerNotif = setTimeout(() => this.notification.set(null), 6000);
        break;
    }
  }

  private afficherToast(e: EntreeJournal): void {
    this.dernierJet.set(e);
    clearTimeout(this.timerToast);
    this.timerToast = setTimeout(() => this.dernierJet.set(null), 7000);
  }

  fermerToast(): void {
    this.dernierJet.set(null);
  }

  lancer(demande: DemandeJet): void {
    this.envoyer({ type: 'LANCER_DES_COMMAND', ...demande });
  }

  /** Jet contre une compétence/caractéristique de la fiche, avec le bonus/malus courant, puis remise à zéro. */
  lancerCompetence(jet: string): void {
    this.lancer({ jet, bonus: this.bonusCourant() });
    this.bonusCourant.set(0);
  }

  lancerD100(): void {
    this.lancer({ bonus: this.bonusCourant(), label: 'd100' });
    this.bonusCourant.set(0);
  }

  lancerExpression(expression: string, label = ''): void {
    this.lancer({ expression, label });
  }

  lancerSan(perteReussite: string, perteEchec: string, nomPersonnage?: string): void {
    this.envoyer({ type: 'LANCER_SAN_COMMAND', perteReussite, perteEchec, nomPersonnage });
  }

  depenserChance(entreeId: number | string): void {
    this.envoyer({ type: 'JOUEUR_DEPENSER_CHANCE_COMMAND', entreeId });
  }

  redoubler(entreeId: number | string): void {
    this.envoyer({ type: 'JOUEUR_REDOUBLER_COMMAND', entreeId });
  }

  /** Attaque avec une arme de sa fiche (jet, balle et panne gérés par le serveur). */
  attaquer(index: number, arme: string): void {
    this.envoyer({ type: 'JOUEUR_ATTAQUER_COMMAND', index, arme, bonus: this.bonusCourant() });
    this.bonusCourant.set(0);
  }

  mjJetGroupe(jet: string, secret: boolean): void {
    this.envoyer({ type: 'MJ_JET_GROUPE_COMMAND', jet, secret });
  }

  mjExperience(): void {
    this.envoyer({ type: 'MJ_EXPERIENCE_COMMAND' });
  }

  mjAjouterNote(texte: string, visibilite: 'tous' | 'mj'): void {
    this.envoyer({ type: 'MJ_AJOUTER_NOTE_JOURNAL_COMMAND', texte, visibilite });
  }

  mjSupprimerEntree(id: number | string): void {
    this.envoyer({ type: 'MJ_SUPPRIMER_ENTREE_JOURNAL_COMMAND', id });
  }

  private envoyer(payload: any): void {
    if (this.socket$) this.socket$.next(payload);
    else console.error('Envoi impossible sans WebSocket (Dés).');
  }
}
