const fs = require('fs');
const path = require('path');
const { loadData, saveData } = require('./persistence');
const { dateDepart } = require('./etatDepart');

// --- RÉGLAGES DU SERVEUR ---
// Surchargeables par variables d'environnement, pour ne plus dépendre d'un chemin « en dur » :
//   JDR_DONNEES : dossier qui contient les dossiers d'histoires (un dossier par histoire)
//   JDR_WS_PORT : port du serveur WebSocket
const BASE_DONNEES = process.env.JDR_DONNEES || '/home/teo/Documents/JDR/Scénar.json/';
const WS_PORT = Number(process.env.JDR_WS_PORT) || 3000;

// Les images d'une histoire sont servies sur le port 3000 + id (ce port est écrit dans les chemins
// d'images des JSON : cette base ne doit donc pas changer, même si WS_PORT change).
const BASE_PORT_IMAGES = 3000;

// --- HISTOIRES DISPONIBLES ---
// Le registre vit dans <BASE_DONNEES>/histoires.json et se modifie depuis l'écran admin
// (créer, dupliquer, renommer, supprimer). Au tout premier lancement, il est amorcé avec la liste
// historique ci-dessous.
const HISTOIRES_INITIALES = {
    1: 'Par cinq mètres de fond',
    2: 'Les maudits',
    3: "Le rejeton d'Azathoth",
    4: 'Dead Light',
    5: 'Saturnin Chalice',
    6: 'Ladybug, ladybug, fly away home'
};

const FICHIER_REGISTRE = path.join(BASE_DONNEES, 'histoires.json');
// Le choix du MJ est mémorisé ici, pour survivre à un redémarrage du serveur.
const FICHIER_CHOIX = path.join(BASE_DONNEES, 'histoire-courante.json');
// Les sessions (jetons de connexion) survivent aussi à un redémarrage.
const FICHIER_SESSIONS = path.join(BASE_DONNEES, 'sessions.json');
// Les dossiers « supprimés » sont déplacés ici (jamais effacés).
const DOSSIER_CORBEILLE = path.join(BASE_DONNEES, '_corbeille');

/** id -> nom du dossier. Objet modifié sur place pour que tout le monde voie les changements. */
const DOSSIERS_HISTOIRE = {};

function chargerRegistre() {
    for (const k of Object.keys(DOSSIERS_HISTOIRE)) delete DOSSIERS_HISTOIRE[k];

    const registre = loadData(FICHIER_REGISTRE, null);
    if (registre && Array.isArray(registre.histoires)) {
        for (const h of registre.histoires) {
            if (h && Number.isInteger(h.id) && h.id > 0 && typeof h.nom === 'string') DOSSIERS_HISTOIRE[h.id] = h.nom;
        }
        return;
    }
    Object.assign(DOSSIERS_HISTOIRE, HISTOIRES_INITIALES);
    enregistrerRegistre();
}

function enregistrerRegistre() {
    if (!fs.existsSync(BASE_DONNEES)) return false;
    const histoires = Object.entries(DOSSIERS_HISTOIRE)
        .map(([id, nom]) => ({ id: Number(id), nom }))
        .sort((a, b) => a.id - b.id);
    return saveData(FICHIER_REGISTRE, { histoires });
}

chargerRegistre();

/** Histoire utilisée au tout premier lancement (tant que le MJ n'en a pas choisi une). */
function histoireParDefaut() {
    if (DOSSIERS_HISTOIRE[1]) return 1;
    const ids = Object.keys(DOSSIERS_HISTOIRE).map(Number).sort((a, b) => a - b);
    return ids.length > 0 ? ids[0] : 1;
}

/** Lit l'histoire mémorisée ; retombe sur la valeur par défaut si absente ou invalide. */
function lireChoix() {
    try {
        const id = Number(JSON.parse(fs.readFileSync(FICHIER_CHOIX, 'utf-8')).histoire);
        if (DOSSIERS_HISTOIRE[id]) return id;
    } catch { /* pas encore de choix mémorisé */ }
    return histoireParDefaut();
}

/**
 * Objet FILES partagé : les stores le lisent à chaque lecture/écriture (FILES.SCENARIO, etc.).
 * On le MODIFIE sur place quand l'histoire change, au lieu d'en créer un nouveau.
 */
const FILES = {};

const config = {
    FILES,
    WS_PORT,
    BASE_DONNEES,
    FICHIER_SESSIONS,
    DOSSIER_CORBEILLE,
    DOSSIERS_HISTOIRE,
    histoire: histoireParDefaut(),
    dossier: '',
    RACINE_DONNEES: '',
    IMAGES_PORT: 0
};

function appliquer(id) {
    config.histoire = id;
    config.dossier = DOSSIERS_HISTOIRE[id] || '';
    config.RACINE_DONNEES = path.join(BASE_DONNEES, config.dossier);
    config.IMAGES_PORT = BASE_PORT_IMAGES + id;

    const r = config.RACINE_DONNEES;
    Object.assign(FILES, {
        PERSONNAGES: path.join(r, 'personnages.json'),
        DOCUMENTS: path.join(r, 'documents.json'),
        SCENARIO: path.join(r, 'scenario.json'),
        AFFICHE: path.join(r, 'affiche.json'),
        JOUEURS: path.join(r, 'joueurs.json'),
        CARTES: path.join(r, 'cartes.json'),
        ACTES: path.join(r, 'actes.json'),
        LIENS: path.join(r, 'liens.json'),
        POSITIONS: path.join(r, 'positions.json'),
        LIENS_JOUEURS: path.join(r, 'liensJoueurs.json'),
        POSITIONS_JOUEURS: path.join(r, 'positionsJoueurs.json'),
        SONS: path.join(r, 'sons.json'),
        JOURNAL: path.join(r, 'journal.json'),
        NOTES_PRIVEES: path.join(r, 'notesPrivees.json'),
        LIEU_ACTUEL: path.join(r, 'lieuActuel.json'),
        ATMOSPHERE: path.join(r, 'atmosphere.json')
    });
}

/** Liste des histoires pour l'écran admin (existe = le dossier est bien présent sur le disque). */
function listerHistoires() {
    return Object.entries(DOSSIERS_HISTOIRE)
        .map(([id, nom]) => ({
            id: Number(id),
            nom,
            existe: fs.existsSync(path.join(BASE_DONNEES, nom)),
            depart: dateDepart(BASE_DONNEES, nom)
        }))
        .sort((a, b) => a.id - b.id);
}

/** Change l'histoire en cours et la mémorise. Renvoie false si l'id est inconnu ou le dossier absent. */
function choisirHistoire(id) {
    id = Number(id);
    if (!DOSSIERS_HISTOIRE[id]) return false;
    if (!fs.existsSync(path.join(BASE_DONNEES, DOSSIERS_HISTOIRE[id]))) return false;
    appliquer(id);
    try {
        fs.writeFileSync(FICHIER_CHOIX, JSON.stringify({ histoire: id }, null, 2));
    } catch (e) {
        console.error('Impossible de mémoriser le choix de l\'histoire :', e.message);
    }
    return true;
}

appliquer(lireChoix());

// À lire via `config.xxx` (valeurs modifiées à chaud) ; FILES, lui, peut se destructurer sans risque.
module.exports = Object.assign(config, {
    listerHistoires,
    choisirHistoire,
    enregistrerRegistre,
    chargerRegistre
});
