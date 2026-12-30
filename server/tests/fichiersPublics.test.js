const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');
const { fichiersPublics } = require('../core/fichiersPublics');

test('serveur d\'images : les images et les sons passent, jamais les données', async () => {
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
