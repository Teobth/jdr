/**
 * Le serveur d'images partage le dossier de l'histoire : seuls les images et les sons doivent en sortir.
 * Les fichiers de données (codes, secrets, documents…) ne sont jamais servis.
 */
const path = require('path');
const express = require('express');

const EXTENSIONS = new Set([
    '.png', '.jpg', '.jpeg', '.jfif', '.gif', '.webp', '.avif', '.bmp', '.svg', '.ico',
    '.mp3', '.ogg', '.oga', '.opus', '.wav', '.m4a', '.aac', '.flac', '.mp4', '.webm'
]);

function fichiersPublics(racine) {
    const servir = express.static(racine);
    return (req, res, next) => {
        let chemin;
        try { chemin = decodeURIComponent(req.path); } catch { return res.sendStatus(404); }
        if (!EXTENSIONS.has(path.extname(chemin).toLowerCase())) return res.sendStatus(404);
        servir(req, res, next);
    };
}

module.exports = { fichiersPublics };
