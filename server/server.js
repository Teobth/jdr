const WebSocket = require('ws');
const express = require('express');
const path = require('path');

const config = require('./core/config');
const { broadcast, envoyerA, definirTransformateur } = require('./core/persistence');
const { handleMessage } = require('./core/commandRouter');
const { Sessions } = require('./core/sessions');
const { creerTransformateur } = require('./core/vues');
const { sauvegarder } = require('./core/sauvegardes');
const { fichiersPublics } = require('./core/fichiersPublics');

const { ScenarioStore } = require('./domains/scenarioStore');
const { PersonnagesStore } = require('./domains/personnagesStore');
const { DocumentsStore } = require('./domains/documentsStore');
const { ActesStore } = require('./domains/actesStore');
const { AuthStore } = require('./domains/authStore');
const { LieuStore } = require('./domains/lieuStore');
const { CartesStore } = require('./domains/cartes/cartesStore');
const { LiensStore } = require('./domains/liensStore');
const { PositionsStore } = require('./domains/positionsStore');
const { PositionsJoueursStore } = require('./domains/positionsJoueursStore');
const { LiensJoueursStore } = require('./domains/liensJoueursStore');
const { SonsStore } = require('./domains/sonsStore');
const { JournalStore } = require('./domains/journalStore');
const { DesStore } = require('./domains/desStore');
const { NotesPriveesStore } = require('./domains/notesPriveesStore');
const { HistoiresStore } = require('./domains/histoiresStore');
const { AtmosphereStore } = require('./domains/atmosphereStore');

// --- SERVEUR HTTP D'IMAGES ---
// Il suit l'histoire en cours : au changement d'histoire, on le relance sur le nouveau dossier et le nouveau port.

let serveurImages = null;

function demarrerServeurImages() {
    if (serveurImages) {
        serveurImages.close();
        if (serveurImages.closeAllConnections) serveurImages.closeAllConnections();
    }
    const app = express();
    app.use('/images', fichiersPublics(config.RACINE_DONNEES));
    app.use('/sons', fichiersPublics(path.join(config.RACINE_DONNEES, 'sons')));
    serveurImages = app.listen(config.IMAGES_PORT, () => {
        console.log(`Serveur d'images sur le port ${config.IMAGES_PORT}. Le dossier utilisé est : ${config.dossier}`);
    });
    serveurImages.on('error', (e) => console.error(`Serveur d'images (port ${config.IMAGES_PORT}) :`, e.message));
}

demarrerServeurImages();

// --- SERVEUR WEBSOCKET ---

const wss = new WebSocket.Server({ port: config.WS_PORT }, () => {
    console.log(`Serveur WebSocket démarré sur le port ${config.WS_PORT}`);
    console.log(`Utilisez l'adresse : ws://localhost:${config.WS_PORT}`);
});

const sessions = new Sessions(config.FICHIER_SESSIONS);

// Une store par domaine métier, toutes branchées sur le même wss pour la diffusion.
function creerStores() {
    const s = {};
    s.scenario = new ScenarioStore(wss);
    s.personnages = new PersonnagesStore(wss);
    s.documents = new DocumentsStore(wss);
    s.actes = new ActesStore(wss);
    s.auth = new AuthStore();
    s.auth.setSourcePnj(() => s.personnages.getNomsJouables(), () => s.personnages.getNomsBloques());
    s.lieu = new LieuStore(wss);
    s.journal = new JournalStore(wss);
    s.cartes = new CartesStore(wss, {
        dexDe: (nom) => s.personnages.getDex(nom),
        journaliser: (entree) => s.journal.ajouter(entree),
        estJoueur: (nom) => s.auth.getNomsJoueurs().includes(nom),
        statsDe: (nom) => {
            const f = s.personnages.getParNom(nom)?.fiche;
            return f ? { pv: f.pv, pvMax: f.pvMax, dex: f.caracteristiques?.DEX } : null;
        }
    });
    s.liens = new LiensStore(wss);
    s.positions = new PositionsStore(wss);
    s.liensJoueurs = new LiensJoueursStore(wss);
    s.positionsJoueurs = new PositionsJoueursStore(wss);
    s.sons = new SonsStore(wss);
    s.atmosphere = new AtmosphereStore(wss);
    s.notes = new NotesPriveesStore(wss);
    s.des = new DesStore(s.personnages, s.journal);
    return s;
}

/** Copie de sécurité AVANT que les stores ne touchent aux fichiers. */
function sauvegarderHistoire() {
    const dossier = sauvegarder(config.BASE_DONNEES, config.dossier);
    if (dossier) console.log(`Sauvegarde : ${dossier}`);
}

sauvegarderHistoire();
const stores = creerStores();

// Ce que chaque client a le droit de voir : toute diffusion passe par ce filtre (voir core/vues.js).
definirTransformateur(creerTransformateur(() => stores));

/** Histoire en cours + liste des histoires, pour le sélecteur de l'écran admin. */
function infosHistoire() {
    return { id: config.histoire, nom: config.dossier, histoires: config.listerHistoires() };
}

const histoiresStore = new HistoiresStore(config, () => stores.auth.getEntreesMJ());

/** Après une création, une duplication, un renommage ou une suppression : le MJ voit la liste à jour. */
function apresModification(resultat) {
    if (resultat.ok) broadcast(wss, 'UPDATE_HISTOIRES', infosHistoire());
    return resultat;
}

/** Écrit sur le disque ce qui attend encore en mémoire. */
function ecrireEnAttente() {
    stores.cartes.sauvegarderMaintenant();
    stores.journal.sauvegarderMaintenant();
}

/** Recrée les stores depuis le disque et renvoie l'état complet à tout le monde ; les joueurs sont déconnectés. */
function rechargerHistoire() {
    sauvegarderHistoire();
    Object.assign(stores, creerStores());
    demarrerServeurImages();

    // Les personnages des joueurs ne sont plus les mêmes : leurs sessions tombent, celle du MJ reste.
    sessions.revoquerJoueurs();
    wss.clients.forEach(client => {
        if (client.session && client.session.role === 'joueur') client.session = null;
    });

    // Les clients rechargent tout (INITIAL_STATE) ; HISTOIRE_CHANGEE sert à déconnecter les joueurs.
    wss.clients.forEach(client => envoyerA(client, 'INITIAL_STATE', getInitialState()));
    broadcast(wss, 'HISTOIRE_CHANGEE', infosHistoire());
}

/**
 * Gestion du choix de l'histoire (commande MJ). Les stores sont recréées sur place (même objet `stores`,
 * donc le routeur de commandes voit tout de suite les nouvelles), puis tous les clients reçoivent l'état complet.
 */
stores.histoire = {
    choisir(id) {
        id = Number(id);
        if (id === config.histoire) return;

        // Écrit ce qui attend encore, dans l'ancien dossier, avant de changer de chemins.
        stores.cartes.fermer();
        stores.journal.fermer();

        if (!config.choisirHistoire(id)) {
            console.warn(`Changement d'histoire refusé : id ${id} inconnu ou dossier introuvable.`);
            return;
        }
        console.log(`Histoire choisie : ${config.dossier}`);

        rechargerHistoire();
    },
    figerDepart(id) {
        if (Number(id) === config.histoire) ecrireEnAttente();
        return apresModification(histoiresStore.figerDepart(id));
    },
    revenirDepart(id) {
        if (Number(id) !== config.histoire) return apresModification(histoiresStore.revenirDepart(id));
        // Rien de ce qui attend en mémoire ne doit réécrire les fichiers après le retour.
        stores.cartes.fermer();
        stores.journal.fermer();
        const resultat = histoiresStore.revenirDepart(id);
        // Rechargé même en cas d'échec : les stores viennent d'être fermées.
        rechargerHistoire();
        return resultat;
    },
    infos: infosHistoire,
    creer: (nom) => apresModification(histoiresStore.creer(nom)),
    dupliquer: (id, nom, options) => apresModification(histoiresStore.dupliquer(id, nom, options)),
    renommer: (id, nom) => apresModification(histoiresStore.renommer(id, nom)),
    supprimer: (id) => apresModification(histoiresStore.supprimer(id))
};

/**
 * Construit le payload INITIAL_STATE complet. Il n'est JAMAIS envoyé tel quel : envoyerA() le fait
 * passer par le filtre (core/vues.js), qui retire à chaque joueur ce qu'il n'a pas à voir.
 */
function getInitialState() {
    return {
        personnages: stores.personnages.getAll(),
        documents: stores.documents.getAll(),
        scenario: stores.scenario.getAll(),
        affiches: stores.lieu.getAffiches(),
        cartes: stores.cartes.getAll(),
        actesActifs: stores.actes.getAll(),
        displayId: stores.lieu.getCurrentDisplayId(),
        liens: stores.liens.getAll(),
        positions: stores.positions.getAll(),
        liensJoueurs: stores.liensJoueurs.getAll(),
        positionsJoueurs: stores.positionsJoueurs.getAll(),
        sons: stores.sons.getAll(),
        sonActifId: stores.sons.getSonActifId(),
        niveauDeperissement: stores.atmosphere.getNiveau(),
        journal: stores.journal.getRecents(),
        notesPrivees: stores.notes.getAll(),
        // Personnages sélectionnables sur l'écran de connexion (noms uniquement, jamais les codes).
        nomsJoueurs: stores.auth.getNomsJoueurs(),
        histoire: infosHistoire(),
    };
}

/** Adresse du client, derrière un éventuel proxy (Netlify, Cloudflare Tunnel…) comprise. */
function adresseClient(req) {
    const transmise = req.headers['x-forwarded-for'];
    return (typeof transmise === 'string' && transmise.split(',')[0].trim()) || req.socket.remoteAddress || 'inconnue';
}

wss.on('connection', (ws, req) => {
    ws.ip = adresseClient(req);

    // Chaque socket annonce sa session dans son adresse : ws://hôte:port/?jeton=…
    let jeton = null;
    try { jeton = new URL(req.url, 'http://localhost').searchParams.get('jeton'); } catch { /* adresse illisible : visiteur */ }
    ws.session = sessions.lire(jeton);

    envoyerA(ws, 'INITIAL_STATE', getInitialState());
    // Un jeton qui ne correspond à rien (serveur réinitialisé, histoire changée) : le navigateur doit se reconnecter.
    if (jeton && !ws.session) ws.send(JSON.stringify({ type: 'SESSION_INVALIDE', payload: {} }));

    ws.on('message', (rawMessage) => handleMessage(rawMessage, stores, ws, {
        sessions,
        // Un écran ouvert après la connexion redemande l'état : la réponse ne va qu'à ce client.
        envoyerEtat: () => envoyerA(ws, 'INITIAL_STATE', getInitialState(), 'ETAT_ACTUEL')
    }));
});
