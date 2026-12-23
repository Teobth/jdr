const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const WebSocket = require('ws');

// Données jetables : une histoire « Test » avec deux joueurs, un MJ, des secrets et des documents cachés.
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'jdr-serveur-'));
const dossier = path.join(base, 'Test');
fs.mkdirSync(path.join(dossier, 'sons'), { recursive: true });
process.env.JDR_DONNEES = base;
const ecrire = (f, d) => fs.writeFileSync(path.join(dossier, f), JSON.stringify(d));
fs.writeFileSync(path.join(base, 'histoires.json'), JSON.stringify({ histoires: [{ id: 1, nom: 'Test' }] }));

const fiche = (dex) => ({
    caracteristiques: { FOR: 50, DEX: dex, INT: 60, POU: 50, CON: 50, APP: 50, TAI: 50, EDU: 60, MVT: 8 },
    pv: 10, pvMax: 10, pm: 10, pmMax: 10, santeMentale: 50, santeMentaleMax: 99, chance: 40,
    competences: [{ nom: 'Écouter', base: 20, valeur: 50 }]
});
ecrire('personnages.json', [
    { nom: 'Joseph', age: 30, profession: 'Médecin', rencontre: true, mort: false, portraitUrl: '', secrets: [{ cle: 'Dette', valeur: 'secret de Joseph', debloque: false }], fiche: fiche(60) },
    { nom: 'Marie', age: 28, profession: 'Libraire', rencontre: true, mort: false, portraitUrl: '', secrets: [{ cle: 'Passé', valeur: 'secret de Marie', debloque: false }], fiche: fiche(45) },
    { nom: 'Le Maire', age: 55, profession: 'Maire', rencontre: true, mort: false, portraitUrl: '', secrets: [{ cle: 'Corruption', valeur: 'Il a vendu la ville', debloque: false }, { cle: 'Âge', valeur: 'Il ment sur son âge', debloque: true }], fiche: fiche(30) },
    { nom: 'Le Cultiste', age: 40, profession: 'Inconnu', rencontre: false, mort: false, portraitUrl: '', secrets: [{ cle: 'Culte', valeur: 'Grand prêtre', debloque: true }] }
]);
ecrire('joueurs.json', [
    { pin: '1234', role: 'mj' },
    { pin: '1111', role: 'joueur', nomPersonnage: 'Joseph' },
    { pin: '2222', role: 'joueur', nomPersonnage: 'Marie' }
]);
ecrire('documents.json', [{ id: 1, titre: 'Lettre', contenu: 'visible', accessible: true, imageUrl: '' }, { id: 2, titre: 'Journal intime', contenu: 'CACHÉ', accessible: false, imageUrl: '' }]);
ecrire('cartes.json', [
    { id: 1, nom: 'Manoir', rayon: 5, active: true, pions: [{ nomPersonnage: 'Joseph', q: 0, r: 0 }, { nomPersonnage: 'Marie', q: 0, r: 1 }], decors: [{ q: 5, r: 0, type: 'lave' }], murs: [], brouillard: { actif: true, rayonVision: 2, revelees: [] } },
    { id: 2, nom: 'Cave secrète', rayon: 3, active: false, pions: [], decors: [], murs: [] }
]);
ecrire('journal.json', [
    { id: 1, date: '2026-01-01T00:00:00Z', type: 'note', auteur: 'MJ', visibilite: 'mj', texte: 'NOTE SECRETE DU MJ' },
    { id: 2, date: '2026-01-01T00:00:01Z', type: 'note', auteur: 'MJ', visibilite: 'tous', texte: 'Résumé public' }
]);

const config = require('../core/config');
const { broadcast, envoyerA, definirTransformateur } = require('../core/persistence');
const { handleMessage } = require('../core/commandRouter');
const { Sessions } = require('../core/sessions');
const { creerTransformateur } = require('../core/vues');
const { PersonnagesStore } = require('../domains/personnagesStore');
const { AuthStore } = require('../domains/authStore');
const { CartesStore } = require('../domains/cartes/cartesStore');
const { JournalStore } = require('../domains/journalStore');
const { DesStore } = require('../domains/desStore');
const { NotesPriveesStore } = require('../domains/notesPriveesStore');
const { HistoiresStore } = require('../domains/histoiresStore');

let wss, stores, sessions, port;

/** Mini-serveur : les vraies stores concernées, des bouchons simples pour les autres. */
test.before(async () => {
    wss = new WebSocket.Server({ port: 0 });
    await new Promise(r => wss.on('listening', r));
    port = wss.address().port;

    const lire = (f) => JSON.parse(fs.readFileSync(path.join(dossier, f), 'utf-8'));
    const documents = lire('documents.json');
    stores = {
        personnages: new PersonnagesStore(wss),
        auth: new AuthStore(),
        journal: new JournalStore(wss),
        notes: new NotesPriveesStore(wss),
        documents: {
            getAll: () => documents,
            toggleAcces(t) { const d = documents.find(x => x.titre === t); if (d) { d.accessible = !d.accessible; broadcast(wss, 'UPDATE_DOCUMENTS', documents); } }
        },
        scenario: { getAll: () => [{ id: 1, title: 'SPOILER', chapter: 'Acte 1' }], updateStatus() { throw new Error('ne devrait pas être appelé'); } },
        actes: { getAll: () => [], toggleActif() {} },
        lieu: { getAffiches: () => [], getCurrentDisplayId: () => 1 },
        liens: { getAll: () => [{ id: 1, note: 'LIEN MJ' }], supprimerLiensDe() {} },
        positions: { getAll: () => ({ 'personnage:Joseph': { x: 1, y: 1 } }), supprimerPosition() {} },
        liensJoueurs: { getAll: () => [], supprimerLiensDe() {}, creerLien() {} },
        positionsJoueurs: { getAll: () => ({}), supprimerPosition() {} },
        sons: { getAll: () => [], getSonActifId: () => null }
    };
    stores.cartes = new CartesStore(wss, { dexDe: (n) => stores.personnages.getDex(n), journaliser: (e) => stores.journal.ajouter(e) });
    stores.des = new DesStore(stores.personnages, stores.journal);
    stores.histoire = {
        suppressions: [],
        choisir() {}, creer: (n) => new HistoiresStore(config, () => stores.auth.getEntreesMJ()).creer(n),
        dupliquer: (i, n, o) => new HistoiresStore(config, () => stores.auth.getEntreesMJ()).dupliquer(i, n, o),
        renommer: (i, n) => new HistoiresStore(config, () => []).renommer(i, n),
        supprimer: (i) => new HistoiresStore(config, () => []).supprimer(i)
    };

    sessions = new Sessions(null);
    definirTransformateur(creerTransformateur(() => stores));

    const etat = () => ({
        personnages: stores.personnages.getAll(), documents: stores.documents.getAll(), scenario: stores.scenario.getAll(),
        affiches: [], cartes: stores.cartes.getAll(), actesActifs: [], displayId: 1, liens: stores.liens.getAll(),
        positions: stores.positions.getAll(), liensJoueurs: [], positionsJoueurs: {}, sons: [], sonActifId: null,
        journal: stores.journal.getRecents(), notesPrivees: stores.notes.getAll(),
        nomsJoueurs: stores.auth.getNomsJoueurs(), histoire: { id: 1, nom: 'Test', histoires: config.listerHistoires() }
    });

    stores.auth.setSourcePnj(() => stores.personnages.getNomsJouables());

    wss.on('connection', (ws, req) => {
        ws.ip = '10.0.0.' + Math.floor(Math.random() * 200);
        const jeton = new URL(req.url, 'http://x').searchParams.get('jeton');
        ws.session = sessions.lire(jeton);
        envoyerA(ws, 'INITIAL_STATE', etat());
        if (jeton && !ws.session) ws.send(JSON.stringify({ type: 'SESSION_INVALIDE', payload: {} }));
        ws.on('message', (m) => handleMessage(m, stores, ws, { sessions }));
    });
});

test.after(() => {
    stores.cartes.fermer();
    stores.journal.fermer();
    wss.clients.forEach(c => c.terminate());
    wss.close();
});

/** Un client de test : garde tous les messages reçus. */
function client(jeton = null) {
    const ws = new WebSocket(`ws://localhost:${port}/${jeton ? '?jeton=' + jeton : ''}`);
    const recus = [];
    const attentes = [];
    ws.on('message', (m) => {
        const msg = JSON.parse(m.toString());
        recus.push(msg);
        for (const a of [...attentes]) if (a.test(msg)) { attentes.splice(attentes.indexOf(a), 1); a.resolve(msg); }
    });
    const pret = new Promise(r => ws.on('open', r));
    return {
        ws, recus, pret,
        envoyer: (o) => ws.send(JSON.stringify(o)),
        attendre: (test, ms = 1500) => {
            const deja = recus.find(test);
            if (deja) return Promise.resolve(deja);
            return new Promise((resolve, reject) => {
                attentes.push({ test, resolve });
                setTimeout(() => reject(new Error('délai dépassé')), ms);
            });
        },
        etat: () => recus.find(m => m.type === 'INITIAL_STATE')?.payload,
        dernier: (type) => [...recus].reverse().find(m => m.type === type)?.payload,
        pause: (ms = 150) => new Promise(r => setTimeout(r, ms)),
        fermer: () => ws.close()
    };
}

async function connecter(roleOuPin) {
    const anon = client();
    await anon.pret;
    anon.envoyer(roleOuPin.pin ? { type: 'LOGIN_COMMAND', pin: roleOuPin.pin } : { type: 'LOGIN_PERSONNAGE_COMMAND', nomPersonnage: roleOuPin.perso });
    const ok = await anon.attendre(m => m.type === 'LOGIN_SUCCESS');
    anon.fermer();
    const c = client(ok.payload.jeton);
    await c.pret;
    await c.attendre(m => m.type === 'INITIAL_STATE');
    return { c, jeton: ok.payload.jeton, infos: ok.payload };
}

test('connexion : jeton renvoyé, jamais le PIN ; mauvais PIN refusé', async () => {
    const a = client(); await a.pret;
    a.envoyer({ type: 'LOGIN_COMMAND', pin: '0000' });
    const echec = await a.attendre(m => m.type === 'LOGIN_FAILED');
    assert.equal(echec.payload.message, 'PIN invalide');
    a.envoyer({ type: 'LOGIN_COMMAND', pin: '1234' });
    const ok = await a.attendre(m => m.type === 'LOGIN_SUCCESS');
    assert.equal(ok.payload.role, 'mj');
    assert.ok(ok.payload.jeton.length >= 32);
    assert.equal(ok.payload.pin, undefined);
    a.fermer();
});

test('limite de tentatives : 5 échecs puis blocage', async () => {
    const a = client(); await a.pret;
    a.ws.close(); // ip aléatoire par connexion : on teste la classe directement
    const s = new Sessions(null);
    for (let i = 0; i < 5; i++) { assert.equal(s.tentativeAutorisee('x'), true); s.noterEchec('x'); }
    assert.equal(s.tentativeAutorisee('x'), false);
    assert.equal(s.tentativeAutorisee('y'), true);
    s.noterSucces('x');
    assert.equal(s.tentativeAutorisee('x'), true);
});

test('un visiteur non connecté ne voit aucun secret et ne peut rien commander', async () => {
    const v = client(); await v.pret;
    const etat = await v.attendre(m => m.type === 'INITIAL_STATE').then(m => m.payload);
    const brut = JSON.stringify(etat);
    for (const interdit of ['secret de Joseph', 'Il a vendu la ville', 'CACHÉ', 'SPOILER', 'LIEN MJ', 'NOTE SECRETE', 'Grand prêtre', 'lave', 'Cave secrète']) {
        assert.ok(!brut.includes(interdit), `fuite : ${interdit}`);
    }
    assert.deepEqual(etat.nomsJoueurs.sort(), ['Joseph', 'Marie']);
    assert.ok(etat.personnages.every(p => p.fiche === undefined));
    assert.ok(!etat.personnages.some(p => p.nom === 'Le Cultiste'), 'personnage non rencontré');
    v.envoyer({ type: 'MJ_CREER_PERSONNAGE_COMMAND', nom: 'Intrus' });
    v.envoyer({ type: 'LANCER_DES_COMMAND', expression: '1D6' });
    await v.pause();
    assert.ok(!stores.personnages.getAll().some(p => p.nom === 'Intrus'));
    assert.ok(!v.recus.some(m => m.type === 'JOURNAL_ENTREE'));
    v.fermer();
});

test('un joueur voit sa fiche, les informations débloquées des autres, et rien du MJ', async () => {
    const { c } = await connecter({ perso: 'Joseph' });
    const etat = c.etat();
    const brut = JSON.stringify(etat);

    const moi = etat.personnages.find(p => p.nom === 'Joseph');
    assert.ok(moi.fiche, 'sa propre fiche');
    assert.equal(moi.secrets[0].valeur, 'secret de Joseph', 'ses propres informations');
    const marie = etat.personnages.find(p => p.nom === 'Marie');
    assert.equal(marie.fiche, undefined);
    assert.deepEqual(marie.secrets, []);
    const maire = etat.personnages.find(p => p.nom === 'Le Maire');
    assert.deepEqual(maire.secrets.map(s => s.cle), ['Âge']);

    for (const interdit of ['secret de Marie', 'Il a vendu la ville', 'CACHÉ', 'SPOILER', 'LIEN MJ', 'NOTE SECRETE', 'Cave secrète', 'Grand prêtre']) {
        assert.ok(!brut.includes(interdit), `fuite : ${interdit}`);
    }
    assert.deepEqual(etat.documents.map(d => d.titre), ['Lettre']);
    assert.equal(etat.cartes.length, 1);
    assert.deepEqual(etat.journal.map(e => e.texte), ['Résumé public']);
    assert.deepEqual(etat.histoire.histoires, []);
    // Le brouillard : décor lointain non envoyé
    assert.deepEqual(etat.cartes[0].decors, []);
    c.fermer();
});

test('un joueur ne peut pas usurper un autre joueur ni les commandes du MJ', async () => {
    const { c } = await connecter({ perso: 'Joseph' });
    c.envoyer({ type: 'MJ_SUPPRIMER_PERSONNAGE_COMMAND', nom: 'Marie' });
    c.envoyer({ type: 'TOGGLE_ACCES_COMMAND', documentTitre: 'Journal intime' });
    c.envoyer({ type: 'UPDATE_STATUS_COMMAND', stepId: 1, newStatus: 'COMPLÉTÉ' });  // lèverait une erreur si exécuté
    c.envoyer({ type: 'MJ_CHOISIR_HISTOIRE_COMMAND', histoireId: 1 });
    // stats : le nom du message est ignoré, valeurs bornées
    c.envoyer({ type: 'JOUEUR_MODIFIER_STATS_COMMAND', personnageNom: 'Marie', pv: 1, pm: 1, santeMentale: 1 });
    c.envoyer({ type: 'DEPLACER_PION_COMMAND', nomPersonnage: 'Marie', q: 0, r: 2 });
    await c.pause(300);

    assert.ok(stores.personnages.getParNom('Marie'));
    assert.equal(stores.documents.getAll()[1].accessible, false);
    assert.equal(stores.personnages.getParNom('Marie').fiche.pv, 10, 'Marie intacte');
    assert.equal(stores.personnages.getParNom('Joseph').fiche.pv, 1, 'Joseph (la session) modifié');
    const marie = stores.cartes.getAll()[0].pions.find(p => p.nomPersonnage === 'Marie');
    assert.equal(marie.r, 1, 'pion de Marie immobile');

    c.envoyer({ type: 'JOUEUR_MODIFIER_STATS_COMMAND', pv: 9999, pm: -5, santeMentale: 'abc' });
    await c.pause(200);
    const f = stores.personnages.getParNom('Joseph').fiche;
    assert.deepEqual([f.pv, f.pm, f.santeMentale], [10, 0, 0]);
    f.pv = 10; f.pm = 10; f.santeMentale = 50;
    c.fermer();
});

test('le MJ peut modifier PV/PM/SAN du personnage qu\'il désigne', async () => {
    const { c } = await connecter({ pin: '1234' });
    c.envoyer({ type: 'JOUEUR_MODIFIER_STATS_COMMAND', personnageNom: 'Marie', pv: 4, pm: 3, santeMentale: 20 });
    await c.pause(300);
    const f = stores.personnages.getParNom('Marie').fiche;
    assert.deepEqual([f.pv, f.pm, f.santeMentale], [4, 3, 20]);
    f.pv = 10; f.pm = 10; f.santeMentale = 50;
    c.fermer();
});

test('PNJ jouable : le MJ le débloque, il apparaît à la connexion, ses secrets restent au MJ', async () => {
    const mj = (await connecter({ pin: '1234' })).c;
    const anon = client(); await anon.pret;

    // Verrouillé : refusé
    anon.envoyer({ type: 'LOGIN_PERSONNAGE_COMMAND', nomPersonnage: 'Le Maire' });
    await anon.attendre(m => m.type === 'LOGIN_FAILED');

    // Un joueur ne peut pas débloquer
    const joueur = (await connecter({ perso: 'Joseph' })).c;
    joueur.envoyer({ type: 'MJ_BASCULER_JOUABLE_COMMAND', nom: 'Le Maire' });
    await joueur.pause(200);
    assert.equal(stores.personnages.getNomsJouables().length, 0);

    // Le MJ débloque : l'écran de connexion ouvert est prévenu
    mj.envoyer({ type: 'MJ_BASCULER_JOUABLE_COMMAND', nom: 'Le Maire' });
    const maj = await anon.attendre(m => m.type === 'UPDATE_NOMS_JOUEURS');
    assert.ok(maj.payload.includes('Le Maire'));

    const { c, infos } = await connecter({ perso: 'Le Maire' });
    assert.equal(infos.role, 'joueur');
    const moi = c.etat().personnages.find(p => p.nom === 'Le Maire');
    assert.deepEqual(moi.secrets, []);

    // Rebloqué : plus dans la liste, plus connectable
    mj.envoyer({ type: 'MJ_BASCULER_JOUABLE_COMMAND', nom: 'Le Maire' });
    await mj.pause(200);
    assert.ok(!stores.auth.getNomsJoueurs().includes('Le Maire'));
    const a2 = client(); await a2.pret;
    a2.envoyer({ type: 'LOGIN_PERSONNAGE_COMMAND', nomPersonnage: 'Le Maire' });
    await a2.attendre(m => m.type === 'LOGIN_FAILED');
    [mj, anon, joueur, c, a2].forEach(x => x.fermer());
});

test('le MJ voit tout, et ses actions sont journalisées pour les bons lecteurs', async () => {
    const mj = (await connecter({ pin: '1234' })).c;
    const joueur = (await connecter({ perso: 'Joseph' })).c;
    const etat = mj.etat();
    assert.equal(etat.scenario.length, 1);
    assert.equal(etat.documents.length, 2);
    assert.equal(etat.cartes.length, 2);
    assert.ok(etat.journal.some(e => e.texte === 'NOTE SECRETE DU MJ'));
    assert.ok(etat.personnages.find(p => p.nom === 'Marie').fiche);

    mj.envoyer({ type: 'TOGGLE_ACCES_COMMAND', documentTitre: 'Journal intime' });
    const maj = await joueur.attendre(m => m.type === 'UPDATE_DOCUMENTS');
    assert.deepEqual(maj.payload.map(d => d.titre), ['Lettre', 'Journal intime']);
    const entree = await joueur.attendre(m => m.type === 'JOURNAL_ENTREE' && m.payload.type === 'document');
    assert.equal(entree.payload.texte, 'Document révélé : Journal intime');

    // Re-cacher : le joueur voit disparaître le document mais pas la mention (entrée MJ)
    mj.envoyer({ type: 'TOGGLE_ACCES_COMMAND', documentTitre: 'Journal intime' });
    await mj.attendre(m => m.type === 'JOURNAL_ENTREE' && m.payload.texte.includes('de nouveau caché'));
    await joueur.pause();
    assert.ok(!joueur.recus.some(m => m.type === 'JOURNAL_ENTREE' && m.payload.texte.includes('de nouveau caché')));
    assert.deepEqual(joueur.dernier('UPDATE_DOCUMENTS').map(d => d.titre), ['Lettre']);

    mj.fermer(); joueur.fermer();
});

test('dés : visibles de la table, sauf jet secret du MJ ; un joueur ne triche pas', async () => {
    const mj = (await connecter({ pin: '1234' })).c;
    const joseph = (await connecter({ perso: 'Joseph' })).c;
    const marie = (await connecter({ perso: 'Marie' })).c;

    joseph.envoyer({ type: 'LANCER_DES_COMMAND', jet: 'Écouter', bonus: 1, valeur: 99, secret: true });
    const jet = await marie.attendre(m => m.type === 'JOURNAL_ENTREE' && m.payload.type === 'jet');
    assert.equal(jet.payload.auteur, 'Joseph');
    assert.equal(jet.payload.jet.cible, 50);
    assert.equal(jet.payload.visibilite, 'tous');

    mj.envoyer({ type: 'LANCER_DES_COMMAND', valeur: 30, label: 'Goule', secret: true });
    await mj.attendre(m => m.type === 'JOURNAL_ENTREE' && m.payload.auteur === 'MJ' && m.payload.visibilite === 'mj');
    await marie.pause();
    assert.ok(!marie.recus.some(m => m.type === 'JOURNAL_ENTREE' && m.payload.visibilite === 'mj'));

    joseph.envoyer({ type: 'LANCER_DES_COMMAND', jet: 'Pilotage' });
    const erreur = await joseph.attendre(m => m.type === 'NOTIFICATION');
    assert.equal(erreur.payload.niveau, 'erreur');

    marie.envoyer({ type: 'LANCER_SAN_COMMAND', perteReussite: '0', perteEchec: '2' });
    const san = await joseph.attendre(m => m.type === 'JOURNAL_ENTREE' && m.payload.jet?.genre === 'san');
    assert.equal(san.payload.auteur, 'Marie');
    assert.equal(stores.personnages.getParNom('Marie').fiche.santeMentale, san.payload.jet.apres);
    stores.personnages.getParNom('Marie').fiche.santeMentale = 50;

    mj.fermer(); joseph.fermer(); marie.fermer();
});

test('notes privées : seul le propriétaire les reçoit, pas même le MJ', async () => {
    const mj = (await connecter({ pin: '1234' })).c;
    const joseph = (await connecter({ perso: 'Joseph' })).c;
    const marie = (await connecter({ perso: 'Marie' })).c;

    joseph.envoyer({ type: 'JOUEUR_NOTE_PRIVEE_COMMAND', cle: 'personnage:Le Maire', texte: 'Je crois qu\'il ment', personnageNom: 'Marie' });
    const maj = await joseph.attendre(m => m.type === 'UPDATE_NOTES_PRIVEES');
    assert.deepEqual(maj.payload.notes, { 'personnage:Le Maire': 'Je crois qu\'il ment' });
    joseph.envoyer({ type: 'JOUEUR_NOTE_PRIVEE_COMMAND', cle: '../../etc', texte: 'mauvaise clé' });
    mj.envoyer({ type: 'JOUEUR_NOTE_PRIVEE_COMMAND', cle: 'carnet:general', texte: 'le MJ n\'a pas de carnet' });
    await joseph.pause(250);

    for (const autre of [marie, mj]) {
        assert.ok(!autre.recus.some(m => m.type === 'UPDATE_NOTES_PRIVEES'));
        assert.ok(!JSON.stringify(autre.recus).includes('il ment'));
    }
    assert.deepEqual(Object.keys(stores.notes.getPour('Joseph')), ['personnage:Le Maire']);
    assert.deepEqual(stores.notes.getPour('Marie'), {});

    // À la reconnexion, il retrouve ses notes dans l'état initial, et Marie rien
    const retour = (await connecter({ perso: 'Joseph' })).c;
    assert.deepEqual(retour.etat().notesPrivees, { 'personnage:Le Maire': 'Je crois qu\'il ment' });
    assert.deepEqual(marie.etat().notesPrivees, {});

    // Texte vide = suppression ; suppression du personnage = notes supprimées
    joseph.envoyer({ type: 'JOUEUR_NOTE_PRIVEE_COMMAND', cle: 'personnage:Le Maire', texte: '  ' });
    await joseph.attendre(m => m.type === 'UPDATE_NOTES_PRIVEES' && Object.keys(m.payload.notes).length === 0);

    mj.fermer(); joseph.fermer(); marie.fermer(); retour.fermer();
});

test('un jeton inconnu est signalé au navigateur', async () => {
    const c = client('jeton-qui-nexiste-pas'); await c.pret;
    await c.attendre(m => m.type === 'SESSION_INVALIDE');
    assert.equal(c.etat().personnages.every(p => !p.fiche), true);
    c.fermer();
});

test('carte : un joueur ne reçoit que la carte active, filtrée par le brouillard', async () => {
    const mj = (await connecter({ pin: '1234' })).c;
    const joseph = (await connecter({ perso: 'Joseph' })).c;

    mj.envoyer({ type: 'MJ_AJOUTER_PNJ_COMMAND', carteId: 1, nom: 'Rôdeur', q: 1, r: 0, pv: 7, dex: 40 });
    const maj = await joseph.attendre(m => m.type === 'UPDATE_CARTE' && m.payload.pions.some(p => p.nomPersonnage === 'Rôdeur'));
    const rodeur = maj.payload.pions.find(p => p.nomPersonnage === 'Rôdeur');
    assert.equal(rodeur.pv, undefined);
    assert.ok(maj.payload.brouillard.visibles.includes('1,0'));

    mj.envoyer({ type: 'MJ_MODIFIER_PNJ_COMMAND', carteId: 1, nom: 'Rôdeur', visible: false });
    const cache = await joseph.attendre(m => m.type === 'UPDATE_CARTE' && !m.payload.pions.some(p => p.nomPersonnage === 'Rôdeur'));
    assert.ok(cache);
    const vueMJ = await mj.attendre(m => m.type === 'UPDATE_CARTE' && m.payload.pions.find(p => p.nomPersonnage === 'Rôdeur')?.visible === false);
    assert.equal(vueMJ.payload.pions.find(p => p.nomPersonnage === 'Rôdeur').pv, 7);

    // Modifier la carte inactive : le joueur ne reçoit rien
    const avant = joseph.recus.length;
    mj.envoyer({ type: 'MJ_PEINDRE_DECOR_COMMAND', carteId: 2, q: 0, r: 0, decorType: 'herbe' });
    await mj.pause(250);
    assert.equal(joseph.recus.slice(avant).filter(m => m.type === 'UPDATE_CARTE').length, 0);

    mj.fermer(); joseph.fermer();
});

test('histoires : créer, dupliquer (ports d\'images mis à jour), renommer, supprimer dans la corbeille', async () => {
    const mj = (await connecter({ pin: '1234' })).c;
    const demander = async (cmd, attendu) => {
        const avant = mj.recus.length;
        mj.envoyer(cmd);
        await mj.pause(250);
        return mj.recus.slice(avant).find(m => m.type === 'NOTIFICATION')?.payload;
    };

    assert.equal((await demander({ type: 'MJ_CREER_HISTOIRE_COMMAND', nom: '../evasion' })).niveau, 'erreur');
    assert.equal((await demander({ type: 'MJ_CREER_HISTOIRE_COMMAND', nom: 'test' })).niveau, 'erreur');   // existe déjà (casse ignorée)
    const cree = await demander({ type: 'MJ_CREER_HISTOIRE_COMMAND', nom: 'Nouvelle nuit' });
    assert.equal(cree.niveau, 'succes');
    assert.ok(fs.existsSync(path.join(base, 'Nouvelle nuit', 'affiche.json')));
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(base, 'Nouvelle nuit', 'joueurs.json'), 'utf-8')), [{ pin: '1234', role: 'mj' }]);
    assert.equal(config.DOSSIERS_HISTOIRE[2], 'Nouvelle nuit');

    // Duplication avec images et remise à zéro
    const dossierSource = path.join(base, 'Test');
    fs.writeFileSync(path.join(dossierSource, 'portrait.png'), 'png');
    const perso = JSON.parse(fs.readFileSync(path.join(dossierSource, 'personnages.json'), 'utf-8'));
    perso[2].portraitUrl = ':3001/images/maire.png';
    perso[2].secrets[1].debloque = true;
    fs.writeFileSync(path.join(dossierSource, 'personnages.json'), JSON.stringify(perso));

    const copie = await demander({ type: 'MJ_DUPLIQUER_HISTOIRE_COMMAND', histoireId: 1, nom: 'Test bis', copierMedias: true, remiseAZero: true });
    assert.equal(copie.niveau, 'succes', copie.message);
    const dossierCopie = path.join(base, 'Test bis');
    assert.ok(fs.existsSync(path.join(dossierCopie, 'portrait.png')));
    const persoCopie = JSON.parse(fs.readFileSync(path.join(dossierCopie, 'personnages.json'), 'utf-8'));
    assert.equal(persoCopie[2].portraitUrl, ':3003/images/maire.png');           // 3000 + nouvel id
    assert.equal(persoCopie[2].secrets[1].debloque, false);                       // remise à zéro
    assert.equal(persoCopie[0].rencontre, true);                                  // les joueurs restent
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dossierCopie, 'journal.json'), 'utf-8')), []);
    assert.equal(JSON.parse(fs.readFileSync(path.join(dossierCopie, 'documents.json'), 'utf-8')).every(d => !d.accessible), true);

    const sansMedias = await demander({ type: 'MJ_DUPLIQUER_HISTOIRE_COMMAND', histoireId: 1, nom: 'Test json', copierMedias: false });
    assert.equal(sansMedias.niveau, 'succes');
    assert.ok(!fs.existsSync(path.join(base, 'Test json', 'portrait.png')));

    // Renommer : refusé pour l'histoire en cours, accepté sinon
    assert.equal((await demander({ type: 'MJ_RENOMMER_HISTOIRE_COMMAND', histoireId: 1, nom: 'Autre' })).niveau, 'erreur');
    assert.equal((await demander({ type: 'MJ_RENOMMER_HISTOIRE_COMMAND', histoireId: 2, nom: 'Nuit blanche' })).niveau, 'succes');
    assert.ok(fs.existsSync(path.join(base, 'Nuit blanche')) && !fs.existsSync(path.join(base, 'Nouvelle nuit')));

    // Supprimer : refusé pour l'histoire en cours, sinon dossier dans _corbeille
    assert.equal((await demander({ type: 'MJ_SUPPRIMER_HISTOIRE_COMMAND', histoireId: 1 })).niveau, 'erreur');
    assert.equal((await demander({ type: 'MJ_SUPPRIMER_HISTOIRE_COMMAND', histoireId: 2 })).niveau, 'succes');
    assert.ok(!fs.existsSync(path.join(base, 'Nuit blanche')));
    assert.equal(fs.readdirSync(path.join(base, '_corbeille')).length, 1);
    assert.equal(config.DOSSIERS_HISTOIRE[2], undefined);

    const registre = JSON.parse(fs.readFileSync(path.join(base, 'histoires.json'), 'utf-8'));
    assert.deepEqual(registre.histoires.map(h => h.nom), ['Test', 'Test bis', 'Test json']);

    // Un joueur ne peut rien de tout cela
    const joseph = (await connecter({ perso: 'Joseph' })).c;
    joseph.envoyer({ type: 'MJ_SUPPRIMER_HISTOIRE_COMMAND', histoireId: 3 });
    await joseph.pause();
    assert.ok(fs.existsSync(path.join(base, 'Test bis')));
    mj.fermer(); joseph.fermer();
});
