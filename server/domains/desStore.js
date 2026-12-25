const crypto = require('crypto');
const { evaluerFolie } = require('./folie');

/**
 * Jets de dés partagés (L'Appel de Cthulhu, 7e édition).
 *
 * Tous les jets sont tirés ICI, côté serveur : un joueur ne peut pas truquer son résultat, et la valeur
 * à battre vient de SA fiche (il ne peut pas non plus se donner 99 % en Discrétion). Chaque jet part
 * dans le journal de séance, donc tout le monde voit le même résultat au même moment.
 */

/** Un dé à `faces` faces : 1..faces, tirage cryptographique. */
const de = (faces) => crypto.randomInt(1, faces + 1);

const entier = (v, min, max, defaut) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : defaut;
};

/** Minuscules sans accents : « Écouter » et « ecouter » désignent la même compétence. */
const normaliser = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/**
 * Retrouve UN élément à partir d'une saisie incomplète, sans casse ni accents.
 * Priorité : nom exact, puis nom (ou mot du nom) qui COMMENCE par la saisie, puis nom qui la CONTIENT.
 * À chaque palier, un seul candidat = trouvé ; plusieurs = ambigu (la liste est renvoyée) ; aucun = on passe au suivant.
 * @template T
 * @param {T[]} elements
 * @param {(e: T) => string} nomDe
 * @param {string} saisie
 * @returns {{trouve: T}|{ambigu: string[]}|{introuvable: true}}
 */
function chercherParNom(elements, nomDe, saisie) {
    const n = normaliser(saisie);
    if (!n) return { introuvable: true };
    const paliers = [
        (nom) => nom === n,
        (nom) => nom.startsWith(n) || nom.split(/[\s'’-]+/).some(mot => mot.startsWith(n)),
        (nom) => nom.includes(n)
    ];
    for (const ok of paliers) {
        const candidats = elements.filter(e => ok(normaliser(nomDe(e))));
        if (candidats.length === 1) return { trouve: candidats[0] };
        if (candidats.length > 1) return { ambigu: candidats.map(nomDe) };
    }
    return { introuvable: true };
}

// ───────────── d100 et niveaux de réussite ─────────────

/**
 * Un d100 avec dés bonus (bonus > 0) ou malus (bonus < 0) : on lance 1 + |bonus| dés de dizaines et on
 * garde le plus petit (bonus) ou le plus grand (malus) ; le dé d'unités reste unique. « 00 » + « 0 » vaut 100.
 * @param {number} bonus entre -2 et 2
 * @param {(n: number) => number} [tirer] tirage d'un entier 0..n-1 (remplaçable dans les tests)
 */
function lancerD100(bonus = 0, tirer = (n) => crypto.randomInt(0, n)) {
    const unites = tirer(10);
    const dizaines = Array.from({ length: 1 + Math.abs(bonus) }, () => tirer(10));
    const garde = bonus > 0 ? Math.min(...dizaines) : bonus < 0 ? Math.max(...dizaines) : dizaines[0];
    const brut = garde * 10 + unites;
    return { valeur: brut === 0 ? 100 : brut, dizaines, unites };
}

const LIBELLES_NIVEAU = {
    critique: 'Réussite critique',
    extreme: 'Réussite extrême',
    difficile: 'Réussite difficile',
    normal: 'Réussite',
    echec: 'Échec',
    maladresse: 'Maladresse'
};

/**
 * Niveau d'un jet d100 contre une valeur de compétence (règles de la 7e édition) :
 * 01 = critique ; ≤ 1/5 extrême ; ≤ 1/2 difficile ; ≤ valeur normale ; au-dessus, échec.
 * Maladresse : 100, ou 96 à 100 quand la compétence est inférieure à 50.
 */
function niveauDe(valeur, cible) {
    if (valeur === 1) return 'critique';
    if (valeur <= Math.floor(cible / 5)) return 'extreme';
    if (valeur <= Math.floor(cible / 2)) return 'difficile';
    if (valeur <= cible) return 'normal';
    if (valeur === 100 || (cible < 50 && valeur >= 96)) return 'maladresse';
    return 'echec';
}

const estReussite = (niveau) => ['critique', 'extreme', 'difficile', 'normal'].includes(niveau);

// ───────────── Expressions de dés : « 1D6+2 », « 2D6+1D4 », « 3 » ─────────────

const MAX_DES = 100;

/**
 * Analyse une expression de dés. Renvoie la liste de ses termes, ou null si elle est invalide :
 * [{ signe: 1|-1, nb, faces }] pour des dés, [{ signe, constante }] pour un nombre fixe.
 */
function analyserExpression(expression) {
    const texte = String(expression ?? '').toUpperCase().replace(/\s+/g, '');
    if (!texte || texte.length > 60) return null;

    const re = /([+-]?)(?:(\d*)D(\d+)|(\d+))/y;
    const termes = [];
    let position = 0;
    let totalDes = 0;
    while (position < texte.length) {
        re.lastIndex = position;
        const m = re.exec(texte);
        if (!m) return null;
        // Après le premier terme, un signe est obligatoire (« 1D62 » n'est pas « 1D6 » puis « 2 »).
        if (position > 0 && !m[1]) return null;

        const signe = m[1] === '-' ? -1 : 1;
        if (m[3] !== undefined) {
            const nb = m[2] === '' ? 1 : Number(m[2]);
            const faces = Number(m[3]);
            if (nb < 1 || nb > 50 || faces < 2 || faces > 1000) return null;
            totalDes += nb;
            if (totalDes > MAX_DES) return null;
            termes.push({ signe, nb, faces });
        } else {
            const constante = Number(m[4]);
            if (constante > 10000) return null;
            termes.push({ signe, constante });
        }
        position = re.lastIndex;
    }
    return termes.length > 0 ? termes : null;
}

const ecrireExpression = (termes) => termes
    .map((t, i) => {
        const signe = t.signe < 0 ? '-' : (i > 0 ? '+' : '');
        return signe + (t.constante !== undefined ? t.constante : `${t.nb}D${t.faces}`);
    })
    .join('');

/**
 * Lance une expression. `maximum: true` ne tire rien et prend la valeur maximale de chaque dé
 * (perte de SAN maximale sur une maladresse).
 * @returns {{expression: string, total: number, details: string[]}|null}
 */
function lancerExpression(expression, { maximum = false, tirer = de } = {}) {
    const termes = analyserExpression(expression);
    if (!termes) return null;

    let total = 0;
    const details = [];
    for (const t of termes) {
        if (t.constante !== undefined) {
            total += t.signe * t.constante;
            details.push(`${t.signe < 0 ? '-' : ''}${t.constante}`);
        } else {
            const valeurs = Array.from({ length: t.nb }, () => (maximum ? t.faces : tirer(t.faces)));
            total += t.signe * valeurs.reduce((a, b) => a + b, 0);
            details.push(`${t.signe < 0 ? '-' : ''}${t.nb}D${t.faces} [${valeurs.join(', ')}]`);
        }
    }
    return { expression: ecrireExpression(termes), total, details };
}

// ───────────── Valeur à battre, lue sur la fiche ─────────────

const CARACS = ['FOR', 'DEX', 'INT', 'POU', 'CON', 'APP', 'TAI', 'EDU'];

/**
 * Retrouve ce que le joueur veut tester : une compétence, une caractéristique (FOR, DEX…),
 * la Chance ou la Santé mentale. Renvoie { valeur, label } ou null.
 */
function resoudreCible(personnage, nom) {
    const fiche = personnage && personnage.fiche;
    if (!fiche) return null;
    const n = normaliser(nom);
    if (!n) return null;

    const competences = fiche.competences || [];
    const exacte = competences.find(c => normaliser(c.nom) === n);
    if (exacte) return { valeur: exacte.valeur, label: exacte.nom };

    const carac = CARACS.find(k => normaliser(k) === n);
    if (carac && fiche.caracteristiques && Number.isFinite(fiche.caracteristiques[carac])) {
        return { valeur: fiche.caracteristiques[carac], label: carac === 'EDU' ? 'ÉDU' : carac };
    }
    if (n === 'chance' && Number.isFinite(fiche.chance)) return { valeur: fiche.chance, label: 'Chance' };
    if ((n === 'san' || n === 'sante mentale') && Number.isFinite(fiche.santeMentale)) {
        return { valeur: fiche.santeMentale, label: 'Santé mentale' };
    }

    // Saisie incomplète (« disc » pour Discrétion) : une seule compétence possible, sinon on renvoie l'ambiguïté.
    const r = chercherParNom(competences, c => c.nom, n);
    if (r.trouve) return { valeur: r.trouve.valeur, label: r.trouve.nom };
    if (r.ambigu) return { ambigu: r.ambigu };
    return null;
}

/** La Chance et la Santé mentale ne se rachètent pas et ne se redoublent pas. */
const SANS_SECONDE_TENTATIVE = new Set(['chance', 'sante mentale']);
/** Les jets de combat ne se redoublent pas (7e édition). */
const estJetDeCombat = (label) => /^(esquive|combat|corps a corps|bagarre|armes? a feu)/.test(normaliser(label));

class DesStore {
    /**
     * @param {{getParNom: (nom: string) => object|undefined, appliquerPerteSan: (nom: string, perte: number) => {avant: number, apres: number}|null}} personnages
     * @param {{ajouter: (entree: object) => object}} journal
     */
    constructor(personnages, journal) {
        this.personnages = personnages;
        this.journal = journal;
    }

    /**
     * Personnage visé par un jet : celui de la session pour un joueur ; pour le MJ, celui qu'il saisit
     * (nom partiel, sans casse ni accents). Erreur claire si aucun ou plusieurs personnages correspondent.
     * @returns {{perso: object}|{erreur: string}}
     */
    trouverPersonnage(session, saisie) {
        if (session.role !== 'mj') {
            const perso = this.personnages.getParNom(session.nomPersonnage);
            return perso ? { perso } : { erreur: 'Personnage introuvable.' };
        }
        const texte = String(saisie ?? '').trim();
        if (!texte) return { erreur: 'Indique le personnage visé (nom complet ou partiel).' };

        const tous = typeof this.personnages.getAll === 'function' ? this.personnages.getAll() : [];
        let r = chercherParNom(tous, p => p.nom, texte);
        if (r.introuvable) {
            // Repli : nom exact (anciens appels, tests) même si la liste complète n'est pas disponible.
            const exact = this.personnages.getParNom(texte);
            if (exact) return { perso: exact };
            return { erreur: `Aucun personnage ne correspond à « ${texte.slice(0, 40)} ».` };
        }
        if (r.ambigu) return { erreur: `« ${texte.slice(0, 40)} » correspond à plusieurs personnages : ${r.ambigu.slice(0, 6).join(', ')}. Précise le nom.` };
        return { perso: r.trouve };
    }

    /**
     * Un jet demandé par un joueur ou par le MJ.
     *  - { jet: 'Discrétion', bonus: -1 }      : un joueur teste une compétence de SA fiche ;
     *  - { expression: '1D6+2', label? }       : des dés libres (dégâts…) ;
     *  - { jet: 'Écouter', nomPersonnage }     : le MJ lance pour un personnage ;
     *  - { valeur: 45, label? }                : le MJ fixe la valeur à battre (PNJ) ;
     *  - { secret: true }                      : MJ seulement, le résultat reste dans le journal du MJ.
     * @returns {{ok: boolean, message?: string}}
     */
    lancer(session, data, extra = {}) {
        if (!session) return { ok: false, message: 'Connexion requise.' };
        const mj = session.role === 'mj';
        const auteur = mj ? 'MJ' : session.nomPersonnage;
        const visibilite = mj && data.secret ? 'mj' : 'tous';

        if (data.expression !== undefined && data.expression !== null && data.expression !== '') {
            const r = lancerExpression(data.expression);
            if (!r) return { ok: false, message: `Expression de dés invalide : « ${String(data.expression).slice(0, 30)} ».` };
            const label = String(data.label ?? '').trim().slice(0, 60);
            this.journal.ajouter({
                type: 'jet', auteur, visibilite,
                texte: `${auteur} — ${label ? label + ' — ' : ''}${r.expression} : ${r.total}`,
                jet: { genre: 'expression', label, expression: r.expression, total: r.total, details: r.details }
            });
            return { ok: true };
        }

        // --- d100 contre une valeur (ou sans valeur) ---
        let cible = null;
        let persoVise = null;
        let label = String(data.label ?? '').trim().slice(0, 60);
        const bonus = entier(data.bonus, -2, 2, 0);

        if (data.jet) {
            const cherche = this.trouverPersonnage(session, data.nomPersonnage);
            if (cherche.erreur) return { ok: false, message: cherche.erreur };
            const perso = cherche.perso;
            const nomPerso = perso.nom;
            const r = resoudreCible(perso, data.jet);
            if (r && r.ambigu) return { ok: false, message: `« ${String(data.jet).slice(0, 40)} » est ambigu sur la fiche de ${nomPerso} : ${r.ambigu.slice(0, 6).join(', ')}.` };
            if (!r) return { ok: false, message: `« ${String(data.jet).slice(0, 40)} » est introuvable sur la fiche de ${nomPerso}.` };
            cible = r.valeur;
            label = r.label;
            persoVise = nomPerso;
        } else if (mj && data.valeur !== undefined && data.valeur !== null && data.valeur !== '') {
            cible = entier(data.valeur, 1, 100, null);
            if (cible === null) return { ok: false, message: 'Valeur à battre invalide.' };
        }

        const tirage = lancerD100(bonus);
        const niveau = cible === null ? null : niveauDe(tirage.valeur, cible);
        const bonusTexte = bonus > 0 ? ` (${bonus} dé${bonus > 1 ? 's' : ''} bonus)` : bonus < 0 ? ` (${-bonus} dé${-bonus > 1 ? 's' : ''} malus)` : '';
        const sujet = label ? `${label}${cible !== null ? ` (${cible})` : ''}` : 'd100';

        const pour = mj && persoVise ? ` pour ${persoVise}` : '';
        this.journal.ajouter({
            type: 'jet', auteur, visibilite,
            texte: `${auteur}${pour} — ${sujet} : ${tirage.valeur}${bonusTexte}${niveau ? ' — ' + LIBELLES_NIVEAU[niveau] : ''}`,
            jet: {
                genre: 'd100', label, cible, valeur: tirage.valeur, niveau, bonus,
                dizaines: tirage.dizaines, unites: tirage.unites, perso: persoVise,
                ...extra
            }
        });
        // Progression : une compétence réussie (sans dé bonus, pas en secret) est cochée.
        if (persoVise && niveau && estReussite(niveau) && bonus <= 0 && visibilite === 'tous') {
            this.personnages.cocherCompetence?.(persoVise, label);
        }
        return { ok: true };
    }

    /**
     * Attaque en un geste avec une arme de SA fiche : d100 contre la valeur « Ord. » de l'arme ; une arme à
     * feu perd une balle, ou s'enraye si le jet atteint sa valeur de panne.
     * @returns {{ok: boolean, message?: string}}
     */
    attaquer(session, data) {
        if (!session || session.role !== 'joueur') return { ok: false, message: 'Réservé au joueur.' };
        const perso = this.personnages.getParNom(session.nomPersonnage);
        const armes = perso?.fiche?.armes || [];
        const arme = armes[data.index]?.nom === data.arme ? armes[data.index] : armes.find(a => a.nom === data.arme);
        if (!arme) return { ok: false, message: 'Arme introuvable.' };
        const cible = parseInt(arme.ordinaire, 10);
        if (!(cible >= 1 && cible <= 100)) return { ok: false, message: `${arme.nom} n'a pas de valeur « Ord. » sur ta fiche : demande au Gardien de la renseigner.` };

        const capacite = Math.min(parseInt(arme.capacite, 10) || 0, 200);
        if (capacite > 0 && arme.enrayee) return { ok: false, message: `${arme.nom} est enrayée.` };
        if (capacite > 0 && arme.restantes === 0) return { ok: false, message: `${arme.nom} est vide : recharge.` };

        const bonus = entier(data.bonus, -2, 2, 0);
        const tirage = lancerD100(bonus);
        const panne = parseInt(arme.panne, 10);
        const enraye = capacite > 0 && panne > 0 && tirage.valeur >= panne;
        const niveau = enraye ? 'echec' : niveauDe(tirage.valeur, cible);
        if (enraye) this.personnages.enrayer(perso.nom, arme.nom);
        else if (capacite > 0) this.personnages.munitions(perso.nom, data.index, arme.nom, 'tirer');

        const label = `Combat — ${arme.nom}`.slice(0, 60);
        this.journal.ajouter({
            type: 'jet', auteur: perso.nom, visibilite: 'tous',
            texte: `${perso.nom} attaque — ${arme.nom} (${cible}) : ${tirage.valeur} — ${enraye ? 'Arme enrayée !' : LIBELLES_NIVEAU[niveau]}`,
            jet: { genre: 'd100', label, cible, valeur: tirage.valeur, niveau, bonus, dizaines: tirage.dizaines, unites: tirage.unites, perso: perso.nom, arme: arme.nom, ...(enraye && { enraye: true }) }
        });
        // Progression : on coche la compétence de combat correspondante, quand une seule a cette valeur.
        const competences = (perso.fiche.competences || []).filter(c => /^(combat|corps a corps|bagarre|armes? a feu)/.test(normaliser(c.nom)) && Number(c.valeur) === cible);
        if (competences.length === 1 && estReussite(niveau) && bonus <= 0) this.personnages.cocherCompetence?.(perso.nom, competences[0].nom);
        return { ok: true };
    }

    /**
     * Le jet raté qu'un joueur veut rattraper : le SIEN, son dernier d100, ni maladresse,
     * ni Chance/SAN, ni déjà rattrapé ou redoublé.
     * @returns {{entree: object, perso: object}|{erreur: string}}
     */
    _jetRattrapable(session, entreeId) {
        if (!session || session.role !== 'joueur') return { erreur: 'Réservé au joueur.' };
        const siens = this.journal.getAll().filter(e => e.jet?.genre === 'd100' && e.jet.perso === session.nomPersonnage && e.visibilite === 'tous');
        const entree = siens[siens.length - 1];
        const perso = this.personnages.getParNom(session.nomPersonnage);
        if (!perso || !entree || entree.id !== entreeId) return { erreur: 'Seul ton dernier jet peut être rattrapé.' };
        const j = entree.jet;
        if (j.niveau !== 'echec' || j.enraye || j.pousse || j.origine !== undefined || SANS_SECONDE_TENTATIVE.has(normaliser(j.label))) {
            return { erreur: 'Ce jet ne peut pas être rattrapé.' };
        }
        return { entree, perso };
    }

    /** Dépense autant de points de Chance qu'il en manque : l'échec devient une réussite. */
    depenserChance(session, entreeId) {
        const r = this._jetRattrapable(session, entreeId);
        if (r.erreur) return { ok: false, message: r.erreur };
        const { entree, perso } = r;
        const cout = entree.jet.valeur - entree.jet.cible;
        const reste = this.personnages.depenserChance(perso.nom, cout);
        if (reste === null) return { ok: false, message: `Pas assez de Chance : il en faut ${cout}.` };
        this.journal.ajouter({
            type: 'jet', auteur: perso.nom, visibilite: 'tous',
            texte: `${perso.nom} dépense ${cout} point${cout > 1 ? 's' : ''} de Chance (reste ${reste}) — ${entree.jet.label} (${entree.jet.cible}) : Réussite`,
            jet: { ...entree.jet, valeur: entree.jet.cible, niveau: 'normal', origine: entree.id }
        });
        return { ok: true };
    }

    /** Redouble un jet raté : une seconde chance, avec de lourdes conséquences si elle échoue. */
    redoubler(session, entreeId) {
        const r = this._jetRattrapable(session, entreeId);
        if (r.erreur) return { ok: false, message: r.erreur };
        const { entree, perso } = r;
        const { label, cible, bonus = 0 } = entree.jet;
        if (estJetDeCombat(label)) return { ok: false, message: 'Un jet de combat ne se redouble pas.' };
        const tirage = lancerD100(bonus);
        const niveau = niveauDe(tirage.valeur, cible);
        const reussi = estReussite(niveau);
        this.journal.ajouter({
            type: 'jet', auteur: perso.nom, visibilite: 'tous',
            texte: `${perso.nom} redouble — ${label} (${cible}) : ${tirage.valeur} — ${LIBELLES_NIVEAU[niveau]}`
                + (reussi ? '' : ' · le Gardien impose une conséquence grave'),
            jet: { genre: 'd100', label, cible, valeur: tirage.valeur, niveau, bonus, dizaines: tirage.dizaines, unites: tirage.unites, perso: perso.nom, pousse: true, origine: entree.id, ...(entree.jet.fouille && { fouille: entree.jet.fouille }) }
        });
        if (reussi && bonus <= 0) this.personnages.cocherCompetence?.(perso.nom, label);
        return { ok: true };
    }

    /**
     * Fin de séance : pour chaque compétence cochée, 1D100. Au-dessus de la valeur (ou plus de 95),
     * la compétence gagne 1D10. Les coches sont ensuite effacées.
     */
    experience(noms) {
        let jets = 0;
        for (const nom of noms) {
            const bilan = this.personnages.faireExperience?.(nom, { d100: () => de(100), d10: () => de(10) });
            if (!bilan || bilan.length === 0) continue;
            jets += bilan.length;
            const gains = bilan.filter(b => b.gain > 0).map(b => `${b.nom} +${b.gain} (${b.valeur} %)`);
            const rates = bilan.filter(b => b.gain === 0).map(b => b.nom);
            this.journal.ajouter({
                type: 'stats', auteur: 'MJ', visibilite: 'tous',
                texte: `Expérience de ${nom} — ${gains.length ? gains.join(', ') : 'aucun progrès'}${rates.length ? ` · sans progrès : ${rates.join(', ')}` : ''}`
            });
        }
        return jets > 0 ? { ok: true, message: 'Jets d\'expérience faits : voir le journal.' }
            : { ok: false, message: 'Aucune compétence cochée.' };
    }

    /**
     * Jet de Santé mentale : d100 contre la SAN actuelle, perte tirée et appliquée à la fiche.
     * Un 100 est une maladresse : la perte est maximale.
     * @param {{perteReussite?: string, perteEchec?: string, nomPersonnage?: string}} data
     */
    lancerSan(session, data) {
        if (!session) return { ok: false, message: 'Connexion requise.' };
        const cherche = this.trouverPersonnage(session, data.nomPersonnage);
        if (cherche.erreur) return { ok: false, message: cherche.erreur };
        const perso = cherche.perso;
        if (!perso.fiche || !Number.isFinite(perso.fiche.santeMentale)) {
            return { ok: false, message: 'Jet de SAN impossible : fiche introuvable.' };
        }

        const perteReussite = analyserExpression(data.perteReussite ?? '0') ? data.perteReussite ?? '0' : null;
        const perteEchec = analyserExpression(data.perteEchec ?? '1D6') ? data.perteEchec ?? '1D6' : null;
        if (perteReussite === null || perteEchec === null) return { ok: false, message: 'Perte de SAN invalide (exemple : 1, 1D3, 1D6+1).' };

        const san = perso.fiche.santeMentale;
        const tirage = lancerD100(0);
        const niveau = niveauDe(tirage.valeur, san);
        const reussi = estReussite(niveau);
        const expression = reussi ? perteReussite : perteEchec;
        const perte = lancerExpression(expression, { maximum: niveau === 'maladresse' });

        const effet = this.personnages.appliquerPerteSan(perso.nom, Math.max(0, perte.total));
        let texte = `${perso.nom} — Jet de SAN (${san}) : ${tirage.valeur} — ${reussi ? 'Réussite' : niveau === 'maladresse' ? 'Maladresse' : 'Échec'}`
            + ` · perte ${perte.total} SAN (${perte.expression}${niveau === 'maladresse' ? ', maximum' : ''})`;
        if (effet) texte += ` · SAN ${effet.avant} → ${effet.apres}`;
        let folie = '';
        if (effet) {
            const r = evaluerFolie(perso.fiche, { perte: Math.max(0, perte.total), avant: effet.avant, apres: effet.apres, reussi }, {
                de,
                jetInt: () => lancerD100(0).valeur,
                jour: new Date().toLocaleDateString('fr-CA')
            });
            folie = r.texte;
            if (folie) texte += ` · ${folie}`;
            if (Object.keys(r.changements).length > 0) this.personnages.appliquerFolie?.(perso.nom, r.changements);
        }

        this.journal.ajouter({
            type: 'jet', auteur: perso.nom, visibilite: 'tous', texte,
            jet: {
                genre: 'san', label: 'Jet de SAN', cible: san, valeur: tirage.valeur, niveau,
                perte: perte.total, expression: perte.expression, avant: effet?.avant ?? san, apres: effet?.apres ?? san, folie
            }
        });
        return { ok: true };
    }
}

module.exports = {
    DesStore,
    lancerD100,
    niveauDe,
    estReussite,
    analyserExpression,
    lancerExpression,
    resoudreCible,
    chercherParNom,
    LIBELLES_NIVEAU
};
