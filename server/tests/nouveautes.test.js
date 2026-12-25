const test = require('node:test');
const assert = require('node:assert');
const { evaluerFolie } = require('../domains/folie');

const outils = (int) => ({ de: () => 3, jetInt: () => int, jour: '2026-01-01' });
const fiche = () => ({ caracteristiques: { INT: 60 } });

test('réussite sans perte : rien', () => {
    const r = evaluerFolie(fiche(), { perte: 0, avant: 60, apres: 60, reussi: true }, outils(1));
    assert.deepStrictEqual(r, { texte: '', changements: {} });
});
test('5 SAN et jet d\'INT réussi : folie temporaire et crise', () => {
    const r = evaluerFolie(fiche(), { perte: 5, avant: 60, apres: 55, reussi: false }, outils(30));
    assert.strictEqual(r.changements.folieTemporaire, true);
    assert.ok(r.changements.folie);
    assert.strictEqual(r.changements.foliePersistante, undefined);
});
test('5 SAN et jet d\'INT raté : pas de folie', () => {
    const r = evaluerFolie(fiche(), { perte: 5, avant: 60, apres: 55, reussi: false }, outils(90));
    assert.strictEqual(r.changements.folieTemporaire, undefined);
});
test('cumul d\'un cinquième dans la journée : folie persistante', () => {
    const f = { ...fiche(), sanJour: { jour: '2026-01-01', depart: 60, perte: 9 } };
    const r = evaluerFolie(f, { perte: 3, avant: 51, apres: 48, reussi: false }, outils(1));
    assert.strictEqual(r.changements.foliePersistante, true);
});
test('déjà fou : toute perte déclenche une crise ; SAN à 0 : folie définitive', () => {
    const a = evaluerFolie({ ...fiche(), folieTemporaire: true }, { perte: 1, avant: 60, apres: 59, reussi: false }, outils(1));
    assert.ok(a.changements.folie);
    const b = evaluerFolie(fiche(), { perte: 2, avant: 2, apres: 0, reussi: false }, outils(1));
    assert.strictEqual(b.changements.foliePersistante, true);
});

test('pions : un non-joueur devient PNJ (pas de vision), puis redevient joueur', () => {
    const fs = require('fs'), os = require('os'), path = require('path');
    const config = require('../core/config');
    const fichier = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'jdr-')), 'cartes.json');
    fs.writeFileSync(fichier, JSON.stringify([{ id: 1, nom: 'A', rayon: 6, active: true, decors: [], murs: [],
        brouillard: { actif: true, rayonVision: 1, revelees: [] },
        pions: [{ nomPersonnage: 'Alice', q: -4, r: 0 }, { nomPersonnage: 'Bob', q: 4, r: 0 }] }]));
    config.FILES.CARTES = fichier;
    const { CartesStore } = require('../domains/cartes/cartesStore');
    const brouillard = require('../domains/cartes/brouillard');
    const joueurs = ['Alice'];
    const store = new CartesStore({ clients: new Set() }, { estJoueur: n => joueurs.includes(n), statsDe: () => ({ pv: 7, pvMax: 9, dex: 65 }) });
    const carte = store.getAll()[0];
    assert.strictEqual(carte.pions[1].pnj, true);
    assert.strictEqual(carte.pions[1].pv, 7);
    assert.ok(!brouillard.calculerVisibles(carte).has('4,0'));
    store.mjAjouterPnj(1, { nom: 'Goule', q: 0, r: 3 });
    assert.ok(!brouillard.calculerVisibles(carte).has('0,3'));
    store.mjAjouterPnj(1, { nom: 'Alice', q: 0, r: -3 });
    assert.strictEqual(carte.pions.length, 3);
    joueurs.push('Bob');
    store.synchroniserPions();
    assert.strictEqual(carte.pions[1].pnj, undefined);
    assert.ok(brouillard.calculerVisibles(carte).has('4,0'));
    store.fermer();
});
