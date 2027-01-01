#!/usr/bin/env python3
"""Brouillard de guerre plus leger, meme rendu (projet JDR).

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
'src/app/shared/ciel/ciel-carte.ts': [
[
('''\
    }

    <app-voile class="memoire" [masque]="masqueMemoire()" />
    <app-voile class="inconnu" [masque]="masqueInconnu()" />
  `,
  styleUrls: ['./ciel-carte.css']
''',
'''\
    }

    <app-voile [memoire]="masqueMemoire()" [inconnu]="masqueInconnu()" />
  `,
  styleUrls: ['./ciel-carte.css']
'''),
],
],

'src/app/shared/ciel/voile.css': [
[
('''\
/* isolation + plus-lighter : les deux couches d'un fondu s'additionnent, sans éclaircie au milieu. */
:host {
    position: absolute;
    inset: 0;
    isolation: isolate;
    pointer-events: none;
}

.couche {
    position: absolute;
    inset: 0;
    overflow: hidden;
    mask-size: 100% 100%;
    mask-repeat: no-repeat;
    -webkit-mask-size: 100% 100%;
    -webkit-mask-repeat: no-repeat;
    mix-blend-mode: plus-lighter;
    animation: voile-entre 0.9s linear both;
}

.couche.sortante {
    animation: voile-sort 0.9s linear both;
}

@keyframes voile-entre { from { opacity: 0; } to { opacity: 1; } }
@keyframes voile-sort { from { opacity: 1; } to { opacity: 0; } }

/* Deux nappes de brume qui dérivent. Elles glissent d'un multiple exact de la texture : boucle invisible. */
.nappe {
    position: absolute;
    top: -512px;
    left: -512px;
    right: -512px;
    bottom: -512px;
    background: url('/textures/brume.webp') repeat;
    will-change: transform;
}

.nappe-a {
    background-size: 512px 512px;
    animation: derive-a 70s linear infinite;
}

.nappe-b {
    background-size: 256px 256px;
    animation: derive-b 46s linear infinite;
}

@keyframes derive-a { to { transform: translate3d(512px, 0, 0); } }
@keyframes derive-b { to { transform: translate3d(-256px, 256px, 0); } }

:host(.inconnu) .couche { background-color: #121119; }
:host(.inconnu) .nappe-a { opacity: 0.34; }
:host(.inconnu) .nappe-b { opacity: 0.16; }

:host(.memoire) .couche { background-color: rgba(18, 17, 25, 0.46); }
:host(.memoire) .nappe-a { opacity: 0.26; }
:host(.memoire) .nappe-b { display: none; }

@media (prefers-reduced-motion: reduce) {
    .nappe { animation: none; }
}
''',
'''\
:host {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
}

/* Le canevas est dessiné en petit puis étiré : le brouillard, flou par nature, n'y perd rien. */
canvas {
    display: block;
    width: 100%;
    height: 100%;
}
'''),
],
],

'src/app/shared/ciel/voile.ts': [
[
('''\
import { Component, ChangeDetectionStrategy, effect, input, signal, untracked, OnDestroy } from '@angular/core';

interface Couche { id: number; url: string; sortante: boolean; }

const DUREE_FONDU_MS = 900;

/**
 * Un voile posé sur la carte (brume ou obscurité), découpé par un masque SVG.
 * Quand le masque change, l'ancien s'efface pendant que le nouveau apparaît : aucune bascule brutale.
 */
@Component({
''',
'''\
import { Component, ChangeDetectionStrategy, ElementRef, NgZone, afterNextRender, effect, inject, input, untracked, viewChild, OnDestroy } from '@angular/core';

/** Le brouillard est flou : la moitié des pixels suffit, pour quatre fois moins de travail. */
const ECHELLE = 0.5;
const PIXELS_MAX = 900_000;
const DUREE_FONDU_MS = 900;
/** La brume dérive de quelques pixels par seconde : inutile de la redessiner 60 fois par seconde. */
const PAUSE_DERIVE_MS = 66;
const PAUSE_FONDU_MS = 30;

interface Nappe { taille: number; vitesseX: number; vitesseY: number; }
/** Deux nappes qui dérivent : taille de la texture (px affichés) et vitesse (px par seconde). */
const NAPPE_A: Nappe = { taille: 512, vitesseX: 512 / 70, vitesseY: 0 };
const NAPPE_B: Nappe = { taille: 256, vitesseX: -256 / 46, vitesseY: 256 / 46 };

interface Aspect { memoire: string; inconnuA: number; sepia: number; teinte: number; saturation: number; }
/** Couleur du brouillard selon le niveau de dépérissement du monde. */
const ASPECT_INTACT: Aspect = { memoire: 'rgba(18, 17, 25, 0.46)', inconnuA: 0.34, sepia: 0, teinte: 0, saturation: 1 };
const ASPECTS: Record<string, Aspect> = {
  '3': { ...ASPECT_INTACT, memoire: 'rgba(20, 20, 16, 0.56)', sepia: 0.7, teinte: 28 },
  '4': { memoire: 'rgba(18, 22, 10, 0.66)', inconnuA: 0.46, sepia: 1, teinte: 48, saturation: 1.5 }
};

/** Un masque SVG rendu une seule fois en image, avec son fondu depuis le masque précédent. */
class Calque {
  private readonly toile = document.createElement('canvas');
  private image: HTMLImageElement | null = null;
  private ancienne: HTMLImageElement | null = null;
  private debut = 0;
  private demande = 0;
  private perime = true;
  svg = '';

  constructor(private readonly pret: () => void) {}

  changer(svg: string): void {
    if (svg === this.svg) return;
    this.svg = svg;
    const demande = ++this.demande;
    const poser = (image: HTMLImageElement | null) => {
      if (demande !== this.demande) return;
      this.ancienne = this.image;
      this.image = image;
      this.debut = performance.now();
      this.perime = true;
      this.pret();
    };
    if (!svg) { poser(null); return; }
    const image = new Image();
    image.onload = () => poser(image);
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  enFondu(t: number): boolean { return t - this.debut < DUREE_FONDU_MS && !!(this.image || this.ancienne); }

  /** Le masque à appliquer à l'instant t, ou null s'il n'y a rien à voiler. */
  masque(largeur: number, hauteur: number, t: number): HTMLCanvasElement | null {
    const avancee = Math.min(1, Math.max(0, (t - this.debut) / DUREE_FONDU_MS));
    if (avancee === 1) this.ancienne = null;
    if (!this.image && !this.ancienne) return null;

    const retaille = this.toile.width !== largeur || this.toile.height !== hauteur;
    if (retaille) { this.toile.width = largeur; this.toile.height = hauteur; }
    if (retaille || this.perime || avancee < 1) {
      const ctx = this.toile.getContext('2d')!;
      ctx.clearRect(0, 0, largeur, hauteur);
      ctx.globalCompositeOperation = 'lighter';
      if (this.ancienne) { ctx.globalAlpha = 1 - avancee; ctx.drawImage(this.ancienne, 0, 0, largeur, hauteur); }
      if (this.image) { ctx.globalAlpha = avancee; ctx.drawImage(this.image, 0, 0, largeur, hauteur); }
      ctx.globalAlpha = 1;
      // Tant que le fondu n'est pas terminé, le masque change à chaque image.
      this.perime = avancee < 1;
    }
    return this.toile;
  }
}

/**
 * Le brouillard de guerre, dessiné sur un seul canevas : la mémoire (cases hors de vue) puis
 * l'inexploré. Quand un masque change, l'ancien s'efface pendant que le nouveau apparaît.
 */
@Component({
'''),
('''\
  selector: 'app-voile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (c of couches(); track c.id) {
      <div class="couche" [class.sortante]="c.sortante" [style.mask-image]="c.url" [style.-webkit-mask-image]="c.url">
        <div class="nappe nappe-a"></div>
        <div class="nappe nappe-b"></div>
      </div>
    }
  `,
  styleUrls: ['./voile.css']
})
export class VoileComponent implements OnDestroy {
  /** SVG du masque (partie opaque = voile visible). Chaîne vide = pas de voile. */
  readonly masque = input('');
  readonly couches = signal<Couche[]>([]);

  private compteur = 0;
  private menage: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      const svg = this.masque();
      untracked(() => this.changer(svg));
    });
  }

  ngOnDestroy(): void {
    if (this.menage) clearTimeout(this.menage);
  }

  private changer(svg: string): void {
    // Au plus deux couches : celle qui s'en va et celle qui arrive.
    const anciennes = this.couches().filter(c => !c.sortante).map(c => ({ ...c, sortante: true }));
    const nouvelle = svg
      ? [{ id: ++this.compteur, url: `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`, sortante: false }]
      : [];
    this.couches.set([...anciennes, ...nouvelle]);
    if (this.menage) clearTimeout(this.menage);
    this.menage = setTimeout(() => this.couches.update(l => l.filter(c => !c.sortante)), DUREE_FONDU_MS);
  }
}
''',
'''\
  selector: 'app-voile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<canvas #toile></canvas>',
  styleUrls: ['./voile.css']
})
export class VoileComponent implements OnDestroy {
  /** SVG des masques (partie opaque = voile visible). Chaîne vide = pas de voile. */
  readonly memoire = input('');
  readonly inconnu = input('');

  private readonly toile = viewChild.required<ElementRef<HTMLCanvasElement>>('toile');
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly zone = inject(NgZone);

  private calques: { memoire: Calque; inconnu: Calque } | null = null;
  private tampon: HTMLCanvasElement | null = null;
  private texture: HTMLImageElement | null = null;
  private tuiles: { a: HTMLCanvasElement; b: HTMLCanvasElement; cle: string } | null = null;
  private minuteur: ReturnType<typeof setTimeout> | undefined;
  private image = 0;
  private echelle = ECHELLE;
  private visible = true;
  private immobile = false;
  private observateurs: { disconnect(): void }[] = [];

  constructor() {
    effect(() => {
      const memoire = this.memoire();
      const inconnu = this.inconnu();
      untracked(() => this.changer(memoire, inconnu));
    });
    // Uniquement dans le navigateur.
    afterNextRender(() => this.demarrer());
  }

  ngOnDestroy(): void {
    clearTimeout(this.minuteur);
    cancelAnimationFrame(this.image);
    this.observateurs.forEach(o => o.disconnect());
    this.observateurs = [];
    this.calques = null;
  }

  private changer(memoire: string, inconnu: string): void {
    this.calques?.memoire.changer(memoire);
    this.calques?.inconnu.changer(inconnu);
  }

  private demarrer(): void {
    const redessiner = () => this.dessiner();
    this.calques = { memoire: new Calque(redessiner), inconnu: new Calque(redessiner) };
    this.immobile = matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.zone.runOutsideAngular(() => {
      const texture = new Image();
      texture.onload = () => { this.texture = texture; this.dessiner(); };
      texture.src = '/textures/brume.webp';

      const taille = new ResizeObserver(redessiner);
      taille.observe(this.hote.nativeElement);
      // Hors de l'écran, rien à animer.
      const vue = new IntersectionObserver(entrees => {
        this.visible = entrees[entrees.length - 1].isIntersecting;
        if (this.visible) this.dessiner();
      });
      vue.observe(this.hote.nativeElement);
      const niveau = new MutationObserver(redessiner);
      niveau.observe(document.documentElement, { attributeFilter: ['data-deperissement'] });
      this.observateurs = [taille, vue, niveau];

      this.changer(this.memoire(), this.inconnu());
    });
  }

  private dessiner(): void {
    clearTimeout(this.minuteur);
    cancelAnimationFrame(this.image);
    if (!this.calques) return;

    const toile = this.toile().nativeElement;
    const l = this.hote.nativeElement.clientWidth;
    const h = this.hote.nativeElement.clientHeight;
    if (!l || !h) return;
    this.echelle = Math.min(ECHELLE, Math.sqrt(PIXELS_MAX / (l * h)));
    const largeur = Math.round(l * this.echelle);
    const hauteur = Math.round(h * this.echelle);
    if (toile.width !== largeur || toile.height !== hauteur) { toile.width = largeur; toile.height = hauteur; }

    const ctx = toile.getContext('2d')!;
    ctx.clearRect(0, 0, largeur, hauteur);

    const t = performance.now();
    const aspect = ASPECTS[document.documentElement.dataset['deperissement'] ?? ''] ?? ASPECT_INTACT;
    const temps = this.immobile ? 0 : t / 1000;
    const memoire = this.calques.memoire.masque(largeur, hauteur, t);
    const inconnu = this.calques.inconnu.masque(largeur, hauteur, t);
    if (memoire) this.voiler(ctx, memoire, temps, aspect, aspect.memoire, 0.26, 0);
    if (inconnu) this.voiler(ctx, inconnu, temps, aspect, '#121119', aspect.inconnuA, 0.16);

    if (!(memoire || inconnu) || !this.visible) return;
    const fondu = this.calques.memoire.enFondu(t) || this.calques.inconnu.enFondu(t);
    if (this.immobile && !fondu) return;
    this.zone.runOutsideAngular(() => {
      this.minuteur = setTimeout(() => this.image = requestAnimationFrame(() => this.dessiner()),
        fondu ? PAUSE_FONDU_MS : PAUSE_DERIVE_MS);
    });
  }

  /** Une couche : un fond, les nappes de brume, le tout découpé par le masque. */
  private voiler(ctx: CanvasRenderingContext2D, masque: HTMLCanvasElement, temps: number, aspect: Aspect,
                 fond: string, forceA: number, forceB: number): void {
    const { width, height } = masque;
    const tampon = this.tampon ??= document.createElement('canvas');
    if (tampon.width !== width || tampon.height !== height) { tampon.width = width; tampon.height = height; }
    const c = tampon.getContext('2d')!;
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, width, height);
    c.fillStyle = fond;
    c.fillRect(0, 0, width, height);

    const tuiles = this.preparerTuiles(aspect);
    if (tuiles) {
      this.nappe(c, tuiles.a, NAPPE_A, temps, forceA);
      if (forceB) this.nappe(c, tuiles.b, NAPPE_B, temps, forceB);
    }

    c.globalCompositeOperation = 'destination-in';
    c.drawImage(masque, 0, 0);
    ctx.drawImage(tampon, 0, 0);
  }

  private nappe(c: CanvasRenderingContext2D, tuile: HTMLCanvasElement, nappe: Nappe, temps: number, force: number): void {
    const pas = tuile.width;
    const decalage = (vitesse: number) => (((temps * vitesse * this.echelle) % pas) + pas) % pas;
    const x = decalage(nappe.vitesseX);
    const y = decalage(nappe.vitesseY);
    c.save();
    c.globalAlpha = force;
    c.fillStyle = c.createPattern(tuile, 'repeat')!;
    c.translate(x - pas, y - pas);
    c.fillRect(0, 0, c.canvas.width + 2 * pas, c.canvas.height + 2 * pas);
    c.restore();
  }

  /** La texture aux deux tailles, teintée selon le dépérissement ; refaite seulement si besoin. */
  private preparerTuiles(aspect: Aspect) {
    if (!this.texture) return null;
    const cle = `${this.echelle}|${aspect.sepia}|${aspect.teinte}|${aspect.saturation}`;
    if (this.tuiles?.cle !== cle) {
      this.tuiles = { a: this.tuile(NAPPE_A.taille, aspect), b: this.tuile(NAPPE_B.taille, aspect), cle };
    }
    return this.tuiles;
  }

  private tuile(taille: number, aspect: Aspect): HTMLCanvasElement {
    const toile = document.createElement('canvas');
    toile.width = toile.height = Math.max(1, Math.round(taille * this.echelle));
    const c = toile.getContext('2d', { willReadFrequently: true })!;
    c.drawImage(this.texture!, 0, 0, toile.width, toile.height);
    if (aspect.sepia || aspect.teinte || aspect.saturation !== 1) {
      const pixels = c.getImageData(0, 0, toile.width, toile.height);
      teinter(pixels.data, aspect);
      c.putImageData(pixels, 0, 0);
    }
    return toile;
  }
}

/** Mêmes calculs que les filtres CSS sepia(), hue-rotate() puis saturate(), disponibles partout. */
function teinter(d: Uint8ClampedArray, { sepia, teinte, saturation }: Aspect): void {
  const s = 1 - sepia;
  const cos = Math.cos(teinte * Math.PI / 180);
  const sin = Math.sin(teinte * Math.PI / 180);
  const matrices = [
    [0.393 + 0.607 * s, 0.769 - 0.769 * s, 0.189 - 0.189 * s,
     0.349 - 0.349 * s, 0.686 + 0.314 * s, 0.168 - 0.168 * s,
     0.272 - 0.272 * s, 0.534 - 0.534 * s, 0.131 + 0.869 * s],
    [0.213 + cos * 0.787 - sin * 0.213, 0.715 - cos * 0.715 - sin * 0.715, 0.072 - cos * 0.072 + sin * 0.928,
     0.213 - cos * 0.213 + sin * 0.143, 0.715 + cos * 0.285 + sin * 0.140, 0.072 - cos * 0.072 - sin * 0.283,
     0.213 - cos * 0.213 - sin * 0.787, 0.715 - cos * 0.715 + sin * 0.715, 0.072 + cos * 0.928 + sin * 0.072],
    [0.213 + 0.787 * saturation, 0.715 - 0.715 * saturation, 0.072 - 0.072 * saturation,
     0.213 - 0.213 * saturation, 0.715 + 0.285 * saturation, 0.072 - 0.072 * saturation,
     0.213 - 0.213 * saturation, 0.715 - 0.715 * saturation, 0.072 + 0.928 * saturation]
  ];
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i], v = d[i + 1], b = d[i + 2];
    for (const m of matrices) {
      const borner = (x: number) => Math.min(255, Math.max(0, x));
      [r, v, b] = [
        borner(m[0] * r + m[1] * v + m[2] * b),
        borner(m[3] * r + m[4] * v + m[5] * b),
        borner(m[6] * r + m[7] * v + m[8] * b)
      ];
    }
    d[i] = r; d[i + 1] = v; d[i + 2] = b;
  }
}
'''),
],
],

'src/styles/deperissement.css': [
[
('''\
html[data-deperissement='4']:root app-ciel-carte .usure { opacity: 0.95; }

html[data-deperissement='3']:root app-voile:is(.inconnu, .memoire) .nappe { filter: sepia(0.7) hue-rotate(28deg); }
html[data-deperissement='3']:root app-voile.memoire .couche { background-color: rgba(20, 20, 16, 0.56); }
html[data-deperissement='4']:root app-voile:is(.inconnu, .memoire) .nappe { filter: sepia(1) hue-rotate(48deg) saturate(1.5); }
html[data-deperissement='4']:root app-voile.inconnu .nappe.nappe-a { opacity: 0.46; }
html[data-deperissement='4']:root app-voile.memoire .couche { background-color: rgba(18, 22, 10, 0.66); }

/* Les flammes s'affolent */
''',
'''\
html[data-deperissement='4']:root app-ciel-carte .usure { opacity: 0.95; }


/* Les flammes s'affolent */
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
