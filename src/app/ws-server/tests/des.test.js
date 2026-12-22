const test = require('node:test');
const assert = require('node:assert/strict');
const { niveauDe, lancerD100, analyserExpression, lancerExpression, resoudreCible, chercherParNom, DesStore } = require('../domains/desStore');

test('niveaux de réussite de la 7e édition', () => {
    assert.equal(niveauDe(1, 40), 'critique');
    assert.equal(niveauDe(8, 40), 'extreme');     // ≤ 40/5
    assert.equal(niveauDe(20, 40), 'difficile');  // ≤ 40/2
    assert.equal(niveauDe(40, 40), 'normal');
    assert.equal(niveauDe(41, 40), 'echec');
    assert.equal(niveauDe(96, 40), 'maladresse'); // 96+ si compétence < 50
    assert.equal(niveauDe(96, 60), 'echec');      // ... mais pas au-dessus
    assert.equal(niveauDe(100, 60), 'maladresse');
    assert.equal(niveauDe(100, 99), 'maladresse');
});

test('d100 : dés bonus et malus', () => {
    // tirer() renvoie dans l'ordre : unités, puis les dés de dizaines
    const suite = (valeurs) => { let i = 0; return () => valeurs[i++]; };
    assert.equal(lancerD100(0, suite([5, 7])).valeur, 75);
    assert.equal(lancerD100(1, suite([5, 7, 2])).valeur, 25);   // bonus : dizaine la plus basse
    assert.equal(lancerD100(-1, suite([5, 7, 2])).valeur, 75);  // malus : dizaine la plus haute
    assert.equal(lancerD100(-2, suite([5, 1, 9, 3])).valeur, 95);
    assert.equal(lancerD100(0, suite([0, 0])).valeur, 100);     // 00 + 0 = 100
    for (let i = 0; i < 500; i++) {
        const v = lancerD100(i % 5 - 2).valeur;
        assert.ok(v >= 1 && v <= 100);
    }
});

test('expressions de dés', () => {
    assert.deepEqual(analyserExpression('1D6+2').length, 2);
    assert.ok(analyserExpression('d100'));
    assert.ok(analyserExpression(' 2d6 + 1d4 - 1 '));
    assert.ok(analyserExpression('0'));
    for (const mauvaise of ['', 'abc', '1D', 'D', '1D62D', '51D6', '1D1', '1D6++2', '101D1000', '1D6;DROP']) {
        assert.equal(analyserExpression(mauvaise), null, mauvaise);
    }
    const r = lancerExpression('2D6+3', { tirer: () => 4 });
    assert.equal(r.total, 11);
    assert.equal(r.expression, '2D6+3');
    assert.equal(lancerExpression('1D6+1D3-1', { maximum: true }).total, 6 + 3 - 1);
    for (let i = 0; i < 300; i++) {
        const t = lancerExpression('1D6+2').total;
        assert.ok(t >= 3 && t <= 8);
    }
});

const joseph = {
    nom: 'Joseph',
    fiche: {
        caracteristiques: { FOR: 50, DEX: 60, INT: 70, POU: 55, CON: 50, APP: 40, TAI: 60, EDU: 80 },
        chance: 45, santeMentale: 55,
        competences: [{ nom: 'Écouter', base: 20, valeur: 50 }, { nom: 'Discrétion', base: 20, valeur: 35 }]
    }
};

test('la valeur à battre vient de la fiche', () => {
    assert.deepEqual(resoudreCible(joseph, 'ecouter'), { valeur: 50, label: 'Écouter' });
    assert.deepEqual(resoudreCible(joseph, 'DEX'), { valeur: 60, label: 'DEX' });
    assert.deepEqual(resoudreCible(joseph, 'Édu'), { valeur: 80, label: 'ÉDU' });
    assert.deepEqual(resoudreCible(joseph, 'chance'), { valeur: 45, label: 'Chance' });
    assert.deepEqual(resoudreCible(joseph, 'SAN'), { valeur: 55, label: 'Santé mentale' });
    assert.equal(resoudreCible(joseph, 'Pilotage'), null);
    assert.equal(resoudreCible({ nom: 'Sans fiche' }, 'DEX'), null);
});

function creerDes() {
    const entrees = [];
    const perso = JSON.parse(JSON.stringify(joseph));
    const personnages = {
        getParNom: (n) => (n === 'Joseph' ? perso : undefined),
        appliquerPerteSan: (n, perte) => { const avant = perso.fiche.santeMentale; perso.fiche.santeMentale = Math.max(0, avant - perte); return { avant, apres: perso.fiche.santeMentale }; }
    };
    return { des: new DesStore(personnages, { ajouter: (e) => entrees.push(e) }), entrees, perso };
}

test('un joueur ne teste que SA fiche et ne peut pas lancer en secret', () => {
    const { des, entrees } = creerDes();
    const joueur = { role: 'joueur', nomPersonnage: 'Joseph' };

    assert.ok(des.lancer(joueur, { jet: 'Écouter', bonus: 1 }).ok);
    assert.equal(entrees[0].jet.cible, 50);
    assert.equal(entrees[0].auteur, 'Joseph');
    assert.equal(entrees[0].jet.bonus, 1);

    // valeur truquée, jet d'un autre personnage, secret : ignorés pour un joueur
    assert.ok(des.lancer(joueur, { valeur: 99, secret: true, nomPersonnage: 'Autre' }).ok);
    assert.equal(entrees[1].jet.cible, null);
    assert.equal(entrees[1].visibilite, 'tous');

    assert.equal(des.lancer(joueur, { jet: 'Pilotage' }).ok, false);
    assert.equal(des.lancer(joueur, { expression: 'rm -rf' }).ok, false);
    assert.equal(des.lancer(null, { jet: 'Écouter' }).ok, false);
    assert.equal(entrees.length, 2);
});

test('le MJ peut lancer en secret, pour un PNJ ou pour un personnage', () => {
    const { des, entrees } = creerDes();
    const mj = { role: 'mj', nomPersonnage: null };

    assert.ok(des.lancer(mj, { valeur: 45, label: 'Goule', secret: true }).ok);
    assert.equal(entrees[0].visibilite, 'mj');
    assert.equal(entrees[0].jet.cible, 45);
    assert.equal(entrees[0].auteur, 'MJ');

    assert.ok(des.lancer(mj, { jet: 'Discrétion', nomPersonnage: 'Joseph' }).ok);
    assert.equal(entrees[1].jet.cible, 35);
    assert.ok(des.lancer(mj, { expression: '1D6+2', label: 'Dégâts' }).ok);
    assert.equal(entrees[2].jet.genre, 'expression');
});

test('jet de SAN : perte appliquée à la fiche', () => {
    const { des, entrees, perso } = creerDes();
    const joueur = { role: 'joueur', nomPersonnage: 'Joseph' };
    for (let i = 0; i < 40; i++) {
        perso.fiche.santeMentale = 55;
        entrees.length = 0;
        assert.ok(des.lancerSan(joueur, { perteReussite: '0', perteEchec: '1D6' }).ok);
        const j = entrees[0].jet;
        assert.equal(j.genre, 'san');
        assert.equal(j.avant, 55);
        assert.equal(j.apres, 55 - j.perte);
        assert.equal(perso.fiche.santeMentale, j.apres);
        if (j.valeur <= 55) assert.equal(j.perte, 0); else assert.ok(j.perte >= 1 && j.perte <= 6);
    }
    assert.equal(des.lancerSan(joueur, { perteEchec: 'pas des dés' }).ok, false);
    assert.equal(des.lancerSan({ role: 'joueur', nomPersonnage: 'Inconnu' }, {}).ok, false);
});

test('cible partielle, sans casse ni accents', () => {
    const persos = [
        { nom: 'Joseph Dupont', fiche: { santeMentale: 50, competences: [{ nom: 'Discrétion', valeur: 40 }, { nom: 'Discussion', valeur: 30 }, { nom: 'Écouter', valeur: 25 }], caracteristiques: {} } },
        { nom: 'Marie Curie', fiche: { santeMentale: 60, competences: [], caracteristiques: {} } },
        { nom: 'Martin Joseph', fiche: { santeMentale: 70, competences: [], caracteristiques: {} } }
    ];
    const entrees = [];
    const des = new DesStore({ getAll: () => persos, getParNom: (n) => persos.find(p => p.nom === n), appliquerPerteSan: () => null }, { ajouter: (e) => entrees.push(e) });
    const mj = { role: 'mj' };

    assert.equal(des.trouverPersonnage(mj, 'dup').perso.nom, 'Joseph Dupont');
    assert.equal(des.trouverPersonnage(mj, 'CURIE').perso.nom, 'Marie Curie');
    assert.equal(des.trouverPersonnage(mj, 'MARIE').perso.nom, 'Marie Curie');
    assert.match(des.trouverPersonnage(mj, 'mar').erreur, /plusieurs personnages.*Marie Curie.*Martin Joseph/);
    assert.match(des.trouverPersonnage(mj, 'jos').erreur, /plusieurs/);
    assert.match(des.trouverPersonnage(mj, 'zzz').erreur, /Aucun personnage/);
    assert.match(des.trouverPersonnage(mj, '').erreur, /Indique/);

    // jet : compétence partielle et casse libre
    assert.equal(des.lancer(mj, { jet: 'ECOUT', nomPersonnage: 'dupont' }).ok, true);
    assert.match(entrees.at(-1).texte, /Écouter \(25\)/);
    assert.equal(des.lancer(mj, { jet: 'disc', nomPersonnage: 'dupont' }).ok, false);
    assert.match(des.lancer(mj, { jet: 'disc', nomPersonnage: 'dupont' }).message, /ambigu.*Discrétion.*Discussion/);
    assert.equal(des.lancer(mj, { jet: 'DISCR', nomPersonnage: 'dupont' }).ok, true);
    assert.match(des.lancer(mj, { jet: 'zz', nomPersonnage: 'dupont' }).message, /introuvable sur la fiche de Joseph Dupont/);
    assert.match(des.lancer(mj, { jet: 'dex', nomPersonnage: 'mar' }).message, /plusieurs/);

    // expressions sans casse
    assert.equal(des.lancer(mj, { expression: '1d6 + 2' }).ok, true);
    assert.equal(chercherParNom([{ n: 'A' }], e => e.n, 'a').trouve.n, 'A');
});
