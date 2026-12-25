const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const config = require('../core/config');
const { PersonnagesStore } = require('../domains/personnagesStore');
const { DesStore } = require('../domains/desStore');

const joueur = { role: 'joueur', nomPersonnage: 'Alice' };

function preparer(arme) {
    config.FILES.PERSONNAGES = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'jdr-')), 'personnages.json');
    fs.writeFileSync(config.FILES.PERSONNAGES, JSON.stringify([{ nom: 'Alice', fiche: { chance: 99, armes: [arme], competences: [] } }]));
    const entrees = [];
    const journal = { getAll: () => entrees, ajouter: (e) => entrees.push({ id: entrees.length + 1, ...e }) };
    const personnages = new PersonnagesStore({ clients: new Set() });
    const des = new DesStore(personnages, journal);
    const tirer = () => des.attaquer(joueur, { index: 0, arme: arme.nom });
    return { des, personnages, entrees, tirer, lue: () => personnages.getParNom('Alice').fiche.armes[0] };
}

test('attaque : une balle en moins, puis plus rien à vide', () => {
    const { tirer, lue, entrees } = preparer({ nom: 'Revolver', ordinaire: '50', capacite: '1', panne: '-' });
    assert.strictEqual(tirer().ok, true);
    assert.strictEqual(lue().restantes, 0);
    assert.strictEqual(entrees[0].jet.arme, 'Revolver');
    assert.match(tirer().message, /vide/);
});

test('attaque : enrayement, ni balle perdue ni rattrapage, puis déblocage', () => {
    const { des, personnages, tirer, lue, entrees } = preparer({ nom: 'Vieux fusil', ordinaire: '50', capacite: '5', panne: '1' });
    tirer();
    assert.strictEqual(lue().enrayee, true);
    assert.strictEqual(lue().restantes, undefined);
    assert.match(tirer().message, /enrayée/);
    assert.strictEqual(des.depenserChance(joueur, entrees[0].id).ok, false);
    personnages.munitions('Alice', 0, 'Vieux fusil', 'debloquer');
    assert.strictEqual(lue().enrayee, undefined);
});

test('attaque : arme blanche sans munitions ; sans valeur « Ord. », refus', () => {
    assert.strictEqual(preparer({ nom: 'Couteau', ordinaire: '40', capacite: '-' }).tirer().ok, true);
    assert.match(preparer({ nom: 'Gourdin', capacite: '-' }).tirer().message, /Ord/);
});
