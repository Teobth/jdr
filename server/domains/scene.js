/**
 * Ce qui se joue autour d'un lieu et touche plusieurs stores : l'afficher, le fouiller, y faire venir
 * quelqu'un, révéler un indice.
 */

const { broadcast } = require('../core/persistence');

const RATES = new Set(['echec', 'maladresse']);

/** Les personnes présentes dans le lieu affiché deviennent « rencontrées » : les joueurs les voient. */
function rencontrer(stores, noms) {
    for (const nom of noms || []) {
        const p = stores.personnages.getParNom(nom);
        if (!p || p.rencontre) continue;
        stores.personnages.toggleRencontre(nom);
        stores.journal.ajouter({ type: 'rencontre', visibilite: 'tous', texte: `Rencontre : ${nom}` });
    }
}

/** Affiche un lieu aux joueurs, avec son ambiance. */
function afficher(stores, lieuId) {
    stores.lieu.updateDisplayId(lieuId);
    const a = stores.lieu.parId(lieuId);
    if (!a) return;
    stores.journal.ajouter({ type: 'lieu', texte: `Lieu : ${a.nom}` });
    rencontrer(stores, a.presents);
    // jouerSon bascule : on ne l'appelle pas si ce son joue déjà.
    if (a.sonId && stores.sons.getSonActifId() !== a.sonId) stores.sons.jouerSon(a.sonId);
}

function presence(stores, lieuId, nom, present) {
    if (present && !stores.personnages.getParNom(nom)) return;
    if (!stores.lieu.definirPresence(lieuId, nom, present)) return;
    if (present && Number(lieuId) === Number(stores.lieu.getCurrentDisplayId())) rencontrer(stores, [nom]);
}

/** Révèle un indice à tout le groupe ; son document éventuel rejoint l'enquête. */
function reveler(stores, lieuId, indiceId, revele, par = null) {
    const indice = stores.lieu.reveler(lieuId, indiceId, revele, par);
    if (!indice) return;
    const lieu = stores.lieu.parId(lieuId);
    stores.journal.ajouter({ type: 'secret', visibilite: 'tous', texte: `${par ? `${par} découvre` : 'Découverte'} — ${lieu.nom} : ${indice.titre}` });
    const doc = stores.documents.getAll().find(d => d.id === indice.documentId);
    if (doc && !doc.accessible) stores.documents.toggleAcces(doc.titre);
}

/**
 * Applique le dernier jet d'un joueur s'il s'agit d'une fouille réussie (au premier essai, avec de la
 * Chance ou en redoublant).
 * @returns {{ok: boolean, message: string}|null} null si ce jet n'est pas une fouille
 */
function conclure(stores, nom) {
    const jet = stores.journal.getAll().filter(e => e.jet?.perso === nom).pop()?.jet;
    if (!jet?.fouille) return null;
    if (RATES.has(jet.niveau)) return { ok: false, message: 'Tu ne trouves rien.' };
    const { lieuId, competence } = jet.fouille;
    const aTrouver = (stores.lieu.parId(lieuId)?.indices || []).filter(i => i.competence === competence && !i.trouve);
    if (!aTrouver.length) return { ok: true, message: 'Tu ne trouves rien de plus.' };
    for (const i of aTrouver) reveler(stores, lieuId, i.id, true, nom);
    return { ok: true, message: `Tu as trouvé : ${aTrouver.map(i => i.titre).join(', ')}.` };
}

/** Un joueur fouille le lieu affiché avec une des compétences proposées. */
function fouiller(stores, session, lieuId, competence) {
    const a = stores.lieu.parId(lieuId);
    if (!a || Number(lieuId) !== Number(stores.lieu.getCurrentDisplayId())) return { ok: false, message: 'Vous n\'êtes plus dans ce lieu.' };
    if (!a.indices?.some(i => i.competence === competence)) return { ok: false, message: 'Impossible de fouiller ainsi.' };
    const nom = session.nomPersonnage;
    if (stores.lieu.aDejaEssaye(a.id, nom, competence)) return { ok: false, message: `Tu as déjà essayé « ${competence} » ici.` };
    const jet = stores.des.lancer(session, { jet: competence }, { fouille: { lieuId: a.id, competence } });
    if (!jet.ok) return jet;
    stores.lieu.noterEssai(a.id, nom, competence);
    return conclure(stores, nom);
}

/**
 * Le MJ montre un document ou un portrait en grand à tous les joueurs ; il devient du même coup
 * consultable dans l'enquête.
 * @returns {{ok: boolean, message: string}}
 */
function montrer(stores, genre, id) {
    let contenu;
    if (genre === 'document') {
        const doc = stores.documents.getAll().find(d => d.id === id);
        if (!doc) return { ok: false, message: 'Document introuvable.' };
        if (!doc.accessible) stores.documents.toggleAcces(doc.titre);
        contenu = { titre: doc.titre, texte: doc.contenu || '', imageUrl: doc.imageUrl || '' };
    } else {
        const p = stores.personnages.getParNom(id);
        if (!p) return { ok: false, message: 'Personnage introuvable.' };
        rencontrer(stores, [p.nom]);
        contenu = { titre: p.nom, texte: '', imageUrl: p.portraitUrl || '' };
    }
    broadcast(stores.documents.wss, 'MONTRER', contenu);
    return { ok: true, message: `« ${contenu.titre} » affiché chez les joueurs.` };
}

module.exports = { afficher, presence, reveler, fouiller, conclure, montrer };
