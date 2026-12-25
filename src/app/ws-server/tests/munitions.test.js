const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const config = require('../core/config');
const { PersonnagesStore } = require('../domains/personnagesStore');

test('munitions : tirer, s\'arrêter à vide, recharger ; rien pour une arme blanche', () => {
    config.FILES.PERSONNAGES = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'jdr-')), 'personnages.json');
    fs.writeFileSync(config.FILES.PERSONNAGES, JSON.stringify([{ nom: 'Alice', fiche: { armes: [
        { nom: 'Revolver', capacite: '2 coups' }, { nom: 'Couteau', capacite: '-' }] } }]));
    const s = new PersonnagesStore({ clients: new Set() });
    assert.strictEqual(s.munitions('Alice', 0, 'Revolver', 'tirer').restantes, 1);
    assert.strictEqual(s.munitions('Alice', 0, 'Revolver', 'tirer').restantes, 0);
    assert.strictEqual(s.munitions('Alice', 0, 'Revolver', 'tirer'), null);
    assert.strictEqual(s.munitions('Alice', 0, 'Revolver', 'recharger').restantes, 2);
    assert.strictEqual(s.munitions('Alice', 1, 'Couteau', 'tirer'), null);
});
