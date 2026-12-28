#!/usr/bin/env python3
"""Lanternes reglables par le MJ et carte montree aux joueurs en cliquant sur son nom (projet JDR).

Usage (Python 3.8+, aucune dependance) :
    python appliquer_design.py                 # depuis la racine du projet
    python appliquer_design.py chemin/du/jdr
    python appliquer_design.py --verifier      # controle sans rien ecrire

Rien n'est ecrit si un seul fichier ne correspond pas a ce qui est attendu.
Les fichiers modifies sont d'abord copies dans _sauvegarde_design/.
"""
import base64
import sys
import time
from pathlib import Path

# Fichiers ajoutes : chemin -> contenu
NOUVEAUX = {
}

# Textures de la carte (images en base64)
BINAIRES = {
}

# Versions livrees auparavant : remplacables sans risque
ANCIENS = {
}

# Fichiers modifies : chemin -> [jeu de remplacements, ...], un jeu par version de depart possible
# (projet initial ou version livree precedemment)
MODIFS = {
'server/core/commandRouter.js': [
[
('''\
        MJ_REINITIALISER_BROUILLARD_COMMAND: (data) => cartes.mjReinitialiserBrouillard(data.carteId),
        MJ_REGLER_AMBIANCE_COMMAND: (data) => cartes.mjReglerAmbiance(data.carteId, data.ambiance),
        MJ_REVELER_ZONE_COMMAND: (data) => cartes.mjRevelerZone(data.carteId, data.q, data.r, data.rayon),

''',
'''\
        MJ_REINITIALISER_BROUILLARD_COMMAND: (data) => cartes.mjReinitialiserBrouillard(data.carteId),
        MJ_REGLER_AMBIANCE_COMMAND: (data) => cartes.mjReglerAmbiance(data.carteId, data.ambiance),
        MJ_REGLER_LANTERNE_COMMAND: (data) => cartes.mjReglerLanterne(data.carteId, data.nomPersonnage, data.allumee),
        MJ_REVELER_ZONE_COMMAND: (data) => cartes.mjRevelerZone(data.carteId, data.q, data.r, data.rayon),

'''),
],
],

'server/domains/cartes/cartesStore.js': [
[
('''\
    }

    // ───────────── Brouillard de guerre ─────────────

''',
'''\
    }

    /** Allume ou éteint la lanterne d'un personnage-joueur ; sans nom : toutes celles de la carte. */
    mjReglerLanterne(carteId, nomPersonnage, allumee) {
        const carte = this.data.find(c => c.id === carteId);
        if (!carte) return;
        const pions = carte.pions.filter(p => !p.pnj && (!nomPersonnage || p.nomPersonnage === nomPersonnage));
        if (pions.length === 0) return;
        for (const pion of pions) {
            if (allumee) delete pion.lanterneEteinte;
            else pion.lanterneEteinte = true;
        }
        this._modifier(carte);
    }

    // ───────────── Brouillard de guerre ─────────────

'''),
],
],

'server/tests/cartes.test.js': [
[
('''\
    assert.equal(store.data[0].ambiance, 'nuit');
    assert.equal(brouillard.vueJoueur(store.data[0]).ambiance, 'nuit');
    store.fermer();
});
''',
'''\
    assert.equal(store.data[0].ambiance, 'nuit');
    assert.equal(brouillard.vueJoueur(store.data[0]).ambiance, 'nuit');
    store.fermer();
});

test('lanternes : le MJ les éteint et les rallume, les joueurs le reçoivent', () => {
    const store = new CartesStore(wssBidon);
    store.data = [carteVide({ pions: [{ nomPersonnage: 'Joseph', q: 0, r: 0 }, { nomPersonnage: 'Marie', q: 1, r: 0 }] })];
    const eteintes = () => brouillard.vueJoueur(store.data[0]).pions.map(p => !!p.lanterneEteinte);
    store.mjReglerLanterne(1, 'Joseph', false);
    assert.deepEqual(eteintes(), [true, false]);
    store.mjReglerLanterne(1, null, false);
    assert.deepEqual(eteintes(), [true, true]);
    store.mjReglerLanterne(1, null, true);
    assert.deepEqual(eteintes(), [false, false]);
    store.fermer();
});
'''),
],
],

'src/app/core/demo/faux-serveur.ts': [
[
('''\
  MJ_ACTIVER_CARTE_COMMAND: d => { etat.cartes.forEach((c: any) => { c.active = c.id === d.carteId; }); majCartes(); },
  MJ_REGLER_AMBIANCE_COMMAND: d => { const c = carte(d.carteId); if (!c) return; c.ambiance = d.ambiance; majCartes(); },
  MJ_SUPPRIMER_CARTE_COMMAND: d => { etat.cartes = etat.cartes.filter((c: any) => c.id !== d.carteId); majCartes(); },
  // Même logique que cartesStore.js : un terrain par case (remplacé) + jusqu'à 4 objets (un de chaque type).
''',
'''\
  MJ_ACTIVER_CARTE_COMMAND: d => { etat.cartes.forEach((c: any) => { c.active = c.id === d.carteId; }); majCartes(); },
  MJ_REGLER_AMBIANCE_COMMAND: d => { const c = carte(d.carteId); if (!c) return; c.ambiance = d.ambiance; majCartes(); },
  MJ_REGLER_LANTERNE_COMMAND: d => {
    const c = carte(d.carteId);
    if (!c) return;
    for (const p of c.pions) if (!p.pnj && (!d.nomPersonnage || p.nomPersonnage === d.nomPersonnage)) p.lanterneEteinte = !d.allumee;
    majCartes();
  },
  MJ_SUPPRIMER_CARTE_COMMAND: d => { etat.cartes = etat.cartes.filter((c: any) => c.id !== d.carteId); majCartes(); },
  // Même logique que cartesStore.js : un terrain par case (remplacé) + jusqu'à 4 objets (un de chaque type).
'''),
],
],

'src/app/core/services/carte.service.ts': [
[
('''\
  /** false : caché aux joueurs. */
  visible?: boolean;
}

''',
'''\
  /** false : caché aux joueurs. */
  visible?: boolean;
  /** true : le MJ a éteint la lanterne de ce personnage-joueur. */
  lanterneEteinte?: boolean;
}

'''),
('''\
  }

  // --- Brouillard de guerre ---

''',
'''\
  }

  /** nomPersonnage null : toutes les lanternes de la carte. */
  mjReglerLanterne(carteId: number, nomPersonnage: string | null, allumee: boolean): void {
    this.envoyer({ type: 'MJ_REGLER_LANTERNE_COMMAND', carteId, nomPersonnage, allumee });
  }

  // --- Brouillard de guerre ---

'''),
],
],

'src/app/features/admin/admin-board/admin-board.html': [
[
('''\
      </div>

      <a [href]="carte.imageUrl" target="_blank">
        <h3 class="panneau-titre">{{ carte.titre }}</h3>
      </a>

      <button type="button" class="btn-toggle-statut actif" (click)="montrer(carte)"
        title="S'affiche en grand chez tous les joueurs, et rejoint leur enquête">Montrer aux joueurs</button>

      <label class="champ-image-board">
''',
'''\
      </div>

      <h3 class="panneau-titre">
        <button type="button" class="titre-montrer" (click)="montrer(carte)"
          title="Montrer aux joueurs : s'affiche en grand chez eux, et rejoint leur enquête">{{ carte.titre }} <span aria-hidden="true">👁</span></button>
      </h3>

      <label class="champ-image-board">
'''),
],
],

'src/app/features/admin/admin-carte/admin-carte.html': [
[
('''\
      </div>

      <div class="zone-carte">
      <div class="cadre-carte">
''',
'''\
      </div>

      @if (porteurs().length > 0) {
        <div class="choix-ambiance" role="group" aria-label="Lanternes des joueurs">
          <span class="palette-label">Lanternes :</span>
          @for (p of porteurs(); track p.nomPersonnage) {
            <button type="button" class="pinceau-btn" [class.pinceau-actif]="!p.lanterneEteinte"
                    [attr.aria-pressed]="!p.lanterneEteinte"
                    (click)="reglerLanterne(p.nomPersonnage, !!p.lanterneEteinte)">
              {{ p.nomPersonnage }} : {{ p.lanterneEteinte ? 'éteinte' : 'allumée' }}
            </button>
          }
          <button type="button" class="pinceau-btn" (click)="reglerLanterne(null, true)">Tout allumer</button>
          <button type="button" class="pinceau-btn" (click)="reglerLanterne(null, false)">Tout éteindre</button>
        </div>
      }

      <div class="zone-carte">
      <div class="cadre-carte">
'''),
],
],

'src/app/features/admin/admin-carte/admin-carte.ts': [
[
('''\
  }

  /** Aperçu des lumières de la carte éditée (mêmes sources que chez les joueurs). */
  readonly lumieres = computed(() => {
''',
'''\
  }

  /** Les personnages-joueurs posés sur la carte : chacun porte une lanterne. */
  readonly porteurs = computed(() => this.carteEditee()?.pions.filter(p => !p.pnj) ?? []);

  reglerLanterne(nomPersonnage: string | null, allumee: boolean): void {
    const carte = this.carteEditee();
    if (carte) this.carteService.mjReglerLanterne(carte.id, nomPersonnage, allumee);
  }

  /** Aperçu des lumières de la carte éditée (mêmes sources que chez les joueurs). */
  readonly lumieres = computed(() => {
'''),
('''\
      return { x: x + offsetX, y: y + offsetY };
    };
    const lanternes = carte.pions.filter(p => !p.pnj).map(p => {
      const { x, y } = centre(p.q, p.r);
      return lumiere('lanterne', x, y, TAILLE_HEX, `lanterne:${p.nomPersonnage}`);
''',
'''\
      return { x: x + offsetX, y: y + offsetY };
    };
    const lanternes = carte.pions.filter(p => !p.pnj && !p.lanterneEteinte).map(p => {
      const { x, y } = centre(p.q, p.r);
      return lumiere('lanterne', x, y, TAILLE_HEX, `lanterne:${p.nomPersonnage}`);
'''),
],
],

'src/app/features/carte/carte.ts': [
[
('''\
    const carte = this.carte();
    if (!carte) return [];
    const lanternes = carte.pions.filter(p => !p.pnj).map(p => {
      const { x, y } = this.centre(p.q, p.r);
      return lumiere('lanterne', x, y, TAILLE_HEX, `lanterne:${p.nomPersonnage}`);
''',
'''\
    const carte = this.carte();
    if (!carte) return [];
    const lanternes = carte.pions.filter(p => !p.pnj && !p.lanterneEteinte).map(p => {
      const { x, y } = this.centre(p.q, p.r);
      return lumiere('lanterne', x, y, TAILLE_HEX, `lanterne:${p.nomPersonnage}`);
'''),
],
],

'src/styles/admin-board.css': [
[
('''\
        position: static;
    }
}''',
'''\
        position: static;
    }
}

/* Le nom de la carte sélectionnée sert de bouton « montrer aux joueurs » */
.titre-montrer {
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    text-decoration: underline dotted;
    text-underline-offset: 5px;
    cursor: pointer;
}

.titre-montrer:hover { text-decoration-style: solid; }
.titre-montrer:active { opacity: 0.6; }
'''),
],
],

}


def lire(chemin):
    """Renvoie (texte en fins de ligne LF, fin de ligne d'origine, BOM eventuel)."""
    brut = chemin.read_bytes().decode("utf-8")
    bom = "\ufeff" if brut.startswith("\ufeff") else ""
    fin = "\r\n" if "\r\n" in brut else "\n"
    return brut[len(bom):].replace("\r\n", "\n"), fin, bom


def appliquer(texte, blocs):
    """Applique un jeu de remplacements ; None si un passage ne correspond pas."""
    for avant, apres in blocs:
        if apres in texte:
            continue  # deja applique
        if texte.count(avant) != 1:
            return None
        texte = texte.replace(avant, apres)
    return texte


def preparer(racine):
    ecritures, problemes = {}, []
    for nom, contenu in NOUVEAUX.items():
        cible = racine / nom
        if not cible.exists():
            ecritures[nom] = contenu.encode("utf-8")
        elif lire(cible)[0] in ANCIENS.get(nom, []):
            fin = lire(cible)[1]
            ecritures[nom] = contenu.replace("\n", fin).encode("utf-8")
        elif lire(cible)[0] != contenu:
            problemes.append(f"{nom} : existe deja avec un autre contenu")
    for nom, code in BINAIRES.items():
        cible, octets = racine / nom, base64.b64decode(code)
        if not cible.exists():
            ecritures[nom] = octets
        elif cible.read_bytes() != octets:
            problemes.append(f"{nom} : existe deja avec un autre contenu")
    for nom, jeux in MODIFS.items():
        cible = racine / nom
        if not cible.is_file():
            problemes.append(f"{nom} : fichier introuvable")
            continue
        texte, fin, bom = lire(cible)
        nouveau = next((r for r in (appliquer(texte, blocs) for blocs in jeux) if r is not None), None)
        if nouveau is None:
            problemes.append(f"{nom} : passage introuvable (fichier different de la version attendue)")
        elif nouveau != texte:
            ecritures[nom] = (bom + nouveau.replace("\n", fin)).encode("utf-8")
    return ecritures, problemes


def main():
    args = [a for a in sys.argv[1:] if a != "--verifier"]
    racine = Path(args[0] if args else ".").resolve()
    if not (racine / "angular.json").is_file():
        sys.exit(f"angular.json introuvable dans {racine} : lancez le script a la racine du projet.")

    ecritures, problemes = preparer(racine)
    if problemes:
        print("Aucun fichier n'a ete modifie :")
        for p in problemes:
            print("  -", p)
        sys.exit(1)
    if not ecritures:
        print("Tout est deja en place.")
        return
    if "--verifier" in sys.argv:
        print(f"Verification reussie : {len(ecritures)} fichier(s) seraient ecrits.")
        for nom in ecritures:
            print("  -", nom)
        return

    sauvegarde = racine / "_sauvegarde_design" / time.strftime("%Y%m%d-%H%M%S")
    for nom, octets in ecritures.items():
        cible = racine / nom
        if cible.exists():
            copie = sauvegarde / nom
            copie.parent.mkdir(parents=True, exist_ok=True)
            copie.write_bytes(cible.read_bytes())
        cible.parent.mkdir(parents=True, exist_ok=True)
        cible.write_bytes(octets)
        print("ecrit :", nom)
    print(f"\nTermine. Originaux copies dans {sauvegarde}")
    print("Redemarrez ensuite le serveur : npm run dev")


if __name__ == "__main__":
    main()
