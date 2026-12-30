// Sert l'application compilée pendant les parties (npm run partie), compressée.
const express = require('express');
const fs = require('fs');
const os = require('os');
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

/** Les adresses à donner aux joueurs, sans les réseaux internes de Docker ou des machines virtuelles. */
function adresses() {
    const liste = [];
    for (const [nom, cartes] of Object.entries(os.networkInterfaces())) {
        if (/^(docker|br-|veth|virbr|vmnet|vboxnet)/.test(nom)) continue;
        for (const carte of cartes) {
            if (carte.family !== 'IPv4' || carte.internal) continue;
            // Tailscale attribue des adresses de 100.64.x.x à 100.127.x.x.
            const [a, b] = carte.address.split('.').map(Number);
            const lieu = a === 100 && b >= 64 && b <= 127 ? 'à distance, avec Tailscale' : 'même réseau (Wi-Fi ou câble)';
            liste.push(`  http://${carte.address}:${PORT}   ${lieu}`);
        }
    }
    return liste;
}

function annoncer() {
    console.log(`Application prête : http://localhost:${PORT}`);
    const liste = adresses();
    console.log(liste.length ? `Adresses à partager avec les joueurs :\n${liste.join('\n')}` : 'Aucun réseau détecté : seul ce PC peut se connecter.');
}

app.listen(PORT, '0.0.0.0', annoncer)
    .on('error', (e) => { console.error(`Impossible d'ouvrir le port ${PORT} :`, e.message); process.exit(1); });
