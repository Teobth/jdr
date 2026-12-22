const fs = require('fs');
const WebSocket = require('ws');

/**
 * Tente de charger des données JSON depuis un fichier.
 *
 * - Fichier absent : on renvoie la valeur par défaut, sans bruit.
 * - Fichier présent mais illisible (JSON invalide) : on en garde une copie « .corrompu-<date> »
 *   AVANT de renvoyer la valeur par défaut, pour que la prochaine sauvegarde n'écrase pas
 *   définitivement les données du MJ.
 *
 * @param {string} filePath - Le chemin du fichier.
 * @param {*} defaultData - La valeur par défaut si le chargement échoue.
 * @returns {*} Les données chargées ou les données par défaut.
 */
function loadData(filePath, defaultData) {
    let raw;
    try {
        raw = fs.readFileSync(filePath, 'utf-8');
    } catch (error) {
        if (error.code !== 'ENOENT') console.warn(`[WARN] Erreur lecture ${filePath}`, error.message);
        return defaultData;
    }

    try {
        return JSON.parse(raw);
    } catch (error) {
        const copie = `${filePath}.corrompu-${Date.now()}`;
        try {
            fs.writeFileSync(copie, raw);
            console.error(`[ERREUR] ${filePath} contient un JSON invalide (${error.message}). Copie conservée : ${copie}`);
        } catch (e) {
            console.error(`[ERREUR] ${filePath} illisible et copie impossible :`, e.message);
        }
        return defaultData;
    }
}

/**
 * Sauvegarde des données JSON sur le disque, de façon atomique : on écrit dans un fichier
 * temporaire puis on le renomme. Un plantage en plein milieu ne laisse jamais un fichier tronqué.
 * @param {string} filePath - Le chemin du fichier.
 * @param {*} data - Les données à sauvegarder.
 * @returns {boolean} true si la sauvegarde a réussi.
 */
function saveData(filePath, data) {
    const temporaire = `${filePath}.tmp-${process.pid}`;
    try {
        fs.writeFileSync(temporaire, JSON.stringify(data, null, 2));
        fs.renameSync(temporaire, filePath);
        return true;
    } catch (error) {
        console.error(`Erreur lors de la sauvegarde du fichier ${filePath}:`, error);
        try { fs.unlinkSync(temporaire); } catch { /* rien à nettoyer */ }
        return false;
    }
}

// --- DIFFUSION ---

/**
 * Filtre appliqué à CHAQUE envoi, client par client : (session, type, payload) => payload à envoyer,
 * ou undefined pour ne rien envoyer à ce client. Installé par server.js (voir core/vues.js).
 * Les stores continuent d'appeler broadcast(...) comme avant : c'est ici que se décide ce que
 * chaque joueur a le droit de voir.
 */
let transformateur = null;

function definirTransformateur(fn) {
    transformateur = fn;
}

/** Envoie un message à UN client, après filtrage par son rôle. */
function envoyerA(client, type, payload) {
    if (client.readyState !== WebSocket.OPEN) return;
    let vue = payload;
    if (transformateur) {
        vue = transformateur(client.session || null, type, payload);
        if (vue === undefined) return;
    }
    client.send(JSON.stringify({ type, payload: vue }));
}

/**
 * Diffuse un message à tous les clients WebSocket connectés (chacun reçoit sa propre vue).
 * @param {WebSocket.Server} wss - Le serveur WebSocket.
 * @param {string} type - Le type de message (ex: 'UPDATE_SCENARIO').
 * @param {*} payload - Les données à envoyer.
 */
function broadcast(wss, type, payload) {
    wss.clients.forEach(client => envoyerA(client, type, payload));
}

/**
 * Combine sauvegarde sur disque + diffusion, le pattern utilisé par
 * (presque) toutes les commandes qui modifient une donnée persistée.
 * @param {WebSocket.Server} wss
 * @param {string} filePath - Chemin du fichier à mettre à jour.
 * @param {string} updateType - Type de message à diffuser (ex: 'UPDATE_SCENARIO').
 * @param {*} data - Données à sauvegarder et diffuser.
 */
function saveAndBroadcast(wss, filePath, updateType, data) {
    const succes = saveData(filePath, data);
    if (succes) {
        console.log(`Données sauvegardées et diffusées: ${filePath} (${updateType})`);
        broadcast(wss, updateType, data);
    }
}

module.exports = {
    loadData,
    saveData,
    broadcast,
    envoyerA,
    definirTransformateur,
    saveAndBroadcast
};
