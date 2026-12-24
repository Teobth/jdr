const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const config = require('../core/config');
const { sauvegarder } = require('../core/sauvegardes');
const { DesStore } = require('../domains/desStore');
const { PersonnagesStore } = require('../domains/personnagesStore');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'jdr-'));

function preparer() {
    const fichier = path.join(tmp(), 'personnages.json');
    fs.writeFileSync(fichier, JSON.stringify([{ nom: 'Alice', fiche: { pv: 10, pvMax: 10, pm: 5, pmMax: 5, santeMentale: 50, santeMentaleMax: 99, chance: 80,
        caracteristiques: {}, competences: [{ nom: 'Histoire', base: 5, valeur: 40 }] } }]));
    config.FILES.PERSONNAGES = fichier;
    const personnages = new PersonnagesStore({ clients: new Set() });
    const entrees = [];
    const journal = { getAll: () => entrees, ajouter: (e) => entrees.push({ id: entrees.length + 1, visibilite: 'tous', ...e }) };
    return { personnages, entrees, des: new DesStore(personnages, journal), fiche: () => personnages.getParNom('Alice').fiche };
}
const joueur = { role: 'joueur', nomPersonnage: 'Alice' };
const echec = (entrees, extra = {}) => entrees.push({ id: entrees.length + 1, visibilite: 'tous', jet: { genre: 'd100', label: 'Histoire', cible: 40, valeur: 55, niveau: 'echec', perso: 'Alice', ...extra } });

test('Chance : on paie la différence, une seule fois', () => {
    const { des, entrees, fiche } = preparer();
    echec(entrees);
    assert.strictEqual(des.depenserChance(joueur, 1).ok, true);
    assert.strictEqual(fiche().chance, 65);
    assert.strictEqual(des.depenserChance(joueur, 1).ok, false);
    assert.strictEqual(des.redoubler(joueur, 1).ok, false);
});
test('redoublement : une fois ; ni maladresse, ni combat, ni jet d\'un autre', () => {
    const { des, entrees } = preparer();
    echec(entrees);
    assert.strictEqual(des.redoubler({ role: 'joueur', nomPersonnage: 'Bob' }, 1).ok, false);
    assert.strictEqual(des.redoubler(joueur, 1).ok, true);
    assert.strictEqual(des.redoubler(joueur, 2).ok, false);
    echec(entrees, { niveau: 'maladresse' });
    assert.strictEqual(des.redoubler(joueur, entrees.length).ok, false);
    echec(entrees, { label: 'Esquive' });
    assert.strictEqual(des.redoubler(joueur, entrees.length).ok, false);
});
test('blessure grave : des clics rapprochés comptent comme un coup, et se corrigent', () => {
    const { personnages, fiche } = preparer();
    let r;
    for (let pv = 9; pv >= 5; pv--) r = personnages.mettreAJourStats('Alice', pv, 5, 50);
    assert.strictEqual(fiche().blessureGrave, true);
    assert.match(r.blessure, /BLESSURE GRAVE/);
    personnages.mettreAJourStats('Alice', 6, 5, 50);
    assert.strictEqual(fiche().blessureGrave, false);
    assert.match(personnages.mettreAJourStats('Alice', 0, 5, 50).blessure, /MOURANT/);
});
test('expérience : la coche déclenche un jet puis disparaît', () => {
    const { personnages, fiche } = preparer();
    personnages.cocherCompetence('Alice', 'Histoire');
    const [b] = personnages.faireExperience('Alice', { d100: () => 90, d10: () => 7 });
    assert.deepStrictEqual(b, { nom: 'Histoire', gain: 7, valeur: 47 });
    assert.strictEqual(fiche().competences[0].cochee, undefined);
});
test('sauvegarde : une copie seulement quand les données changent', () => {
    const base = tmp();
    fs.mkdirSync(path.join(base, 'H'));
    fs.writeFileSync(path.join(base, 'H', 'a.json'), '1');
    assert.ok(sauvegarder(base, 'H'));
    assert.strictEqual(sauvegarder(base, 'H'), null);
    fs.writeFileSync(path.join(base, 'H', 'a.json'), '2');
    assert.ok(sauvegarder(base, 'H'));
    assert.strictEqual(fs.readdirSync(path.join(base, '_sauvegardes', 'H')).length, 2);
});
