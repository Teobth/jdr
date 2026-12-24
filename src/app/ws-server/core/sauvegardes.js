const fs = require('fs');
const path = require('path');

/** Nombre de copies gardées par histoire. */
const COPIES_GARDEES = 30;

const lire = (dossier) => fs.readdirSync(dossier)
    .filter(f => f.endsWith('.json'))
    .sort()
    .map(f => [f, fs.readFileSync(path.join(dossier, f))]);

const identiques = (a, b) => a.length === b.length && a.every(([f, contenu], i) => b[i][0] === f && b[i][1].equals(contenu));

/**
 * Copie datée des fichiers de données d'une histoire (les .json, pas les images ni les sons) dans
 * <base>/_sauvegardes/<histoire>/<date>. Rien n'est copié si rien n'a changé depuis la dernière copie :
 * des redémarrages à répétition ne chassent donc pas les anciennes sauvegardes.
 * @returns {string|null} le dossier créé, ou null (rien à copier, ou échec signalé dans la console)
 */
function sauvegarder(base, nomHistoire, maintenant = new Date()) {
    try {
        const source = path.join(base, nomHistoire);
        if (!nomHistoire || !fs.existsSync(source)) return null;
        const fichiers = lire(source);
        if (fichiers.length === 0) return null;

        const racine = path.join(base, '_sauvegardes', nomHistoire);
        fs.mkdirSync(racine, { recursive: true });
        const copies = fs.readdirSync(racine).sort();
        const derniere = copies[copies.length - 1];
        if (derniere && identiques(fichiers, lire(path.join(racine, derniere)))) return null;

        const date = maintenant.toLocaleString('sv-SE').replace(' ', '_').replace(/:/g, '-');
        let cible = path.join(racine, date);
        for (let i = 2; fs.existsSync(cible); i++) cible = path.join(racine, `${date}_${i}`);
        fs.mkdirSync(cible);
        for (const [nom, contenu] of fichiers) fs.writeFileSync(path.join(cible, nom), contenu);

        for (const vieille of fs.readdirSync(racine).sort().slice(0, -COPIES_GARDEES)) {
            fs.rmSync(path.join(racine, vieille), { recursive: true, force: true });
        }
        return cible;
    } catch (erreur) {
        console.error('[ERREUR] Sauvegarde automatique impossible :', erreur.message);
        return null;
    }
}

/** La dernière copie datée correspond-elle exactement aux données actuelles ? */
function aUneCopieAJour(base, nomHistoire) {
    try {
        const racine = path.join(base, '_sauvegardes', nomHistoire);
        const derniere = fs.readdirSync(racine).sort().pop();
        return !!derniere && identiques(lire(path.join(base, nomHistoire)), lire(path.join(racine, derniere)));
    } catch {
        return false;
    }
}

module.exports = { sauvegarder, aUneCopieAJour, COPIES_GARDEES };
