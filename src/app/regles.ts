/**
 * Règles de calcul des valeurs dérivées (L'Appel de Cthulhu 7e).
 * Mêmes formules que le serveur (personnagesStore.js), qui recalcule de toute façon à la création.
 */

export interface CaracsBrutes {
  FOR: number; DEX: number; POU: number; CON: number;
  APP: number; EDU: number; TAI: number; INT: number;
}

export interface ValeursDerivees {
  pvMax: number;
  pmMax: number;
  santeMentaleInitiale: number;
  mvt: number;
  impact: string;
  carrure: number;
  esquive: number;
  langueMaternelle: number;
}

export function calculerDerivees(c: CaracsBrutes): ValeursDerivees {
  const pvMax = Math.floor((c.CON + c.TAI) / 10);
  const pmMax = Math.floor(c.POU / 5);

  let mvt = 8;
  if (c.DEX < c.TAI && c.FOR < c.TAI) mvt = 7;
  else if (c.DEX > c.TAI && c.FOR > c.TAI) mvt = 9;

  const somme = c.FOR + c.TAI;
  let impact: string;
  let carrure: number;
  if (somme <= 64)       { impact = '-2';   carrure = -2; }
  else if (somme <= 84)  { impact = '-1';   carrure = -1; }
  else if (somme <= 124) { impact = '0';    carrure = 0;  }
  else if (somme <= 164) { impact = '+1D4'; carrure = 1;  }
  else                   { impact = '+1D6'; carrure = 2;  }

  return {
    pvMax,
    pmMax,
    santeMentaleInitiale: c.POU,
    mvt,
    impact,
    carrure,
    esquive: Math.floor(c.DEX / 2),
    langueMaternelle: c.EDU
  };
}