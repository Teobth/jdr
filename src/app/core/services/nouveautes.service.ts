import { computed, effect, inject, Injectable, PLATFORM_ID, signal, untracked } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { connexionPartagee } from '../websocket/socket-partage';
import { AuthService } from '../auth/auth.service';
import { PersonnageService } from './personnage.service';
import { DocumentService } from './document.service';
import { LieuService } from './lieu.service';
import { HistoireService } from './histoire.service';

interface Vu { enquete: string[]; lieu: string[]; }

/** Pastilles « nouveau » des onglets joueurs : ce qui est apparu depuis leur dernière visite de l'onglet. */
@Injectable({ providedIn: 'root' })
export class NouveautesService {
  private auth = inject(AuthService);
  private personnages = inject(PersonnageService);
  private documents = inject(DocumentService);
  private lieux = inject(LieuService);
  private histoire = inject(HistoireService);
  private router = inject(Router);
  private readonly navigateur = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly pret = signal(false);
  private readonly vu = signal<Vu | null>(null);
  private cleChargee = '';

  private readonly url = toSignal(
    this.router.events.pipe(filter(e => e instanceof NavigationEnd), map(e => (e as NavigationEnd).urlAfterRedirects)),
    { initialValue: this.router.url });

  private readonly actuel = computed<Vu>(() => {
    const enquete = [
      ...this.documents.documentsSignal().filter(d => d.accessible).map(d => `d:${d.id}`),
      ...this.personnages.personnagesSignal().filter(p => p.rencontre).flatMap(p =>
        [`p:${p.nom}`, ...(p.secrets ?? []).filter(s => s.debloque).map(s => `s:${p.nom}:${s.cle}`)])
    ];
    const id = this.lieux.lieuActuel()?.id;
    const lieu = [
      ...(id != null ? [`l:${id}`] : []),
      ...this.lieux.optionsSignal().flatMap(l => (l.indices ?? []).filter(i => i.trouve).map(i => `i:${l.id}:${i.id}`))
    ];
    return { enquete, lieu };
  });

  private nouveau(onglet: keyof Vu): boolean {
    const vu = this.vu();
    if (!vu) return false;
    const connus = new Set(vu[onglet]);
    return this.actuel()[onglet].some(c => !connus.has(c));
  }

  readonly enquete = computed(() => this.nouveau('enquete'));
  readonly lieu = computed(() => this.nouveau('lieu'));

  constructor() {
    if (!this.navigateur) return;
    connexionPartagee().subscribe({ next: (m) => { if (m.type === 'INITIAL_STATE') this.pret.set(true); } });

    effect(() => {
      if (!this.pret() || this.auth.role() !== 'joueur') return;
      const cle = `jdr_vu_${this.auth.nomPersonnage()}_${this.histoire.histoireId() ?? 0}`;
      const actuel = this.actuel();
      const url = this.url();
      untracked(() => {
        // Première visite sur cet appareil : ce qui est déjà là n'est pas une nouveauté.
        let vu = this.cleChargee === cle ? this.vu() : this.lire(cle);
        this.cleChargee = cle;
        vu ??= actuel;
        const onglet: keyof Vu | null = url.startsWith('/enquete') ? 'enquete' : url.startsWith('/lieu') ? 'lieu' : null;
        if (onglet) vu = { ...vu, [onglet]: [...new Set([...vu[onglet], ...actuel[onglet]])] };
        this.vu.set(vu);
        try { localStorage.setItem(cle, JSON.stringify(vu)); } catch { /* navigation privée */ }
      });
    });
  }

  private lire(cle: string): Vu | null {
    try {
      const v = JSON.parse(localStorage.getItem(cle) ?? 'null');
      return v?.enquete && v?.lieu ? v : null;
    } catch {
      return null;
    }
  }
}
