// L'adresse du serveur est déduite de l'adresse utilisée pour ouvrir l'appli :
// plus besoin de décommenter une IP différente à chaque changement de réseau.
//  - MJ sur le PC du serveur       : http://localhost:xxxx        -> ws://localhost:3000
//  - Joueurs sur le réseau local   : http://192.168.x.x:xxxx      -> ws://192.168.x.x:3000
// (Le serveur Node et Angular doivent tourner sur la même machine.)
//
// Si un jour le serveur Node est sur une autre machine que `ng serve`,
// remplacer HOTE par son IP, ex : const HOTE = '192.168.1.49';
const HOTE: string = typeof window !== 'undefined' ? window.location.hostname : 'localhost';

export const WS_PORT = 3000;

export const WS_BASE_URL: string = `ws://${HOTE}:${WS_PORT}`;

// Utilisé par ImageBuilderService pour construire les URLs d'images (http://<IP_ADDRESS>...)
export const IP_ADDRESS: string = HOTE;