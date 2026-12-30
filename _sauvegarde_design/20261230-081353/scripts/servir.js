// Sert l'application compilée pendant les parties (npm run partie), compressée.
const express = require('express');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const DOSSIER = path.join(__dirname, '..', 'dist', 'jdr', 'browser');
const PORT = Number(process.env.JDR_PORT) || 4200;
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

if (!fs.existsSync(path.join(DOSSIER, 'index.html'))) {
    console.error('Application non compilée : lancez « npm run partie » depuis la racine du projet.');
    process.exit(1);
}

const app = express();
const compresses = new Map();

// Le code et les styles sont compressés une fois, puis gardés en mémoire.
app.use((req, res, next) => {
    const type = TYPES[path.extname(req.path)];
    if (!type || !/\bgzip\b/.test(req.headers['accept-encoding'] || '')) return next();
    const fichier = path.join(DOSSIER, path.normalize(req.path));
    if (!fichier.startsWith(DOSSIER + path.sep) || !fs.existsSync(fichier)) return next();
    if (!compresses.has(fichier)) compresses.set(fichier, zlib.gzipSync(fs.readFileSync(fichier)));
    res.set({ 'Content-Type': `${type}; charset=utf-8`, 'Content-Encoding': 'gzip', 'Vary': 'Accept-Encoding', 'Cache-Control': 'no-cache' });
    res.send(compresses.get(fichier));
});

app.use(express.static(DOSSIER));

// Application monopage : toute autre adresse (/carte, /admin…) renvoie la page principale.
app.use((req, res) => res.sendFile(path.join(DOSSIER, 'index.html')));

app.listen(PORT, '0.0.0.0', () => console.log(`Application prête : http://localhost:${PORT}`))
    .on('error', (e) => { console.error(`Impossible d'ouvrir le port ${PORT} :`, e.message); process.exit(1); });
