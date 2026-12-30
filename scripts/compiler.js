// Compile l'application seulement si quelque chose a changé depuis la dernière compilation.
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const RACINE = path.join(__dirname, '..');
const RESULTAT = path.join(RACINE, 'dist', 'jdr', 'browser', 'index.html');
const SOURCES = ['src', 'public', 'angular.json', 'package.json', 'tsconfig.json', 'tsconfig.app.json'];

/** Date de la dernière modification d'un fichier ou d'un dossier entier. */
function modifieLe(chemin) {
    if (!fs.existsSync(chemin)) return 0;
    const infos = fs.statSync(chemin);
    if (!infos.isDirectory()) return infos.mtimeMs;
    return fs.readdirSync(chemin)
        .filter(nom => nom !== 'node_modules')
        .reduce((date, nom) => Math.max(date, modifieLe(path.join(chemin, nom))), infos.mtimeMs);
}

const compileLe = modifieLe(RESULTAT);
if (compileLe && SOURCES.every(source => modifieLe(path.join(RACINE, source)) <= compileLe)) {
    console.log('Application déjà à jour : pas de nouvelle compilation.');
} else {
    try {
        execSync('ng build', { cwd: RACINE, stdio: 'inherit' });
    } catch {
        process.exit(1);
    }
}
