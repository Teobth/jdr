// src/app/Components/admin-sons.ts
import { Component, computed, effect, inject, signal, ChangeDetectionStrategy, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Son, SonsService } from '../service/sonsService';
import { IP_ADDRESS } from '../constante';

interface Brouillon {
  id: number | null;
  nom: string;
  categorie: string;
  fichier: string;
  volume: number;
}

function brouillonVierge(): Brouillon {
  return { id: null, nom: '', categorie: '', fichier: '', volume: 0.7 };
}

@Component({
  standalone: true,
  selector: 'app-admin-sons',
  imports: [CommonModule, FormsModule],
  templateUrl: '../html/admin-son.html',
  styleUrls: ['../css/admin.css', '../css/admin-son.css'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class AdminSonsComponent implements OnDestroy {
  protected sonsService = inject(SonsService);

  readonly parCategorie = this.sonsService.parCategorie;
  readonly sonActif     = this.sonsService.sonActif;

  readonly brouillon    = signal<Brouillon | null>(null);
  readonly modeFormulaire = signal<'creation' | 'edition' | null>(null);

  /** Lecteur audio local pour la prévisualisation / la lecture pilotée par le signal. */
  private audio: HTMLAudioElement | null = null;

  constructor() {
    // Réaction au changement de son actif : on joue ou on arrête localement.
    effect(() => {
      const son = this.sonsService.sonActif();
      if (son) {
        this.demarrerAudio(son);
      } else {
        this.arreterAudio();
      }
    });
  }

  ngOnDestroy(): void {
    this.arreterAudio();
  }

  urlSon(fichier: string): string {
  // Le fichier est stocké comme ":3002/sons/pluie.mp3"
    return `http://${IP_ADDRESS}${fichier}`;
  }

  // --- Lecture ---

  onClickSon(son: Son): void {
    if (this.estActif(son)) {
      this.sonsService.arreterSon();
      this.arreterAudio();
    } else {
      this.sonsService.jouerSon(son.id);
      this.demarrerAudio(son);
    }
  }

  onArreter(): void {
    this.sonsService.arreterSon();
    this.arreterAudio();
  }

  private demarrerAudio(son: Son): void {
    this.arreterAudio();
    const url = this.urlSon(son.fichier);
    console.log('Tentative lecture audio :', url);
    this.audio = new Audio(url);
    this.audio.volume = son.volume;
    this.audio.loop = false;
    this.audio.play()
      .then(() => console.log('Lecture démarrée'))
      .catch(err => console.error('Erreur lecture :', err));
    this.audio.onended = () => {
      console.log('Lecture terminée');
      this.sonsService.arreterSon();
    };
  }

  private arreterAudio(): void {
    if (this.audio) {
      this.audio.pause();
      this.audio.src = '';
      this.audio = null;
    }
  }

  // --- Formulaire ---

  ouvrirCreation(): void {
    this.brouillon.set(brouillonVierge());
    this.modeFormulaire.set('creation');
  }

  ouvrirEdition(son: Son): void {
    this.brouillon.set({ id: son.id, nom: son.nom, categorie: son.categorie, fichier: son.fichier, volume: son.volume });
    this.modeFormulaire.set('edition');
  }

  annuler(): void {
    this.brouillon.set(null);
    this.modeFormulaire.set(null);
  }

  enregistrer(): void {
    const b = this.brouillon();
    if (!b || !b.nom.trim() || !b.fichier.trim()) return;

    if (b.id === null) {
      this.sonsService.creerSon({ nom: b.nom, categorie: b.categorie, fichier: b.fichier, volume: b.volume });
    } else {
      this.sonsService.modifierSon(b.id, { nom: b.nom, categorie: b.categorie, fichier: b.fichier, volume: b.volume });
    }
    this.annuler();
  }

  supprimer(son: Son): void {
    this.sonsService.supprimerSon(son.id);
  }

  estActif(son: Son): boolean {
    return this.sonActif()?.id === son.id;
  }
}