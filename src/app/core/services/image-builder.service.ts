import { Injectable } from '@angular/core';
import { IP_ADDRESS } from '../config/constante';

@Injectable({
  providedIn: 'root'
})
export class ImageBuilderService {
  private readonly baseUrl = "http://" + IP_ADDRESS;

  constructor() { }

  /**
   * Construit l'URL complète d'une image à partir du chemin stocké en base
   * (ex: "/images/affiche/mon image.png" ou ":3004/images/affiche/café.png").
   *
   * Le nom de fichier est nettoyé et encodé segment par segment : les espaces,
   * accents, '#', '?' ou '%' dans un nom de fichier ne cassent plus l'URL.
   * Attention : le serveur tourne sous Linux, la casse du nom (et de l'extension)
   * doit correspondre exactement au fichier sur le disque.
   */
  generateImageUrl(url_fin: string): string {
    if (!url_fin) return '';

    const brut = url_fin.trim().replace(/\\/g, '/');

    // data: (images générées du mode démo) ou blob: : tels quels
    if (/^(data|blob):/i.test(url_fin.trim())) return url_fin.trim();

    // URL déjà absolue : on la laisse telle quelle
    if (/^https?:\/\//i.test(brut)) return brut;

    // Port optionnel au début (":3004/images/...")
    const m = brut.match(/^(:\d+)?(.*)$/);
    const port = m?.[1] ?? '';
    let chemin = m?.[2] ?? '';

    if (!chemin.startsWith('/')) chemin = '/' + chemin;

    const encode = chemin
      .split('/')
      .map(segment => {
        try { segment = decodeURIComponent(segment); } catch { /* segment non encodé */ }
        return encodeURIComponent(segment);
      })
      .join('/');

    return `${this.baseUrl}${port}${encode}`;
  }
}