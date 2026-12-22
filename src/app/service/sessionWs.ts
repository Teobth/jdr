/**
 * Session de connexion, côté navigateur.
 *
 * Chaque service Angular ouvre sa propre WebSocket. Pour que le serveur sache, sur CHACUNE d'elles,
 * qui est connecté, le jeton de session est ajouté à l'adresse : ws://hôte:3000/?jeton=…
 * Ce fichier n'importe rien (il est utilisé par constante.ts, il ne doit pas créer de cycle).
 */
export const CLE_JETON = 'jdr_jeton';

/** Le jeton mémorisé pour cet onglet, ou null (visiteur, ou rendu côté serveur). */
export function lireJeton(): string | null {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(CLE_JETON) : null;
  } catch {
    return null;
  }
}

/**
 * Adresse WebSocket avec le jeton de session. À utiliser dans constante.ts :
 *   export const WS_BASE_URL = urlWsAvecSession('ws://localhost:3000');
 * Elle est calculée au chargement de la page : après une connexion ou une déconnexion, AuthService
 * recharge la page pour que toutes les sockets repartent avec le bon jeton.
 */
export function urlWsAvecSession(base: string): string {
  const jeton = lireJeton();
  if (!jeton) return base;
  return `${base}${base.includes('?') ? '&' : '?'}jeton=${encodeURIComponent(jeton)}`;
}
