import { installerFauxServeur } from '../demo/faux-serveur';
import { urlWsAvecSession } from '../websocket/session-ws';

// L'adresse du serveur est déduite de l'adresse utilisée pour ouvrir l'appli :
// plus besoin de décommenter une IP différente à chaque changement de réseau.
//  - MJ sur le PC du serveur       : http://localhost:xxxx        -> ws://localhost:3000
//  - Joueurs sur le réseau local   : http://192.168.x.x:xxxx      -> ws://192.168.x.x:3000
// (Le serveur Node et Angular doivent tourner sur la même machine.)
const HOTE: string = typeof window !== 'undefined' ? window.location.hostname : 'localhost';

/**
 * Mode démo : l'appli tourne sans serveur Node, avec un faux serveur dans le navigateur.
 * Actif si :
 *  - le site est hébergé sur Netlify (hostname contenant "netlify"), ou
 *  - l'URL contient ?demo (ex. http://localhost:4200/?demo), ou
 *  - FORCER_DEMO est mis à true (pour un domaine personnalisé).
 * ?demo=0 désactive la démo (même sur Netlify).
 */
const FORCER_DEMO = false;

function detecterDemo(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('demo') === '0') return false;
  return FORCER_DEMO || params.has('demo') || HOTE.includes('netlify');
}

export const MODE_DEMO: boolean = detecterDemo();

// IMPORTANT : doit s'exécuter avant la création des services (qui ouvrent leur WebSocket).
// Ce module est importé par ces services, donc cette ligne passe en premier.
if (MODE_DEMO) {
  installerFauxServeur();
}

export const WS_PORT = 3000;

export const WS_BASE_URL = urlWsAvecSession('ws://'+HOTE+':3000');

// Utilisé par ImageBuilderService pour construire les URLs d'images (http://<IP_ADDRESS>...)
export const IP_ADDRESS: string = HOTE;

/**
 * Codes de connexion de la démo (affichés sur la page de login).
 * Les joueurs n'ont plus de code : ils choisissent leur personnage dans la liste.
 * Seul le code du MJ reste nécessaire.
 */
export const PINS_DEMO = [
  { pin: '0000', libelle: 'Maître de jeu (écran admin)' }
];