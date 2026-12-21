const WebSocket = require('ws');
const express = require('express');
const path = require('path');

const config = require('./core/config');
const { broadcast } = require('./core/persistence');
const { handleMessage } = require('./core/commandRouter');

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

// --- SERVEUR HTTP D'IMAGES ---
// Il suit l'histoire en cours : au changement d'histoire, on le relance sur le nouveau dossier et le nouveau port.

let serveurImages = null;

function demarrerServeurImages() {
    if (serveurImages) {
        serveurImages.close();
        if (serveurImages.closeAllConnections) serveurImages.closeAllConnections();
    }
    const app = express();
    app.use('/images', express.static(config.RACINE_DONNEES));
    app.use('/sons', express.static(path.join(config.RACINE_DONNEES, 'sons')));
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

// Une store par domaine métier, toutes branchées sur le même wss pour la diffusion.
function creerStores() {
    return {
        scenario: new ScenarioStore(wss),
        personnages: new PersonnagesStore(wss),
        documents: new DocumentsStore(wss),
        actes: new ActesStore(wss),
        auth: new AuthStore(),
        lieu: new LieuStore(wss),
        cartes: new CartesStore(wss),
        liens: new LiensStore(wss),
        positions: new PositionsStore(wss),
        liensJoueurs: new LiensJoueursStore(wss),
        positionsJoueurs: new PositionsJoueursStore(wss),
        sons: new SonsStore(wss),
    };
}

const stores = creerStores();

/** Histoire en cours + liste des histoires, pour le sélecteur de l'écran admin. */
function infosHistoire() {
    return { id: config.histoire, nom: config.dossier, histoires: config.listerHistoires() };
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

        if (!config.choisirHistoire(id)) {
            console.warn(`Changement d'histoire refusé : id ${id} inconnu ou dossier introuvable.`);
            return;
        }
        console.log(`Histoire choisie : ${config.dossier}`);

        Object.assign(stores, creerStores());
        demarrerServeurImages();

        // Les clients rechargent tout (INITIAL_STATE) ; HISTOIRE_CHANGEE sert à déconnecter les joueurs
        // dont le personnage n'existe plus dans la nouvelle histoire.
        broadcast(wss, 'INITIAL_STATE', getInitialState());
        broadcast(wss, 'HISTOIRE_CHANGEE', infosHistoire());
    },
    infos: infosHistoire
};

/** Construit le payload INITIAL_STATE envoyé à chaque nouveau client. */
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
        // Personnages sélectionnables sur l'écran de connexion (noms uniquement, jamais les codes).
        nomsJoueurs: stores.auth.getNomsJoueurs(),
        histoire: infosHistoire(),
    };
}

wss.on('connection', (ws) => {
    console.log('Nouveau client connecté.');

    ws.send(JSON.stringify({
        type: 'INITIAL_STATE',
        payload: getInitialState()
    }));

    ws.on('message', (rawMessage) => handleMessage(rawMessage, stores, ws));

    ws.on('close', () => {
        console.log('Un client est déconnecté.');
    });
});