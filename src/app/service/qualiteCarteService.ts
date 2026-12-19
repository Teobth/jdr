import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID, signal } from '@angular/core';

/** « auto » choisit selon la taille de la carte et la puissance de l'appareil. */
export type NiveauQualite = 'auto' | 'elevee' | 'legere';

const CLE_STOCKAGE = 'jdr-qualite-carte';

/**
 * Réglage d'affichage de la carte (joueur et MJ), mémorisé sur l'appareil.
 *  - Élevée : style aquarelle complet (bords irréguliers, grain, trait tremblé) ;
 *  - Légère : mêmes dessins, sans filtres SVG — bien plus fluide sur une grande carte ou un vieux téléphone ;
 *  - Auto   : légère au-delà d'une certaine taille de carte (plus tôt sur un appareil peu puissant).
 */
@Injectable({ providedIn: 'root' })
export class QualiteCarteService {
  private platformId = inject(PLATFORM_ID);

  readonly niveau = signal<NiveauQualite>(this.lire());

  /** Faut-il utiliser les filtres SVG pour une carte de `nbCases` cases ? (lit le signal : à appeler dans un computed) */
  filtresActifs(nbCases: number): boolean {
    const niveau = this.niveau();
    if (niveau === 'elevee') return true;
    if (niveau === 'legere') return false;

    const coeurs = isPlatformBrowser(this.platformId) ? (navigator.hardwareConcurrency ?? 4) : 4;
    if (nbCases > 150) return false;
    if (coeurs <= 4 && nbCases > 60) return false;
    return true;
  }

  definir(niveau: string): void {
    if (niveau !== 'auto' && niveau !== 'elevee' && niveau !== 'legere') return;
    this.niveau.set(niveau);
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      localStorage.setItem(CLE_STOCKAGE, niveau);
    } catch { /* stockage indisponible : le réglage vaut pour cette visite seulement */ }
  }

  private lire(): NiveauQualite {
    if (!isPlatformBrowser(this.platformId)) return 'auto';
    try {
      const v = localStorage.getItem(CLE_STOCKAGE);
      return v === 'elevee' || v === 'legere' ? v : 'auto';
    } catch {
      return 'auto';
    }
  }
}