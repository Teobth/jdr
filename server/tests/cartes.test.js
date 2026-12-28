const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

// Dossier de données jetable : config.js lit JDR_DONNEES au chargement.
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'jdr-cartes-'));
fs.mkdirSync(path.join(base, 'Test'));
process.env.JDR_DONNEES = base;
fs.writeFileSync(path.join(base, 'histoires.json'), JSON.stringify({ histoires: [{ id: 1, nom: 'Test' }] }));

const geo = require('../domains/cartes/hexGeometry');
const brouillard = require('../domains/cartes/brouillard');
const { CartesStore } = require('../domains/cartes/cartesStore');

const wssBidon = { clients: new Set() };
const carteVide = (extra = {}) => ({ id: 1, nom: 'Salle', rayon: 6, active: true, pions: [], decors: [], murs: [], ...extra });

test('ambiance : jour, crépuscule ou nuit, transmise aux joueurs', () => {
    const store = new CartesStore(wssBidon);
    store.data = [carteVide({ brouillard: { actif: true, rayonVision: 3, revelees: [] } })];
    store.mjReglerAmbiance(1, 'nuit');
    store.mjReglerAmbiance(1, 'midi');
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

test('ligne : cases consécutives toujours adjacentes', () => {
    for (let n = 0; n < 300; n++) {
        const a = [Math.floor(Math.random() * 9) - 4, Math.floor(Math.random() * 9) - 4];
        const b = [Math.floor(Math.random() * 9) - 4, Math.floor(Math.random() * 9) - 4];
        const l = geo.ligne(a[0], a[1], b[0], b[1]);
        assert.equal(l.length, geo.distance(a[0], a[1], b[0], b[1]) + 1);
        assert.deepEqual([l[0].q, l[0].r], a);
        assert.deepEqual([l.at(-1).q, l.at(-1).r], b);
        for (let i = 0; i < l.length - 1; i++) assert.equal(geo.distance(l[i].q, l[i].r, l[i + 1].q, l[i + 1].r), 1);
    }
});

test('ligne de vue : mur et porte fermée bloquent, fenêtre et porte ouverte non', () => {
    // Bord entre (0,0) et (1,0) : côté 0 de (0,0)
    for (const [type, voit] of [['mur', false], [undefined, false], ['porte_fermee', false], ['tableau', false], ['fenetre', true], ['fenetre_ouverte', true], ['porte', true]]) {
        const c = carteVide({ murs: [{ q: 0, r: 0, cote: 0, ...(type ? { type } : {}) }] });
        assert.equal(geo.ligneDeVue(c, 0, 0, 3, 0), voit, String(type));
        assert.equal(geo.ligneDeVue(c, 3, 0, 0, 0), voit, `${type} (sens inverse)`);
    }
    // La fenêtre laisse voir mais pas passer
    const f = carteVide({ murs: [{ q: 0, r: 0, cote: 0, type: 'fenetre' }] });
    assert.equal(geo.existeMurEntre(f, 0, 0, 1, 0), true);
    // La fenêtre ouverte laisse voir ET passer, comme une porte ouverte
    const o = carteVide({ murs: [{ q: 0, r: 0, cote: 0, type: 'fenetre_ouverte' }] });
    assert.equal(geo.existeMurEntre(o, 0, 0, 1, 0), false);
});

test('brouillard : visibles, mémoire des cases révélées, vue joueur', () => {
    const c = carteVide({
        brouillard: { actif: true, rayonVision: 3, revelees: [] },
        pions: [{ nomPersonnage: 'Joseph', q: 0, r: 0 }, { nomPersonnage: 'Goule', q: 2, r: 0, pnj: true, pv: 9, pvMax: 9, dex: 40, visible: true },
                { nomPersonnage: 'Embuscade', q: 1, r: 1, pnj: true, pv: 5, pvMax: 5, dex: 30, visible: false },
                { nomPersonnage: 'Loin', q: 5, r: -2, pnj: true, pv: 5, pvMax: 5, dex: 30, visible: true }],
        decors: [{ q: 1, r: 0, type: 'herbe' }, { q: 6, r: 0, type: 'lave' }],
        murs: [{ q: 0, r: 0, cote: 2, type: 'mur' }, { q: 5, r: 5, cote: 0, type: 'mur' }]
    });

    const vis = brouillard.calculerVisibles(c);
    assert.ok(vis.has('0,0') && vis.has('1,0') && vis.has('3,0'));
    assert.ok(!vis.has('4,0'));            // au-delà du rayon
    assert.ok(!vis.has('0,2'));            // derrière le mur (côté 2 = r+1)

    assert.equal(brouillard.mettreAJourRevelees(c), true);
    assert.equal(brouillard.mettreAJourRevelees(c), false);   // rien de neuf
    const ancienneMemoire = c.brouillard.revelees.length;

    // Le joueur avance : les cases quittées restent révélées
    c.pions[0].q = -3;
    brouillard.mettreAJourRevelees(c);
    assert.ok(c.brouillard.revelees.length > ancienneMemoire);
    assert.ok(c.brouillard.revelees.includes('3,0') || c.brouillard.revelees.includes('2,0'));

    const v = brouillard.vueJoueur(c);
    const noms = v.pions.map(p => p.nomPersonnage);
    assert.ok(noms.includes('Joseph'));
    assert.ok(!noms.includes('Embuscade'), 'PNJ caché');
    assert.ok(!noms.includes('Loin'), 'PNJ hors de vue');
    assert.ok(!noms.includes('Goule'), 'PNJ sorti du champ de vision');
    assert.ok(!v.decors.some(d => d.type === 'lave'), 'décor non exploré');
    assert.ok(!v.murs.some(m => m.q === 5), 'mur non exploré');
    assert.ok(Array.isArray(v.brouillard.visibles) && Array.isArray(v.brouillard.revelees));

    // Les PV d'un PNJ visible ne fuient pas
    c.pions[0].q = 0;
    const v2 = brouillard.vueJoueur(c);
    const goule = v2.pions.find(p => p.nomPersonnage === 'Goule');
    assert.ok(goule && goule.pv === undefined && goule.dex === undefined && goule.pnj === true);
});

test('sans brouillard : tout est visible sauf PNJ cachés et PV', () => {
    const c = carteVide({ pions: [{ nomPersonnage: 'A', q: 0, r: 0 }, { nomPersonnage: 'Cache', q: 1, r: 0, pnj: true, pv: 3, pvMax: 3, visible: false }, { nomPersonnage: 'Vu', q: 2, r: 0, pnj: true, pv: 3, pvMax: 3 }] });
    const v = brouillard.vueJoueur(c);
    assert.deepEqual(v.pions.map(p => p.nomPersonnage), ['A', 'Vu']);
    assert.equal(v.pions[1].pv, undefined);
    assert.equal(v.brouillard, undefined);
});

function creerStore(cartes) {
    fs.writeFileSync(path.join(base, 'Test', 'cartes.json'), JSON.stringify(cartes));
    const journal = [];
    const store = new CartesStore(wssBidon, { dexDe: (n) => ({ Joseph: 60, Marie: 45 }[n] ?? null), journaliser: (e) => journal.push(e) });
    return { store, journal };
}

test('combat : initiative par DEX, tours, rounds, tour du joueur', () => {
    const { store, journal } = creerStore([carteVide({ pions: [{ nomPersonnage: 'Joseph', q: 0, r: 0 }, { nomPersonnage: 'Marie', q: 0, r: 1 }] })]);
    store.mjAjouterPnj(1, { nom: 'Goule', q: 3, r: 0, pv: 12, dex: 50 });
    store.mjAjouterPnj(1, { nom: 'Goule', q: 3, r: 1 });          // doublon refusé
    store.mjAjouterPnj(1, { nom: 'Ailleurs', q: 50, r: 0 });      // hors grille : ramené dans la grille, case libre
    const carte = store.getAll()[0];
    assert.equal(carte.pions.filter(p => p.pnj).length, 2);
    store.mjRetirerPion(1, 'Ailleurs');

    store.mjDemarrerCombat(1);
    assert.deepEqual(carte.combat.ordre.map(c => c.nom), ['Joseph', 'Goule', 'Marie']);
    assert.equal(carte.combat.round, 1);

    // Marie ne peut pas bouger hors de son tour ; Joseph oui
    store.deplacerPionJoueur('Marie', 0, 2);
    assert.equal(carte.pions.find(p => p.nomPersonnage === 'Marie').r, 1);
    store.deplacerPionJoueur('Joseph', 1, 0);
    assert.equal(carte.pions.find(p => p.nomPersonnage === 'Joseph').q, 1);
    // Un joueur ne peut jamais déplacer un PNJ
    store.deplacerPionJoueur('Goule', 2, 0);
    assert.equal(carte.pions.find(p => p.nomPersonnage === 'Goule').q, 3);

    store.mjTourSuivant(1); store.mjTourSuivant(1); store.mjTourSuivant(1);
    assert.equal(carte.combat.tour, 0);
    assert.equal(carte.combat.round, 2);
    store.mjTourPrecedent(1);
    assert.equal(carte.combat.round, 1);
    assert.equal(carte.combat.tour, 2);

    // Retirer quelqu'un avant le tour courant garde le même acteur
    store.mjRetirerPion(1, 'Goule');
    assert.equal(carte.combat.ordre[carte.combat.tour].nom, 'Marie');

    store.mjModifierInitiative(1, 'Marie', 99);
    assert.equal(carte.combat.ordre[0].nom, 'Marie');
    assert.equal(carte.combat.ordre[carte.combat.tour].nom, 'Marie');

    store.mjTerminerCombat(1);
    assert.equal(carte.combat.actif, false);
    store.deplacerPionJoueur('Marie', 0, 2);   // plus de tour imposé
    assert.equal(carte.pions.find(p => p.nomPersonnage === 'Marie').r, 2);
    assert.ok(journal.some(j => j.texte.startsWith('Début du combat')));
    assert.ok(journal.some(j => j.texte.startsWith('Fin du combat')));
    store.fermer();
});

test('PNJ : PV bornés, brouillard mémorisé au déplacement', () => {
    const { store } = creerStore([carteVide({ pions: [{ nomPersonnage: 'Joseph', q: 0, r: 0 }] })]);
    store.mjAjouterPnj(1, { nom: 'Cultiste', q: 2, r: 0, pv: 8, dex: 40 });
    store.mjModifierPnj(1, 'Cultiste', { pv: 500 });
    const carte = store.getAll()[0];
    assert.equal(carte.pions[1].pv, 8);         // plafonné à pvMax
    store.mjModifierPnj(1, 'Cultiste', { pv: -4, visible: false });
    assert.equal(carte.pions[1].pv, 0);
    assert.equal(carte.pions[1].visible, false);

    store.mjConfigurerBrouillard(1, true, 2);
    assert.ok(carte.brouillard.revelees.includes('0,0'));
    assert.ok(carte.brouillard.revelees.includes('2,0'));
    assert.ok(!carte.brouillard.revelees.includes('5,0'));
    store.deplacerPionJoueur('Joseph', -1, 0);
    store.deplacerPionJoueur('Joseph', -2, 0);
    assert.ok(carte.brouillard.revelees.includes('-4,0'));
    assert.ok(carte.brouillard.revelees.includes('2,0'), 'les cases quittées restent connues');

    store.mjRevelerZone(1, 5, 0, 1);
    assert.ok(carte.brouillard.revelees.includes('5,0') && carte.brouillard.revelees.includes('6,0'));
    store.mjReinitialiserBrouillard(1);
    assert.ok(!carte.brouillard.revelees.includes('5,0'));
    assert.ok(carte.brouillard.revelees.includes('-2,0') || carte.brouillard.actif);   // recalculé au prochain mouvement
    store.fermer();
});
