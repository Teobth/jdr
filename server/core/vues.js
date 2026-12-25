const brouillard = require('../domains/cartes/brouillard');

/**
 * Qui a le droit de voir quoi.
 *
 * Les stores diffusent leurs données telles quelles (broadcast) ; ce module est branché sur
 * persistence.definirTransformateur et décide, client par client, de ce qui part vraiment.
 * Le MJ voit tout. Un joueur (ou un visiteur pas encore connecté) ne reçoit que :
 *  - les personnages rencontrés, plus les personnages jouables (écran de connexion) : sans fiche,
 *    et avec leurs seuls secrets débloqués (le sien, il le voit en entier) ;
 *  - les documents accessibles ;
 *  - la carte active, au travers du brouillard ;
 *  - les entrées du journal publiques et SES notes privées.
 * Jamais : le scénario, le board du MJ, la liste des histoires, les notes des autres.
 *
 * @param {() => object} getStores - les stores en cours (elles sont recréées à chaque changement d'histoire)
 */
function creerTransformateur(getStores) {
    const estMJ = (session) => !!session && session.role === 'mj';

    function personnagesVisibles(session, liste) {
        const stores = getStores();
        const jouables = new Set(stores.auth.getNomsJoueurs());
        const moi = session?.nomPersonnage || null;

        return liste
            .filter(p => p.rencontre || p.nom === moi || jouables.has(p.nom))
            .map(p => {
                // Son propre personnage, fiche et secrets compris — sauf un PNJ débloqué : ses secrets restent au MJ.
                if (p.nom === moi) return p.jouable ? { ...p, secrets: [] } : p;
                const { fiche, secrets, ...publics } = p;
                return { ...publics, secrets: p.rencontre ? (secrets || []).filter(s => s.debloque) : [] };
            });
    }

    const documentsVisibles = (liste) => liste.filter(d => d.accessible);
    const cartesJoueur = (liste) => liste.filter(c => c.active).map(brouillard.vueJoueur);

    /**
     * Les lieux d'un joueur : celui affiché et ceux déjà visités, avec les seuls indices trouvés.
     * Pour le lieu affiché : les compétences de fouille, SES essais et les personnes présentes.
     */
    function lieuxVisibles(session, liste, courant = getStores().lieu.getCurrentDisplayId()) {
        const moi = session?.nomPersonnage || null;
        return liste
            .filter(a => a.visite || Number(a.id) === Number(courant))
            .map(({ indices = [], essais = [], presents = [], sonId, ...publics }) => {
                const ici = Number(publics.id) === Number(courant);
                return {
                    ...publics,
                    indices: indices.filter(i => i.trouve).map(({ id, titre, texte, documentId, trouve }) => ({ id, titre, texte, documentId, trouve })),
                    competences: ici ? [...new Set(indices.map(i => i.competence))] : [],
                    tentees: ici ? essais.filter(e => e.nom === moi).map(e => e.competence) : [],
                    presents: ici ? presents : []
                };
            });
    }

    function etatInitial(session, etat) {
        if (estMJ(session)) {
            return { ...etat, cartes: etat.cartes.map(brouillard.vueMJ), notesPrivees: {} };
        }
        const moi = session?.nomPersonnage;
        return {
            ...etat,
            personnages: personnagesVisibles(session, etat.personnages),
            affiches: lieuxVisibles(session, etat.affiches, etat.displayId),
            documents: documentsVisibles(etat.documents),
            scenario: [],
            cartes: cartesJoueur(etat.cartes),
            liens: [],
            positions: {},
            histoire: { id: etat.histoire.id, nom: etat.histoire.nom, histoires: [] },
            journal: etat.journal.filter(e => e.visibilite !== 'mj'),
            notesPrivees: moi ? (etat.notesPrivees[moi] || {}) : {}
        };
    }

    /** Types qui ne regardent que le MJ. */
    const MJ_SEULEMENT = new Set(['UPDATE_SCENARIO', 'UPDATE_LIENS', 'UPDATE_POSITIONS', 'UPDATE_HISTOIRES']);

    return function transformer(session, type, payload) {
        if (estMJ(session)) {
            switch (type) {
                case 'UPDATE_NOTES_PRIVEES': return undefined; // privées, même pour le MJ
                case 'UPDATE_CARTES': return payload.map(brouillard.vueMJ);
                case 'UPDATE_CARTE': return brouillard.vueMJ(payload);
                case 'INITIAL_STATE': return etatInitial(session, payload);
                default: return payload;
            }
        }

        if (MJ_SEULEMENT.has(type)) return undefined;
        switch (type) {
            case 'INITIAL_STATE': return etatInitial(session, payload);
            case 'UPDATE_PERSONNAGES': return personnagesVisibles(session, payload);
            case 'UPDATE_DOCUMENTS': return documentsVisibles(payload);
            case 'UPDATE_AFFICHES': return lieuxVisibles(session, payload);
            case 'UPDATE_CARTES': return cartesJoueur(payload);
            case 'UPDATE_CARTE': return payload.active ? brouillard.vueJoueur(payload) : undefined;
            case 'JOURNAL_ENTREE': return payload.visibilite === 'mj' ? undefined : payload;
            case 'UPDATE_NOTES_PRIVEES':
                return session && session.nomPersonnage === payload.nomPersonnage ? { notes: payload.notes } : undefined;
            case 'HISTOIRE_CHANGEE': return { id: payload.id, nom: payload.nom, histoires: [] };
            default: return payload;
        }
    };
}

module.exports = { creerTransformateur };
