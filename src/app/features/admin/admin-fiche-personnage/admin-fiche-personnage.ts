import { Component, computed, effect, inject, input, signal, ChangeDetectionStrategy, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import {
  COMPETENCES_BASE,
  Competence,
  FicheCthulhu,
  PersonnageService
} from '../../../core/services/personnage.service';
import { calculerDerivees } from '../../../shared/regles';

/** Construit une fiche vierge avec les caractéristiques à 0 et les ~45 compétences officielles en base. */
function ficheVierge(): FicheCthulhu {
  return {
    residence: '',
    lieuNaissance: '',
    sexe: '',

    caracteristiques: {
      FOR: 0, DEX: 0, POU: 0, CON: 0, APP: 0, EDU: 0, TAI: 0, INT: 0, MVT: 0
    },

    pv: 0,
    pvMax: 0,
    blessureGrave: false,

    pm: 0,
    pmMax: 0,

    santeMentale: 0,
    santeMentaleMax: 99,
    santeMentaleInitiale: 0,
    folieTemporaire: false,
    foliePersistante: false,

    chance: 0,

    impact: '+0',
    carrure: 0,
    esquive: 0,

    competences: COMPETENCES_BASE.map(c => ({ nom: c.nom, base: c.base, valeur: c.base })),
    armes: [],
    pouvoirs: [],
    equipement: [],

    richesse: {
      depensesCourantes: '',
      especes: '',
      capital: ''
    },

    profil: {
      description: '',
      ideologieCroyances: '',
      personnesImportantes: '',
      lieuxSignificatifs: '',
      biensPrecieux: '',
      traits: '',
      sequellesCicatrices: '',
      phobiesManies: '',
      ouvragesOccultes: '',
      rencontresEntites: ''
    }
  };
}

@Component({
  standalone: true,
  selector: 'app-admin-fiche-personnage',
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './admin-fiche-personnage.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['../../../../styles/admin.css', './admin-fiche-personnage.css']
})
export class AdminFichePersonnageComponent {
  private personnageService = inject(PersonnageService);

  /** Nom du personnage, fourni par le routeur via withComponentInputBinding(). */
  nom = input<string>();

  readonly personnage = computed(() => {
    const nomSaisi = this.nom();
    return this.personnageService.personnagesSignal()
      .find(p => p.nom.toLowerCase() === nomSaisi?.toLowerCase());
  });

  /** Copie de travail locale, éditée par les formulaires puis envoyée au serveur sur "Enregistrer". */
  readonly brouillon = signal<FicheCthulhu | null>(null);

  /** Vrai dès qu'une fiche existe côté serveur OU qu'un brouillon est en cours de création. */
  readonly ficheExiste = computed(() => !!this.personnage()?.fiche || this.brouillon() !== null);

  /** La fiche telle qu'elle était quand le formulaire l'a chargée : pour savoir ce que le MJ a changé. */
  private origine = '';

  readonly messageConfirmation = signal<string | null>(null);

  /** Profession du personnage : portée par le personnage (pas par la fiche), éditée ici dans l'état civil. */
  readonly professionSaisie = signal('');

  constructor() {
    // Dès qu'une fiche existe côté serveur et qu'aucun brouillon n'est en cours,
    // on la charge automatiquement dans le formulaire (plus de bouton « Éditer »).
    // Ce même effet fait aussi office de « réinitialisation » après un Annuler :
    // le brouillon repasse à null, donc on recharge la dernière version enregistrée.
    effect(() => {
      const fiche = this.personnage()?.fiche;
      if (!fiche) return;
      untracked(() => {
        const b = this.brouillon();
        // Aussi quand le joueur change sa fiche (inventaire, SAN…) et que le MJ n'a rien modifié.
        if (b === null || JSON.stringify(b) === this.origine) this.chargerFichePourEdition();
      });
    });
  }

  // --- Initialisation / création ---

  creerFiche(): void {
    this.brouillon.set(ficheVierge());
    this.professionSaisie.set(this.personnage()?.profession ?? '');
  }

  chargerFichePourEdition(): void {
    const fiche = this.personnage()?.fiche;
    if (fiche) {
      // Copie profonde simple via JSON pour ne pas muter le signal source pendant l'édition.
      const copie: FicheCthulhu = JSON.parse(JSON.stringify(fiche));
      // Les fiches créées avant l'ajout des pouvoirs n'ont pas ce champ.
      copie.pouvoirs ??= [];
      this.professionSaisie.set(this.personnage()?.profession ?? '');
      this.origine = JSON.stringify(copie);
      this.brouillon.set(copie);
    }
  }

  // --- Caractéristiques → valeurs calculées d'office ---

  /**
   * Modifie une caractéristique puis répercute le changement sur tout ce qui en dépend :
   * PV max, PM max, MVT, impact, carrure, SAN initiale, esquive et bases d'Esquive / Langue maternelle.
   * Les champs restent éditables à la main ensuite (surcharge ponctuelle par le MJ).
   */
  modifierCarac(cle: keyof FicheCthulhu['caracteristiques'], valeur: number | string | null): void {
    const b = this.brouillon();
    if (!b || valeur === null || valeur === '') return;

    const nombre = Math.max(0, Math.round(Number(valeur) || 0));
    const c = b.caracteristiques;
    c[cle] = nombre;
    if (cle === 'MVT') return; // MVT saisi à la main : rien d'autre à recalculer

    const d = calculerDerivees(c);

    // Points de vie / de magie : le maximum bouge, le courant suit le même écart (borné entre 0 et le max).
    b.pv = Math.max(0, Math.min(d.pvMax, b.pv + (d.pvMax - b.pvMax)));
    b.pvMax = d.pvMax;
    b.pm = Math.max(0, Math.min(d.pmMax, b.pm + (d.pmMax - b.pmMax)));
    b.pmMax = d.pmMax;

    // Santé mentale : seule la SAN actuelle encore « intacte » suit la nouvelle SAN initiale.
    if (b.santeMentale === b.santeMentaleInitiale) b.santeMentale = d.santeMentaleInitiale;
    b.santeMentaleInitiale = d.santeMentaleInitiale;

    c.MVT = d.mvt;
    b.impact = d.impact;
    b.carrure = d.carrure;
    b.esquive = d.esquive;

    this.ajusterBaseCompetence(b, 'Esquive', d.esquive);
    this.ajusterBaseCompetence(b, 'Langue maternelle', d.langueMaternelle);
  }

  /** Met à jour la base d'une compétence ; si elle n'était pas développée (valeur == ancienne base), sa valeur suit. */
  private ajusterBaseCompetence(b: FicheCthulhu, nom: string, nouvelleBase: number): void {
    const comp = b.competences.find(x => x.nom === nom);
    if (!comp) return;
    comp.valeur = comp.valeur <= comp.base ? nouvelleBase : Math.max(comp.valeur, nouvelleBase);
    comp.base = nouvelleBase;
  }

  // --- Compétences (liste libre) ---

  ajouterCompetence(): void {
    const b = this.brouillon();
    if (!b) return;
    this.brouillon.set({ ...b, competences: [...b.competences, { nom: '', base: 0, valeur: 0 }] });
  }

  retirerCompetence(index: number): void {
    const b = this.brouillon();
    if (!b) return;
    this.brouillon.set({ ...b, competences: b.competences.filter((_, i) => i !== index) });
  }

  // --- Armes (liste libre) ---

  ajouterArme(): void {
    const b = this.brouillon();
    if (!b) return;
    const nouvelleArme = {
      nom: '', ordinaire: '', majeur: '', extreme: '',
      degats: '', portee: '', cadence: '', capacite: '', panne: ''
    };
    this.brouillon.set({ ...b, armes: [...b.armes, nouvelleArme] });
  }

  retirerArme(index: number): void {
    const b = this.brouillon();
    if (!b) return;
    this.brouillon.set({ ...b, armes: b.armes.filter((_, i) => i !== index) });
  }

  // --- Pouvoirs (liste libre) ---

  ajouterPouvoir(): void {
    const b = this.brouillon();
    if (!b) return;
    this.brouillon.set({ ...b, pouvoirs: [...(b.pouvoirs ?? []), { nom: '', cout: '', description: '' }] });
  }

  retirerPouvoir(index: number): void {
    const b = this.brouillon();
    if (!b) return;
    this.brouillon.set({ ...b, pouvoirs: (b.pouvoirs ?? []).filter((_, i) => i !== index) });
  }

  // --- Équipement (liste libre de chaînes) ---

  ajouterEquipement(): void {
    const b = this.brouillon();
    if (!b) return;
    this.brouillon.set({ ...b, equipement: [...b.equipement, ''] });
  }

  retirerEquipement(index: number): void {
    const b = this.brouillon();
    if (!b) return;
    this.brouillon.set({ ...b, equipement: b.equipement.filter((_, i) => i !== index) });
  }

  /** Met à jour un objet (texte) d'équipement à un index donné, depuis le template. */
  modifierEquipement(index: number, valeur: string): void {
    const b = this.brouillon();
    if (!b) return;
    const equipement = [...b.equipement];
    equipement[index] = valeur;
    this.brouillon.set({ ...b, equipement });
  }

  // --- Sauvegarde ---

  enregistrer(): void {
    const b = this.brouillon();
    const p = this.personnage();
    if (!b || !p) return;

    // Nettoyage : on retire les compétences/équipements vides en bout de saisie.
    const ficheNettoyee: FicheCthulhu = {
      ...b,
      competences: b.competences.filter(c => c.nom.trim() !== ''),
      armes: b.armes.filter(a => a.nom.trim() !== ''),
      pouvoirs: (b.pouvoirs ?? []).filter(po => po.nom.trim() !== ''),
      equipement: b.equipement.filter(e => e.trim() !== '')
    };

    const profession = this.professionSaisie().trim();
    if (profession !== (p.profession ?? '')) {
      this.personnageService.modifierProfession(p.nom, profession);
    }

    // Ce que le MJ n'a pas touché garde la valeur actuelle du serveur : on n'efface pas les changements du joueur.
    if (p.fiche && this.origine) {
      const avant = JSON.parse(this.origine);
      const cible = ficheNettoyee as unknown as Record<string, unknown>;
      for (const [cle, valeur] of Object.entries(p.fiche)) {
        if (JSON.stringify((b as unknown as Record<string, unknown>)[cle]) === JSON.stringify(avant[cle])) cible[cle] = valeur;
      }
    }

    this.personnageService.mettreAJourFiche(p.nom, ficheNettoyee);
    this.origine = JSON.stringify(ficheNettoyee);
    this.brouillon.set(JSON.parse(this.origine));
    this.messageConfirmation.set('Fiche enregistrée.');
    setTimeout(() => this.messageConfirmation.set(null), 3000);
  }

  /**
   * Abandonne les modifications en cours.
   * - Fiche déjà enregistrée : l'effet du constructeur recharge la dernière version enregistrée.
   * - Création jamais enregistrée : retour au bouton « Créer la fiche ».
   */
  annulerEdition(): void {
    this.brouillon.set(null);
  }

  trackByIndex(index: number): number {
    return index;
  }
}