/**
 * La folie après un jet de Santé mentale (L'Appel de Cthulhu, 7e édition).
 *  - jet raté : réaction involontaire immédiate ;
 *  - 5 points ou plus d'un coup : jet d'INT ; réussi, l'investigateur comprend et sombre (folie temporaire) ;
 *  - un cinquième de sa SAN perdu dans la journée : folie persistante ;
 *  - déjà fou : toute nouvelle perte déclenche une crise ;
 *  - SAN à 0 : folie définitive.
 * Fonction pure : elle ne modifie rien, elle dit ce qui doit changer sur la fiche.
 */

const REACTIONS = [
    'pousse un cri', 'sursaute et lâche ce qu\'il tient', 'reste figé un instant',
    'recule précipitamment', 'ne peut détacher son regard', 'agit avant de réfléchir'
];

const CRISES = [
    { titre: 'Amnésie', effet: 'Ne se souvient plus de ce qui vient de se passer.' },
    { titre: 'Trouble physique', effet: 'Cécité, surdité ou paralysie sans cause médicale.' },
    { titre: 'Accès de violence', effet: 'Frappe et détruit autour de lui, sans distinguer amis et ennemis.' },
    { titre: 'Paranoïa', effet: 'Tout le monde complote contre lui.' },
    { titre: 'Confusion', effet: 'Prend quelqu\'un pour une personne qui compte pour lui.' },
    { titre: 'Évanouissement', effet: 'Perd connaissance.' },
    { titre: 'Fuite panique', effet: 'S\'enfuit par tous les moyens.' },
    { titre: 'Hystérie', effet: 'Rires, pleurs ou hurlements incontrôlables.' },
    { titre: 'Phobie', effet: 'Une peur irraisonnée s\'installe (au choix du MJ).' },
    { titre: 'Manie', effet: 'Une obsession s\'installe (au choix du MJ).' }
];

/**
 * @param {object} fiche - la fiche APRÈS la perte
 * @param {{perte: number, avant: number, apres: number, reussi: boolean}} jet
 * @param {{de: (faces: number) => number, jetInt: () => number, jour: string}} outils
 * @returns {{texte: string, changements: object}}
 */
function evaluerFolie(fiche, { perte, avant, apres, reussi }, { de, jetInt, jour }) {
    const morceaux = [];
    const changements = {};
    if (!reussi) morceaux.push(`réaction involontaire : ${REACTIONS[de(REACTIONS.length) - 1]}`);
    if (perte <= 0) return { texte: morceaux.join(' · '), changements };

    // Cumul du jour : on compare à la SAN qu'avait l'investigateur avant sa première perte.
    const suivi = fiche.sanJour?.jour === jour ? { ...fiche.sanJour } : { jour, depart: avant, perte: 0 };
    suivi.perte += avant - apres;
    changements.sanJour = suivi;

    const dejaFou = !!(fiche.folieTemporaire || fiche.foliePersistante);
    let crise = dejaFou;
    let heures = fiche.folie?.heures ?? null;

    if (apres === 0) {
        changements.foliePersistante = true;
        morceaux.push('SAN à 0 : folie définitive');
        crise = true;
    } else {
        if (!dejaFou && perte >= 5) {
            const intelligence = fiche.caracteristiques?.INT;
            if (!Number.isFinite(intelligence)) {
                morceaux.push('5 points ou plus : faire un jet d\'INT (absente de la fiche)');
            } else {
                const valeur = jetInt();
                if (valeur <= intelligence) {
                    changements.folieTemporaire = true;
                    heures = de(10);
                    crise = true;
                    morceaux.push(`jet d'INT ${valeur}/${intelligence} réussi : FOLIE TEMPORAIRE (${heures} h)`);
                } else {
                    morceaux.push(`jet d'INT ${valeur}/${intelligence} raté : l'esprit refoule l'horreur`);
                }
            }
        }
        const seuil = Math.max(1, Math.floor(suivi.depart / 5));
        if (!fiche.foliePersistante && suivi.perte >= seuil) {
            changements.foliePersistante = true;
            crise = true;
            morceaux.push(`${suivi.perte} SAN perdus dans la journée (seuil ${seuil}) : FOLIE PERSISTANTE`);
        }
    }

    if (crise) {
        const { titre, effet } = CRISES[de(CRISES.length) - 1];
        const rounds = de(10);
        changements.folie = { titre, effet, rounds, heures };
        morceaux.push(`crise de folie (${rounds} round${rounds > 1 ? 's' : ''}) : ${titre} — ${effet}`);
    }
    return { texte: morceaux.join(' · '), changements };
}

module.exports = { evaluerFolie, CRISES, REACTIONS };
