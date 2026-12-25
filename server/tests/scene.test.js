const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const config = require('../core/config');
const { LieuStore } = require('../domains/lieuStore');
const { PersonnagesStore } = require('../domains/personnagesStore');
const { DocumentsStore } = require('../domains/documentsStore');
const { DesStore } = require('../domains/desStore');
const { creerTransformateur } = require('../core/vues');
const scene = require('../domains/scene');

const wss = { clients: new Set() };
const joueur = { role: 'joueur', nomPersonnage: 'Alice' };

function preparer(valeur = 100) {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'jdr-'));
    const ecrire = (cle, f, contenu) => { config.FILES[cle] = path.join(d, f); fs.writeFileSync(config.FILES[cle], JSON.stringify(contenu)); };
    ecrire('AFFICHE', 'affiche.json', [{ id: 1, nom: 'Port' }, { id: 2, nom: 'Cave' }]);
    config.FILES.LIEU_ACTUEL = path.join(d, 'lieuActuel.json');
    ecrire('PERSONNAGES', 'personnages.json', [{ nom: 'Alice', fiche: { pv: 10, chance: 99, caracteristiques: {}, competences: [{ nom: 'Écouter', base: 20, valeur }] } }, { nom: 'Bob', secrets: [] }]);
    ecrire('DOCUMENTS', 'documents.json', [{ id: 7, titre: 'Lettre', accessible: false }]);
    const entrees = [];
    const journal = { getAll: () => entrees, ajouter: (e) => entrees.push({ id: entrees.length + 1, visibilite: 'tous', ...e }) };
    const personnages = new PersonnagesStore(wss);
    const stores = { lieu: new LieuStore(wss), personnages, documents: new DocumentsStore(wss), journal,
        des: new DesStore(personnages, journal), sons: { getSonActifId: () => null, jouerSon: () => {} }, auth: { getNomsJoueurs: () => ['Alice'] } };
    stores.lieu.enregistrerIndice(1, { titre: 'Murmures', texte: 'Sous le quai.', competence: 'Écouter', documentId: 7 });
    const vue = () => creerTransformateur(() => stores)(joueur, 'UPDATE_AFFICHES', stores.lieu.getAffiches());
    return { stores, vue, entrees };
}

test('joueur : ni les lieux non visités, ni les indices non trouvés', () => {
    const { vue } = preparer();
    const lieux = vue();
    assert.deepStrictEqual(lieux.map(l => l.nom), ['Port']);
    assert.deepStrictEqual(lieux[0].indices, []);
    assert.deepStrictEqual(lieux[0].competences, ['Écouter']);
    assert.ok(!JSON.stringify(lieux).includes('Murmures'));
});

test('fouille réussie : indice pour le groupe, document débloqué, un seul essai', () => {
    const { stores, vue } = preparer(100);
    let r = scene.fouiller(stores, joueur, 1, 'Écouter');
    // Un 100 reste une maladresse : on rejoue dans ce cas rare.
    while (!r.ok) { stores.lieu.effacerEssais(1); r = scene.fouiller(stores, joueur, 1, 'Écouter'); }
    assert.match(r.message, /Murmures/);
    assert.strictEqual(vue()[0].indices[0].trouve.par, 'Alice');
    assert.strictEqual(stores.documents.getAll()[0].accessible, true);
    assert.match(scene.fouiller(stores, joueur, 1, 'Écouter').message, /déjà essayé/);
});

test('fouille ratée puis rattrapée avec la Chance : l\'indice apparaît', () => {
    const { stores, vue, entrees } = preparer(1);
    let r = scene.fouiller(stores, joueur, 1, 'Écouter');
    while (r.ok || entrees.at(-1).jet.niveau === 'maladresse' || entrees.at(-1).jet.valeur > 90) {
        stores.lieu.reveler(1, 1, false); stores.lieu.effacerEssais(1); r = scene.fouiller(stores, joueur, 1, 'Écouter');
    }
    assert.strictEqual(vue()[0].indices.length, 0);
    assert.strictEqual(stores.des.depenserChance(joueur, entrees.at(-1).id).ok, true);
    assert.strictEqual(scene.conclure(stores, 'Alice').ok, true);
    assert.strictEqual(vue()[0].indices.length, 1);
});

test('lieu affiché : mémorisé, et les personnes présentes sont rencontrées', () => {
    const { stores, vue } = preparer();
    scene.presence(stores, 2, 'Bob', true);
    assert.ok(!stores.personnages.getParNom('Bob').rencontre);
    scene.afficher(stores, 2);
    assert.strictEqual(stores.personnages.getParNom('Bob').rencontre, true);
    assert.deepStrictEqual(vue().find(l => l.id === 2).presents, ['Bob']);
    assert.strictEqual(new LieuStore(wss).getCurrentDisplayId(), 2);
});
