const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const etat = require('../core/etatDepart');

function preparer() {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'jdr-'));
    fs.mkdirSync(path.join(base, 'H'));
    const ecrire = (f, d) => fs.writeFileSync(path.join(base, 'H', f), JSON.stringify(d));
    const lire = (f) => JSON.parse(fs.readFileSync(path.join(base, 'H', f), 'utf-8'));
    ecrire('joueurs.json', [{ pin: '1', role: 'mj' }]);
    ecrire('personnages.json', [{ nom: 'Alice', fiche: { pv: 10 } }]);
    return { base, ecrire, lire };
}

test('état de départ : on retrouve les données, les comptes restent, l\'état joué est sauvegardé', () => {
    const { base, ecrire, lire } = preparer();
    etat.figer(base, 'H');
    ecrire('personnages.json', [{ nom: 'Alice', fiche: { pv: 2 } }, { nom: 'Bob' }, { nom: 'PNJ ajouté' }]);
    ecrire('liens.json', [{ id: 1 }]);
    ecrire('joueurs.json', [{ pin: '9', role: 'mj' }, { pin: '2', nomPersonnage: 'Bob' }]);
    etat.revenir(base, 'H');
    assert.deepStrictEqual(lire('personnages.json'), [{ nom: 'Alice', fiche: { pv: 10 } }, { nom: 'Bob' }]);
    assert.strictEqual(fs.existsSync(path.join(base, 'H', 'liens.json')), false);
    assert.strictEqual(lire('joueurs.json')[0].pin, '9');
    const [copie] = fs.readdirSync(path.join(base, '_sauvegardes', 'H'));
    assert.ok(fs.existsSync(path.join(base, '_sauvegardes', 'H', copie, 'liens.json')));
});

test('état de départ : sans enregistrement préalable, rien ne bouge', () => {
    const { base, lire } = preparer();
    assert.throws(() => etat.revenir(base, 'H'), /aucun état de départ/);
    assert.strictEqual(lire('personnages.json')[0].fiche.pv, 10);
});
