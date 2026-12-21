const fs = require('fs');
const path = require('path');

// --- HISTOIRES DISPONIBLES ---
// L'histoire en cours se choisit désormais depuis l'écran admin (liste déroulante du tableau de bord MJ).
// Ici, on ne fait que DÉCLARER les histoires : id -> nom du dossier. Pour en ajouter une, ajoutez une ligne.
// L'id sert aussi de port d'images (3000 + id), qui est écrit dans les chemins d'images des JSON.
const DOSSIERS_HISTOIRE = {
    1: 'Par cinq mètres de fond',
    2: 'Les maudits',
    3: "Le rejeton d'Azathoth",
    4: "Dead Light",
    5: "Saturnin Chalice",
    6: "Ladybug, ladybug, fly away home"
};

// Histoire utilisée au tout premier lancement (tant que le MJ n'en a pas choisi une).
const HISTOIRE_PAR_DEFAUT = 1;

const BASE_DONNEES = '/home/teo/Documents/JDR/Scénar.json/';

// Le choix du MJ est mémorisé ici, pour survivre à un redémarrage du serveur.
const FICHIER_CHOIX = path.join(BASE_DONNEES, 'histoire-courante.json');

const WS_PORT = 3000;

/** Lit l'histoire mémorisée ; retombe sur la valeur par défaut si absente ou invalide. */
function lireChoix() {
    try {
        const id = Number(JSON.parse(fs.readFileSync(FICHIER_CHOIX, 'utf-8')).histoire);
        if (DOSSIERS_HISTOIRE[id]) return id;
    } catch { /* pas encore de choix mémorisé */ }
    return HISTOIRE_PAR_DEFAUT;
}

/**
 * Objet FILES partagé : les stores le lisent à chaque lecture/écriture (FILES.SCENARIO, etc.).
 * On le MODIFIE sur place quand l'histoire change, au lieu d'en créer un nouveau.
 */
const FILES = {};

const config = {
    FILES,
    WS_PORT,
    DOSSIERS_HISTOIRE,
    histoire: HISTOIRE_PAR_DEFAUT,
    dossier: '',
    RACINE_DONNEES: '',
    IMAGES_PORT: 0
};

function appliquer(id) {
    config.histoire = id;
    config.dossier = DOSSIERS_HISTOIRE[id];
    config.RACINE_DONNEES = path.join(BASE_DONNEES, config.dossier);
    config.IMAGES_PORT = 3000 + id;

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
        SONS: path.join(r, 'sons.json')
    });
}

/** Liste des histoires pour l'écran admin (existe = le dossier est bien présent sur le disque). */
function listerHistoires() {
    return Object.entries(DOSSIERS_HISTOIRE).map(([id, nom]) => ({
        id: Number(id),
        nom,
        existe: fs.existsSync(path.join(BASE_DONNEES, nom))
    }));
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
module.exports = Object.assign(config, { listerHistoires, choisirHistoire });