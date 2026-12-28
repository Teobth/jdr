const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

// Dossier de données jetable, avec des fichiers de positions au mauvais format.
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'jdr-positions-'));
fs.mkdirSync(path.join(base, 'Test'));
process.env.JDR_DONNEES = base;
fs.writeFileSync(path.join(base, 'histoires.json'), JSON.stringify({ histoires: [{ id: 1, nom: 'Test' }] }));
for (const f of ['positions.json', 'positionsJoueurs.json']) fs.writeFileSync(path.join(base, 'Test', f), '[]');

const { PositionsStore } = require('../domains/positionsStore');
const { PositionsJoueursStore } = require('../domains/positionsJoueursStore');

test('un fichier de positions contenant [] n\'empêche plus de déplacer les cartes', () => {
    for (const [Store, fichier] of [[PositionsStore, 'positions.json'], [PositionsJoueursStore, 'positionsJoueurs.json']]) {
        new Store({ clients: new Set() }).mettreAJourPosition('personnage', 'Joseph', 10, 20);
        const ecrit = JSON.parse(fs.readFileSync(path.join(base, 'Test', fichier), 'utf-8'));
        assert.deepEqual(ecrit, { 'personnage:Joseph': { x: 10, y: 20 } });
    }
});
