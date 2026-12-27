const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const config = require('../core/config');
const { AtmosphereStore } = require('../domains/atmosphereStore');
const { refus } = require('../core/commandRouter');

test('dépérissement : niveau 1 par défaut, réglé entre 1 et 4, mémorisé', () => {
    config.FILES.ATMOSPHERE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'jdr-')), 'atmosphere.json');
    const store = new AtmosphereStore({ clients: new Set() });
    assert.equal(store.getNiveau(), 1);
    store.regler(3);
    for (const invalide of [0, 5, 2.5, 'x', undefined]) store.regler(invalide);
    assert.equal(store.getNiveau(), 3);
    assert.equal(new AtmosphereStore({ clients: new Set() }).getNiveau(), 3);
});

test('dépérissement : seul le MJ peut le régler', () => {
    assert.equal(refus('MJ_REGLER_ATMOSPHERE_COMMAND', { role: 'mj' }), null);
    assert.ok(refus('MJ_REGLER_ATMOSPHERE_COMMAND', { role: 'joueur', nomPersonnage: 'A' }));
});
