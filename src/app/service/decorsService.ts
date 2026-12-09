export type CategorieDecor = 'terrain' | 'structure' | 'objet';

export interface TypeDecor {
  id: string;
  label: string;
  /** Label court affiché aux joueurs comme nom de terrain */
  labelTerrain?: string;
  categorie: CategorieDecor;
  /** Couleur dominante utilisée pour l'aperçu dans la palette. */
  couleur: string;
  /**
   * Génère le markup SVG interne centré sur (cx, cy) avec un rayon approximatif e.
   * Les décors de type "terrain" remplissent l'hexagone entier.
   */
  rendu: (cx: number, cy: number, echelle: number) => string;
}

export const LABELS_CATEGORIES: Record<CategorieDecor, string> = {
  terrain: 'Terrains',
  structure: 'Structures',
  objet: 'Objets'
};

// Génère les 6 points d'un hexagone flat-top
function hexPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i);
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
}

export const TYPES_DECOR: TypeDecor[] = [

  // ═══════════════════════════════════════════
  // TERRAINS — remplissent l'hexagone entier
  // ═══════════════════════════════════════════

  {
    id: 'herbe',
    label: 'Prairie',
    labelTerrain: 'Prairie',
    categorie: 'terrain',
    couleur: '#4a7c3f',
    rendu: (cx, cy, e) => {
      const r = e * 1.52;
      const pts = hexPoints(cx, cy, r);
      // Fond vert avec quelques touffes
      return `
        <polygon points="${pts}" fill="#4a7c3f" stroke="none"/>
        <polygon points="${pts}" fill="url(#herbePattern_${Math.round(cx)})" stroke="none" opacity="0.4"/>
        <!-- Touffes d'herbe -->
        <line x1="${cx-e*0.5}" y1="${cy+e*0.1}" x2="${cx-e*0.55}" y2="${cy-e*0.3}" stroke="#6aad5a" stroke-width="${e*0.07}" stroke-linecap="round"/>
        <line x1="${cx-e*0.4}" y1="${cy+e*0.1}" x2="${cx-e*0.38}" y2="${cy-e*0.35}" stroke="#7abe6a" stroke-width="${e*0.07}" stroke-linecap="round"/>
        <line x1="${cx-e*0.45}" y1="${cy+e*0.1}" x2="${cx-e*0.52}" y2="${cy-e*0.25}" stroke="#5a9d4a" stroke-width="${e*0.06}" stroke-linecap="round"/>
        <line x1="${cx+e*0.2}" y1="${cy-e*0.2}" x2="${cx+e*0.15}" y2="${cy-e*0.55}" stroke="#6aad5a" stroke-width="${e*0.07}" stroke-linecap="round"/>
        <line x1="${cx+e*0.3}" y1="${cy-e*0.2}" x2="${cx+e*0.32}" y2="${cy-e*0.58}" stroke="#7abe6a" stroke-width="${e*0.07}" stroke-linecap="round"/>
        <line x1="${cx-e*0.1}" y1="${cy+e*0.4}" x2="${cx-e*0.08}" y2="${cy+e*0.05}" stroke="#6aad5a" stroke-width="${e*0.07}" stroke-linecap="round"/>
        <line x1="${cx+e*0.0}" y1="${cy+e*0.4}" x2="${cx+e*0.05}" y2="${cy+e*0.02}" stroke="#7abe6a" stroke-width="${e*0.06}" stroke-linecap="round"/>
      `;
    }
  },

  {
    id: 'foret',
    label: 'Forêt',
    labelTerrain: 'Forêt',
    categorie: 'terrain',
    couleur: '#1e5c2a',
    rendu: (cx, cy, e) => {
      const r = e * 1.52;
      const pts = hexPoints(cx, cy, r);
      return `
        <polygon points="${pts}" fill="#1e5c2a" stroke="none"/>
        <!-- 3 arbres disposés en triangle -->
        <rect x="${cx-e*0.06}" y="${cy-e*0.6}" width="${e*0.18}" height="${e*0.55}" fill="#6b3a20" rx="${e*0.04}"/>
        <circle cx="${cx}" cy="${cy-e*0.7}" r="${e*0.42}" fill="#1a7a30" stroke="#0d4018" stroke-width="1.2"/>
        <circle cx="${cx}" cy="${cy-e*0.82}" r="${e*0.28}" fill="#2a9040" stroke="#0d4018" stroke-width="1"/>

        <rect x="${cx-e*0.62}" y="${cy+e*0.1}" width="${e*0.14}" height="${e*0.42}" fill="#6b3a20" rx="${e*0.03}"/>
        <circle cx="${cx-e*0.55}" cy="${cy+e*0.02}" r="${e*0.32}" fill="#1a7a30" stroke="#0d4018" stroke-width="1"/>
        <circle cx="${cx-e*0.55}" cy="${cy-e*0.1}" r="${e*0.2}" fill="#2a9040" stroke="#0d4018" stroke-width="0.8"/>

        <rect x="${cx+e*0.45}" y="${cy+e*0.1}" width="${e*0.14}" height="${e*0.42}" fill="#6b3a20" rx="${e*0.03}"/>
        <circle cx="${cx+e*0.52}" cy="${cy+e*0.02}" r="${e*0.32}" fill="#1a7a30" stroke="#0d4018" stroke-width="1"/>
        <circle cx="${cx+e*0.52}" cy="${cy-e*0.1}" r="${e*0.2}" fill="#2a9040" stroke="#0d4018" stroke-width="0.8"/>
      `;
    }
  },

  {
    id: 'eau',
    label: 'Eau',
    labelTerrain: 'Eau',
    categorie: 'terrain',
    couleur: '#1a5f8a',
    rendu: (cx, cy, e) => {
      const r = e * 1.52;
      const pts = hexPoints(cx, cy, r);
      return `
        <polygon points="${pts}" fill="#1a5f8a" stroke="none"/>
        <polygon points="${pts}" fill="#2278a8" stroke="none" opacity="0.5"/>
        <!-- Reflets -->
        <ellipse cx="${cx-e*0.3}" cy="${cy-e*0.2}" rx="${e*0.35}" ry="${e*0.07}" fill="#5aafdf" opacity="0.45" transform="rotate(-15,${cx-e*0.3},${cy-e*0.2})"/>
        <ellipse cx="${cx+e*0.25}" cy="${cy+e*0.15}" rx="${e*0.28}" ry="${e*0.06}" fill="#5aafdf" opacity="0.35" transform="rotate(10,${cx+e*0.25},${cy+e*0.15})"/>
        <!-- Vaguelettes -->
        <path d="M ${cx-e*0.6} ${cy-e*0.05} Q ${cx-e*0.3} ${cy-e*0.2}, ${cx} ${cy-e*0.05} T ${cx+e*0.6} ${cy-e*0.05}" stroke="#4899c8" stroke-width="1.2" fill="none" opacity="0.7"/>
        <path d="M ${cx-e*0.5} ${cy+e*0.2} Q ${cx-e*0.25} ${cy+e*0.05}, ${cx} ${cy+e*0.2} T ${cx+e*0.5} ${cy+e*0.2}" stroke="#4899c8" stroke-width="1" fill="none" opacity="0.5"/>
      `;
    }
  },

  {
    id: 'marais',
    label: 'Marais',
    labelTerrain: 'Marais',
    categorie: 'terrain',
    couleur: '#3d5c2a',
    rendu: (cx, cy, e) => {
      const r = e * 1.52;
      const pts = hexPoints(cx, cy, r);
      return `
        <polygon points="${pts}" fill="#2e4520" stroke="none"/>
        <!-- Fond boueux avec textures -->
        <defs>
          <pattern id="mudTexture" patternUnits="userSpaceOnUse" width="10" height="10">
            <circle cx="2" cy="2" r="1" fill="#263a1c" opacity="0.5"/>
            <circle cx="8" cy="8" r="1.5" fill="#364e28" opacity="0.4"/>
          </pattern>
        </defs>
        <polygon points="${pts}" fill="url(#mudTexture)" opacity="0.6"/>
        
        <!-- Zones d'eau stagnante améliorées -->
        <ellipse cx="${cx-e*0.2}" cy="${cy+e*0.1}" rx="${e*0.6}" ry="${e*0.3}" fill="#1e3a2f" opacity="0.9"/>
        <ellipse cx="${cx+e*0.3}" cy="${cy-e*0.2}" rx="${e*0.4}" ry="${e*0.2}" fill="#234436" opacity="0.7"/>
        
        <!-- Reflets et ondulations -->
        <path d="M${cx-e*0.4} ${cy+e*0.05} Q${cx-e*0.2} ${cy+e*0.15} ${cx} ${cy+e*0.05}" fill="none" stroke="#4a8a7a" stroke-width="${e*0.02}" opacity="0.4"/>
        <path d="M${cx+e*0.1} ${cy-e*0.25} Q${cx+e*0.3} ${cy-e*0.15} ${cx+e*0.5} ${cy-e*0.25}" fill="none" stroke="#4a8a7a" stroke-width="${e*0.02}" opacity="0.3"/>

        <!-- Nénuphars -->
        <circle cx="${cx-e*0.4}" cy="${cy+e*0.15}" r="${e*0.08}" fill="#4a7038"/>
        <circle cx="${cx+e*0.05}" cy="${cy-e*0.1}" r="${e*0.06}" fill="#3e6030"/>
        <circle cx="${cx+e*0.4}" cy="${cy-e*0.3}" r="${e*0.09}" fill="#4a7038"/>

        <!-- Roseaux détaillés -->
        <line x1="${cx+e*0.1}" y1="${cy+e*0.5}" x2="${cx+e*0.15}" y2="${cy-e*0.2}" stroke="#5a7835" stroke-width="${e*0.08}" stroke-linecap="round"/>
        <ellipse cx="${cx+e*0.15}" cy="${cy-e*0.22}" rx="${e*0.05}" ry="${e*0.15}" fill="#4a682d"/>
        <line x1="${cx+e*0.25}" y1="${cy+e*0.5}" x2="${cx+e*0.3}" y2="${cy-e*0.1}" stroke="#5a7835" stroke-width="${e*0.08}" stroke-linecap="round"/>
        <ellipse cx="${cx+e*0.3}" cy="${cy-e*0.12}" rx="${e*0.05}" ry="${e*0.15}" fill="#4a682d"/>
        
        <line x1="${cx-e*0.45}" y1="${cy+e*0.4}" x2="${cx-e*0.4} " y2="${cy-e*0.2}" stroke="#6a8a40" stroke-width="${e*0.06}" stroke-linecap="round"/>
        <ellipse cx="${cx-e*0.4}" cy="${cy-e*0.22}" rx="${e*0.04}" ry="${e*0.12}" fill="#5a7835"/>
        
        <!-- Herbes hautes et végétation flottante -->
        <path d="M${cx-e*0.2} ${cy+e*0.4} Q${cx-e*0.15} ${cy+e*0.3} ${cx-e*0.1} ${cy+e*0.4}" fill="none" stroke="#5a7835" stroke-width="${e*0.03}"/>
        <path d="M${cx+e*0.45} ${cy+e*0.3} Q${cx+e*0.5} ${cy+e*0.2} ${cx+e*0.55} ${cy+e*0.3}" fill="none" stroke="#5a7835" stroke-width="${e*0.03}"/>
      `;
    }
  },

  {
    id: 'montagne',
    label: 'Montagne',
    labelTerrain: 'Montagne',
    categorie: 'terrain',
    couleur: '#6a6a6a',
    rendu: (cx, cy, e) => {
      const r = e * 1.52;
      const pts = hexPoints(cx, cy, r);
      return `
        <polygon points="${pts}" fill="#4a4a4a" stroke="none"/>
        <!-- Pic principal -->
        <polygon points="${cx},${cy-e*0.95} ${cx-e*0.7},${cy+e*0.5} ${cx+e*0.7},${cy+e*0.5}" fill="#6a6a6a" stroke="#3a3a3a" stroke-width="1"/>
        <!-- Neige -->
        <polygon points="${cx},${cy-e*0.95} ${cx-e*0.22},${cy-e*0.55} ${cx+e*0.22},${cy-e*0.55}" fill="#e8e8e8"/>
        <!-- Pic secondaire gauche -->
        <polygon points="${cx-e*0.55},${cy-e*0.5} ${cx-e*0.95},${cy+e*0.5} ${cx-e*0.15},${cy+e*0.5}" fill="#585858" stroke="#3a3a3a" stroke-width="0.8"/>
        <!-- Ombre de falaise -->
        <polygon points="${cx},${cy-e*0.95} ${cx+e*0.7},${cy+e*0.5} ${cx},${cy+e*0.5}" fill="#3a3a3a" opacity="0.35"/>
      `;
    }
  },

{
  id: 'route',
  label: 'Place Pavée',
  labelTerrain: 'Zone Pavée',
  categorie: 'terrain',
  couleur: '#908070',
  rendu: (cx, cy, e) => {
    const r = e * 1.52;
    const pts = hexPoints(cx, cy, r);
    const pW = e * 0.45, pH = e * 0.25;
    let paving = '';

    // Plage élargie en hauteur (-4 à 4) pour remplir tout l'hexagone
    for (let i = -3; i <= 3; i++) {
      for (let j = -4; j <= 4; j++) {
        const x = cx + i * pW * 1.05 + ((j & 1) * pW * 0.5);
        const y = cy + j * pH * 1.05;
        const col = ['#908070', '#a09080', '#857565'][Math.abs(i + j) % 3];
        paving += `<rect x="${x - pW/2}" y="${y - pH/2}" width="${pW * 0.95}" height="${pH * 0.95}" rx="2" fill="${col}" stroke="#504030" stroke-width="0.8"/>`;
      }
    }

    return `
      <polygon points="${pts}" fill="#504030"/>
      <mask id="hexMask${cx}${cy}"><polygon points="${pts}" fill="white"/></mask>
      <g mask="url(#hexMask${cx}${cy})">${paving}</g>
      <polygon points="${pts}" fill="none" stroke="#403020" stroke-width="${e * 0.12}"/>
    `;
  }
},

  {
    id: 'sable',
    label: 'Sable / Désert',
    labelTerrain: 'Sable',
    categorie: 'terrain',
    couleur: '#c8a85a',
    rendu: (cx, cy, e) => {
      const r = e * 1.52;
      const pts = hexPoints(cx, cy, r);
      return `
        <polygon points="${pts}" fill="#c8a85a" stroke="none"/>
        <!-- Ondulations de sable -->
        <path d="M ${cx-e*0.8} ${cy-e*0.1} Q ${cx-e*0.4} ${cy-e*0.28}, ${cx} ${cy-e*0.1} T ${cx+e*0.8} ${cy-e*0.1}" stroke="#dfc070" stroke-width="${e*0.07}" fill="none" opacity="0.8"/>
        <path d="M ${cx-e*0.7} ${cy+e*0.2} Q ${cx-e*0.35} ${cy+e*0.02}, ${cx} ${cy+e*0.2} T ${cx+e*0.7} ${cy+e*0.2}" stroke="#dfc070" stroke-width="${e*0.06}" fill="none" opacity="0.6"/>
        <path d="M ${cx-e*0.5} ${cy-e*0.4} Q ${cx-e*0.25} ${cy-e*0.55}, ${cx} ${cy-e*0.4} T ${cx+e*0.5} ${cy-e*0.4}" stroke="#b89040" stroke-width="${e*0.05}" fill="none" opacity="0.5"/>
        <!-- Grain de sable (points) -->
        <circle cx="${cx+e*0.3}" cy="${cy+e*0.4}" r="${e*0.04}" fill="#b89040" opacity="0.6"/>
        <circle cx="${cx-e*0.4}" cy="${cy+e*0.35}" r="${e*0.035}" fill="#b89040" opacity="0.5"/>
        <circle cx="${cx+e*0.5}" cy="${cy-e*0.3}" r="${e*0.03}" fill="#b89040" opacity="0.5"/>
      `;
    }
  },

  {
    id: 'roche',
    label: 'Roche',
    labelTerrain: 'Roche',
    categorie: 'terrain',
    couleur: '#7a7068',
    rendu: (cx, cy, e) => {
      const r = e * 1.52;
      const pts = hexPoints(cx, cy, r);
      return `
        <polygon points="${pts}" fill="#5a5248" stroke="none"/>
        <!-- Dalles de roche -->
        <polygon points="${cx-e*0.6},${cy+e*0.2} ${cx-e*0.1},${cy-e*0.5} ${cx+e*0.5},${cy-e*0.1} ${cx+e*0.4},${cy+e*0.6} ${cx-e*0.4},${cy+e*0.6}" fill="#7a7068" stroke="#3a3028" stroke-width="1.2"/>
        <polygon points="${cx-e*0.1},${cy-e*0.5} ${cx+e*0.5},${cy-e*0.8} ${cx+e*0.8},${cy-e*0.1} ${cx+e*0.5},${cy-e*0.1}" fill="#8a8078" stroke="#3a3028" stroke-width="1"/>
        <!-- Fissures -->
        <line x1="${cx-e*0.1}" y1="${cy-e*0.5}" x2="${cx+e*0.2}" y2="${cy+e*0.1}" stroke="#3a3028" stroke-width="1.5"/>
        <line x1="${cx+e*0.2}" y1="${cy+e*0.1}" x2="${cx-e*0.2}" y2="${cy+e*0.5}" stroke="#3a3028" stroke-width="1"/>
        <!-- Reflet -->
        <line x1="${cx-e*0.1}" y1="${cy-e*0.45}" x2="${cx+e*0.35}" y2="${cy-e*0.7}" stroke="#aaa098" stroke-width="1" opacity="0.6"/>
      `;
    }
  },

  {
    id: 'neige',
    label: 'Neige / Glace',
    labelTerrain: 'Neige',
    categorie: 'terrain',
    couleur: '#cce4f8',
    rendu: (cx, cy, e) => {
      const r = e * 1.52;
      const pts = hexPoints(cx, cy, r);
      return `
        <polygon points="${pts}" fill="#c0deff"/>
        
        <mask id="hexMaskNeige${cx}${cy}"><polygon points="${pts}" fill="white"/></mask>
        <g mask="url(#hexMaskNeige${cx}${cy})">
          <!-- Congères et reliefs neigeux -->
          <path d="M${cx-e*1.2} ${cy+e*0.4} Q${cx-e*0.3} ${cy-e*0.5} ${cx+e*1.2} ${cy-e*0.1}" fill="none" stroke="#e0f0ff" stroke-width="${e*0.6}" stroke-linecap="round" opacity="0.8"/>
          <path d="M${cx-e*0.8} ${cy+e*0.8} Q${cx+e*0.2} ${cy+e*0.1} ${cx+e*1.0} ${cy+e*0.6}" fill="none" stroke="#d5ebff" stroke-width="${e*0.4}" stroke-linecap="round" opacity="0.7"/>
          
          <!-- Plaque de glace brillante -->
          <ellipse cx="${cx-e*0.15}" cy="${cy-e*0.2}" rx="${e*0.5}" ry="${e*0.2}" fill="#ffffff" opacity="0.6" transform="rotate(-15,${cx-e*0.15},${cy-e*0.2})"/>
          
          <!-- Cristaux / Éclats de givre -->
          <line x1="${cx+e*0.25}" y1="${cy-e*0.45}" x2="${cx+e*0.25}" y2="${cy-e*0.15}" stroke="#ffffff" stroke-width="${e*0.06}" stroke-linecap="round"/>
          <line x1="${cx+e*0.1}" y1="${cy-e*0.3}" x2="${cx+e*0.4}" y2="${cy-e*0.3}" stroke="#ffffff" stroke-width="${e*0.06}" stroke-linecap="round"/>
          <line x1="${cx-e*0.35}" y1="${cy+e*0.3}" x2="${cx-e*0.15}" y2="${cy+e*0.3}" stroke="#ffffff" stroke-width="${e*0.04}" stroke-linecap="round" opacity="0.7"/>
        </g>

        <!-- Contour hexagone -->
        <polygon points="${pts}" fill="none" stroke="#9bbfe0" stroke-width="${e*0.1}"/>
      `;
    }
  },

  {
    id: 'lave',
    label: 'Lave',
    labelTerrain: 'Lave',
    categorie: 'terrain',
    couleur: '#c84010',
    rendu: (cx, cy, e) => {
      const r = e * 1.52;
      const pts = hexPoints(cx, cy, r);
      return `
        <polygon points="${pts}" fill="#1a0a00" stroke="none"/>
        <!-- Coulées de lave -->
        <path d="M ${cx-e*0.2} ${cy-e*1.2} Q ${cx-e*0.4} ${cy-e*0.5} ${cx-e*0.1} ${cy} Q ${cx+e*0.1} ${cy+e*0.5} ${cx-e*0.3} ${cy+e*1.2}" stroke="#c84010" stroke-width="${e*0.35}" fill="none" opacity="0.9"/>
        <path d="M ${cx+e*0.4} ${cy-e*1.0} Q ${cx+e*0.5} ${cy-e*0.3} ${cx+e*0.2} ${cy+e*0.2} Q ${cx} ${cy+e*0.7} ${cx+e*0.4} ${cy+e*1.0}" stroke="#e85020" stroke-width="${e*0.2}" fill="none" opacity="0.7"/>
        <!-- Points lumineux -->
        <circle cx="${cx-e*0.1}" cy="${cy}" r="${e*0.1}" fill="#ff8040" opacity="0.9"/>
        <circle cx="${cx+e*0.2}" cy="${cy-e*0.3}" r="${e*0.07}" fill="#ff6020" opacity="0.7"/>
        <!-- Lave en fusion (centre) -->
        <ellipse cx="${cx}" cy="${cy+e*0.1}" rx="${e*0.25}" ry="${e*0.15}" fill="#d05010" opacity="0.8"/>
        <ellipse cx="${cx}" cy="${cy+e*0.1}" rx="${e*0.12}" ry="${e*0.07}" fill="#ff7030" opacity="0.9"/>
      `;
    }
  },

  // ═══════════════════════════════════════════
  // STRUCTURES — éléments construits
  // ═══════════════════════════════════════════

  {
    id: 'mur',
    label: 'Mur / Rempart',
    categorie: 'structure',
    couleur: '#8a8a8a',
    rendu: (cx, cy, e) => `
      <rect x="${cx - e * 0.55}" y="${cy - e * 0.4}" width="${e * 1.1}" height="${e * 0.8}" fill="#8a8a8a" stroke="#4a4a4a" stroke-width="1.5" rx="${e * 0.05}" />
      <line x1="${cx - e * 0.55}" y1="${cy - e * 0.13}" x2="${cx + e * 0.55}" y2="${cy - e * 0.13}" stroke="#4a4a4a" stroke-width="1" />
      <line x1="${cx - e * 0.55}" y1="${cy + e * 0.14}" x2="${cx + e * 0.55}" y2="${cy + e * 0.14}" stroke="#4a4a4a" stroke-width="1" />
      <line x1="${cx - e * 0.18}" y1="${cy - e * 0.4}" x2="${cx - e * 0.18}" y2="${cy - e * 0.13}" stroke="#4a4a4a" stroke-width="1" />
      <line x1="${cx + e * 0.18}" y1="${cy - e * 0.4}" x2="${cx + e * 0.18}" y2="${cy - e * 0.13}" stroke="#4a4a4a" stroke-width="1" />
      <line x1="${cx}" y1="${cy - e * 0.13}" x2="${cx}" y2="${cy + e * 0.14}" stroke="#4a4a4a" stroke-width="1" />
      <line x1="${cx - e * 0.36}" y1="${cy - e * 0.13}" x2="${cx - e * 0.36}" y2="${cy + e * 0.14}" stroke="#4a4a4a" stroke-width="1" />
      <line x1="${cx + e * 0.36}" y1="${cy - e * 0.13}" x2="${cx + e * 0.36}" y2="${cy + e * 0.14}" stroke="#4a4a4a" stroke-width="1" />
      <line x1="${cx - e * 0.18}" y1="${cy + e * 0.14}" x2="${cx - e * 0.18}" y2="${cy + e * 0.4}" stroke="#4a4a4a" stroke-width="1" />
      <line x1="${cx + e * 0.18}" y1="${cy + e * 0.14}" x2="${cx + e * 0.18}" y2="${cy + e * 0.4}" stroke="#4a4a4a" stroke-width="1" />
    `
  },

  {
    id: 'pont',
    label: 'Pont',
    categorie: 'structure',
    couleur: '#9a7a4a',
    rendu: (cx, cy, e) => `
      <g transform="translate(${cx}, ${cy}) scale(1.5) translate(${-cx}, ${-cy})">
        <rect x="${cx - e * 0.6}" y="${cy - e * 0.15}" width="${e * 1.2}" height="${e * 0.3}" fill="#9a7a4a" stroke="#5a3a22" stroke-width="1.2" />
        <line x1="${cx - e * 0.45}" y1="${cy - e * 0.15}" x2="${cx - e * 0.45}" y2="${cy + e * 0.15}" stroke="#5a3a22" stroke-width="1" />
        <line x1="${cx - e * 0.15}" y1="${cy - e * 0.15}" x2="${cx - e * 0.15}" y2="${cy + e * 0.15}" stroke="#5a3a22" stroke-width="1" />
        <line x1="${cx + e * 0.15}" y1="${cy - e * 0.15}" x2="${cx + e * 0.15}" y2="${cy + e * 0.15}" stroke="#5a3a22" stroke-width="1" />
        <line x1="${cx + e * 0.45}" y1="${cy - e * 0.15}" x2="${cx + e * 0.45}" y2="${cy + e * 0.15}" stroke="#5a3a22" stroke-width="1" />
        <line x1="${cx - e * 0.6}" y1="${cy - e * 0.25}" x2="${cx + e * 0.6}" y2="${cy - e * 0.25}" stroke="#6a4a2a" stroke-width="${e * 0.08}" />
        <line x1="${cx - e * 0.6}" y1="${cy + e * 0.25}" x2="${cx + e * 0.6}" y2="${cy + e * 0.25}" stroke="#6a4a2a" stroke-width="${e * 0.08}" />
      </g>
    `
  },

  {
    id: 'porte',
    label: 'Porte / Entrée',
    categorie: 'structure',
    couleur: '#8a6238',
    rendu: (cx, cy, e) => `
      <rect x="${cx - e * 0.32}" y="${cy - e * 0.5}" width="${e * 0.64}" height="${e * 1.0}" rx="${e * 0.3}" fill="#5a3a22" stroke="#2e1f12" stroke-width="1.5" />
      <rect x="${cx - e * 0.22}" y="${cy - e * 0.38}" width="${e * 0.44}" height="${e * 0.82}" rx="${e * 0.2}" fill="#8a6238" />
      <!-- Planches de bois -->
      <line x1="${cx - e * 0.22}" y1="${cy - e * 0.1}" x2="${cx + e * 0.22}" y2="${cy - e * 0.1}" stroke="#6a4a28" stroke-width="1"/>
      <line x1="${cx - e * 0.22}" y1="${cy + e * 0.15}" x2="${cx + e * 0.22}" y2="${cy + e * 0.15}" stroke="#6a4a28" stroke-width="1"/>
      <circle cx="${cx + e * 0.1}" cy="${cy + e * 0.05}" r="${e * 0.06}" fill="#2e1f12" />
    `
  },

  {
    id: 'tente',
    label: 'Tente / Camp',
    categorie: 'structure',
    couleur: '#2e6f40',
    rendu: (cx, cy, e) => `
      <ellipse cx="${cx}" cy="${cy + e * 0.3}" rx="${e * 0.55}" ry="${e * 0.12}" fill="rgba(0,0,0,0.2)" />
      <polygon points="${cx},${cy - e * 0.4} ${cx - e * 0.5},${cy + e * 0.3} ${cx},${cy + e * 0.35}" fill="#3a8a4e" stroke="#1a5a2e" stroke-width="1"/>
      <polygon points="${cx},${cy - e * 0.4} ${cx + e * 0.5},${cy + e * 0.3} ${cx},${cy + e * 0.35}" fill="#255c33" stroke="#1a5a2e" stroke-width="1"/>
      <polygon points="${cx},${cy - e * 0.05} ${cx - e * 0.2},${cy + e * 0.35} ${cx + e * 0.2},${cy + e * 0.35}" fill="#14301b" />
      <!-- Piquet central -->
      <line x1="${cx}" y1="${cy - e*0.4}" x2="${cx}" y2="${cy - e*0.55}" stroke="#a08050" stroke-width="${e*0.06}"/>
    `
  },

  {
    id: 'echelle',
    label: 'Échelle',
    categorie: 'structure',
    couleur: '#b08050',
    rendu: (cx, cy, e) => `
      <line x1="${cx - e * 0.22}" y1="${cy - e * 0.55}" x2="${cx - e * 0.22}" y2="${cy + e * 0.55}" stroke="#8a5a32" stroke-width="${e * 0.08}" stroke-linecap="round" />
      <line x1="${cx + e * 0.22}" y1="${cy - e * 0.55}" x2="${cx + e * 0.22}" y2="${cy + e * 0.55}" stroke="#8a5a32" stroke-width="${e * 0.08}" stroke-linecap="round" />
      <line x1="${cx - e * 0.22}" y1="${cy - e * 0.35}" x2="${cx + e * 0.22}" y2="${cy - e * 0.35}" stroke="#b08050" stroke-width="${e * 0.06}" />
      <line x1="${cx - e * 0.22}" y1="${cy - e * 0.12}" x2="${cx + e * 0.22}" y2="${cy - e * 0.12}" stroke="#b08050" stroke-width="${e * 0.06}" />
      <line x1="${cx - e * 0.22}" y1="${cy + e * 0.11}" x2="${cx + e * 0.22}" y2="${cy + e * 0.11}" stroke="#b08050" stroke-width="${e * 0.06}" />
      <line x1="${cx - e * 0.22}" y1="${cy + e * 0.34}" x2="${cx + e * 0.22}" y2="${cy + e * 0.34}" stroke="#b08050" stroke-width="${e * 0.06}" />
    `
  },

  {
    id: 'tonneau',
    label: 'Tonneau / Provisions',
    categorie: 'structure',
    couleur: '#9a6a32',
    rendu: (cx, cy, e) => `
      <rect x="${cx - e * 0.32}" y="${cy - e * 0.45}" width="${e * 0.64}" height="${e * 0.9}" rx="${e * 0.18}" fill="#9a6a32" stroke="#5a3a18" stroke-width="1.5" />
      <line x1="${cx - e * 0.32}" y1="${cy - e * 0.2}" x2="${cx + e * 0.32}" y2="${cy - e * 0.2}" stroke="#5a3a18" stroke-width="1.5" />
      <line x1="${cx - e * 0.32}" y1="${cy + e * 0.2}" x2="${cx + e * 0.32}" y2="${cy + e * 0.2}" stroke="#5a3a18" stroke-width="1.5" />
      <line x1="${cx}" y1="${cy - e * 0.45}" x2="${cx}" y2="${cy + e * 0.45}" stroke="#7a5020" stroke-width="1" opacity="0.5"/>
    `
  },

  {
    id: 'table',
    label: 'Table / Meuble',
    categorie: 'structure',
    couleur: '#8a6238',
    rendu: (cx, cy, e) => `
      <ellipse cx="${cx}" cy="${cy - e * 0.1}" rx="${e * 0.5}" ry="${e * 0.2}" fill="#8a6238" stroke="#4a2f18" stroke-width="1.5" />
      <line x1="${cx - e * 0.35}" y1="${cy}" x2="${cx - e * 0.3}" y2="${cy + e * 0.4}" stroke="#8a6238" stroke-width="${e * 0.08}" />
      <line x1="${cx + e * 0.35}" y1="${cy}" x2="${cx + e * 0.3}" y2="${cy + e * 0.4}" stroke="#8a6238" stroke-width="${e * 0.08}" />
      <!-- Objets sur la table -->
      <circle cx="${cx-e*0.15}" cy="${cy-e*0.15}" r="${e*0.06}" fill="#c0a060"/>
      <rect x="${cx+e*0.05}" y="${cy-e*0.25}" width="${e*0.12}" height="${e*0.15}" fill="#d0b070" rx="${e*0.02}"/>
    `
  },

  // ═══════════════════════════════════════════
  // OBJETS — éléments interactifs / notables
  // ═══════════════════════════════════════════

  {
    id: 'coffre',
    label: 'Coffre',
    categorie: 'objet',
    couleur: '#7a5a32',
    rendu: (cx, cy, e) => `
      <!-- Ombre -->
      <ellipse cx="${cx}" cy="${cy+e*0.55}" rx="${e*0.45}" ry="${e*0.1}" fill="rgba(0,0,0,0.35)"/>
      <!-- Corps du coffre -->
      <rect x="${cx - e * 0.4}" y="${cy - e * 0.05}" width="${e * 0.8}" height="${e * 0.4}" fill="#7a5a32" stroke="#3a2812" stroke-width="1.5" />
      <!-- Couvercle bombé -->
      <rect x="${cx - e * 0.4}" y="${cy - e * 0.3}" width="${e * 0.8}" height="${e * 0.28}" rx="${e * 0.04}" fill="#8f6a3c" stroke="#3a2812" stroke-width="1.5" />
      <!-- Ferrure horizontale -->
      <rect x="${cx-e*0.42}" y="${cy-e*0.08}" width="${e*0.84}" height="${e*0.07}" fill="#c0a050" stroke="#8a7030" stroke-width="0.8"/>
      <!-- Serrure -->
      <rect x="${cx - e * 0.07}" y="${cy - e * 0.12}" width="${e * 0.14}" height="${e * 0.18}" fill="#d4af37" stroke="#8a7020" stroke-width="1"/>
      <circle cx="${cx}" cy="${cy - e * 0.06}" r="${e * 0.045}" fill="#2e1f12" />
      <!-- Rivets -->
      <circle cx="${cx-e*0.32}" cy="${cy-e*0.24}" r="${e*0.04}" fill="#c0a050"/>
      <circle cx="${cx+e*0.32}" cy="${cy-e*0.24}" r="${e*0.04}" fill="#c0a050"/>
      <circle cx="${cx-e*0.32}" cy="${cy+e*0.28}" r="${e*0.04}" fill="#c0a050"/>
      <circle cx="${cx+e*0.32}" cy="${cy+e*0.28}" r="${e*0.04}" fill="#c0a050"/>
    `
  },

  {
    id: 'tresor',
    label: 'Trésor',
    categorie: 'objet',
    couleur: '#d4af37',
    rendu: (cx, cy, e) => `
      <ellipse cx="${cx}" cy="${cy+e*0.55}" rx="${e*0.48}" ry="${e*0.1}" fill="rgba(0,0,0,0.3)"/>
      <!-- Coffre ouvert -->
      <rect x="${cx - e * 0.42}" y="${cy - e * 0.05}" width="${e * 0.84}" height="${e * 0.45}" fill="#6b4a22" stroke="#3a2812" stroke-width="1.5" />
      <path d="M ${cx - e * 0.42} ${cy - e * 0.05}
               Q ${cx} ${cy - e * 0.45}, ${cx + e * 0.42} ${cy - e * 0.05} Z"
            fill="#8a6238" stroke="#3a2812" stroke-width="1.5" />
      <!-- Pièces d'or qui débordent -->
      <circle cx="${cx - e * 0.2}" cy="${cy + e * 0.05}" r="${e * 0.09}" fill="#f0cf50" stroke="#a08020" stroke-width="0.8"/>
      <circle cx="${cx + e * 0.15}" cy="${cy + e * 0.08}" r="${e * 0.08}" fill="#d4af37" stroke="#a08020" stroke-width="0.8"/>
      <circle cx="${cx}" cy="${cy}" r="${e * 0.1}" fill="#f0d060" stroke="#a08020" stroke-width="0.8"/>
      <circle cx="${cx - e * 0.05}" cy="${cy + e * 0.2}" r="${e * 0.07}" fill="#e0bf40" stroke="#a08020" stroke-width="0.6"/>
      <!-- Gemme -->
      <polygon points="${cx+e*0.28},${cy-e*0.02} ${cx+e*0.22},${cy+e*0.08} ${cx+e*0.34},${cy+e*0.08}" fill="#e040a0" stroke="#a02070" stroke-width="0.8"/>
    `
  },

  {
    id: 'ossements',
    label: 'Ossements',
    categorie: 'objet',
    couleur: '#d8d2c0',
    rendu: (cx, cy, e) => `
      <!-- Crâne -->
      <ellipse cx="${cx}" cy="${cy - e * 0.15}" rx="${e * 0.28}" ry="${e * 0.32}" fill="#e8e2d0" stroke="#a8a290" stroke-width="1.2" />
      <rect x="${cx-e*0.1}" y="${cy+e*0.14}" width="${e*0.2}" height="${e*0.12}" rx="${e*0.03}" fill="#e8e2d0" stroke="#a8a290" stroke-width="1"/>
      <circle cx="${cx - e * 0.1}" cy="${cy - e * 0.2}" r="${e * 0.07}" fill="#2a2520" />
      <circle cx="${cx + e * 0.1}" cy="${cy - e * 0.2}" r="${e * 0.07}" fill="#2a2520" />
      <!-- Nez -->
      <path d="M ${cx-e*0.04} ${cy-e*0.08} L ${cx} ${cy+e*0.02} L ${cx+e*0.04} ${cy-e*0.08}" stroke="#a8a290" stroke-width="1" fill="none"/>
      <!-- Os croisés -->
      <line x1="${cx - e * 0.4}" y1="${cy + e * 0.35}" x2="${cx + e * 0.4}" y2="${cy + e * 0.35}" stroke="#e8e2d0" stroke-width="${e * 0.14}" stroke-linecap="round" />
      <line x1="${cx - e * 0.4}" y1="${cy + e * 0.55}" x2="${cx + e * 0.4}" y2="${cy + e * 0.55}" stroke="#e8e2d0" stroke-width="${e * 0.14}" stroke-linecap="round" />
      <circle cx="${cx - e * 0.4}" cy="${cy + e * 0.35}" r="${e * 0.1}" fill="#e8e2d0" stroke="#a8a290" stroke-width="1" />
      <circle cx="${cx + e * 0.4}" cy="${cy + e * 0.35}" r="${e * 0.1}" fill="#e8e2d0" stroke="#a8a290" stroke-width="1" />
      <circle cx="${cx - e * 0.4}" cy="${cy + e * 0.55}" r="${e * 0.1}" fill="#e8e2d0" stroke="#a8a290" stroke-width="1" />
      <circle cx="${cx + e * 0.4}" cy="${cy + e * 0.55}" r="${e * 0.1}" fill="#e8e2d0" stroke="#a8a290" stroke-width="1" />
    `
  },

  {
    id: 'feu',
    label: 'Feu',
    categorie: 'objet',
    couleur: '#c4561f',
    rendu: (cx, cy, e) => `
      <path d="M ${cx} ${cy + e * 0.55} 
               C ${cx - e * 0.55} ${cy + e * 0.55}, ${cx - e * 0.65} ${cy + e * 0.05}, ${cx - e * 0.4} ${cy - e * 0.15}
               Q ${cx - e * 0.3} ${cy - e * 0.25}, ${cx - e * 0.35} ${cy - e * 0.1}
               C ${cx - e * 0.4} ${cy - e * 0.45}, ${cx - e * 0.2} ${cy - e * 0.35}, ${cx - e * 0.25} ${cy - e * 0.2}
               C ${cx - e * 0.3} ${cy - e * 0.65}, ${cx - e * 0.05} ${cy - e * 0.6}, ${cx - e * 0.05} ${cy - e * 0.8}
               C ${cx + e * 0.15} ${cy - e * 0.6}, ${cx + e * 0.15} ${cy - e * 0.4}, ${cx + e * 0.35} ${cy - e * 0.35}
               Q ${cx + e * 0.45} ${cy - e * 0.3}, ${cx + e * 0.35} ${cy - e * 0.15}
               C ${cx + e * 0.55} ${cy - e * 0.2}, ${cx + e * 0.65} ${cy + e * 0.1}, ${cx + e * 0.55} ${cy + e * 0.35}
               C ${cx + e * 0.45} ${cy + e * 0.55}, ${cx} ${cy + e * 0.55}, ${cx} ${cy + e * 0.55} Z" 
            fill="#c4561f" stroke="#8a3010" stroke-width="1.5" stroke-linejoin="round" />

      <path d="M ${cx} ${cy + e * 0.5}
               C ${cx - e * 0.3} ${cy + e * 0.5}, ${cx - e * 0.35} ${cy + e * 0.2}, ${cx - e * 0.2} ${cy + e * 0.1}
               Q ${cx - e * 0.1} ${cy + e * 0.05}, ${cx} ${cy - e * 0.15}
               Q ${cx + e * 0.1} ${cy + e * 0.05}, ${cx + e * 0.2} ${cy + e * 0.1}
               C ${cx + e * 0.35} ${cy + e * 0.2}, ${cx + e * 0.3} ${cy + e * 0.5}, ${cx} ${cy + e * 0.5} Z" 
            fill="#f0a030" />


    `
  },

  {
    id: 'loupe',
    label: 'Loupe / Recherche',
    categorie: 'objet',
    couleur: '#2f6f8f',
    rendu: (cx, cy, e) => `
      <line x1="${cx + e * 0.15}" y1="${cy + e * 0.15}" x2="${cx + e * 0.5}" y2="${cy + e * 0.5}" 
            stroke="#1c4a60" stroke-width="${e * 0.15}" stroke-linecap="round" />
            
      <circle cx="${cx - e * 0.1}" cy="${cy - e * 0.1}" r="${e * 0.3}" 
              fill="#ffffff" fill-opacity="0.2" stroke="#1c4a60" stroke-width="${e * 0.12}" />
    `
  },

  {
    id: 'piege',
    label: 'Piège',
    categorie: 'objet',
    couleur: '#8a3030',
    rendu: (cx, cy, e) => `
      <!-- Mâchoires du piège -->
      <path d="M ${cx-e*0.5} ${cy+e*0.1} L ${cx-e*0.1} ${cy-e*0.4} L ${cx} ${cy+e*0.05}" fill="#6a2020" stroke="#3a1010" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M ${cx+e*0.5} ${cy+e*0.1} L ${cx+e*0.1} ${cy-e*0.4} L ${cx} ${cy+e*0.05}" fill="#6a2020" stroke="#3a1010" stroke-width="1.5" stroke-linejoin="round"/>
      <!-- Dents -->
      <path d="M ${cx-e*0.5} ${cy+e*0.1} L ${cx-e*0.4} ${cy-e*0.1} L ${cx-e*0.3} ${cy+e*0.1} L ${cx-e*0.2} ${cy-e*0.15} L ${cx-e*0.1} ${cy+e*0.1}" stroke="#c04040" stroke-width="${e*0.06}" fill="none"/>
      <path d="M ${cx+e*0.1} ${cy+e*0.1} L ${cx+e*0.2} ${cy-e*0.15} L ${cx+e*0.3} ${cy+e*0.1} L ${cx+e*0.4} ${cy-e*0.1} L ${cx+e*0.5} ${cy+e*0.1}" stroke="#c04040" stroke-width="${e*0.06}" fill="none"/>
      <!-- Ressort central -->
      <circle cx="${cx}" cy="${cy+e*0.25}" r="${e*0.12}" fill="#8a6a30" stroke="#5a4020" stroke-width="1.2"/>
      <!-- Plaque de déclenchement -->
      <ellipse cx="${cx}" cy="${cy+e*0.08}" rx="${e*0.2}" ry="${e*0.08}" fill="#a08040" stroke="#605020" stroke-width="1"/>
    `
  },

  {
    id: 'parchemin',
    label: 'Parchemin / Note',
    categorie: 'objet',
    couleur: '#d4b878',
    rendu: (cx, cy, e) => `
      <!-- Rouleau -->
      <ellipse cx="${cx}" cy="${cy-e*0.42}" rx="${e*0.38}" ry="${e*0.1}" fill="#c8a860" stroke="#8a7040" stroke-width="1"/>
      <ellipse cx="${cx}" cy="${cy+e*0.42}" rx="${e*0.38}" ry="${e*0.1}" fill="#c8a860" stroke="#8a7040" stroke-width="1"/>
      <rect x="${cx-e*0.38}" y="${cy-e*0.42}" width="${e*0.76}" height="${e*0.84}" fill="#e0c878" stroke="none"/>
      <ellipse cx="${cx}" cy="${cy-e*0.42}" rx="${e*0.38}" ry="${e*0.1}" fill="#d4b060" stroke="#8a7040" stroke-width="1"/>
      <!-- Lignes d'écriture -->
      <line x1="${cx-e*0.25}" y1="${cy-e*0.22}" x2="${cx+e*0.25}" y2="${cy-e*0.22}" stroke="#8a7040" stroke-width="${e*0.045}" opacity="0.7"/>
      <line x1="${cx-e*0.25}" y1="${cy-e*0.06}" x2="${cx+e*0.25}" y2="${cy-e*0.06}" stroke="#8a7040" stroke-width="${e*0.045}" opacity="0.7"/>
      <line x1="${cx-e*0.25}" y1="${cy+e*0.1}" x2="${cx+e*0.25}" y2="${cy+e*0.1}" stroke="#8a7040" stroke-width="${e*0.045}" opacity="0.7"/>
      <line x1="${cx-e*0.25}" y1="${cy+e*0.26}" x2="${cx+e*0.12}" y2="${cy+e*0.26}" stroke="#8a7040" stroke-width="${e*0.045}" opacity="0.5"/>
      <!-- Ruban de fermeture -->
      <rect x="${cx-e*0.04}" y="${cy-e*0.48}" width="${e*0.08}" height="${e*0.96}" fill="#c04040" opacity="0.6"/>
    `
  },

  {
    id: 'debris_bois',
    label: 'Débris',
    categorie: 'objet',
    couleur: '#8a5a36',
    rendu: (cx, cy, e) => `
      <line x1="${cx - e * 0.4}" y1="${cy + e * 0.2}" x2="${cx + e * 0.3}" y2="${cy - e * 0.3}" stroke="#8a5a36" stroke-width="${e * 0.12}" stroke-linecap="round" />
      <line x1="${cx - e * 0.2}" y1="${cy + e * 0.05}" x2="${cx + e * 0.2}" y2="${cy - e * 0.22}" stroke="#5c3a21" stroke-width="${e * 0.02}" />
      <line x1="${cx - e * 0.1}" y1="${cy - e * 0.3}" x2="${cx + e * 0.4}" y2="${cy + e * 0.1}" stroke="#a67246" stroke-width="${e * 0.09}" stroke-linecap="round" />
      <polygon points="${cx - e * 0.3},${cy - e * 0.05} ${cx - e * 0.1},${cy - e * 0.1} ${cx - e * 0.2},${cy + e * 0.1}" fill="#704323" />
      <line x1="${cx-e*0.05}" y1="${cy+e*0.35}" x2="${cx+e*0.35}" y2="${cy-e*0.05}" stroke="#7a4a28" stroke-width="${e*0.07}" stroke-linecap="round"/>
    `
  },
];

export function getTypeDecor(id: string | null | undefined): TypeDecor | undefined {
  if (!id) return undefined;
  return TYPES_DECOR.find(t => t.id === id);
}

/** Retourne le label terrain d'un décor, ou son label par défaut */
export function getLabelTerrain(id: string | null | undefined): string | null {
  if (!id) return null;
  const type = TYPES_DECOR.find(t => t.id === id);
  return type?.labelTerrain ?? type?.label ?? null;
}