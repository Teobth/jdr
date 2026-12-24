const fs = require('fs');
const path = require('path');
const { loadData, saveData } = require('./persistence');
const { sauvegarder, aUneCopieAJour } = require('./sauvegardes');

/**
 * « État de départ » d'une histoire : la copie de ses données telle que le MJ veut la retrouver avant de
 * (re)jouer. Rangée dans <base>/_etats_depart/<histoire>/.
 *
 * joueurs.json (comptes et code MJ) n'en fait pas partie : revenir au départ ne change pas qui peut se connecter.
 * Les images et les sons non plus : seuls les .json changent en cours de partie.
 */

const COMPTES = 'joueurs.json';
const FICHIER_DATE = 'date.txt';

const dossierDepart = (base, nom) => path.join(base, '_etats_depart', nom);
const donnees = (dossier) => fs.readdirSync(dossier).filter(f => f.endsWith('.json') && f !== COMPTES);

/** Date (ISO) de l'état de départ, ou null s'il n'y en a pas. */
function dateDepart(base, nom) {
    try {
        return fs.readFileSync(path.join(dossierDepart(base, nom), FICHIER_DATE), 'utf-8').trim() || null;
    } catch {
        return null;
    }
}

/** Remplace l'état de départ par les données actuelles de l'histoire. Lève une erreur en cas d'échec. */
function figer(base, nom) {
    const source = path.join(base, nom);
    const cible = dossierDepart(base, nom);
    const temporaire = `${cible}.tmp`;
    const ancien = `${cible}.ancien`;
    fs.rmSync(temporaire, { recursive: true, force: true });
    fs.mkdirSync(temporaire, { recursive: true });
    for (const f of donnees(source)) fs.copyFileSync(path.join(source, f), path.join(temporaire, f));
    fs.writeFileSync(path.join(temporaire, FICHIER_DATE), new Date().toISOString());
    // L'ancien départ n'est effacé qu'une fois le nouveau en place.
    fs.rmSync(ancien, { recursive: true, force: true });
    if (fs.existsSync(cible)) fs.renameSync(cible, ancien);
    fs.renameSync(temporaire, cible);
    fs.rmSync(ancien, { recursive: true, force: true });
}

/**
 * Remet les données de l'histoire dans leur état de départ, après une sauvegarde datée de l'état actuel.
 * Les personnages-joueurs créés après le départ sont conservés (sinon leur joueur n'aurait plus de fiche).
 * Lève une erreur en cas d'échec.
 */
function revenir(base, nom) {
    const source = path.join(base, nom);
    const depart = dossierDepart(base, nom);
    if (!dateDepart(base, nom)) throw new Error('aucun état de départ enregistré.');

    sauvegarder(base, nom);
    if (!aUneCopieAJour(base, nom)) throw new Error('impossible de sauvegarder l\'état actuel, rien n\'a été modifié.');

    const joueurs = new Set(loadData(path.join(source, COMPTES), []).map(j => j.nomPersonnage).filter(Boolean));
    const actuels = loadData(path.join(source, 'personnages.json'), []);

    const fichiers = donnees(depart);
    for (const f of fichiers) {
        const temporaire = path.join(source, `${f}.tmp-depart`);
        fs.copyFileSync(path.join(depart, f), temporaire);
        fs.renameSync(temporaire, path.join(source, f));
    }
    // Ce qui est apparu pendant la partie (premier lien, premier pion...) disparaît.
    for (const f of donnees(source)) {
        if (!fichiers.includes(f)) fs.rmSync(path.join(source, f));
    }

    const personnages = loadData(path.join(source, 'personnages.json'), []);
    const presents = new Set(personnages.map(p => p.nom));
    const nouveaux = actuels.filter(p => joueurs.has(p.nom) && !presents.has(p.nom));
    if (nouveaux.length) saveData(path.join(source, 'personnages.json'), [...personnages, ...nouveaux]);
}

module.exports = { figer, revenir, dateDepart, dossierDepart };
