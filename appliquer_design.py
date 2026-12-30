#!/usr/bin/env python3
"""Lanternes, carte montree en cliquant sur son nom, chargement plus rapide, mode partie, fichiers proteges et reconnexion (projet JDR).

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
'scripts/compiler.js': '''\
// Compile l'application seulement si quelque chose a changé depuis la dernière compilation.
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const RACINE = path.join(__dirname, '..');
const RESULTAT = path.join(RACINE, 'dist', 'jdr', 'browser', 'index.html');
const SOURCES = ['src', 'public', 'angular.json', 'package.json', 'tsconfig.json', 'tsconfig.app.json'];

/** Date de la dernière modification d'un fichier ou d'un dossier entier. */
function modifieLe(chemin) {
    if (!fs.existsSync(chemin)) return 0;
    const infos = fs.statSync(chemin);
    if (!infos.isDirectory()) return infos.mtimeMs;
    return fs.readdirSync(chemin)
        .filter(nom => nom !== 'node_modules')
        .reduce((date, nom) => Math.max(date, modifieLe(path.join(chemin, nom))), infos.mtimeMs);
}

const compileLe = modifieLe(RESULTAT);
if (compileLe && SOURCES.every(source => modifieLe(path.join(RACINE, source)) <= compileLe)) {
    console.log('Application déjà à jour : pas de nouvelle compilation.');
} else {
    try {
        execSync('ng build', { cwd: RACINE, stdio: 'inherit' });
    } catch {
        process.exit(1);
    }
}
''',

'scripts/servir.js': '''\
// Sert l'application compilée pendant les parties (npm run partie), compressée.
const express = require('express');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');

const DOSSIER = path.join(__dirname, '..', 'dist', 'jdr', 'browser');
const PORT = Number(process.env.JDR_PORT) || 4200;
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

if (!fs.existsSync(path.join(DOSSIER, 'index.html'))) {
    console.error('Application non compilée : lancez « npm run partie » depuis la racine du projet.');
    process.exit(1);
}

const app = express();
const compresses = new Map();

// Le code et les styles sont compressés une fois, puis gardés en mémoire.
app.use((req, res, next) => {
    const type = TYPES[path.extname(req.path)];
    if (!type || !/\\bgzip\\b/.test(req.headers['accept-encoding'] || '')) return next();
    const fichier = path.join(DOSSIER, path.normalize(req.path));
    if (!fichier.startsWith(DOSSIER + path.sep) || !fs.existsSync(fichier)) return next();
    if (!compresses.has(fichier)) compresses.set(fichier, zlib.gzipSync(fs.readFileSync(fichier)));
    res.set({ 'Content-Type': `${type}; charset=utf-8`, 'Content-Encoding': 'gzip', 'Vary': 'Accept-Encoding', 'Cache-Control': 'no-cache' });
    res.send(compresses.get(fichier));
});

app.use(express.static(DOSSIER));

// Application monopage : toute autre adresse (/carte, /admin…) renvoie la page principale.
app.use((req, res) => res.sendFile(path.join(DOSSIER, 'index.html')));

/** Les adresses à donner aux joueurs, sans les réseaux internes de Docker ou des machines virtuelles. */
function adresses() {
    const liste = [];
    for (const [nom, cartes] of Object.entries(os.networkInterfaces())) {
        if (/^(docker|br-|veth|virbr|vmnet|vboxnet)/.test(nom)) continue;
        for (const carte of cartes) {
            if (carte.family !== 'IPv4' || carte.internal) continue;
            // Tailscale attribue des adresses de 100.64.x.x à 100.127.x.x.
            const [a, b] = carte.address.split('.').map(Number);
            const lieu = a === 100 && b >= 64 && b <= 127 ? 'à distance, avec Tailscale' : 'même réseau (Wi-Fi ou câble)';
            liste.push(`  http://${carte.address}:${PORT}   ${lieu}`);
        }
    }
    return liste;
}

function annoncer() {
    console.log(`Application prête : http://localhost:${PORT}`);
    const liste = adresses();
    console.log(liste.length ? `Adresses à partager avec les joueurs :\\n${liste.join('\\n')}` : 'Aucun réseau détecté : seul ce PC peut se connecter.');
}

app.listen(PORT, '0.0.0.0', annoncer)
    .on('error', (e) => { console.error(`Impossible d'ouvrir le port ${PORT} :`, e.message); process.exit(1); });
''',

'server/core/fichiersPublics.js': '''\
/**
 * Le serveur d'images partage le dossier de l'histoire : seuls les images et les sons doivent en sortir.
 * Les fichiers de données (codes, secrets, documents…) ne sont jamais servis.
 */
const path = require('path');
const express = require('express');

const EXTENSIONS = new Set([
    '.png', '.jpg', '.jpeg', '.jfif', '.gif', '.webp', '.avif', '.bmp', '.svg', '.ico',
    '.mp3', '.ogg', '.oga', '.opus', '.wav', '.m4a', '.aac', '.flac', '.mp4', '.webm'
]);

function fichiersPublics(racine) {
    const servir = express.static(racine);
    return (req, res, next) => {
        let chemin;
        try { chemin = decodeURIComponent(req.path); } catch { return res.sendStatus(404); }
        if (!EXTENSIONS.has(path.extname(chemin).toLowerCase())) return res.sendStatus(404);
        servir(req, res, next);
    };
}

module.exports = { fichiersPublics };
''',

'server/tests/fichiersPublics.test.js': '''\
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');
const { fichiersPublics } = require('../core/fichiersPublics');

test('serveur d\\'images : les images et les sons passent, jamais les données', async () => {
    const racine = fs.mkdtempSync(path.join(os.tmpdir(), 'jdr-publics-'));
    for (const f of ['joueurs.json', 'café & thé.PNG', 'pluie.mp3', 'notes.txt']) fs.writeFileSync(path.join(racine, f), 'x');
    const app = express();
    app.use('/images', fichiersPublics(racine));
    const serveur = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
    const code = async (f) => (await fetch(`http://127.0.0.1:${serveur.address().port}/images/${f}`)).status;
    try {
        assert.equal(await code(encodeURIComponent('café & thé.PNG')), 200);
        assert.equal(await code('pluie.mp3'), 200);
        for (const f of ['joueurs.json', 'joueurs%2Ejson', 'JOUEURS.JSON', 'joueurs.json/', 'notes.txt', 'joueurs.json%00.png', '%E0%A4%A']) {
            assert.notEqual(await code(f), 200, f);
        }
    } finally {
        serveur.close();
    }
});
''',

}

# Textures de la carte (images en base64)
BINAIRES = {
}

# Versions livrees auparavant : remplacables sans risque
ANCIENS = {
'scripts/servir.js': [
'''\
// Sert l'application compilée pendant les parties (npm run partie), compressée.
const express = require('express');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const DOSSIER = path.join(__dirname, '..', 'dist', 'jdr', 'browser');
const PORT = Number(process.env.JDR_PORT) || 4200;
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

if (!fs.existsSync(path.join(DOSSIER, 'index.html'))) {
    console.error('Application non compilée : lancez « npm run partie » depuis la racine du projet.');
    process.exit(1);
}

const app = express();
const compresses = new Map();

// Le code et les styles sont compressés une fois, puis gardés en mémoire.
app.use((req, res, next) => {
    const type = TYPES[path.extname(req.path)];
    if (!type || !/\\bgzip\\b/.test(req.headers['accept-encoding'] || '')) return next();
    const fichier = path.join(DOSSIER, path.normalize(req.path));
    if (!fichier.startsWith(DOSSIER + path.sep) || !fs.existsSync(fichier)) return next();
    if (!compresses.has(fichier)) compresses.set(fichier, zlib.gzipSync(fs.readFileSync(fichier)));
    res.set({ 'Content-Type': `${type}; charset=utf-8`, 'Content-Encoding': 'gzip', 'Vary': 'Accept-Encoding', 'Cache-Control': 'no-cache' });
    res.send(compresses.get(fichier));
});

app.use(express.static(DOSSIER));

// Application monopage : toute autre adresse (/carte, /admin…) renvoie la page principale.
app.use((req, res) => res.sendFile(path.join(DOSSIER, 'index.html')));

app.listen(PORT, '0.0.0.0', () => console.log(`Application prête : http://localhost:${PORT}`))
    .on('error', (e) => { console.error(`Impossible d'ouvrir le port ${PORT} :`, e.message); process.exit(1); });
''',
],
}

# Fichiers modifies : chemin -> [jeu de remplacements, ...], un jeu par version de depart possible
# (projet initial ou version livree precedemment)
MODIFS = {
'angular.json': [
[
('''\
                {
                  "type": "initial",
                  "maximumWarning": "500kB",
                  "maximumError": "2MB"
                },
                {
                  "type": "anyComponentStyle",
                  "maximumWarning": "4kB",
                  "maximumError": "8kB"
                }
              ],
              "outputHashing": "all"
            },
            "development": {
''',
'''\
                {
                  "type": "initial",
                  "maximumWarning": "800kB",
                  "maximumError": "2MB"
                },
                {
                  "type": "anyComponentStyle",
                  "maximumWarning": "10kB",
                  "maximumError": "16kB"
                }
              ],
              "outputHashing": "all",
              "optimization": {
                "fonts": false
              }
            },
            "development": {
'''),
],
[
('''\
                {
                  "type": "initial",
                  "maximumWarning": "500kB",
                  "maximumError": "2MB"
                },
                {
                  "type": "anyComponentStyle",
                  "maximumWarning": "4kB",
                  "maximumError": "8kB"
                }
              ],
''',
'''\
                {
                  "type": "initial",
                  "maximumWarning": "800kB",
                  "maximumError": "2MB"
                },
                {
                  "type": "anyComponentStyle",
                  "maximumWarning": "10kB",
                  "maximumError": "16kB"
                }
              ],
'''),
],
],

'package.json': [
[
('''\
    "start": "ng serve",
    "build": "ng build",
    "watch": "ng build --watch --configuration development",
    "test": "ng test",
''',
'''\
    "start": "ng serve",
    "build": "ng build",
    "partie": "node scripts/compiler.js && concurrently \\"node server/server.js\\" \\"node scripts/servir.js\\"",
    "watch": "ng build --watch --configuration development",
    "test": "ng test",
'''),
],
[
('''\
    "start": "ng serve",
    "build": "ng build",
    "partie": "ng build && concurrently \\"node server/server.js\\" \\"node scripts/servir.js\\"",
    "watch": "ng build --watch --configuration development",
    "test": "ng test",
''',
'''\
    "start": "ng serve",
    "build": "ng build",
    "partie": "node scripts/compiler.js && concurrently \\"node server/server.js\\" \\"node scripts/servir.js\\"",
    "watch": "ng build --watch --configuration development",
    "test": "ng test",
'''),
],
],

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

'server/server.js': [
[
('''\
const { creerTransformateur } = require('./core/vues');
const { sauvegarder } = require('./core/sauvegardes');

const { ScenarioStore } = require('./domains/scenarioStore');
''',
'''\
const { creerTransformateur } = require('./core/vues');
const { sauvegarder } = require('./core/sauvegardes');
const { fichiersPublics } = require('./core/fichiersPublics');

const { ScenarioStore } = require('./domains/scenarioStore');
'''),
('''\
    }
    const app = express();
    app.use('/images', express.static(config.RACINE_DONNEES));
    app.use('/sons', express.static(path.join(config.RACINE_DONNEES, 'sons')));
    serveurImages = app.listen(config.IMAGES_PORT, () => {
        console.log(`Serveur d'images sur le port ${config.IMAGES_PORT}. Le dossier utilisé est : ${config.dossier}`);
''',
'''\
    }
    const app = express();
    app.use('/images', fichiersPublics(config.RACINE_DONNEES));
    app.use('/sons', fichiersPublics(path.join(config.RACINE_DONNEES, 'sons')));
    serveurImages = app.listen(config.IMAGES_PORT, () => {
        console.log(`Serveur d'images sur le port ${config.IMAGES_PORT}. Le dossier utilisé est : ${config.dossier}`);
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

'src/app/app.routes.ts': [
[
('''\
import { Routes } from '@angular/router';
import { LieuComponent } from './features/lieu/lieu'; 
import { PersonnageListComponent } from './features/personnage/personnage-list/personnage-list'; 
import { PersonnageDetailComponent } from './features/personnage/personnage-detail/personnage-detail';
import { DocumentListComponent } from './features/documents/document-list/document-list';
import { AdminComponent } from './features/admin/admin';
import { DocumentDetailComponent } from './features/documents/document-detail/document-detail';
import { ScenarioAdminComponent } from './features/admin/admin-scenario/admin-scenario';
import { AfficheComponent } from './features/admin/admin-affiche/admin-affiche';
import { LoginComponent } from './features/login/login';
import { MonPersonnageComponent } from './features/personnage/mon-perso/mon-perso';
import { CreationFicheComponent } from './features/personnage/creation-fiche/creation-fiche';
import { CarteComponent } from './features/carte/carte';
import { AdminCarteComponent } from './features/admin/admin-carte/admin-carte';
import { authGuard } from './core/auth/auth.guard';
import { adminGuard } from './core/auth/admin.guard';
import { AdminFichePersonnageComponent } from './features/admin/admin-fiche-personnage/admin-fiche-personnage';
import { AdminBoardComponent } from './features/admin/admin-board/admin-board';
import { CarteBoardComponent } from './features/enquete/board';
import { AdminJoueursComponent } from './features/admin/admin-joueurs/admin-joueurs';
import { AdminSonsComponent } from './features/admin/admin-son/admin-son';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
''',
'''\
import { Routes } from '@angular/router';
import { LoginComponent } from './features/login/login';
import { MonPersonnageComponent } from './features/personnage/mon-perso/mon-perso';
import { authGuard } from './core/auth/auth.guard';
import { adminGuard } from './core/auth/admin.guard';

// Seuls la connexion et l'accueil partent au premier chargement ; le reste arrive à la première visite.
export const routes: Routes = [
  { path: 'login', component: LoginComponent },
'''),
('''\

  // Création du personnage à la première connexion (fiche absente ou pvMax non renseigné)
  { path: 'creation-personnage', component: CreationFicheComponent, canActivate: [authGuard] },

  { path: 'carte', component: CarteComponent, canActivate: [authGuard] },

  { path: 'lieu', component: LieuComponent, canActivate: [authGuard]},

  { path: 'personnages', component: PersonnageListComponent, canActivate: [authGuard] },
  
  { path: 'personnages/:nom', component: PersonnageDetailComponent, canActivate: [authGuard] },

  { path: 'documents', component: DocumentListComponent, canActivate: [authGuard] },

  { path: 'documents/:id', component: DocumentDetailComponent, canActivate: [authGuard] },

  { path: 'enquete', component: CarteBoardComponent, canActivate: [authGuard] },

  {
    path: 'admin',
    component: AdminComponent,
    canActivate: [adminGuard],
    children: [
      { path: 'board', component: AdminBoardComponent },
      { path: 'scenario', component: ScenarioAdminComponent },
      { path: 'affiches', component: AfficheComponent },
      { path: 'carte', component: AdminCarteComponent },
      { path: '', redirectTo: 'scenario', pathMatch: 'full' },
      { path: 'personnages/:nom/fiche', component: AdminFichePersonnageComponent },
      { path: 'joueurs', component: AdminJoueursComponent },
      { path: 'sons', component: AdminSonsComponent },
    ]
  }
''',
'''\

  // Création du personnage à la première connexion (fiche absente ou pvMax non renseigné)
  { path: 'creation-personnage', loadComponent: () => import('./features/personnage/creation-fiche/creation-fiche').then(m => m.CreationFicheComponent), canActivate: [authGuard] },

  { path: 'carte', loadComponent: () => import('./features/carte/carte').then(m => m.CarteComponent), canActivate: [authGuard] },

  { path: 'lieu', loadComponent: () => import('./features/lieu/lieu').then(m => m.LieuComponent), canActivate: [authGuard]},

  { path: 'personnages', loadComponent: () => import('./features/personnage/personnage-list/personnage-list').then(m => m.PersonnageListComponent), canActivate: [authGuard] },
  
  { path: 'personnages/:nom', loadComponent: () => import('./features/personnage/personnage-detail/personnage-detail').then(m => m.PersonnageDetailComponent), canActivate: [authGuard] },

  { path: 'documents', loadComponent: () => import('./features/documents/document-list/document-list').then(m => m.DocumentListComponent), canActivate: [authGuard] },

  { path: 'documents/:id', loadComponent: () => import('./features/documents/document-detail/document-detail').then(m => m.DocumentDetailComponent), canActivate: [authGuard] },

  { path: 'enquete', loadComponent: () => import('./features/enquete/board').then(m => m.CarteBoardComponent), canActivate: [authGuard] },

  {
    path: 'admin',
    loadComponent: () => import('./features/admin/admin').then(m => m.AdminComponent),
    canActivate: [adminGuard],
    children: [
      { path: 'board', loadComponent: () => import('./features/admin/admin-board/admin-board').then(m => m.AdminBoardComponent) },
      { path: 'scenario', loadComponent: () => import('./features/admin/admin-scenario/admin-scenario').then(m => m.ScenarioAdminComponent) },
      { path: 'affiches', loadComponent: () => import('./features/admin/admin-affiche/admin-affiche').then(m => m.AfficheComponent) },
      { path: 'carte', loadComponent: () => import('./features/admin/admin-carte/admin-carte').then(m => m.AdminCarteComponent) },
      { path: '', redirectTo: 'scenario', pathMatch: 'full' },
      { path: 'personnages/:nom/fiche', loadComponent: () => import('./features/admin/admin-fiche-personnage/admin-fiche-personnage').then(m => m.AdminFichePersonnageComponent) },
      { path: 'joueurs', loadComponent: () => import('./features/admin/admin-joueurs/admin-joueurs').then(m => m.AdminJoueursComponent) },
      { path: 'sons', loadComponent: () => import('./features/admin/admin-son/admin-son').then(m => m.AdminSonsComponent) },
    ]
  }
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

'src/app/core/websocket/socket-partage.ts': [
[
('''\
import { Subscription } from 'rxjs';
import { webSocket, WebSocketSubject } from 'rxjs/webSocket';
import { WS_BASE_URL } from '../config/constante';
''',
'''\
import { Subject, Subscription } from 'rxjs';
import { webSocket, WebSocketSubject } from 'rxjs/webSocket';
import { WS_BASE_URL } from '../config/constante';
'''),
('''\
}

let socket: WebSocketSubject<any> | null = null;
let etatRecu = false;
let demandeEnCours = false;

function ouvrir(): WebSocketSubject<any> {
  if (socket) return socket;
  socket = webSocket<any>(WS_BASE_URL);
  socket.subscribe({
    next: (msg) => { if (msg.type === 'INITIAL_STATE') etatRecu = true; },
    error: () => { /* chaque service signale l'erreur */ }
  });
  return socket;
}

''',
'''\
}

/** Attente avant chaque nouvel essai quand la liaison est perdue ; le dernier délai se répète. */
const DELAIS_MS = [500, 1000, 2000, 4000, 8000];
/** Au-delà de ce temps en arrière-plan (téléphone en veille), la liaison est refaite au retour. */
const VEILLE_MS = 20000;

/** Ce que les services écoutent : ce flux survit aux coupures, contrairement à la WebSocket. */
const flux = new Subject<any>();
let socket: WebSocketSubject<any> | null = null;
let liaison: Subscription | null = null;
let relance: ReturnType<typeof setTimeout> | undefined;
let essais = 0;
let demarre = false;
let etatRecu = false;
let demandeEnCours = false;

/** Ouvre la WebSocket. Le serveur envoie de lui-même l'état complet à chaque connexion. */
function connecter(): WebSocketSubject<any> {
  clearTimeout(relance);
  relance = undefined;
  const nouvelle = webSocket<any>({ url: WS_BASE_URL, openObserver: { next: () => (essais = 0) } });
  socket = nouvelle;
  liaison = nouvelle.subscribe({
    next: (msg) => {
      if (msg.type === 'INITIAL_STATE') etatRecu = true;
      flux.next(msg);
    },
    error: () => perdre(),
    complete: () => perdre()
  });
  return nouvelle;
}

function perdre(): void {
  console.warn('Liaison avec le serveur perdue : nouvel essai…');
  socket = null;
  liaison = null;
  relance ??= setTimeout(connecter, DELAIS_MS[Math.min(essais++, DELAIS_MS.length - 1)]);
}

/** Ferme la liaison en cours, peut-être morte sans le savoir, et en ouvre une neuve. */
function reconnecter(): void {
  liaison?.unsubscribe();
  essais = 0;
  connecter();
}

function demarrer(): void {
  if (demarre) return;
  demarre = true;
  connecter();
  if (typeof document === 'undefined') return;

  let cacheDepuis = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cacheDepuis = Date.now();
    else if (!socket || (cacheDepuis && Date.now() - cacheDepuis > VEILLE_MS)) reconnecter();
  });
  window.addEventListener('online', reconnecter);
}

'''),
('''\
 */
export function connexionPartagee(): Connexion {
  const s = ouvrir();
  return {
    next: (message) => s.next(message),
    subscribe: (observateur) => {
      let attendEtat = etatRecu;
      const abonnement = s.subscribe({
        next: (msg) => {
          if (msg.type !== 'ETAT_ACTUEL') observateur.next?.(msg);
''',
'''\
 */
export function connexionPartagee(): Connexion {
  demarrer();
  // Un envoi pendant une coupure relance la liaison sans attendre ; il partira dès qu'elle s'ouvre.
  const envoyer = (message: any) => (socket ?? connecter()).next(message);
  return {
    next: envoyer,
    subscribe: (observateur) => {
      let attendEtat = etatRecu;
      const abonnement = flux.subscribe({
        next: (msg) => {
          if (msg.type !== 'ETAT_ACTUEL') observateur.next?.(msg);
'''),
('''\
            observateur.next?.({ type: 'INITIAL_STATE', payload: msg.payload });
          }
        },
        error: (err) => observateur.error?.(err)
      });
      if (attendEtat && !demandeEnCours) {
''',
'''\
            observateur.next?.({ type: 'INITIAL_STATE', payload: msg.payload });
          }
        }
      });
      if (attendEtat && !demandeEnCours) {
'''),
('''\
        queueMicrotask(() => {
          demandeEnCours = false;
          s.next({ type: 'DEMANDER_ETAT_COMMAND' });
        });
      }
''',
'''\
        queueMicrotask(() => {
          demandeEnCours = false;
          envoyer({ type: 'DEMANDER_ETAT_COMMAND' });
        });
      }
'''),
],
],

'src/app/features/admin/admin-board/admin-board.html': [
[
('''\
        <button class="poignee-lien" (click)="demarrerLien(carte, $event)" title="Créer un lien">🖇</button>

        <img [src]="carte.imageUrl" [alt]="carte.titre" class="carte-image">
        <div class="carte-info">
          <span class="carte-titre">{{ carte.titre }}</span>
''',
'''\
        <button class="poignee-lien" (click)="demarrerLien(carte, $event)" title="Créer un lien">🖇</button>

        <img loading="lazy" decoding="async" [src]="carte.imageUrl" [alt]="carte.titre" class="carte-image">
        <div class="carte-info">
          <span class="carte-titre">{{ carte.titre }}</span>
'''),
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
('''\
          @for (item of liensDeLaSelection(); track item.lien.id) {
            <div class="lien-ligne-board">
              <img [src]="item.autreCarte?.imageUrl" [alt]="item.autreCarte?.titre" class="lien-avatar">
              <div class="lien-infos">
                <span class="lien-nom">{{ item.autreCarte?.titre }}</span>
''',
'''\
          @for (item of liensDeLaSelection(); track item.lien.id) {
            <div class="lien-ligne-board">
              <img loading="lazy" decoding="async" [src]="item.autreCarte?.imageUrl" [alt]="item.autreCarte?.titre" class="lien-avatar">
              <div class="lien-infos">
                <span class="lien-nom">{{ item.autreCarte?.titre }}</span>
'''),
],
[
('''\
        <button class="poignee-lien" (click)="demarrerLien(carte, $event)" title="Créer un lien">🖇</button>

        <img [src]="carte.imageUrl" [alt]="carte.titre" class="carte-image">
        <div class="carte-info">
          <span class="carte-titre">{{ carte.titre }}</span>
''',
'''\
        <button class="poignee-lien" (click)="demarrerLien(carte, $event)" title="Créer un lien">🖇</button>

        <img loading="lazy" decoding="async" [src]="carte.imageUrl" [alt]="carte.titre" class="carte-image">
        <div class="carte-info">
          <span class="carte-titre">{{ carte.titre }}</span>
'''),
('''\
          @for (item of liensDeLaSelection(); track item.lien.id) {
            <div class="lien-ligne-board">
              <img [src]="item.autreCarte?.imageUrl" [alt]="item.autreCarte?.titre" class="lien-avatar">
              <div class="lien-infos">
                <span class="lien-nom">{{ item.autreCarte?.titre }}</span>
''',
'''\
          @for (item of liensDeLaSelection(); track item.lien.id) {
            <div class="lien-ligne-board">
              <img loading="lazy" decoding="async" [src]="item.autreCarte?.imageUrl" [alt]="item.autreCarte?.titre" class="lien-avatar">
              <div class="lien-infos">
                <span class="lien-nom">{{ item.autreCarte?.titre }}</span>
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

'src/app/features/admin/admin-joueurs/admin-joueurs.html': [
[
('''\
    <!-- En-tête -->
    <div class="joueur-entete">
      <img [src]="p.fullImageUrl" [alt]="p.nom" class="joueur-portrait">
      <div class="joueur-identite">
        <h3>{{ p.nom }}</h3>
''',
'''\
    <!-- En-tête -->
    <div class="joueur-entete">
      <img loading="lazy" decoding="async" [src]="p.fullImageUrl" [alt]="p.nom" class="joueur-portrait">
      <div class="joueur-identite">
        <h3>{{ p.nom }}</h3>
'''),
],
],

'src/app/features/admin/admin-scenario/admin-scenario.html': [
[
('''\
                @for (p of personnagesLiesAffiches(); track p.nom) {
                  <div class="lien-ligne">
                    <img [src]="p.fullImageUrl" [alt]="p.nom" class="lien-avatar">
                    <span>{{ p.nom }}</span>
                  </div>
''',
'''\
                @for (p of personnagesLiesAffiches(); track p.nom) {
                  <div class="lien-ligne">
                    <img loading="lazy" decoding="async" [src]="p.fullImageUrl" [alt]="p.nom" class="lien-avatar">
                    <span>{{ p.nom }}</span>
                  </div>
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

'src/app/features/documents/document-list/document-list.html': [
[
('''\
        <div class="feuille feuille-{{ forme }}">
          @if (doc.fullImageUrl) {
            <span class="piece"><img [src]="doc.fullImageUrl" [alt]="'Photo du document ' + doc.titre"></span>
          } @else {
            <p class="extrait">{{ doc.contenu }}</p>
''',
'''\
        <div class="feuille feuille-{{ forme }}">
          @if (doc.fullImageUrl) {
            <span class="piece"><img loading="lazy" decoding="async" [src]="doc.fullImageUrl" [alt]="'Photo du document ' + doc.titre"></span>
          } @else {
            <p class="extrait">{{ doc.contenu }}</p>
'''),
],
],

'src/app/features/enquete/board.html': [
[
('''\
        }

        <img [src]="carte.imageUrl" [alt]="carte.titre" class="carte-image">
        <div class="carte-info">
          <span class="carte-titre">{{ carte.titre }}</span>
''',
'''\
        }

        <img loading="lazy" decoding="async" [src]="carte.imageUrl" [alt]="carte.titre" class="carte-image">
        <div class="carte-info">
          <span class="carte-titre">{{ carte.titre }}</span>
'''),
('''\
          @for (item of liensDeLaSelection(); track item.lien.id) {
            <div class="lien-ligne-board">
              <img [src]="item.autreCarte?.imageUrl" [alt]="item.autreCarte?.titre" class="lien-avatar">
              <div class="lien-infos">
                <span class="lien-nom">{{ item.autreCarte?.titre }}</span>
''',
'''\
          @for (item of liensDeLaSelection(); track item.lien.id) {
            <div class="lien-ligne-board">
              <img loading="lazy" decoding="async" [src]="item.autreCarte?.imageUrl" [alt]="item.autreCarte?.titre" class="lien-avatar">
              <div class="lien-infos">
                <span class="lien-nom">{{ item.autreCarte?.titre }}</span>
'''),
],
],

'src/app/features/lieu/lieu.html': [
[
('''\
          @for (p of presents(); track p.nom) {
            <button type="button" class="personne" [class.ouverte]="personneOuverte() === p.nom" [attr.aria-expanded]="personneOuverte() === p.nom" (click)="basculerPersonne(p.nom)">
              @if (p.fullImageUrl) { <img [src]="p.fullImageUrl" [alt]="''"> }
              <span>{{ p.nom }}</span>
            </button>
''',
'''\
          @for (p of presents(); track p.nom) {
            <button type="button" class="personne" [class.ouverte]="personneOuverte() === p.nom" [attr.aria-expanded]="personneOuverte() === p.nom" (click)="basculerPersonne(p.nom)">
              @if (p.fullImageUrl) { <img loading="lazy" decoding="async" [src]="p.fullImageUrl" [alt]="''"> }
              <span>{{ p.nom }}</span>
            </button>
'''),
],
],

'src/app/features/login/login.html': [
[
('''\
              >
                @if (aUnePhoto(p)) {
                  <img class="perso-photo" [src]="p.fullImageUrl" [alt]="'Portrait de ' + p.nom" (error)="onImageErreur(p.nom)" />
                } @else {
                  <span class="perso-photo perso-initiales" aria-hidden="true">{{ initiales(p.nom) }}</span>
''',
'''\
              >
                @if (aUnePhoto(p)) {
                  <img loading="lazy" decoding="async" class="perso-photo" [src]="p.fullImageUrl" [alt]="'Portrait de ' + p.nom" (error)="onImageErreur(p.nom)" />
                } @else {
                  <span class="perso-photo perso-initiales" aria-hidden="true">{{ initiales(p.nom) }}</span>
'''),
],
],

'src/app/features/personnage/personnage-list/personnage-list.html': [
[
('''\
      <a [routerLink]="['/personnages', p.nom]"> 
        <div class="image-container">
          <img [src]="p.fullImageUrl" [alt]="'Portrait de ' + p.nom">
          @if (p.mort) {
            <div class="croix-mort"></div>
''',
'''\
      <a [routerLink]="['/personnages', p.nom]"> 
        <div class="image-container">
          <img loading="lazy" decoding="async" [src]="p.fullImageUrl" [alt]="'Portrait de ' + p.nom">
          @if (p.mort) {
            <div class="croix-mort"></div>
'''),
],
],

'src/app/shared/ciel/lumieres.ts': [
[
('''\
): SourceLumiere[] {
  return decors
    .filter(d => d.type === 'feu' || d.type === 'cheminee' || d.type === 'lave' || d.type === 'village')
    .map(d => {
      const { x, y } = centre(d.q, d.r);
''',
'''\
): SourceLumiere[] {
  return decors
    .filter(d => d.type === 'feu' || d.type === 'cheminee' || d.type === 'lave' || d.type === 'village' || d.type === 'lanterne')
    .map(d => {
      const { x, y } = centre(d.q, d.r);
'''),
],
],

'src/app/shared/decors/decors.service.ts': [
[
('''\

  {
    id: 'loupe',
    label: 'Loupe',
''',
'''\

  {
    id: 'lanterne',
    label: 'Lanterne',
    categorie: 'objet',
    couleur: '#e0a84a',
    rendu: (cx, cy, e, q = 0, r = 0, sur = false) => (sur ? '' : papier(cx, cy, e, alea(q, r, 99))) +
      details(`
      ${ombre(cx, cy + e * 0.68, e * 0.45, e * 0.09)}
      <path d="M ${cx - e * 0.2} ${cy - e * 0.5} Q ${cx} ${cy - e * 0.95} ${cx + e * 0.2} ${cy - e * 0.5}"
            fill="none" stroke="#3b2a18" stroke-width="2" />
      <path d="M ${cx - e * 0.38} ${cy - e * 0.3} L ${cx} ${cy - e * 0.55} L ${cx + e * 0.38} ${cy - e * 0.3} Z"
            fill="#6b4a22" stroke="#3b2a18" stroke-width="1.5" stroke-linejoin="round" />
      <rect x="${cx - e * 0.3}" y="${cy - e * 0.3}" width="${e * 0.6}" height="${e * 0.78}"
            fill="#f6c455" stroke="#3b2a18" stroke-width="2" />
      <path d="M ${cx} ${cy - e * 0.12} Q ${cx + e * 0.18} ${cy + e * 0.2} ${cx} ${cy + e * 0.3}
               Q ${cx - e * 0.18} ${cy + e * 0.2} ${cx} ${cy - e * 0.12} Z" fill="#fff1c2" />
      <line x1="${cx}" y1="${cy + e * 0.3}" x2="${cx}" y2="${cy + e * 0.48}" stroke="#3b2a18" stroke-width="1.5" />
      <rect x="${cx - e * 0.4}" y="${cy + e * 0.48}" width="${e * 0.8}" height="${e * 0.18}" rx="2"
            fill="#6b4a22" stroke="#3b2a18" stroke-width="1.5" />
    `)
  },

  {
    id: 'loupe',
    label: 'Loupe',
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
