#!/usr/bin/env python3
"""Nouveau design Art Deco + deperissement a 4 niveaux pour le projet JDR.

Usage (Python 3.8+, aucune dependance) :
    python appliquer_design.py                 # depuis la racine du projet
    python appliquer_design.py chemin/du/jdr
    python appliquer_design.py --verifier      # controle sans rien ecrire

Rien n'est ecrit si un seul fichier ne correspond pas a ce qui est attendu.
Les fichiers modifies sont d'abord copies dans _sauvegarde_design/.
"""
import sys
import time
from pathlib import Path

# Fichiers ajoutes : chemin -> contenu
NOUVEAUX = {
'public/decor/cadre.svg': '''\
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120"><g fill="none" stroke="#c9a45c"><path d="M40 1h40M40 119h40M1 40v40M119 40v40" stroke-width="1.4"/><g stroke-width="1.4"><path id="c" d="M1 40V1h39M7 40V26H14V14H26V7H40"/><path d="M119 40V1H80M113 40V26h-7V14H94V7H80"/><path d="M1 80v39h39M7 80V94h7v12h12v7h14"/><path d="M119 80v39H80M113 80V94h-7v12H94v7H80"/></g></g><g fill="#c9a45c"><path d="M14 8l5 6-5 6-5-6zM106 8l5 6-5 6-5-6zM14 100l5 6-5 6-5-6zM106 100l5 6-5 6-5-6z"/></g></svg>
''',

'public/decor/coulures.svg': '''\
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 130" width="600" height="130"><path d="M0 0H600V6L570 6C565 7 565 11 565 16L563.7 21C566.3 34 555.4 34 558.0 21L556 16C556 11 556 7 551 6L508 6C503 7 503 11 503 16L500.7 23C503.9 36 490.0 36 493.2 23L491 16C491 11 491 7 486 6L459 6C454 7 454 11 454 16L451.5 31C455.2 44 438.2 44 441.9 31L439 16C439 11 439 7 434 6L419 6C414 7 414 11 414 16L412.8 33C415.4 46 404.6 46 407.2 33L406 16C406 11 406 7 401 6L389 6C384 7 384 11 384 16L381.9 78C385.2 91 370.8 91 374.0 78L372 16C372 11 372 7 367 6L326 6C321 7 321 11 321 16L319.1 79C322.5 92 307.2 92 310.6 79L308 16C308 11 308 7 303 6L259 6C254 7 254 11 254 16L252.0 92C255.2 105 240.5 105 243.8 92L242 16C242 11 242 7 237 6L222 6C217 7 217 11 217 16L214.8 42C218.4 55 201.7 55 205.4 42L203 16C203 11 203 7 198 6L152 6C147 7 147 11 147 16L145.5 81C148.0 94 137.3 94 139.9 81L138 16C138 11 138 7 133 6L93 6C88 7 88 11 88 16L85.8 75C88.6 88 76.3 88 79.1 75L77 16C77 11 77 7 72 6L29 6C24 7 24 11 24 16L21.8 100C24.9 113 11.2 113 14.3 100L12 16C12 11 12 7 7 6L0 6Z" fill="#2b0505"/></svg>
''',

'public/decor/filet.svg': '''\
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 16" width="240" height="16"><g stroke="#c9a45c" fill="none"><path d="M0 8h94M146 8h94" stroke-width="1"/><path d="M40 4.5h54M146 4.5h54M40 11.5h54M146 11.5h54" stroke-width=".5" opacity=".6"/><path d="M120 1l7 7-7 7-7-7z" stroke-width="1.2"/><path d="M120 5l3 3-3 3-3-3z" fill="#c9a45c"/><path d="M103 8l4-4 4 4-4 4zM129 8l4-4 4 4-4 4z" fill="#c9a45c" stroke="none"/></g></svg>
''',

'public/decor/fissures.svg': '''\
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400"><g fill="none" stroke-linecap="round"><path d="M22.7 -47.0L24.5 -60.9" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.97"/><path d="M24.5 -60.9L32.7 -72.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.83"/><path d="M32.7 -72.3L42.4 -82.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.69"/><path d="M42.4 -82.3L53.0 -91.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.55"/><path d="M53.0 -91.5L58.2 -104.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.41"/><path d="M58.2 -104.5L64.6 -117.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.35"/><path d="M-1.5 -61.2L-10.9 -71.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.97"/><path d="M-10.9 -71.5L-22.3 -79.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.81"/><path d="M-22.3 -79.7L-30.3 -91.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.65"/><path d="M-30.3 -91.2L-41.7 -99.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.48"/><path d="M-41.7 -99.2L-52.4 -108.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.35"/><path d="M-22.1 -80.1L-35.8 -77.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.97"/><path d="M-35.8 -77.2L-49.6 -74.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.77"/><path d="M-49.6 -74.8L-63.5 -76.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.58"/><path d="M-63.5 -76.7L-77.4 -78.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.39"/><path d="M-39.0 -118.1L-27.1 -125.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.97"/><path d="M-27.1 -125.4L-13.7 -129.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.65"/><path d="M15.3 0.3L26.2 -8.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.76"/><path d="M26.2 -8.5L31.7 -21.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.64"/><path d="M31.7 -21.4L30.3 -35.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.53"/><path d="M30.3 -35.3L22.7 -47.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.41"/><path d="M22.7 -47.0L10.4 -53.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.29"/><path d="M10.4 -53.8L-1.5 -61.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.17"/><path d="M-1.5 -61.2L-12.0 -70.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.06"/><path d="M-12.0 -70.4L-22.1 -80.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.94"/><path d="M-22.1 -80.1L-26.7 -93.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.82"/><path d="M-26.7 -93.3L-34.8 -104.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.70"/><path d="M-34.8 -104.8L-39.0 -118.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.59"/><path d="M-39.0 -118.1L-46.2 -130.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.47"/><path d="M-46.2 -130.2L-57.7 -138.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.35"/><path d="M-57.7 -138.2L-66.4 -149.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.35"/><path d="M37.0 32.3L50.7 35.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.97"/><path d="M50.7 35.1L63.7 40.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.85"/><path d="M63.7 40.4L77.6 39.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.73"/><path d="M77.6 39.0L91.5 40.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.61"/><path d="M91.5 40.7L105.0 44.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.48"/><path d="M105.0 44.7L114.4 55.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.36"/><path d="M114.4 55.0L119.7 68.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.35"/><path d="M45.6 58.8L36.5 69.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.97"/><path d="M36.5 69.4L27.4 80.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.83"/><path d="M27.4 80.0L22.0 92.9" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.69"/><path d="M22.0 92.9L19.7 106.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.55"/><path d="M19.7 106.7L14.0 119.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.41"/><path d="M14.0 119.5L9.6 132.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.35"/><path d="M49.3 99.3L42.6 111.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.97"/><path d="M42.6 111.6L37.1 124.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.77"/><path d="M37.1 124.4L33.6 138.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.58"/><path d="M33.6 138.0L24.8 148.9" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.39"/><path d="M47.5 113.2L52.8 126.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.97"/><path d="M52.8 126.1L64.0 134.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.73"/><path d="M64.0 134.6L71.4 146.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.48"/><path d="M28.0 6.2L34.6 18.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.76"/><path d="M34.6 18.5L37.0 32.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.63"/><path d="M37.0 32.3L42.6 45.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.51"/><path d="M42.6 45.1L45.6 58.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.38"/><path d="M45.6 58.8L42.4 72.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.26"/><path d="M42.4 72.4L44.2 86.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.13"/><path d="M44.2 86.3L49.3 99.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.01"/><path d="M49.3 99.3L47.5 113.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.88"/><path d="M47.5 113.2L50.6 126.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.75"/><path d="M50.6 126.8L58.6 138.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.63"/><path d="M58.6 138.3L65.2 150.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.50"/><path d="M65.2 150.7L76.2 159.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.38"/><path d="M76.2 159.3L81.7 172.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.35"/><path d="M155.0 116.7L153.3 130.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.97"/><path d="M153.3 130.6L151.8 144.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.65"/><path d="M169.0 117.8L175.3 130.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.97"/><path d="M175.3 130.3L178.9 143.9" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.65"/><path d="M78.7 87.2L92.5 89.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.76"/><path d="M92.5 89.7L103.5 98.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.58"/><path d="M103.5 98.4L117.2 101.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.41"/><path d="M117.2 101.2L131.2 102.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.23"/><path d="M131.2 102.1L143.0 109.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.06"/><path d="M143.0 109.6L155.0 116.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.88"/><path d="M155.0 116.7L169.0 117.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.70"/><path d="M169.0 117.8L182.9 119.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.53"/><path d="M182.9 119.2L194.5 127.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.35"/><path d="M93.0 125.9L79.9 130.9" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.76"/><path d="M79.9 130.9L69.0 139.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.54"/><path d="M69.0 139.6L57.9 148.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.32"/><path d="M57.9 148.3L46.0 155.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.10"/><path d="M46.0 155.5L32.4 159.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.88"/><path d="M32.4 159.0L20.4 166.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.66"/><path d="M20.4 166.3L6.7 169.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.44"/><path d="M58.3 213.3L50.8 225.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.76"/><path d="M50.8 225.1L39.0 232.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.32"/><path d="M39.0 232.5L27.3 240.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.88"/><path d="M51.6 225.5L56.1 238.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.76"/><path d="M56.1 238.7L61.0 251.9" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.17"/><path d="M1.3 1.3L15.3 0.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="3.20"/><path d="M15.3 0.3L28.0 6.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="3.07"/><path d="M28.0 6.2L38.7 15.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.93"/><path d="M38.7 15.2L45.0 27.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.80"/><path d="M45.0 27.7L48.6 41.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.67"/><path d="M48.6 41.2L53.8 54.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.53"/><path d="M53.8 54.2L59.2 67.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.40"/><path d="M59.2 67.1L68.7 77.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.27"/><path d="M68.7 77.5L78.7 87.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.13"/><path d="M78.7 87.2L86.6 98.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.00"/><path d="M86.6 98.8L90.9 112.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.87"/><path d="M90.9 112.1L93.0 125.9" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.73"/><path d="M93.0 125.9L95.3 139.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.60"/><path d="M95.3 139.7L90.1 152.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.47"/><path d="M90.1 152.8L85.4 165.9" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.33"/><path d="M85.4 165.9L79.1 178.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.20"/><path d="M79.1 178.5L69.1 188.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.07"/><path d="M69.1 188.2L60.8 199.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.93"/><path d="M60.8 199.5L58.3 213.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.80"/><path d="M58.3 213.3L51.6 225.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.67"/><path d="M51.6 225.5L41.3 235.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.53"/><path d="M41.3 235.0L28.5 240.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.40"/><path d="M28.5 240.7L16.4 247.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.35"/><path d="M86.6 -19.1L90.0 -32.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.73"/><path d="M90.0 -32.7L97.9 -44.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.54"/><path d="M97.9 -44.2L101.8 -57.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.36"/><path d="M19.3 22.2L32.6 17.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.32"/><path d="M32.6 17.8L46.3 15.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.20"/><path d="M46.3 15.2L60.0 12.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.08"/><path d="M60.0 12.1L71.6 4.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.96"/><path d="M71.6 4.2L77.6 -8.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.84"/><path d="M77.6 -8.4L86.6 -19.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.72"/><path d="M86.6 -19.1L92.3 -31.9" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.60"/><path d="M92.3 -31.9L94.2 -45.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.48"/><path d="M94.2 -45.8L92.4 -59.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.36"/><path d="M92.4 -59.7L85.3 -71.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.35"/><path d="M79.9 85.9L93.5 89.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.73"/><path d="M93.5 89.0L107.1 92.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.54"/><path d="M107.1 92.4L120.5 96.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.36"/><path d="M78.6 99.8L89.6 108.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.73"/><path d="M89.6 108.5L97.5 120.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.54"/><path d="M97.5 120.0L105.4 131.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.36"/><path d="M79.1 58.4L76.8 72.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.32"/><path d="M76.8 72.2L79.9 85.9" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.16"/><path d="M79.9 85.9L78.6 99.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.99"/><path d="M78.6 99.8L76.4 113.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.83"/><path d="M76.4 113.6L68.3 125.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.66"/><path d="M68.3 125.1L58.9 135.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.49"/><path d="M58.9 135.5L49.4 145.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.35"/><path d="M161.3 138.9L171.8 129.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.73"/><path d="M123.8 120.6L135.5 128.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.32"/><path d="M135.5 128.3L147.8 135.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.99"/><path d="M147.8 135.0L161.3 138.9" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.66"/><path d="M135.1 160.4L126.6 171.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.32"/><path d="M126.6 171.6L115.8 180.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.88"/><path d="M1.3 1.3L8.4 13.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.40"/><path d="M8.4 13.4L19.3 22.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.27"/><path d="M19.3 22.2L31.4 29.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.15"/><path d="M31.4 29.1L42.9 37.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.02"/><path d="M42.9 37.1L55.1 44.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.89"/><path d="M55.1 44.1L67.2 51.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.77"/><path d="M67.2 51.1L79.1 58.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.64"/><path d="M79.1 58.4L91.4 65.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.52"/><path d="M91.4 65.1L103.9 71.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.39"/><path d="M103.9 71.5L114.7 80.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.26"/><path d="M114.7 80.4L120.0 93.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.14"/><path d="M120.0 93.3L124.5 106.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.01"/><path d="M124.5 106.6L123.8 120.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.88"/><path d="M123.8 120.6L125.2 134.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.76"/><path d="M125.2 134.5L131.9 146.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.63"/><path d="M131.9 146.8L135.1 160.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.51"/><path d="M135.1 160.4L139.7 173.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.38"/><path d="M139.7 173.7L146.3 186.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.35"/><path d="M176.6 71.2L176.7 85.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.09"/><path d="M176.7 85.2L183.3 97.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.82"/><path d="M183.3 97.6L184.5 111.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.54"/><path d="M214.7 88.3L227.7 83.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.09"/><path d="M95.8 20.0L107.6 27.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.98"/><path d="M107.6 27.5L120.1 33.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.82"/><path d="M120.1 33.7L132.6 40.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.65"/><path d="M132.6 40.1L146.0 44.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.49"/><path d="M146.0 44.0L157.5 52.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.32"/><path d="M157.5 52.1L164.4 64.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.16"/><path d="M164.4 64.3L176.6 71.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.99"/><path d="M176.6 71.2L189.1 77.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.83"/><path d="M189.1 77.5L201.2 84.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.66"/><path d="M201.2 84.6L214.7 88.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.50"/><path d="M214.7 88.3L228.7 88.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.35"/><path d="M162.3 1.9L170.1 -9.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.98"/><path d="M170.1 -9.7L177.5 -21.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.76"/><path d="M177.5 -21.6L179.3 -35.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.54"/><path d="M179.3 -35.5L180.0 -49.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.32"/><path d="M180.0 -49.5L185.8 -62.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.10"/><path d="M185.8 -62.2L191.6 -75.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.88"/><path d="M191.6 -75.0L203.0 -83.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.66"/><path d="M203.0 -83.0L216.6 -86.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.44"/><path d="M214.4 -10.2L224.6 -0.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.09"/><path d="M224.6 -0.7L236.9 6.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.82"/><path d="M236.9 6.1L250.5 9.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.54"/><path d="M190.1 3.8L202.5 -2.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.98"/><path d="M202.5 -2.8L214.4 -10.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.73"/><path d="M214.4 -10.2L224.2 -20.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.49"/><path d="M224.2 -20.2L229.7 -33.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.24"/><path d="M229.7 -33.1L231.7 -46.9" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.99"/><path d="M231.7 -46.9L240.3 -58.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.74"/><path d="M240.3 -58.0L245.5 -71.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.50"/><path d="M199.0 -90.4L211.8 -96.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.09"/><path d="M208.4 -64.5L201.2 -76.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.98"/><path d="M201.2 -76.5L199.0 -90.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.49"/><path d="M199.0 -90.4L196.8 -104.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.99"/><path d="M203.3 -85.5L195.9 -97.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.09"/><path d="M197.1 -72.9L203.3 -85.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.98"/><path d="M203.3 -85.5L214.1 -94.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.32"/><path d="M174.7 -88.1L172.0 -101.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.98"/><path d="M1.3 1.3L8.8 13.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="3.60"/><path d="M8.8 13.2L21.2 19.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="3.47"/><path d="M21.2 19.6L32.6 27.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="3.33"/><path d="M32.6 27.7L46.5 29.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="3.20"/><path d="M46.5 29.6L59.1 35.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="3.07"/><path d="M59.1 35.7L73.1 36.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.93"/><path d="M73.1 36.0L85.4 29.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.80"/><path d="M85.4 29.4L95.8 20.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.67"/><path d="M95.8 20.0L109.3 16.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.53"/><path d="M109.3 16.3L122.9 13.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.40"/><path d="M122.9 13.1L136.3 9.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.27"/><path d="M136.3 9.1L148.3 1.9" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.13"/><path d="M148.3 1.9L162.3 1.9" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.00"/><path d="M162.3 1.9L176.1 4.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.87"/><path d="M176.1 4.0L190.1 3.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.73"/><path d="M190.1 3.8L203.8 0.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.60"/><path d="M203.8 0.6L213.8 -9.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.47"/><path d="M213.8 -9.2L223.5 -19.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.33"/><path d="M223.5 -19.2L229.5 -31.9" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.20"/><path d="M229.5 -31.9L228.0 -45.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.07"/><path d="M228.0 -45.8L220.6 -57.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.93"/><path d="M220.6 -57.7L208.4 -64.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.80"/><path d="M208.4 -64.5L197.1 -72.9" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.67"/><path d="M197.1 -72.9L187.9 -83.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.53"/><path d="M187.9 -83.4L174.7 -88.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.40"/><path d="M174.7 -88.1L160.9 -85.9" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.35"/><path d="M39.6 93.4L25.6 92.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.61"/><path d="M25.6 92.7L11.9 89.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.45"/><path d="M11.9 89.8L-1.6 93.3" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.35"/><path d="M29.4 133.7L29.2 147.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.61"/><path d="M44.6 52.8L46.2 66.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.10"/><path d="M46.2 66.7L45.5 80.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.96"/><path d="M45.5 80.7L39.6 93.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.83"/><path d="M39.6 93.4L39.0 107.4" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.69"/><path d="M39.0 107.4L34.7 120.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.55"/><path d="M34.7 120.7L29.4 133.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.41"/><path d="M29.4 133.7L30.1 147.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.35"/><path d="M134.3 98.8L144.7 108.1" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.61"/><path d="M129.9 112.0L116.0 110.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.61"/><path d="M123.4 73.8L131.9 85.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.10"/><path d="M131.9 85.0L134.3 98.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.83"/><path d="M134.3 98.8L129.9 112.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.55"/><path d="M148.5 61.5L150.5 47.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.10"/><path d="M150.5 47.7L155.8 34.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.73"/><path d="M160.1 53.7L173.6 57.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.10"/><path d="M173.6 57.5L187.4 55.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.73"/><path d="M1.3 1.3L10.3 12.0" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="2.00"/><path d="M10.3 12.0L16.0 24.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.88"/><path d="M16.0 24.8L21.3 37.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.76"/><path d="M21.3 37.8L31.9 46.9" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.65"/><path d="M31.9 46.9L44.6 52.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.53"/><path d="M44.6 52.8L57.4 58.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.41"/><path d="M57.4 58.5L71.2 61.2" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.29"/><path d="M71.2 61.2L83.6 67.6" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.18"/><path d="M83.6 67.6L95.6 74.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="1.06"/><path d="M95.6 74.8L109.5 75.9" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.94"/><path d="M109.5 75.9L123.4 73.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.82"/><path d="M123.4 73.8L136.0 67.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.71"/><path d="M136.0 67.8L148.5 61.5" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.59"/><path d="M148.5 61.5L160.1 53.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.47"/><path d="M160.1 53.7L173.2 48.7" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.35"/><path d="M173.2 48.7L184.8 40.8" stroke="#b9ad90" stroke-opacity="0.28" stroke-width="0.35"/><path d="M21.4 -48.3L23.2 -62.2" stroke="#000" stroke-opacity="0.95" stroke-width="0.97"/><path d="M23.2 -62.2L31.4 -73.6" stroke="#000" stroke-opacity="0.95" stroke-width="0.83"/><path d="M31.4 -73.6L41.1 -83.6" stroke="#000" stroke-opacity="0.95" stroke-width="0.69"/><path d="M41.1 -83.6L51.7 -92.8" stroke="#000" stroke-opacity="0.95" stroke-width="0.55"/><path d="M51.7 -92.8L56.9 -105.8" stroke="#000" stroke-opacity="0.95" stroke-width="0.41"/><path d="M56.9 -105.8L63.3 -118.3" stroke="#000" stroke-opacity="0.95" stroke-width="0.35"/><path d="M-2.8 -62.5L-12.2 -72.8" stroke="#000" stroke-opacity="0.95" stroke-width="0.97"/><path d="M-12.2 -72.8L-23.6 -81.0" stroke="#000" stroke-opacity="0.95" stroke-width="0.81"/><path d="M-23.6 -81.0L-31.6 -92.5" stroke="#000" stroke-opacity="0.95" stroke-width="0.65"/><path d="M-31.6 -92.5L-43.0 -100.5" stroke="#000" stroke-opacity="0.95" stroke-width="0.48"/><path d="M-43.0 -100.5L-53.7 -109.6" stroke="#000" stroke-opacity="0.95" stroke-width="0.35"/><path d="M-23.4 -81.4L-37.1 -78.5" stroke="#000" stroke-opacity="0.95" stroke-width="0.97"/><path d="M-37.1 -78.5L-50.9 -76.1" stroke="#000" stroke-opacity="0.95" stroke-width="0.77"/><path d="M-50.9 -76.1L-64.8 -78.0" stroke="#000" stroke-opacity="0.95" stroke-width="0.58"/><path d="M-64.8 -78.0L-78.7 -79.3" stroke="#000" stroke-opacity="0.95" stroke-width="0.39"/><path d="M-40.3 -119.4L-28.4 -126.7" stroke="#000" stroke-opacity="0.95" stroke-width="0.97"/><path d="M-28.4 -126.7L-15.0 -130.8" stroke="#000" stroke-opacity="0.95" stroke-width="0.65"/><path d="M14.0 -1.0L24.9 -9.8" stroke="#000" stroke-opacity="0.95" stroke-width="1.76"/><path d="M24.9 -9.8L30.4 -22.7" stroke="#000" stroke-opacity="0.95" stroke-width="1.64"/><path d="M30.4 -22.7L29.0 -36.6" stroke="#000" stroke-opacity="0.95" stroke-width="1.53"/><path d="M29.0 -36.6L21.4 -48.3" stroke="#000" stroke-opacity="0.95" stroke-width="1.41"/><path d="M21.4 -48.3L9.1 -55.1" stroke="#000" stroke-opacity="0.95" stroke-width="1.29"/><path d="M9.1 -55.1L-2.8 -62.5" stroke="#000" stroke-opacity="0.95" stroke-width="1.17"/><path d="M-2.8 -62.5L-13.3 -71.7" stroke="#000" stroke-opacity="0.95" stroke-width="1.06"/><path d="M-13.3 -71.7L-23.4 -81.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.94"/><path d="M-23.4 -81.4L-28.0 -94.6" stroke="#000" stroke-opacity="0.95" stroke-width="0.82"/><path d="M-28.0 -94.6L-36.1 -106.1" stroke="#000" stroke-opacity="0.95" stroke-width="0.70"/><path d="M-36.1 -106.1L-40.3 -119.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.59"/><path d="M-40.3 -119.4L-47.5 -131.5" stroke="#000" stroke-opacity="0.95" stroke-width="0.47"/><path d="M-47.5 -131.5L-59.0 -139.5" stroke="#000" stroke-opacity="0.95" stroke-width="0.35"/><path d="M-59.0 -139.5L-67.7 -150.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.35"/><path d="M35.7 31.0L49.4 33.8" stroke="#000" stroke-opacity="0.95" stroke-width="0.97"/><path d="M49.4 33.8L62.4 39.1" stroke="#000" stroke-opacity="0.95" stroke-width="0.85"/><path d="M62.4 39.1L76.3 37.7" stroke="#000" stroke-opacity="0.95" stroke-width="0.73"/><path d="M76.3 37.7L90.2 39.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.61"/><path d="M90.2 39.4L103.7 43.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.48"/><path d="M103.7 43.4L113.1 53.7" stroke="#000" stroke-opacity="0.95" stroke-width="0.36"/><path d="M113.1 53.7L118.4 66.7" stroke="#000" stroke-opacity="0.95" stroke-width="0.35"/><path d="M44.3 57.5L35.2 68.1" stroke="#000" stroke-opacity="0.95" stroke-width="0.97"/><path d="M35.2 68.1L26.1 78.7" stroke="#000" stroke-opacity="0.95" stroke-width="0.83"/><path d="M26.1 78.7L20.7 91.6" stroke="#000" stroke-opacity="0.95" stroke-width="0.69"/><path d="M20.7 91.6L18.4 105.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.55"/><path d="M18.4 105.4L12.7 118.2" stroke="#000" stroke-opacity="0.95" stroke-width="0.41"/><path d="M12.7 118.2L8.3 131.5" stroke="#000" stroke-opacity="0.95" stroke-width="0.35"/><path d="M48.0 98.0L41.3 110.3" stroke="#000" stroke-opacity="0.95" stroke-width="0.97"/><path d="M41.3 110.3L35.8 123.1" stroke="#000" stroke-opacity="0.95" stroke-width="0.77"/><path d="M35.8 123.1L32.3 136.7" stroke="#000" stroke-opacity="0.95" stroke-width="0.58"/><path d="M32.3 136.7L23.5 147.6" stroke="#000" stroke-opacity="0.95" stroke-width="0.39"/><path d="M46.2 111.9L51.5 124.8" stroke="#000" stroke-opacity="0.95" stroke-width="0.97"/><path d="M51.5 124.8L62.7 133.3" stroke="#000" stroke-opacity="0.95" stroke-width="0.73"/><path d="M62.7 133.3L70.1 145.1" stroke="#000" stroke-opacity="0.95" stroke-width="0.48"/><path d="M26.7 4.9L33.3 17.2" stroke="#000" stroke-opacity="0.95" stroke-width="1.76"/><path d="M33.3 17.2L35.7 31.0" stroke="#000" stroke-opacity="0.95" stroke-width="1.63"/><path d="M35.7 31.0L41.3 43.8" stroke="#000" stroke-opacity="0.95" stroke-width="1.51"/><path d="M41.3 43.8L44.3 57.5" stroke="#000" stroke-opacity="0.95" stroke-width="1.38"/><path d="M44.3 57.5L41.1 71.1" stroke="#000" stroke-opacity="0.95" stroke-width="1.26"/><path d="M41.1 71.1L42.9 85.0" stroke="#000" stroke-opacity="0.95" stroke-width="1.13"/><path d="M42.9 85.0L48.0 98.0" stroke="#000" stroke-opacity="0.95" stroke-width="1.01"/><path d="M48.0 98.0L46.2 111.9" stroke="#000" stroke-opacity="0.95" stroke-width="0.88"/><path d="M46.2 111.9L49.3 125.5" stroke="#000" stroke-opacity="0.95" stroke-width="0.75"/><path d="M49.3 125.5L57.3 137.0" stroke="#000" stroke-opacity="0.95" stroke-width="0.63"/><path d="M57.3 137.0L63.9 149.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.50"/><path d="M63.9 149.4L74.9 158.0" stroke="#000" stroke-opacity="0.95" stroke-width="0.38"/><path d="M74.9 158.0L80.4 170.9" stroke="#000" stroke-opacity="0.95" stroke-width="0.35"/><path d="M153.7 115.4L152.0 129.3" stroke="#000" stroke-opacity="0.95" stroke-width="0.97"/><path d="M152.0 129.3L150.5 143.2" stroke="#000" stroke-opacity="0.95" stroke-width="0.65"/><path d="M167.7 116.5L174.0 129.0" stroke="#000" stroke-opacity="0.95" stroke-width="0.97"/><path d="M174.0 129.0L177.6 142.6" stroke="#000" stroke-opacity="0.95" stroke-width="0.65"/><path d="M77.4 85.9L91.2 88.4" stroke="#000" stroke-opacity="0.95" stroke-width="1.76"/><path d="M91.2 88.4L102.2 97.1" stroke="#000" stroke-opacity="0.95" stroke-width="1.58"/><path d="M102.2 97.1L115.9 99.9" stroke="#000" stroke-opacity="0.95" stroke-width="1.41"/><path d="M115.9 99.9L129.9 100.8" stroke="#000" stroke-opacity="0.95" stroke-width="1.23"/><path d="M129.9 100.8L141.7 108.3" stroke="#000" stroke-opacity="0.95" stroke-width="1.06"/><path d="M141.7 108.3L153.7 115.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.88"/><path d="M153.7 115.4L167.7 116.5" stroke="#000" stroke-opacity="0.95" stroke-width="0.70"/><path d="M167.7 116.5L181.6 117.9" stroke="#000" stroke-opacity="0.95" stroke-width="0.53"/><path d="M181.6 117.9L193.2 125.8" stroke="#000" stroke-opacity="0.95" stroke-width="0.35"/><path d="M91.7 124.6L78.6 129.6" stroke="#000" stroke-opacity="0.95" stroke-width="1.76"/><path d="M78.6 129.6L67.7 138.3" stroke="#000" stroke-opacity="0.95" stroke-width="1.54"/><path d="M67.7 138.3L56.6 147.0" stroke="#000" stroke-opacity="0.95" stroke-width="1.32"/><path d="M56.6 147.0L44.7 154.2" stroke="#000" stroke-opacity="0.95" stroke-width="1.10"/><path d="M44.7 154.2L31.1 157.7" stroke="#000" stroke-opacity="0.95" stroke-width="0.88"/><path d="M31.1 157.7L19.1 165.0" stroke="#000" stroke-opacity="0.95" stroke-width="0.66"/><path d="M19.1 165.0L5.4 167.9" stroke="#000" stroke-opacity="0.95" stroke-width="0.44"/><path d="M57.0 212.0L49.5 223.8" stroke="#000" stroke-opacity="0.95" stroke-width="1.76"/><path d="M49.5 223.8L37.7 231.2" stroke="#000" stroke-opacity="0.95" stroke-width="1.32"/><path d="M37.7 231.2L26.0 239.0" stroke="#000" stroke-opacity="0.95" stroke-width="0.88"/><path d="M50.3 224.2L54.8 237.4" stroke="#000" stroke-opacity="0.95" stroke-width="1.76"/><path d="M54.8 237.4L59.7 250.6" stroke="#000" stroke-opacity="0.95" stroke-width="1.17"/><path d="M0.0 0.0L14.0 -1.0" stroke="#000" stroke-opacity="0.95" stroke-width="3.20"/><path d="M14.0 -1.0L26.7 4.9" stroke="#000" stroke-opacity="0.95" stroke-width="3.07"/><path d="M26.7 4.9L37.4 13.9" stroke="#000" stroke-opacity="0.95" stroke-width="2.93"/><path d="M37.4 13.9L43.7 26.4" stroke="#000" stroke-opacity="0.95" stroke-width="2.80"/><path d="M43.7 26.4L47.3 39.9" stroke="#000" stroke-opacity="0.95" stroke-width="2.67"/><path d="M47.3 39.9L52.5 52.9" stroke="#000" stroke-opacity="0.95" stroke-width="2.53"/><path d="M52.5 52.9L57.9 65.8" stroke="#000" stroke-opacity="0.95" stroke-width="2.40"/><path d="M57.9 65.8L67.4 76.2" stroke="#000" stroke-opacity="0.95" stroke-width="2.27"/><path d="M67.4 76.2L77.4 85.9" stroke="#000" stroke-opacity="0.95" stroke-width="2.13"/><path d="M77.4 85.9L85.3 97.5" stroke="#000" stroke-opacity="0.95" stroke-width="2.00"/><path d="M85.3 97.5L89.6 110.8" stroke="#000" stroke-opacity="0.95" stroke-width="1.87"/><path d="M89.6 110.8L91.7 124.6" stroke="#000" stroke-opacity="0.95" stroke-width="1.73"/><path d="M91.7 124.6L94.0 138.4" stroke="#000" stroke-opacity="0.95" stroke-width="1.60"/><path d="M94.0 138.4L88.8 151.5" stroke="#000" stroke-opacity="0.95" stroke-width="1.47"/><path d="M88.8 151.5L84.1 164.6" stroke="#000" stroke-opacity="0.95" stroke-width="1.33"/><path d="M84.1 164.6L77.8 177.2" stroke="#000" stroke-opacity="0.95" stroke-width="1.20"/><path d="M77.8 177.2L67.8 186.9" stroke="#000" stroke-opacity="0.95" stroke-width="1.07"/><path d="M67.8 186.9L59.5 198.2" stroke="#000" stroke-opacity="0.95" stroke-width="0.93"/><path d="M59.5 198.2L57.0 212.0" stroke="#000" stroke-opacity="0.95" stroke-width="0.80"/><path d="M57.0 212.0L50.3 224.2" stroke="#000" stroke-opacity="0.95" stroke-width="0.67"/><path d="M50.3 224.2L40.0 233.7" stroke="#000" stroke-opacity="0.95" stroke-width="0.53"/><path d="M40.0 233.7L27.2 239.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.40"/><path d="M27.2 239.4L15.1 246.5" stroke="#000" stroke-opacity="0.95" stroke-width="0.35"/><path d="M85.3 -20.4L88.7 -34.0" stroke="#000" stroke-opacity="0.95" stroke-width="0.73"/><path d="M88.7 -34.0L96.6 -45.5" stroke="#000" stroke-opacity="0.95" stroke-width="0.54"/><path d="M96.6 -45.5L100.5 -59.0" stroke="#000" stroke-opacity="0.95" stroke-width="0.36"/><path d="M18.0 20.9L31.3 16.5" stroke="#000" stroke-opacity="0.95" stroke-width="1.32"/><path d="M31.3 16.5L45.0 13.9" stroke="#000" stroke-opacity="0.95" stroke-width="1.20"/><path d="M45.0 13.9L58.7 10.8" stroke="#000" stroke-opacity="0.95" stroke-width="1.08"/><path d="M58.7 10.8L70.3 2.9" stroke="#000" stroke-opacity="0.95" stroke-width="0.96"/><path d="M70.3 2.9L76.3 -9.7" stroke="#000" stroke-opacity="0.95" stroke-width="0.84"/><path d="M76.3 -9.7L85.3 -20.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.72"/><path d="M85.3 -20.4L91.0 -33.2" stroke="#000" stroke-opacity="0.95" stroke-width="0.60"/><path d="M91.0 -33.2L92.9 -47.1" stroke="#000" stroke-opacity="0.95" stroke-width="0.48"/><path d="M92.9 -47.1L91.1 -61.0" stroke="#000" stroke-opacity="0.95" stroke-width="0.36"/><path d="M91.1 -61.0L84.0 -73.0" stroke="#000" stroke-opacity="0.95" stroke-width="0.35"/><path d="M78.6 84.6L92.2 87.7" stroke="#000" stroke-opacity="0.95" stroke-width="0.73"/><path d="M92.2 87.7L105.8 91.1" stroke="#000" stroke-opacity="0.95" stroke-width="0.54"/><path d="M105.8 91.1L119.2 95.3" stroke="#000" stroke-opacity="0.95" stroke-width="0.36"/><path d="M77.3 98.5L88.3 107.2" stroke="#000" stroke-opacity="0.95" stroke-width="0.73"/><path d="M88.3 107.2L96.2 118.7" stroke="#000" stroke-opacity="0.95" stroke-width="0.54"/><path d="M96.2 118.7L104.1 130.3" stroke="#000" stroke-opacity="0.95" stroke-width="0.36"/><path d="M77.8 57.1L75.5 70.9" stroke="#000" stroke-opacity="0.95" stroke-width="1.32"/><path d="M75.5 70.9L78.6 84.6" stroke="#000" stroke-opacity="0.95" stroke-width="1.16"/><path d="M78.6 84.6L77.3 98.5" stroke="#000" stroke-opacity="0.95" stroke-width="0.99"/><path d="M77.3 98.5L75.1 112.3" stroke="#000" stroke-opacity="0.95" stroke-width="0.83"/><path d="M75.1 112.3L67.0 123.8" stroke="#000" stroke-opacity="0.95" stroke-width="0.66"/><path d="M67.0 123.8L57.6 134.2" stroke="#000" stroke-opacity="0.95" stroke-width="0.49"/><path d="M57.6 134.2L48.1 144.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.35"/><path d="M160.0 137.6L170.5 128.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.73"/><path d="M122.5 119.3L134.2 127.0" stroke="#000" stroke-opacity="0.95" stroke-width="1.32"/><path d="M134.2 127.0L146.5 133.7" stroke="#000" stroke-opacity="0.95" stroke-width="0.99"/><path d="M146.5 133.7L160.0 137.6" stroke="#000" stroke-opacity="0.95" stroke-width="0.66"/><path d="M133.8 159.1L125.3 170.3" stroke="#000" stroke-opacity="0.95" stroke-width="1.32"/><path d="M125.3 170.3L114.5 179.2" stroke="#000" stroke-opacity="0.95" stroke-width="0.88"/><path d="M0.0 0.0L7.1 12.1" stroke="#000" stroke-opacity="0.95" stroke-width="2.40"/><path d="M7.1 12.1L18.0 20.9" stroke="#000" stroke-opacity="0.95" stroke-width="2.27"/><path d="M18.0 20.9L30.1 27.8" stroke="#000" stroke-opacity="0.95" stroke-width="2.15"/><path d="M30.1 27.8L41.6 35.8" stroke="#000" stroke-opacity="0.95" stroke-width="2.02"/><path d="M41.6 35.8L53.8 42.8" stroke="#000" stroke-opacity="0.95" stroke-width="1.89"/><path d="M53.8 42.8L65.9 49.8" stroke="#000" stroke-opacity="0.95" stroke-width="1.77"/><path d="M65.9 49.8L77.8 57.1" stroke="#000" stroke-opacity="0.95" stroke-width="1.64"/><path d="M77.8 57.1L90.1 63.8" stroke="#000" stroke-opacity="0.95" stroke-width="1.52"/><path d="M90.1 63.8L102.6 70.2" stroke="#000" stroke-opacity="0.95" stroke-width="1.39"/><path d="M102.6 70.2L113.4 79.1" stroke="#000" stroke-opacity="0.95" stroke-width="1.26"/><path d="M113.4 79.1L118.7 92.0" stroke="#000" stroke-opacity="0.95" stroke-width="1.14"/><path d="M118.7 92.0L123.2 105.3" stroke="#000" stroke-opacity="0.95" stroke-width="1.01"/><path d="M123.2 105.3L122.5 119.3" stroke="#000" stroke-opacity="0.95" stroke-width="0.88"/><path d="M122.5 119.3L123.9 133.2" stroke="#000" stroke-opacity="0.95" stroke-width="0.76"/><path d="M123.9 133.2L130.6 145.5" stroke="#000" stroke-opacity="0.95" stroke-width="0.63"/><path d="M130.6 145.5L133.8 159.1" stroke="#000" stroke-opacity="0.95" stroke-width="0.51"/><path d="M133.8 159.1L138.4 172.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.38"/><path d="M138.4 172.4L145.0 184.7" stroke="#000" stroke-opacity="0.95" stroke-width="0.35"/><path d="M175.3 69.9L175.4 83.9" stroke="#000" stroke-opacity="0.95" stroke-width="1.09"/><path d="M175.4 83.9L182.0 96.3" stroke="#000" stroke-opacity="0.95" stroke-width="0.82"/><path d="M182.0 96.3L183.2 110.2" stroke="#000" stroke-opacity="0.95" stroke-width="0.54"/><path d="M213.4 87.0L226.4 81.9" stroke="#000" stroke-opacity="0.95" stroke-width="1.09"/><path d="M94.5 18.7L106.3 26.2" stroke="#000" stroke-opacity="0.95" stroke-width="1.98"/><path d="M106.3 26.2L118.8 32.4" stroke="#000" stroke-opacity="0.95" stroke-width="1.82"/><path d="M118.8 32.4L131.3 38.8" stroke="#000" stroke-opacity="0.95" stroke-width="1.65"/><path d="M131.3 38.8L144.7 42.7" stroke="#000" stroke-opacity="0.95" stroke-width="1.49"/><path d="M144.7 42.7L156.2 50.8" stroke="#000" stroke-opacity="0.95" stroke-width="1.32"/><path d="M156.2 50.8L163.1 63.0" stroke="#000" stroke-opacity="0.95" stroke-width="1.16"/><path d="M163.1 63.0L175.3 69.9" stroke="#000" stroke-opacity="0.95" stroke-width="0.99"/><path d="M175.3 69.9L187.8 76.2" stroke="#000" stroke-opacity="0.95" stroke-width="0.83"/><path d="M187.8 76.2L199.9 83.3" stroke="#000" stroke-opacity="0.95" stroke-width="0.66"/><path d="M199.9 83.3L213.4 87.0" stroke="#000" stroke-opacity="0.95" stroke-width="0.50"/><path d="M213.4 87.0L227.4 87.1" stroke="#000" stroke-opacity="0.95" stroke-width="0.35"/><path d="M161.0 0.6L168.8 -11.0" stroke="#000" stroke-opacity="0.95" stroke-width="1.98"/><path d="M168.8 -11.0L176.2 -22.9" stroke="#000" stroke-opacity="0.95" stroke-width="1.76"/><path d="M176.2 -22.9L178.0 -36.8" stroke="#000" stroke-opacity="0.95" stroke-width="1.54"/><path d="M178.0 -36.8L178.7 -50.8" stroke="#000" stroke-opacity="0.95" stroke-width="1.32"/><path d="M178.7 -50.8L184.5 -63.5" stroke="#000" stroke-opacity="0.95" stroke-width="1.10"/><path d="M184.5 -63.5L190.3 -76.3" stroke="#000" stroke-opacity="0.95" stroke-width="0.88"/><path d="M190.3 -76.3L201.7 -84.3" stroke="#000" stroke-opacity="0.95" stroke-width="0.66"/><path d="M201.7 -84.3L215.3 -87.7" stroke="#000" stroke-opacity="0.95" stroke-width="0.44"/><path d="M213.1 -11.5L223.3 -2.0" stroke="#000" stroke-opacity="0.95" stroke-width="1.09"/><path d="M223.3 -2.0L235.6 4.8" stroke="#000" stroke-opacity="0.95" stroke-width="0.82"/><path d="M235.6 4.8L249.2 7.8" stroke="#000" stroke-opacity="0.95" stroke-width="0.54"/><path d="M188.8 2.5L201.2 -4.1" stroke="#000" stroke-opacity="0.95" stroke-width="1.98"/><path d="M201.2 -4.1L213.1 -11.5" stroke="#000" stroke-opacity="0.95" stroke-width="1.73"/><path d="M213.1 -11.5L222.9 -21.5" stroke="#000" stroke-opacity="0.95" stroke-width="1.49"/><path d="M222.9 -21.5L228.4 -34.4" stroke="#000" stroke-opacity="0.95" stroke-width="1.24"/><path d="M228.4 -34.4L230.4 -48.2" stroke="#000" stroke-opacity="0.95" stroke-width="0.99"/><path d="M230.4 -48.2L239.0 -59.3" stroke="#000" stroke-opacity="0.95" stroke-width="0.74"/><path d="M239.0 -59.3L244.2 -72.3" stroke="#000" stroke-opacity="0.95" stroke-width="0.50"/><path d="M197.7 -91.7L210.5 -97.4" stroke="#000" stroke-opacity="0.95" stroke-width="1.09"/><path d="M207.1 -65.8L199.9 -77.8" stroke="#000" stroke-opacity="0.95" stroke-width="1.98"/><path d="M199.9 -77.8L197.7 -91.7" stroke="#000" stroke-opacity="0.95" stroke-width="1.49"/><path d="M197.7 -91.7L195.5 -105.5" stroke="#000" stroke-opacity="0.95" stroke-width="0.99"/><path d="M202.0 -86.8L194.6 -98.7" stroke="#000" stroke-opacity="0.95" stroke-width="1.09"/><path d="M195.8 -74.2L202.0 -86.8" stroke="#000" stroke-opacity="0.95" stroke-width="1.98"/><path d="M202.0 -86.8L212.8 -95.6" stroke="#000" stroke-opacity="0.95" stroke-width="1.32"/><path d="M173.4 -89.4L170.7 -103.1" stroke="#000" stroke-opacity="0.95" stroke-width="1.98"/><path d="M0.0 0.0L7.5 11.9" stroke="#000" stroke-opacity="0.95" stroke-width="3.60"/><path d="M7.5 11.9L19.9 18.3" stroke="#000" stroke-opacity="0.95" stroke-width="3.47"/><path d="M19.9 18.3L31.3 26.4" stroke="#000" stroke-opacity="0.95" stroke-width="3.33"/><path d="M31.3 26.4L45.2 28.3" stroke="#000" stroke-opacity="0.95" stroke-width="3.20"/><path d="M45.2 28.3L57.8 34.4" stroke="#000" stroke-opacity="0.95" stroke-width="3.07"/><path d="M57.8 34.4L71.8 34.7" stroke="#000" stroke-opacity="0.95" stroke-width="2.93"/><path d="M71.8 34.7L84.1 28.1" stroke="#000" stroke-opacity="0.95" stroke-width="2.80"/><path d="M84.1 28.1L94.5 18.7" stroke="#000" stroke-opacity="0.95" stroke-width="2.67"/><path d="M94.5 18.7L108.0 15.0" stroke="#000" stroke-opacity="0.95" stroke-width="2.53"/><path d="M108.0 15.0L121.6 11.8" stroke="#000" stroke-opacity="0.95" stroke-width="2.40"/><path d="M121.6 11.8L135.0 7.8" stroke="#000" stroke-opacity="0.95" stroke-width="2.27"/><path d="M135.0 7.8L147.0 0.6" stroke="#000" stroke-opacity="0.95" stroke-width="2.13"/><path d="M147.0 0.6L161.0 0.6" stroke="#000" stroke-opacity="0.95" stroke-width="2.00"/><path d="M161.0 0.6L174.8 2.7" stroke="#000" stroke-opacity="0.95" stroke-width="1.87"/><path d="M174.8 2.7L188.8 2.5" stroke="#000" stroke-opacity="0.95" stroke-width="1.73"/><path d="M188.8 2.5L202.5 -0.7" stroke="#000" stroke-opacity="0.95" stroke-width="1.60"/><path d="M202.5 -0.7L212.5 -10.5" stroke="#000" stroke-opacity="0.95" stroke-width="1.47"/><path d="M212.5 -10.5L222.2 -20.5" stroke="#000" stroke-opacity="0.95" stroke-width="1.33"/><path d="M222.2 -20.5L228.2 -33.2" stroke="#000" stroke-opacity="0.95" stroke-width="1.20"/><path d="M228.2 -33.2L226.7 -47.1" stroke="#000" stroke-opacity="0.95" stroke-width="1.07"/><path d="M226.7 -47.1L219.3 -59.0" stroke="#000" stroke-opacity="0.95" stroke-width="0.93"/><path d="M219.3 -59.0L207.1 -65.8" stroke="#000" stroke-opacity="0.95" stroke-width="0.80"/><path d="M207.1 -65.8L195.8 -74.2" stroke="#000" stroke-opacity="0.95" stroke-width="0.67"/><path d="M195.8 -74.2L186.6 -84.7" stroke="#000" stroke-opacity="0.95" stroke-width="0.53"/><path d="M186.6 -84.7L173.4 -89.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.40"/><path d="M173.4 -89.4L159.6 -87.2" stroke="#000" stroke-opacity="0.95" stroke-width="0.35"/><path d="M38.3 92.1L24.3 91.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.61"/><path d="M24.3 91.4L10.6 88.5" stroke="#000" stroke-opacity="0.95" stroke-width="0.45"/><path d="M10.6 88.5L-2.9 92.0" stroke="#000" stroke-opacity="0.95" stroke-width="0.35"/><path d="M28.1 132.4L27.9 146.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.61"/><path d="M43.3 51.5L44.9 65.4" stroke="#000" stroke-opacity="0.95" stroke-width="1.10"/><path d="M44.9 65.4L44.2 79.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.96"/><path d="M44.2 79.4L38.3 92.1" stroke="#000" stroke-opacity="0.95" stroke-width="0.83"/><path d="M38.3 92.1L37.7 106.1" stroke="#000" stroke-opacity="0.95" stroke-width="0.69"/><path d="M37.7 106.1L33.4 119.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.55"/><path d="M33.4 119.4L28.1 132.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.41"/><path d="M28.1 132.4L28.8 146.3" stroke="#000" stroke-opacity="0.95" stroke-width="0.35"/><path d="M133.0 97.5L143.4 106.8" stroke="#000" stroke-opacity="0.95" stroke-width="0.61"/><path d="M128.6 110.7L114.7 109.2" stroke="#000" stroke-opacity="0.95" stroke-width="0.61"/><path d="M122.1 72.5L130.6 83.7" stroke="#000" stroke-opacity="0.95" stroke-width="1.10"/><path d="M130.6 83.7L133.0 97.5" stroke="#000" stroke-opacity="0.95" stroke-width="0.83"/><path d="M133.0 97.5L128.6 110.7" stroke="#000" stroke-opacity="0.95" stroke-width="0.55"/><path d="M147.2 60.2L149.2 46.4" stroke="#000" stroke-opacity="0.95" stroke-width="1.10"/><path d="M149.2 46.4L154.5 33.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.73"/><path d="M158.8 52.4L172.3 56.2" stroke="#000" stroke-opacity="0.95" stroke-width="1.10"/><path d="M172.3 56.2L186.1 54.3" stroke="#000" stroke-opacity="0.95" stroke-width="0.73"/><path d="M0.0 0.0L9.0 10.7" stroke="#000" stroke-opacity="0.95" stroke-width="2.00"/><path d="M9.0 10.7L14.7 23.5" stroke="#000" stroke-opacity="0.95" stroke-width="1.88"/><path d="M14.7 23.5L20.0 36.5" stroke="#000" stroke-opacity="0.95" stroke-width="1.76"/><path d="M20.0 36.5L30.6 45.6" stroke="#000" stroke-opacity="0.95" stroke-width="1.65"/><path d="M30.6 45.6L43.3 51.5" stroke="#000" stroke-opacity="0.95" stroke-width="1.53"/><path d="M43.3 51.5L56.1 57.2" stroke="#000" stroke-opacity="0.95" stroke-width="1.41"/><path d="M56.1 57.2L69.9 59.9" stroke="#000" stroke-opacity="0.95" stroke-width="1.29"/><path d="M69.9 59.9L82.3 66.3" stroke="#000" stroke-opacity="0.95" stroke-width="1.18"/><path d="M82.3 66.3L94.3 73.5" stroke="#000" stroke-opacity="0.95" stroke-width="1.06"/><path d="M94.3 73.5L108.2 74.6" stroke="#000" stroke-opacity="0.95" stroke-width="0.94"/><path d="M108.2 74.6L122.1 72.5" stroke="#000" stroke-opacity="0.95" stroke-width="0.82"/><path d="M122.1 72.5L134.7 66.5" stroke="#000" stroke-opacity="0.95" stroke-width="0.71"/><path d="M134.7 66.5L147.2 60.2" stroke="#000" stroke-opacity="0.95" stroke-width="0.59"/><path d="M147.2 60.2L158.8 52.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.47"/><path d="M158.8 52.4L171.9 47.4" stroke="#000" stroke-opacity="0.95" stroke-width="0.35"/><path d="M171.9 47.4L183.5 39.5" stroke="#000" stroke-opacity="0.95" stroke-width="0.35"/></g></svg>
''',

'public/decor/grain.svg': '''\
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200"><filter id="f" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .75  0 0 0 0 .68  0 0 0 0 .52  1.6 0 0 0 -.62"/></filter><rect width="200" height="200" filter="url(#f)"/></svg>
''',

'public/decor/moisissure.svg': '''\
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600"><filter id="f" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="5" seed="11" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .17  0 0 0 0 .22  0 0 0 0 .09  5 0 0 0 -2.55"/></filter><rect width="600" height="600" filter="url(#f)"/></svg>
''',

'public/decor/motif.svg': '''\
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60" width="60" height="60"><g fill="none" stroke="#c9a45c" stroke-width=".6" opacity=".07"><path d="M0 30a30 30 0 0 1 60 0M10 30a20 20 0 0 1 40 0M20 30a10 10 0 0 1 20 0"/><path d="M-30 60a30 30 0 0 1 60 0M-20 60a20 20 0 0 1 40 0M-10 60a10 10 0 0 1 20 0"/><path d="M30 60a30 30 0 0 1 60 0M40 60a20 20 0 0 1 40 0M50 60a10 10 0 0 1 20 0"/><path d="M0 90a30 30 0 0 1 60 0M10 90a20 20 0 0 1 40 0M20 90a10 10 0 0 1 20 0"/><path d="M-30 0a30 30 0 0 1 60 0M-20 0a20 20 0 0 1 40 0M-10 0a10 10 0 0 1 20 0"/><path d="M30 0a30 30 0 0 1 60 0M40 0a20 20 0 0 1 40 0M50 0a10 10 0 0 1 20 0"/></g></svg>
''',

'server/domains/atmosphereStore.js': '''\
const { loadData, saveAndBroadcast } = require('../core/persistence');
const { FILES } = require('../core/config');

/** Niveau de dépérissement du site : 1 (intact) à 4 (en ruine). Propre à chaque histoire. */
const borner = (n) => Math.min(4, Math.max(1, Math.round(Number(n)) || 1));

class AtmosphereStore {
    constructor(wss) {
        this.wss = wss;
        this.data = { niveau: borner(loadData(FILES.ATMOSPHERE, {})?.niveau) };
    }

    getNiveau() {
        return this.data.niveau;
    }

    regler(niveau) {
        const n = Number(niveau);
        if (!Number.isInteger(n) || n < 1 || n > 4) return;
        this.data = { niveau: n };
        saveAndBroadcast(this.wss, FILES.ATMOSPHERE, 'UPDATE_ATMOSPHERE', this.data);
    }
}

module.exports = { AtmosphereStore };
''',

'server/tests/atmosphere.test.js': '''\
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const config = require('../core/config');
const { AtmosphereStore } = require('../domains/atmosphereStore');
const { refus } = require('../core/commandRouter');

test('dépérissement : niveau 1 par défaut, réglé entre 1 et 4, mémorisé', () => {
    config.FILES.ATMOSPHERE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'jdr-')), 'atmosphere.json');
    const store = new AtmosphereStore({ clients: new Set() });
    assert.equal(store.getNiveau(), 1);
    store.regler(3);
    for (const invalide of [0, 5, 2.5, 'x', undefined]) store.regler(invalide);
    assert.equal(store.getNiveau(), 3);
    assert.equal(new AtmosphereStore({ clients: new Set() }).getNiveau(), 3);
});

test('dépérissement : seul le MJ peut le régler', () => {
    assert.equal(refus('MJ_REGLER_ATMOSPHERE_COMMAND', { role: 'mj' }), null);
    assert.ok(refus('MJ_REGLER_ATMOSPHERE_COMMAND', { role: 'joueur', nomPersonnage: 'A' }));
});
''',

'src/app/core/services/atmosphere.service.ts': '''\
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { Connexion, connexionPartagee } from '../websocket/socket-partage';

export const NIVEAUX_DEPERISSEMENT = [
  { niveau: 1, chiffre: 'I', nom: 'Intact' },
  { niveau: 2, chiffre: 'II', nom: 'Trouble' },
  { niveau: 3, chiffre: 'III', nom: 'Corruption' },
  { niveau: 4, chiffre: 'IV', nom: 'Ruine' }
] as const;

/**
 * Niveau de dépérissement du site, choisi par le MJ et partagé avec tous les écrans.
 * Il est posé sur <html data-deperissement="1..4"> : tout l'habillage est ensuite fait en CSS
 * (voir src/styles/deperissement.css).
 */
@Injectable({ providedIn: 'root' })
export class AtmosphereService {
  private platformId = inject(PLATFORM_ID);
  private document = inject(DOCUMENT);
  private socket$: Connexion | null = null;

  private readonly _niveau = signal(1);
  readonly niveau = this._niveau.asReadonly();

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.appliquer(1, false);
      this.socket$ = connexionPartagee();
      this.socket$.subscribe({
        next: (msg) => {
          if (msg.type === 'INITIAL_STATE') this.appliquer(msg.payload?.niveauDeperissement ?? 1);
          if (msg.type === 'UPDATE_ATMOSPHERE') this.appliquer(msg.payload.niveau);
        },
        error: (err) => console.error('WS Atmosphère:', err)
      });
    }
  }

  regler(niveau: number): void {
    this.socket$?.next({ type: 'MJ_REGLER_ATMOSPHERE_COMMAND', niveau });
  }

  /** true dès que le niveau du serveur est connu : le premier affichage se fait sans fondu. */
  private recu = false;
  private fondu: ViewTransition | null = null;

  private appliquer(niveau: number, duServeur = true): void {
    const change = niveau !== this._niveau();
    const enFondu = change && this.recu;
    if (duServeur) this.recu = true;
    this._niveau.set(niveau);

    const racine = this.document.documentElement;
    const poser = () => { racine.dataset['deperissement'] = String(this._niveau()); };
    if (!change) {
      // Rien de nouveau : on pose juste l'attribut s'il manque, sans interrompre un fondu en cours.
      if (!racine.dataset['deperissement']) poser();
      return;
    }
    const calme = this.document.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!enFondu || calme || !this.document.startViewTransition) {
      poser();
      return;
    }

    racine.classList.add('fondu');
    const fondu = this.fondu = this.document.startViewTransition(poser);
    // Rejetée si le fondu est sauté (onglet masqué, nouveau changement) : le niveau est posé quand même.
    fondu.ready.catch(() => {});
    fondu.finished.finally(() => {
      if (this.fondu === fondu) racine.classList.remove('fondu');
    });
  }
}
''',

'src/app/features/admin/admin-atmosphere.css': '''\
/* Réglage du dépérissement, en tête de l'écran du MJ */
.atmosphere { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px 16px; margin: 0 0 24px; }
.atmosphere-titre { font-family: var(--font-titre); color: var(--couleur-texte-secondaire); letter-spacing: 0.2em; text-transform: uppercase; font-size: 0.8rem; }
.atmosphere-choix { display: flex; border: 1px solid var(--couleur-accent-or); padding: 3px; gap: 3px; background: var(--couleur-fond-profond); }
.atmosphere-choix button {
  display: flex; flex-direction: column; align-items: center; min-width: 6.2rem; padding: 6px 10px; cursor: pointer;
  font-family: var(--font-corps); font-size: 0.9rem; line-height: 1.2;
  color: var(--couleur-texte-doux); background: transparent; border: 1px solid transparent;
}
.atmosphere-choix button:hover { border-color: var(--couleur-bordure-forte); }
.atmosphere-choix button.actif-niveau { color: var(--couleur-fond-profond); background: var(--couleur-accent-or); }
.atmosphere-chiffre { font-family: var(--font-titre); font-size: 1.15rem; font-weight: 700; }
@media (max-width: 420px) { .atmosphere-choix button { min-width: 0; padding: 6px 7px; font-size: 0.78rem; } }
''',

'src/styles/deperissement.css': '''\
/* ============================================================
   DÉPÉRISSEMENT : <html data-deperissement="1..4">, choisi par le MJ.
     1 intact · 2 trouble · 3 corruption · 4 ruine
   Les couches .decor sont posées au-dessus de la page sans bloquer les clics,
   et laissent le centre dégagé pour que le texte reste lisible.
   ============================================================ */

/* --- Fondu d'un niveau à l'autre ---
   La page entière passe de l'ancien aspect au nouveau par un fondu enchaîné (View Transitions, déclenché par
   atmosphere.service.ts) : aucun élément ne peut ainsi changer avant les autres.
   La classe .fondu n'est posée que le temps de ce fondu. */
html:root { --duree-deperissement: 2.5s; }
html.fondu::view-transition { pointer-events: none; }
html.fondu::view-transition-old(root),
html.fondu::view-transition-new(root) {
    animation-duration: var(--duree-deperissement);
    animation-timing-function: ease-in-out;
}
/* les transitions propres aux boutons sont suspendues pendant ce temps */
html.fondu *, html.fondu *::before, html.fondu *::after { transition: none !important; }

/* --- Couches (réglées par niveau) --- */
html:root {
    --voile: 0.45; --voile-teinte: #000000;
    --grain: 0; --moisi: 0; --coulures: 0; --coulures-hauteur: 0px;
    --fissure-hg: 0; --fissure-hd: 0; --fissure-bg: 0; --fissure-bd: 0;
    --fissure-taille: min(300px, 55vw);
    --usure: 0; --tordu: 0; --echo: 0; --halo: rgba(201, 164, 92, 0.13);
    --panneau-a: #221e16; --panneau-b: #171410; --panneau-c: #12100d;
    --fond-panneau: linear-gradient(168deg, var(--panneau-a) 0%, var(--panneau-b) 55%, var(--panneau-c) 100%);
}
html[data-deperissement='2']:root {
    --voile: 0.7; --grain: 0.1; --moisi: 0.25; --fissure-hd: 0.7; --halo: rgba(171, 148, 87, 0.11); --fissure-taille: min(230px, 45vw);
    --couleur-accent-or: #ab9457; --couleur-titre-sec: #87a692; --couleur-texte-primaire: #e2dac4;
    --couleur-fond-primaire: #10100c; --couleur-bordure: #443f2d; --couleur-bordure-forte: #5b5436;
    --panneau-a: #1f1e15; --panneau-b: #161610; --panneau-c: #10100c;
}
html[data-deperissement='3']:root {
    --voile: 0.85; --voile-teinte: #060c03; --grain: 0.18; --moisi: 0.5; --coulures: 0.55; --coulures-hauteur: 45px; --usure: 1; --tordu: 0.45; --echo: 0.6;
    --halo: rgba(150, 141, 85, 0.1);
    --fissure-hg: 0.75; --fissure-hd: 0.9; --fissure-bd: 0.8; --fissure-taille: min(340px, 58vw);
    --couleur-accent-or: #968d55; --couleur-titre-sec: #8b9c6e; --couleur-texte-primaire: #dbd6bc;
    --couleur-texte-clair: #e4dfc6; --couleur-accent-sec: #44592f;
    --couleur-fond-primaire: #0d0f09; --couleur-fond-profond: #070804;
    --couleur-surface: #1a1c11; --couleur-surface-basse: #14160d; --couleur-surface-haute: #222416;
    --couleur-boite-info: #16180f; --couleur-bordure: #3c3e26; --couleur-bordure-forte: #545332;
    --panneau-a: #1c1e12; --panneau-b: #14150d; --panneau-c: #0d0e09;
}
html[data-deperissement='4']:root {
    --voile: 1; --voile-teinte: #1c0000; --grain: 0.28; --moisi: 0.62; --coulures: 0.95; --coulures-hauteur: 90px; --usure: 1; --tordu: 1; --echo: 0.6; --halo: rgba(130, 20, 10, 0.2);
    --fissure-hg: 1; --fissure-hd: 1; --fissure-bg: 1; --fissure-bd: 1; --fissure-taille: min(460px, 70vw);
    --couleur-accent-or: #bd664a; --couleur-titre-sec: #c4876f; --couleur-texte-primaire: #e0d3c2;
    --couleur-texte-clair: #eadccb; --couleur-texte-secondaire: #b59e90; --couleur-accent-sec: #6b1f1a;
    --couleur-fond-primaire: #0d0808; --couleur-fond-profond: #060303;
    --couleur-surface: #1b1110; --couleur-surface-basse: #150d0c; --couleur-surface-haute: #241715;
    --couleur-boite-info: #170f0e; --couleur-bordure: #43241f; --couleur-bordure-forte: #66372d;
    --panneau-a: #1f1211; --panneau-b: #150c0c; --panneau-c: #0b0606;
}

.decor { position: fixed; inset: 0; z-index: 700; pointer-events: none; overflow: hidden; }
.decor > div { position: absolute; inset: 0; }
.decor-voile {
    background: radial-gradient(ellipse at 50% 45%, transparent 48%, color-mix(in srgb, var(--voile-teinte) 88%, transparent) 115%);
    opacity: var(--voile);
}
.decor-grain { background: url('/decor/grain.svg'); opacity: var(--grain); }
.decor-moisissure {
    background: url('/decor/moisissure.svg') center / 900px;
    opacity: var(--moisi);
    -webkit-mask-image: radial-gradient(ellipse at center, transparent 45%, #000 98%);
    mask-image: radial-gradient(ellipse at center, transparent 45%, #000 98%);
}
.decor > .decor-coin {
    inset: auto;
    width: var(--fissure-taille);
    aspect-ratio: 1;
    background: url('/decor/fissures.svg') center / contain no-repeat;
}
.decor > .decor-coin-hg { top: 0; left: 0; opacity: var(--fissure-hg); }
.decor > .decor-coin-hd { top: 0; right: 0; opacity: var(--fissure-hd); transform: scaleX(-1); }
.decor > .decor-coin-bg { bottom: 0; left: 0; opacity: var(--fissure-bg); transform: scaleY(-1); }
.decor > .decor-coin-bd { bottom: 0; right: 0; opacity: var(--fissure-bd); transform: scale(-1); }
.decor > .decor-coulures { display: none; }

/* Les coulures pendent sous l'en-tête, sans recouvrir le titre ni les onglets. */
html:root header:not(.table-entete)::after,
body:has(.main-nav:empty) .decor > .decor-coulures {
    content: '';
    display: block;
    position: absolute;
    inset: 100% 0 auto;
    z-index: 5;
    height: var(--coulures-hauteur);
    background: url('/decor/coulures.svg') left top / 600px 100% repeat-x;
    filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.7)) brightness(1.5);
    opacity: var(--coulures);
    pointer-events: none;
}
/* écran de connexion : pas d'en-tête, elles pendent du haut de la page */
html:root body:has(.main-nav:empty) .decor > .decor-coulures { inset: 0 0 auto; }

/* --- Ce qui s'abîme dans la page elle-même --- */
html:root {
    body {
        background-image: radial-gradient(ellipse 90% 55% at 50% 0, var(--halo), transparent 70%), url('/decor/motif.svg');
    }
    /* cadres rongés par endroits, à mesure que --usure monte */
    :is(.login-card, .adventure-intro, .lore-box, .scene-bloc, .fiche-section, .admin-content-area,
        .detail-card, .creation-fiche .bloc, .personnage-card, .document-card, .step-card)::before {
        --trou: rgb(0 0 0 / calc(1 - var(--usure)));
        --entame: rgb(0 0 0 / calc(1 - var(--usure) * 0.85));
        -webkit-mask-image: linear-gradient(115deg, #000 18%, var(--trou) 27%, #000 36%, #000 62%, var(--entame) 71%, #000 80%);
        mask-image: linear-gradient(115deg, #000 18%, var(--trou) 27%, #000 36%, #000 62%, var(--entame) 71%, #000 80%);
    }
    :is(.personnage-card, .document-card):nth-child(odd) { rotate: calc(var(--tordu) * -1.4deg); }
    :is(.personnage-card, .document-card):nth-child(even) { rotate: calc(var(--tordu) * 1deg); }
    :is(.personnage-card, .document-card):nth-child(3n) { translate: 0 calc(var(--tordu) * var(--tordu) * 5px); }
    li:nth-child(odd) > .carte-perso { rotate: calc(var(--tordu) * -0.7deg); }
    :is(h1, h2, .enseigne) {
        text-shadow: 2px 0 rgb(120 30 20 / var(--echo)), -2px 0 rgb(40 90 60 / var(--echo)), 0 3px 10px #000;
    }
}
/* Les trois filtres gardent la même liste de fonctions : le passage de l'un à l'autre reste continu. */
html[data-deperissement='3']:root :is(main img, .perso-photo) { filter: grayscale(0) sepia(0.45) saturate(0.7) contrast(1.05) brightness(1); }
html[data-deperissement='4']:root {
    :is(main img, .perso-photo) { filter: grayscale(0.6) sepia(0.35) saturate(1) contrast(1.2) brightness(0.9); }
    :is(.login-card, .adventure-intro, .scene-bloc, .fiche-section, .admin-content-area, .step-card) {
        box-shadow: 0 18px 45px #000, inset 0 0 90px rgba(90, 8, 4, 0.35);
    }
}

/* --- Mouvements : rares et lents, coupés si le système demande moins d'animations --- */
@media (prefers-reduced-motion: no-preference) {
    html:is([data-deperissement='2'], [data-deperissement='3']) .enseigne { animation: vacillement 11s var(--duree-deperissement) infinite; }
    html[data-deperissement='4'] {
        .enseigne { animation: vacillement 6s var(--duree-deperissement) infinite, dechirure 9s var(--duree-deperissement) infinite; }
        main :is(h1, h2) { animation: dechirure 9s var(--duree-deperissement) infinite; }
        .decor-voile { animation: souffle 7s ease-in-out var(--duree-deperissement) infinite; }
    }
}
@keyframes vacillement { 0%, 91%, 95%, 100% { opacity: 1; } 93% { opacity: 0.45; } }
@keyframes dechirure {
    0%, 93%, 100% { translate: 0; skew: 0deg; }
    94% { translate: -3px 1px; skew: -5deg; }
    96% { translate: 2px -1px; skew: 3deg; }
}
@keyframes souffle { 0%, 100% { opacity: 1; } 50% { opacity: 0.72; } }

@media print { .decor { display: none; } }
''',

'src/styles/theme.css': '''\
/* ============================================================
   THÈME « ART DÉCO OCCULTE » : l'habillage commun à tous les écrans.
   Le préfixe html:root lui donne la priorité sur les feuilles des composants.
   Le dépérissement (deperissement.css, même dossier) s'applique par-dessus.
   ============================================================ */
html:root {
    --couleur-fond-primaire:    #12100d;
    --couleur-texte-primaire:   #ede4d0;
    --couleur-texte-secondaire: #b3a890;
    --couleur-accent-or:        #c9a45c;
    --couleur-accent-sec:       #2b7672;
    --couleur-titre-sec:        #7fb8ad;
    --couleur-boite-info:       #1b1813;
    --couleur-bordure:          #4b4130;
    --couleur-texte-clair:      #f3ebd8;
    --couleur-texte-doux:       #d5cab1;
    --couleur-texte-faible:     #918773;
    --couleur-fond-profond:     #0a0908;
    --couleur-surface-basse:    #191611;
    --couleur-surface:          #201c15;
    --couleur-surface-haute:    #29241b;
    --couleur-bordure-forte:    #665839;
    --rayon-petit: 2px;
    --rayon-moyen: 2px;
    --rayon-grand: 2px;
    --font-titre: 'Cinzel', 'Times New Roman', serif;
    --font-enseigne: 'Cinzel Decorative', 'Cinzel', serif;
    --font-corps: 'EB Garamond', Georgia, serif;
    --fond-panneau: linear-gradient(170deg, #221e16 0%, #171410 60%, #12100d 100%);
    color-scheme: dark;

    body {
        font-size: 1.08rem;
        line-height: 1.55;
        background-color: var(--couleur-fond-primaire);
        background-image:
            radial-gradient(ellipse 90% 55% at 50% 0, rgba(201, 164, 92, 0.13), transparent 70%),
            url('/decor/motif.svg');
        background-size: auto, 60px 60px;
        background-attachment: fixed;
    }

    button, input, select, textarea { font-family: var(--font-corps); }
    ::selection { background: var(--couleur-accent-or); color: var(--couleur-fond-profond); }
    :focus-visible { outline: 2px solid var(--couleur-accent-or); outline-offset: 3px; }

    /* --- En-tête --- */
    header:not(.table-entete) {
        position: relative;
        padding: 0.9rem 0 1.1rem;
        background: linear-gradient(#050504, var(--couleur-fond-profond) 60%, #15120e);
        border-bottom: 1px solid var(--couleur-accent-or);
        box-shadow: 0 4px 0 -1px var(--couleur-fond-profond), 0 5px 0 -1px var(--couleur-bordure-forte), 0 12px 28px rgba(0, 0, 0, 0.6);
    }
    header:not(.table-entete):has(.main-nav:empty) { display: none; }
    .enseigne {
        margin: 0 0 0.4rem;
        padding-bottom: 18px;
        text-align: center;
        font-family: var(--font-enseigne);
        font-size: clamp(1.15rem, 3.4vw, 1.9rem);
        letter-spacing: 0.09em;
        color: var(--couleur-accent-or);
        background: url('/decor/filet.svg') center bottom / 240px 16px no-repeat;
        text-shadow: 0 0 18px rgba(201, 164, 92, 0.35);
    }
    .main-nav ul li a, .main-nav > a, .main-nav .nav-deconnexion a {
        font-family: var(--font-titre);
        font-size: 0.95rem;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        margin: 0 6px;
        border: 1px solid transparent;
        border-radius: 0;
    }
    .main-nav ul li a:hover { border-color: var(--couleur-bordure-forte); }
    .main-nav ul li a.active-tab {
        background: rgba(201, 164, 92, 0.09);
        border-color: var(--couleur-accent-or);
        box-shadow: inset 0 0 0 3px var(--couleur-fond-profond), inset 0 0 0 4px rgba(201, 164, 92, 0.45);
    }
    .main-nav .nav-deconnexion a { color: var(--couleur-texte-faible); font-size: 0.78rem; }

    footer:empty { display: none; }

    /* --- Titres --- */
    h1, h2, h3, h4 { letter-spacing: 0.09em; text-wrap: balance; }
    main h1, main h2:not(.fiche-titre) { text-align: center; text-shadow: 0 2px 10px rgba(0, 0, 0, 0.8); }
    main h1::after, main h2::after {
        content: '';
        display: block;
        height: 16px;
        margin-top: 0.3rem;
        background: url('/decor/filet.svg') center / contain no-repeat;
    }
    main .step-info h2 { text-align: left; }
    main .step-info h2::after { display: none; }

    /* --- Panneaux à cadre orné --- */
    :is(.login-card, .adventure-intro, .lore-box, .scene-bloc, .fiche-section, .admin-content-area,
        .detail-card, .creation-fiche .bloc, .personnage-card, .document-card, .step-card) {
        position: relative;
        background: var(--fond-panneau);
        border: 1px solid var(--couleur-bordure);
        border-radius: 0;
        box-shadow: 0 18px 45px rgba(0, 0, 0, 0.55), inset 0 0 60px rgba(0, 0, 0, 0.35);
    }
    :is(.login-card, .adventure-intro, .lore-box, .scene-bloc, .fiche-section, .admin-content-area,
        .detail-card, .creation-fiche .bloc, .personnage-card, .document-card, .step-card)::before {
        content: '';
        position: absolute;
        inset: 5px;
        border: 20px solid transparent;
        border-image: url('/decor/cadre.svg') 40 stretch;
        pointer-events: none;
        opacity: 0.8;
        z-index: 1;
    }
    :is(.detail-card, .creation-fiche .bloc) { padding: 2.2rem; }
    .admin-content-area { min-width: 0; }
    .fiche-section { padding: 30px 34px; }
    .step-card { padding: 28px 34px; }
    .personnage-card, .document-card { padding: 14px 14px 6px; }
    .personnage-card:hover, .document-card:hover { border-color: var(--couleur-accent-or); }
    .personnage-card img, .document-card img { background: var(--couleur-fond-profond); border-bottom: 1px solid var(--couleur-bordure-forte); }

    /* --- Connexion --- */
    .login-card { max-width: 460px; }
    .login-card h1 { font-family: var(--font-enseigne); line-height: 1.3; }
    .carte-perso { background: rgba(0, 0, 0, 0.35); border: 1px solid var(--couleur-bordure-forte); }
    .carte-perso:hover:not(:disabled), .carte-perso:focus-visible { border-color: var(--couleur-accent-or); box-shadow: 0 0 0 3px var(--couleur-fond-profond), 0 0 0 4px var(--couleur-accent-or); }
    .perso-photo { border-radius: 50% 50% 0 0; border-width: 1px; }
    .pin-input, .demo-btn { background: var(--couleur-fond-profond); }

    /* --- Fiche et lieu --- */
    :is(.fiche-section-titre, .lore-box h3) { color: var(--couleur-titre-sec); border-bottom-color: var(--couleur-bordure-forte); }
    :is(.carac-case, .jauge-bloc, .combat-bloc) { background: rgba(0, 0, 0, 0.35); }
    .carac-label, .carac-mvt .carac-label, .adventure-intro strong, .armes-table td:first-child, .step-id { color: var(--couleur-titre-sec); }
    .jauge-bloc { border-left-color: var(--couleur-accent-or); }
    .adventure-intro p:first-of-type::first-letter {
        float: left;
        margin: 0.08em 0.12em 0 0;
        font-family: var(--font-titre);
        font-size: 3.1em;
        line-height: 0.95;
        color: var(--couleur-accent-or);
    }

    .jauges-rapides { background: rgba(0, 0, 0, 0.35); border: 1px solid var(--couleur-bordure-forte); border-radius: 0; }
    .jauge-label-joueur { color: var(--couleur-titre-sec); }
    hr:not(.separateur-panneau) { border: 0; height: 1px; background: linear-gradient(90deg, transparent, var(--couleur-bordure-forte), transparent); }

    /* --- Boutons principaux --- */
    :is(.btn-connexion, .btn-fiche-toggle, .call-to-action) {
        font-family: var(--font-titre);
        letter-spacing: 0.14em;
        background: linear-gradient(#1f5653, #143a38);
        color: var(--couleur-texte-clair);
        border: 1px solid var(--couleur-accent-or);
        box-shadow: inset 0 0 0 3px var(--couleur-fond-profond), inset 0 0 0 4px rgba(201, 164, 92, 0.5);
    }
    :is(.btn-connexion, .btn-fiche-toggle, .call-to-action):hover:not(:disabled) {
        background: var(--couleur-accent-or);
        color: var(--couleur-fond-profond);
    }

    @media (max-width: 700px) {
        header:not(.table-entete) { padding: 0.4rem 0 0.2rem; }
        .main-nav ul li a, .main-nav > a { margin: 0 2px; font-size: 0.82rem; letter-spacing: 0.04em; }
        .main-nav.nav-joueur > ul li a { font-size: 0.78rem; margin: 0; letter-spacing: 0.02em; }
        .admin-content-area { padding: 14px; }
        .fiche-section { padding: 22px 18px; }
        .step-card { padding: 22px 18px; }
        :is(.detail-card, .creation-fiche .bloc) { padding: 1.4rem 1rem; }
    }
}
''',

}

# Versions livrees auparavant : remplacables sans risque
ANCIENS = {
'src/styles/deperissement.css': [
'''\
/* ============================================================
   DÉPÉRISSEMENT : <html data-deperissement="1..4">, choisi par le MJ.
     1 intact · 2 trouble · 3 corruption · 4 ruine
   Les couches .decor sont posées au-dessus de la page sans bloquer les clics,
   et laissent le centre dégagé pour que le texte reste lisible.
   ============================================================ */

/* --- Couches (réglées par niveau) --- */
html:root {
    --voile: 0.45; --voile-teinte: 0, 0, 0;
    --grain: 0; --moisi: 0; --coulures: 0; --coulures-hauteur: 45px;
    --fissure-hg: 0; --fissure-hd: 0; --fissure-bg: 0; --fissure-bd: 0;
    --fissure-taille: min(300px, 55vw);
}
html[data-deperissement='2']:root {
    --voile: 0.7; --grain: 0.1; --moisi: 0.25; --fissure-hd: 0.7; --fissure-taille: min(230px, 45vw);
    --couleur-accent-or: #ab9457; --couleur-titre-sec: #87a692; --couleur-texte-primaire: #e2dac4;
    --couleur-fond-primaire: #10100c; --couleur-bordure: #443f2d; --couleur-bordure-forte: #5b5436;
    --fond-panneau: linear-gradient(170deg, #1f1e15 0%, #161610 60%, #10100c 100%);
}
html[data-deperissement='3']:root {
    --voile: 0.85; --voile-teinte: 6, 12, 3; --grain: 0.18; --moisi: 0.5; --coulures: 0.55;
    --fissure-hg: 0.75; --fissure-hd: 0.9; --fissure-bd: 0.8; --fissure-taille: min(340px, 58vw);
    --couleur-accent-or: #968d55; --couleur-titre-sec: #8b9c6e; --couleur-texte-primaire: #dbd6bc;
    --couleur-texte-clair: #e4dfc6; --couleur-accent-sec: #44592f;
    --couleur-fond-primaire: #0d0f09; --couleur-fond-profond: #070804;
    --couleur-surface: #1a1c11; --couleur-surface-basse: #14160d; --couleur-surface-haute: #222416;
    --couleur-boite-info: #16180f; --couleur-bordure: #3c3e26; --couleur-bordure-forte: #545332;
    --fond-panneau: linear-gradient(165deg, #1c1e12 0%, #14150d 55%, #0d0e09 100%);
}
html[data-deperissement='4']:root {
    --voile: 1; --voile-teinte: 28, 0, 0; --grain: 0.28; --moisi: 0.62; --coulures: 0.95; --coulures-hauteur: 90px;
    --fissure-hg: 1; --fissure-hd: 1; --fissure-bg: 1; --fissure-bd: 1; --fissure-taille: min(460px, 70vw);
    --couleur-accent-or: #bd664a; --couleur-titre-sec: #c4876f; --couleur-texte-primaire: #e0d3c2;
    --couleur-texte-clair: #eadccb; --couleur-texte-secondaire: #b59e90; --couleur-accent-sec: #6b1f1a;
    --couleur-fond-primaire: #0d0808; --couleur-fond-profond: #060303;
    --couleur-surface: #1b1110; --couleur-surface-basse: #150d0c; --couleur-surface-haute: #241715;
    --couleur-boite-info: #170f0e; --couleur-bordure: #43241f; --couleur-bordure-forte: #66372d;
    --fond-panneau: linear-gradient(160deg, #1f1211 0%, #150c0c 50%, #0b0606 100%);
}

.decor { position: fixed; inset: 0; z-index: 700; pointer-events: none; overflow: hidden; }
.decor > div { position: absolute; inset: 0; transition: opacity 1.8s ease; }
.decor-voile {
    background: radial-gradient(ellipse at 50% 45%, transparent 48%, rgba(var(--voile-teinte), 0.88) 115%);
    opacity: var(--voile);
}
.decor-grain { background: url('/decor/grain.svg'); opacity: var(--grain); }
.decor-moisissure {
    background: url('/decor/moisissure.svg') center / 900px;
    opacity: var(--moisi);
    -webkit-mask-image: radial-gradient(ellipse at center, transparent 45%, #000 98%);
    mask-image: radial-gradient(ellipse at center, transparent 45%, #000 98%);
}
.decor > .decor-coin {
    inset: auto;
    width: var(--fissure-taille);
    aspect-ratio: 1;
    background: url('/decor/fissures.svg') center / contain no-repeat;
}
.decor > .decor-coin-hg { top: 0; left: 0; opacity: var(--fissure-hg); }
.decor > .decor-coin-hd { top: 0; right: 0; opacity: var(--fissure-hd); transform: scaleX(-1); }
.decor > .decor-coin-bg { bottom: 0; left: 0; opacity: var(--fissure-bg); transform: scaleY(-1); }
.decor > .decor-coin-bd { bottom: 0; right: 0; opacity: var(--fissure-bd); transform: scale(-1); }
.decor > .decor-coulures { display: none; }

/* Les coulures pendent sous l'en-tête, sans recouvrir le titre ni les onglets. */
html:root header:not(.table-entete)::after,
body:has(.main-nav:empty) .decor > .decor-coulures {
    content: '';
    display: block;
    position: absolute;
    inset: 100% 0 auto;
    z-index: 5;
    height: var(--coulures-hauteur);
    background: url('/decor/coulures.svg') left top / 600px 100% repeat-x;
    filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.7)) brightness(1.5);
    opacity: var(--coulures);
    pointer-events: none;
    transition: opacity 1.8s ease;
}
/* écran de connexion : pas d'en-tête, elles pendent du haut de la page */
html:root body:has(.main-nav:empty) .decor > .decor-coulures { inset: 0 0 auto; }

/* --- Ce qui s'abîme dans la page elle-même --- */
html:is([data-deperissement='3'], [data-deperissement='4']):root {
    /* cadres et filets rongés par endroits */
    :is(.login-card, .adventure-intro, .lore-box, .scene-bloc, .fiche-section, .admin-content-area,
        .detail-card, .document-detail-card, .creation-card, .personnage-card, .document-card, .step-card)::before {
        -webkit-mask-image: linear-gradient(115deg, #000 18%, transparent 27%, #000 36%, #000 62%, rgba(0,0,0,.15) 71%, #000 80%);
        mask-image: linear-gradient(115deg, #000 18%, transparent 27%, #000 36%, #000 62%, rgba(0,0,0,.15) 71%, #000 80%);
    }
    :is(.personnage-card, .document-card):nth-child(odd) { rotate: -0.6deg; }
    :is(.personnage-card, .document-card):nth-child(even) { rotate: 0.45deg; }
    main :is(img), .perso-photo { filter: sepia(0.45) saturate(0.7) contrast(1.05); }
    :is(h1, h2, .enseigne) { text-shadow: 2px 0 rgba(120, 30, 20, 0.6), -2px 0 rgba(40, 90, 60, 0.55), 0 3px 10px #000; }
}
html[data-deperissement='4']:root {
    body {
        background-image: radial-gradient(ellipse 90% 55% at 50% 0, rgba(130, 20, 10, 0.2), transparent 70%), url('/decor/motif.svg');
    }
    :is(.personnage-card, .document-card):nth-child(odd) { rotate: -1.4deg; }
    :is(.personnage-card, .document-card):nth-child(3n) { rotate: 1.1deg; translate: 0 5px; }
    .carte-perso:nth-child(odd), li:nth-child(odd) > .carte-perso { rotate: -0.7deg; }
    main :is(img), .perso-photo { filter: grayscale(0.6) sepia(0.35) contrast(1.2) brightness(0.9); }
    header:not(.table-entete) { border-bottom-style: dashed; box-shadow: 0 12px 30px #000; }
    :is(.login-card, .adventure-intro, .scene-bloc, .fiche-section, .admin-content-area, .step-card) {
        box-shadow: 0 18px 45px #000, inset 0 0 90px rgba(90, 8, 4, 0.35);
    }
}

/* --- Mouvements : rares et lents, coupés si le système demande moins d'animations --- */
@media (prefers-reduced-motion: no-preference) {
    html:is([data-deperissement='2'], [data-deperissement='3']) .enseigne { animation: vacillement 11s infinite; }
    html[data-deperissement='4'] {
        .enseigne { animation: vacillement 6s infinite, dechirure 9s infinite; }
        main :is(h1, h2) { animation: dechirure 9s infinite; }
        .decor-voile { animation: souffle 7s ease-in-out infinite; }
    }
}
@keyframes vacillement { 0%, 91%, 95%, 100% { opacity: 1; } 93% { opacity: 0.45; } }
@keyframes dechirure {
    0%, 93%, 100% { translate: 0; skew: 0deg; }
    94% { translate: -3px 1px; skew: -5deg; }
    96% { translate: 2px -1px; skew: 3deg; }
}
@keyframes souffle { 0%, 100% { opacity: 1; } 50% { opacity: 0.72; } }

@media print { .decor { display: none; } }
''',
'''\
/* ============================================================
   DÉPÉRISSEMENT : <html data-deperissement="1..4">, choisi par le MJ.
     1 intact · 2 trouble · 3 corruption · 4 ruine
   Les couches .decor sont posées au-dessus de la page sans bloquer les clics,
   et laissent le centre dégagé pour que le texte reste lisible.
   ============================================================ */

/* --- Variables typées : sans cela, un changement de niveau serait instantané --- */
@property --couleur-accent-or { syntax: '<color>'; inherits: true; initial-value: #c9a45c; }
@property --couleur-accent-sec { syntax: '<color>'; inherits: true; initial-value: #2b7672; }
@property --couleur-titre-sec { syntax: '<color>'; inherits: true; initial-value: #7fb8ad; }
@property --couleur-texte-primaire { syntax: '<color>'; inherits: true; initial-value: #ede4d0; }
@property --couleur-texte-secondaire { syntax: '<color>'; inherits: true; initial-value: #b3a890; }
@property --couleur-texte-clair { syntax: '<color>'; inherits: true; initial-value: #f3ebd8; }
@property --couleur-fond-primaire { syntax: '<color>'; inherits: true; initial-value: #12100d; }
@property --couleur-fond-profond { syntax: '<color>'; inherits: true; initial-value: #0a0908; }
@property --couleur-surface { syntax: '<color>'; inherits: true; initial-value: #201c15; }
@property --couleur-surface-basse { syntax: '<color>'; inherits: true; initial-value: #191611; }
@property --couleur-surface-haute { syntax: '<color>'; inherits: true; initial-value: #29241b; }
@property --couleur-boite-info { syntax: '<color>'; inherits: true; initial-value: #1b1813; }
@property --couleur-bordure { syntax: '<color>'; inherits: true; initial-value: #4b4130; }
@property --couleur-bordure-forte { syntax: '<color>'; inherits: true; initial-value: #665839; }
@property --panneau-a { syntax: '<color>'; inherits: true; initial-value: #221e16; }
@property --panneau-b { syntax: '<color>'; inherits: true; initial-value: #171410; }
@property --panneau-c { syntax: '<color>'; inherits: true; initial-value: #12100d; }
@property --voile-teinte { syntax: '<color>'; inherits: true; initial-value: #000000; }
@property --halo { syntax: '<color>'; inherits: true; initial-value: rgba(201, 164, 92, 0.13); }
@property --voile { syntax: '<number>'; inherits: true; initial-value: 0.45; }
@property --grain { syntax: '<number>'; inherits: true; initial-value: 0; }
@property --moisi { syntax: '<number>'; inherits: true; initial-value: 0; }
@property --coulures { syntax: '<number>'; inherits: true; initial-value: 0; }
@property --fissure-hg { syntax: '<number>'; inherits: true; initial-value: 0; }
@property --fissure-hd { syntax: '<number>'; inherits: true; initial-value: 0; }
@property --fissure-bg { syntax: '<number>'; inherits: true; initial-value: 0; }
@property --fissure-bd { syntax: '<number>'; inherits: true; initial-value: 0; }
@property --usure { syntax: '<number>'; inherits: true; initial-value: 0; }
@property --tordu { syntax: '<number>'; inherits: true; initial-value: 0; }
@property --echo { syntax: '<number>'; inherits: true; initial-value: 0; }
@property --coulures-hauteur { syntax: '<length>'; inherits: true; initial-value: 0px; }
@property --fissure-taille { syntax: '<length>'; inherits: true; initial-value: 200px; }

/* --- Fondu d'un niveau à l'autre (la durée se règle ici) --- */
html:root { --duree-deperissement: 4s; }
@media (prefers-reduced-motion: no-preference) {
    html:root {
        transition-property: --couleur-accent-or, --couleur-accent-sec, --couleur-titre-sec, --couleur-texte-primaire, --couleur-texte-secondaire, --couleur-texte-clair, --couleur-fond-primaire, --couleur-fond-profond, --couleur-surface, --couleur-surface-basse, --couleur-surface-haute, --couleur-boite-info, --couleur-bordure, --couleur-bordure-forte, --panneau-a, --panneau-b, --panneau-c, --voile-teinte, --halo, --voile, --grain, --moisi, --coulures, --fissure-hg, --fissure-hd, --fissure-bg, --fissure-bd, --usure, --tordu, --echo, --coulures-hauteur, --fissure-taille;
        transition-duration: var(--duree-deperissement);
        transition-timing-function: ease-in-out;
    }
    html:root :is(img, .perso-photo) { transition: filter var(--duree-deperissement) ease-in-out; }
}

/* --- Couches (réglées par niveau) --- */
html:root {
    --voile: 0.45; --voile-teinte: #000000;
    --grain: 0; --moisi: 0; --coulures: 0; --coulures-hauteur: 0px;
    --fissure-hg: 0; --fissure-hd: 0; --fissure-bg: 0; --fissure-bd: 0;
    --fissure-taille: min(300px, 55vw);
    --usure: 0; --tordu: 0; --echo: 0; --halo: rgba(201, 164, 92, 0.13);
    --panneau-a: #221e16; --panneau-b: #171410; --panneau-c: #12100d;
    --fond-panneau: linear-gradient(168deg, var(--panneau-a) 0%, var(--panneau-b) 55%, var(--panneau-c) 100%);
}
html[data-deperissement='2']:root {
    --voile: 0.7; --grain: 0.1; --moisi: 0.25; --fissure-hd: 0.7; --halo: rgba(171, 148, 87, 0.11); --fissure-taille: min(230px, 45vw);
    --couleur-accent-or: #ab9457; --couleur-titre-sec: #87a692; --couleur-texte-primaire: #e2dac4;
    --couleur-fond-primaire: #10100c; --couleur-bordure: #443f2d; --couleur-bordure-forte: #5b5436;
    --panneau-a: #1f1e15; --panneau-b: #161610; --panneau-c: #10100c;
}
html[data-deperissement='3']:root {
    --voile: 0.85; --voile-teinte: #060c03; --grain: 0.18; --moisi: 0.5; --coulures: 0.55; --coulures-hauteur: 45px; --usure: 1; --tordu: 0.45; --echo: 0.6;
    --halo: rgba(150, 141, 85, 0.1);
    --fissure-hg: 0.75; --fissure-hd: 0.9; --fissure-bd: 0.8; --fissure-taille: min(340px, 58vw);
    --couleur-accent-or: #968d55; --couleur-titre-sec: #8b9c6e; --couleur-texte-primaire: #dbd6bc;
    --couleur-texte-clair: #e4dfc6; --couleur-accent-sec: #44592f;
    --couleur-fond-primaire: #0d0f09; --couleur-fond-profond: #070804;
    --couleur-surface: #1a1c11; --couleur-surface-basse: #14160d; --couleur-surface-haute: #222416;
    --couleur-boite-info: #16180f; --couleur-bordure: #3c3e26; --couleur-bordure-forte: #545332;
    --panneau-a: #1c1e12; --panneau-b: #14150d; --panneau-c: #0d0e09;
}
html[data-deperissement='4']:root {
    --voile: 1; --voile-teinte: #1c0000; --grain: 0.28; --moisi: 0.62; --coulures: 0.95; --coulures-hauteur: 90px; --usure: 1; --tordu: 1; --echo: 0.6; --halo: rgba(130, 20, 10, 0.2);
    --fissure-hg: 1; --fissure-hd: 1; --fissure-bg: 1; --fissure-bd: 1; --fissure-taille: min(460px, 70vw);
    --couleur-accent-or: #bd664a; --couleur-titre-sec: #c4876f; --couleur-texte-primaire: #e0d3c2;
    --couleur-texte-clair: #eadccb; --couleur-texte-secondaire: #b59e90; --couleur-accent-sec: #6b1f1a;
    --couleur-fond-primaire: #0d0808; --couleur-fond-profond: #060303;
    --couleur-surface: #1b1110; --couleur-surface-basse: #150d0c; --couleur-surface-haute: #241715;
    --couleur-boite-info: #170f0e; --couleur-bordure: #43241f; --couleur-bordure-forte: #66372d;
    --panneau-a: #1f1211; --panneau-b: #150c0c; --panneau-c: #0b0606;
}

.decor { position: fixed; inset: 0; z-index: 700; pointer-events: none; overflow: hidden; }
.decor > div { position: absolute; inset: 0; }
.decor-voile {
    background: radial-gradient(ellipse at 50% 45%, transparent 48%, color-mix(in srgb, var(--voile-teinte) 88%, transparent) 115%);
    opacity: var(--voile);
}
.decor-grain { background: url('/decor/grain.svg'); opacity: var(--grain); }
.decor-moisissure {
    background: url('/decor/moisissure.svg') center / 900px;
    opacity: var(--moisi);
    -webkit-mask-image: radial-gradient(ellipse at center, transparent 45%, #000 98%);
    mask-image: radial-gradient(ellipse at center, transparent 45%, #000 98%);
}
.decor > .decor-coin {
    inset: auto;
    width: var(--fissure-taille);
    aspect-ratio: 1;
    background: url('/decor/fissures.svg') center / contain no-repeat;
}
.decor > .decor-coin-hg { top: 0; left: 0; opacity: var(--fissure-hg); }
.decor > .decor-coin-hd { top: 0; right: 0; opacity: var(--fissure-hd); transform: scaleX(-1); }
.decor > .decor-coin-bg { bottom: 0; left: 0; opacity: var(--fissure-bg); transform: scaleY(-1); }
.decor > .decor-coin-bd { bottom: 0; right: 0; opacity: var(--fissure-bd); transform: scale(-1); }
.decor > .decor-coulures { display: none; }

/* Les coulures pendent sous l'en-tête, sans recouvrir le titre ni les onglets. */
html:root header:not(.table-entete)::after,
body:has(.main-nav:empty) .decor > .decor-coulures {
    content: '';
    display: block;
    position: absolute;
    inset: 100% 0 auto;
    z-index: 5;
    height: var(--coulures-hauteur);
    background: url('/decor/coulures.svg') left top / 600px 100% repeat-x;
    filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.7)) brightness(1.5);
    opacity: var(--coulures);
    pointer-events: none;
}
/* écran de connexion : pas d'en-tête, elles pendent du haut de la page */
html:root body:has(.main-nav:empty) .decor > .decor-coulures { inset: 0 0 auto; }

/* --- Ce qui s'abîme dans la page elle-même --- */
html:root {
    body {
        background-image: radial-gradient(ellipse 90% 55% at 50% 0, var(--halo), transparent 70%), url('/decor/motif.svg');
    }
    /* cadres rongés par endroits, à mesure que --usure monte */
    :is(.login-card, .adventure-intro, .lore-box, .scene-bloc, .fiche-section, .admin-content-area,
        .detail-card, .creation-fiche .bloc, .personnage-card, .document-card, .step-card)::before {
        --trou: rgb(0 0 0 / calc(1 - var(--usure)));
        --entame: rgb(0 0 0 / calc(1 - var(--usure) * 0.85));
        -webkit-mask-image: linear-gradient(115deg, #000 18%, var(--trou) 27%, #000 36%, #000 62%, var(--entame) 71%, #000 80%);
        mask-image: linear-gradient(115deg, #000 18%, var(--trou) 27%, #000 36%, #000 62%, var(--entame) 71%, #000 80%);
    }
    :is(.personnage-card, .document-card):nth-child(odd) { rotate: calc(var(--tordu) * -1.4deg); }
    :is(.personnage-card, .document-card):nth-child(even) { rotate: calc(var(--tordu) * 1deg); }
    :is(.personnage-card, .document-card):nth-child(3n) { translate: 0 calc(var(--tordu) * var(--tordu) * 5px); }
    li:nth-child(odd) > .carte-perso { rotate: calc(var(--tordu) * -0.7deg); }
    :is(h1, h2, .enseigne) {
        text-shadow: 2px 0 rgb(120 30 20 / var(--echo)), -2px 0 rgb(40 90 60 / var(--echo)), 0 3px 10px #000;
    }
}
/* Les trois filtres gardent la même liste de fonctions : le passage de l'un à l'autre reste continu. */
html[data-deperissement='3']:root :is(main img, .perso-photo) { filter: grayscale(0) sepia(0.45) saturate(0.7) contrast(1.05) brightness(1); }
html[data-deperissement='4']:root {
    :is(main img, .perso-photo) { filter: grayscale(0.6) sepia(0.35) saturate(1) contrast(1.2) brightness(0.9); }
    :is(.login-card, .adventure-intro, .scene-bloc, .fiche-section, .admin-content-area, .step-card) {
        box-shadow: 0 18px 45px #000, inset 0 0 90px rgba(90, 8, 4, 0.35);
    }
}

/* --- Mouvements : rares et lents, coupés si le système demande moins d'animations --- */
@media (prefers-reduced-motion: no-preference) {
    html:is([data-deperissement='2'], [data-deperissement='3']) .enseigne { animation: vacillement 11s var(--duree-deperissement) infinite; }
    html[data-deperissement='4'] {
        .enseigne { animation: vacillement 6s var(--duree-deperissement) infinite, dechirure 9s var(--duree-deperissement) infinite; }
        main :is(h1, h2) { animation: dechirure 9s var(--duree-deperissement) infinite; }
        .decor-voile { animation: souffle 7s ease-in-out var(--duree-deperissement) infinite; }
    }
}
@keyframes vacillement { 0%, 91%, 95%, 100% { opacity: 1; } 93% { opacity: 0.45; } }
@keyframes dechirure {
    0%, 93%, 100% { translate: 0; skew: 0deg; }
    94% { translate: -3px 1px; skew: -5deg; }
    96% { translate: 2px -1px; skew: 3deg; }
}
@keyframes souffle { 0%, 100% { opacity: 1; } 50% { opacity: 0.72; } }

@media print { .decor { display: none; } }
''',
],
'src/app/core/services/atmosphere.service.ts': [
'''\
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { Connexion, connexionPartagee } from '../websocket/socket-partage';

export const NIVEAUX_DEPERISSEMENT = [
  { niveau: 1, chiffre: 'I', nom: 'Intact' },
  { niveau: 2, chiffre: 'II', nom: 'Trouble' },
  { niveau: 3, chiffre: 'III', nom: 'Corruption' },
  { niveau: 4, chiffre: 'IV', nom: 'Ruine' }
] as const;

/**
 * Niveau de dépérissement du site, choisi par le MJ et partagé avec tous les écrans.
 * Il est posé sur <html data-deperissement="1..4"> : tout l'habillage est ensuite fait en CSS
 * (voir src/styles/deperissement.css).
 */
@Injectable({ providedIn: 'root' })
export class AtmosphereService {
  private platformId = inject(PLATFORM_ID);
  private document = inject(DOCUMENT);
  private socket$: Connexion | null = null;

  private readonly _niveau = signal(1);
  readonly niveau = this._niveau.asReadonly();

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.appliquer(1);
      this.socket$ = connexionPartagee();
      this.socket$.subscribe({
        next: (msg) => {
          if (msg.type === 'INITIAL_STATE') this.appliquer(msg.payload?.niveauDeperissement ?? 1);
          if (msg.type === 'UPDATE_ATMOSPHERE') this.appliquer(msg.payload.niveau);
        },
        error: (err) => console.error('WS Atmosphère:', err)
      });
    }
  }

  regler(niveau: number): void {
    this.socket$?.next({ type: 'MJ_REGLER_ATMOSPHERE_COMMAND', niveau });
  }

  private appliquer(niveau: number): void {
    this._niveau.set(niveau);
    this.document.documentElement.dataset['deperissement'] = String(niveau);
  }
}
''',
],
}

# Fichiers modifies : chemin -> [(texte attendu, texte de remplacement), ...]
MODIFS = {
'server/core/commandRouter.js': [
('''\
 */
function buildCommandHandlers(stores, ws, contexte) {
    const { scenario, personnages, documents, actes, auth, lieu, cartes, liens, positions, liensJoueurs, positionsJoueurs, sons, histoire, journal, des, notes } = stores;
    const { sessions } = contexte;
    const session = ws.session || null;
''',
'''\
 */
function buildCommandHandlers(stores, ws, contexte) {
    const { scenario, personnages, documents, actes, auth, lieu, cartes, liens, positions, liensJoueurs, positionsJoueurs, sons, histoire, journal, des, notes, atmosphere } = stores;
    const { sessions } = contexte;
    const session = ws.session || null;
'''),
('''\
        MJ_REVENIR_DEPART_COMMAND: (data) => notifier(ws, histoire.revenirDepart(data.histoireId), 'histoire'),

        // --- Sons ---
        MJ_JOUER_SON_COMMAND:    (data) => sons.jouerSon(data.id),
''',
'''\
        MJ_REVENIR_DEPART_COMMAND: (data) => notifier(ws, histoire.revenirDepart(data.histoireId), 'histoire'),

        // --- Atmosphère (dépérissement du site) ---
        MJ_REGLER_ATMOSPHERE_COMMAND: (data) => atmosphere.regler(data.niveau),

        // --- Sons ---
        MJ_JOUER_SON_COMMAND:    (data) => sons.jouerSon(data.id),
'''),
],

'server/core/config.js': [
('''\
        JOURNAL: path.join(r, 'journal.json'),
        NOTES_PRIVEES: path.join(r, 'notesPrivees.json'),
        LIEU_ACTUEL: path.join(r, 'lieuActuel.json')
    });
}
''',
'''\
        JOURNAL: path.join(r, 'journal.json'),
        NOTES_PRIVEES: path.join(r, 'notesPrivees.json'),
        LIEU_ACTUEL: path.join(r, 'lieuActuel.json'),
        ATMOSPHERE: path.join(r, 'atmosphere.json')
    });
}
'''),
],

'server/domains/histoiresStore.js': [
('''\
    'sons.json': [],
    'journal.json': [],
    'notesPrivees.json': {}
};

''',
'''\
    'sons.json': [],
    'journal.json': [],
    'notesPrivees.json': {},
    'atmosphere.json': { niveau: 1 }
};

'''),
('''\

        ecrire('actes.json', []);

        const lieux = lire('affiche.json', []);
''',
'''\

        ecrire('actes.json', []);
        ecrire('atmosphere.json', { niveau: 1 });

        const lieux = lire('affiche.json', []);
'''),
],

'server/server.js': [
('''\
const { NotesPriveesStore } = require('./domains/notesPriveesStore');
const { HistoiresStore } = require('./domains/histoiresStore');

// --- SERVEUR HTTP D'IMAGES ---
''',
'''\
const { NotesPriveesStore } = require('./domains/notesPriveesStore');
const { HistoiresStore } = require('./domains/histoiresStore');
const { AtmosphereStore } = require('./domains/atmosphereStore');

// --- SERVEUR HTTP D'IMAGES ---
'''),
('''\
    s.positionsJoueurs = new PositionsJoueursStore(wss);
    s.sons = new SonsStore(wss);
    s.notes = new NotesPriveesStore(wss);
    s.des = new DesStore(s.personnages, s.journal);
''',
'''\
    s.positionsJoueurs = new PositionsJoueursStore(wss);
    s.sons = new SonsStore(wss);
    s.atmosphere = new AtmosphereStore(wss);
    s.notes = new NotesPriveesStore(wss);
    s.des = new DesStore(s.personnages, s.journal);
'''),
('''\
        sons: stores.sons.getAll(),
        sonActifId: stores.sons.getSonActifId(),
        journal: stores.journal.getRecents(),
        notesPrivees: stores.notes.getAll(),
''',
'''\
        sons: stores.sons.getAll(),
        sonActifId: stores.sons.getSonActifId(),
        niveauDeperissement: stores.atmosphere.getNiveau(),
        journal: stores.journal.getRecents(),
        notesPrivees: stores.notes.getAll(),
'''),
],

'src/app/app.html': [
('''\
<header>
  <nav class="main-nav" [class.nav-joueur]="authService.estConnecte() && !authService.estMJ()">
    @if (authService.estConnecte()) {
''',
'''\
<div class="decor" aria-hidden="true">
  <div class="decor-voile"></div>
  <div class="decor-grain"></div>
  <div class="decor-moisissure"></div>
  <div class="decor-coin decor-coin-hg"></div>
  <div class="decor-coin decor-coin-hd"></div>
  <div class="decor-coin decor-coin-bg"></div>
  <div class="decor-coin decor-coin-bd"></div>
  <div class="decor-coulures"></div>
</div>

<header>
  <p class="enseigne">Les Contes de la Crypte</p>
  <nav class="main-nav" [class.nav-joueur]="authService.estConnecte() && !authService.estMJ()">
    @if (authService.estConnecte()) {
'''),
],

'src/app/app.ts': [
('''\
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { TableDeJeuComponent } from './layout/table-de-jeu/table-de-jeu';
import { MontrerComponent } from './layout/montrer/montrer';
''',
'''\
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { AtmosphereService } from './core/services/atmosphere.service';
import { TableDeJeuComponent } from './layout/table-de-jeu/table-de-jeu';
import { MontrerComponent } from './layout/montrer/montrer';
'''),
('''\
  protected nouveautes = inject(NouveautesService);

  /** La déconnexion recharge la page vers /login (voir AuthService) : les sockets repartent sans jeton. */
  onDeconnexion(): void {
''',
'''\
  protected nouveautes = inject(NouveautesService);

  // Injecté à la racine : le dépérissement s'applique sur tous les écrans, connexion comprise.
  protected atmosphere = inject(AtmosphereService);

  /** La déconnexion recharge la page vers /login (voir AuthService) : les sockets repartent sans jeton. */
  onDeconnexion(): void {
'''),
],

'src/app/core/demo/faux-serveur.ts': [
('''\
    personnages, documents, scenario, affiches, cartes,
    actes: [] as number[],
    displayId: 1,
    liens: [
''',
'''\
    personnages, documents, scenario, affiches, cartes,
    actes: [] as number[],
    niveauDeperissement: 1,
    displayId: 1,
    liens: [
'''),
('''\
    liens: etat.liens, positions: etat.positions, liensJoueurs: etat.liensJoueurs,
    positionsJoueurs: etat.positionsJoueurs, sons: etat.sons, sonActifId: etat.sonActifId,
    nomsJoueurs: nomsJoueurs(),
    // Démo : une seule histoire disponible (le sélecteur de l'écran admin est donc figé).
''',
'''\
    liens: etat.liens, positions: etat.positions, liensJoueurs: etat.liensJoueurs,
    positionsJoueurs: etat.positionsJoueurs, sons: etat.sons, sonActifId: etat.sonActifId,
    niveauDeperissement: etat.niveauDeperissement,
    nomsJoueurs: nomsJoueurs(),
    // Démo : une seule histoire disponible (le sélecteur de l'écran admin est donc figé).
'''),
('''\
  },

  // --- Lieu / affiche ---
  UPDATE_DISPLAY_ID_COMMAND: d => { if (typeof d.displayId !== 'number') return; etat.displayId = d.displayId; diffuser('UPDATE_DISPLAY_ID', { displayId: etat.displayId }); },
''',
'''\
  },

  // --- Atmosphère ---
  MJ_REGLER_ATMOSPHERE_COMMAND: d => {
    if (![1, 2, 3, 4].includes(d.niveau)) return;
    etat.niveauDeperissement = d.niveau;
    diffuser('UPDATE_ATMOSPHERE', { niveau: d.niveau });
  },

  // --- Lieu / affiche ---
  UPDATE_DISPLAY_ID_COMMAND: d => { if (typeof d.displayId !== 'number') return; etat.displayId = d.displayId; diffuser('UPDATE_DISPLAY_ID', { displayId: etat.displayId }); },
'''),
],

'src/app/features/admin/admin.html': [
('''\
<div class="admin-dashboard-container">
    <h2>Tableau de Bord MJ</h2>

    <div class="admin-corps">
''',
'''\
<div class="admin-dashboard-container">
    <h2>Tableau de Bord MJ</h2>

    <div class="atmosphere" role="group" aria-labelledby="atmosphere-titre">
        <span class="atmosphere-titre" id="atmosphere-titre">Dépérissement</span>
        <div class="atmosphere-choix">
            @for (n of niveaux; track n.niveau) {
                <button type="button"
                        [class.actif-niveau]="atmosphere.niveau() === n.niveau"
                        [attr.aria-pressed]="atmosphere.niveau() === n.niveau"
                        (click)="atmosphere.regler(n.niveau)">
                    <span class="atmosphere-chiffre">{{ n.chiffre }}</span>
                    <span>{{ n.nom }}</span>
                </button>
            }
        </div>
    </div>

    <div class="admin-corps">
'''),
],

'src/app/features/admin/admin.ts': [
('''\
import { RouterModule } from '@angular/router';
import { HistoireService } from '../../core/services/histoire.service';
import { AdminHistoiresComponent } from './admin-histoires/admin-histoires';

''',
'''\
import { RouterModule } from '@angular/router';
import { HistoireService } from '../../core/services/histoire.service';
import { AtmosphereService, NIVEAUX_DEPERISSEMENT } from '../../core/services/atmosphere.service';
import { AdminHistoiresComponent } from './admin-histoires/admin-histoires';

'''),
('''\
  templateUrl: './admin.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['../../../styles/admin.css', './admin-histoires-bouton.css']
})
export class AdminComponent {
  protected histoireService = inject(HistoireService);

  /** Affiche le panneau de gestion des histoires (créer, dupliquer, renommer, supprimer). */
''',
'''\
  templateUrl: './admin.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['../../../styles/admin.css', './admin-histoires-bouton.css', './admin-atmosphere.css']
})
export class AdminComponent {
  protected histoireService = inject(HistoireService);

  protected atmosphere = inject(AtmosphereService);
  protected readonly niveaux = NIVEAUX_DEPERISSEMENT;

  /** Affiche le panneau de gestion des histoires (créer, dupliquer, renommer, supprimer). */
'''),
],

'src/index.html': [
('''\
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
''',
'''\
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
'''),
],

'src/styles.css': [
('''\
@import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700&family=Lato:wght@300;400&display=swap');
@import url('https://fonts.googleapis.com/css2?family=Nosifer&family=Creepster&display=swap');
@import './styles/partage.css';

/* ============================================================
''',
'''\
@import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700&family=Cinzel+Decorative:wght@700&family=EB+Garamond:ital,wght@0,400;0,500;0,700;1,400&display=swap');
@import url('https://fonts.googleapis.com/css2?family=Nosifer&family=Creepster&display=swap');
@import './styles/partage.css';
@import './styles/theme.css';
@import './styles/deperissement.css';

/* ============================================================
'''),
],

}


def lire(chemin):
    """Renvoie (texte en fins de ligne LF, fin de ligne d'origine, BOM eventuel)."""
    brut = chemin.read_bytes().decode("utf-8")
    bom = "\ufeff" if brut.startswith("\ufeff") else ""
    fin = "\r\n" if "\r\n" in brut else "\n"
    return brut[len(bom):].replace("\r\n", "\n"), fin, bom


def preparer(racine):
    ecritures, problemes = {}, []
    for nom, contenu in NOUVEAUX.items():
        cible = racine / nom
        if not cible.exists():
            ecritures[nom] = contenu.encode("utf-8")
        elif lire(cible)[0] in ANCIENS.get(nom, []):
            fin = lire(cible)[1]
            ecritures[nom] = contenu.replace("\n", fin).encode("utf-8")
        elif lire(cible)[0] != contenu:
            problemes.append(f"{nom} : existe deja avec un autre contenu")
    for nom, blocs in MODIFS.items():
        cible = racine / nom
        if not cible.is_file():
            problemes.append(f"{nom} : fichier introuvable")
            continue
        texte, fin, bom = lire(cible)
        initial = texte
        for numero, (avant, apres) in enumerate(blocs, 1):
            if apres in texte:
                continue  # deja applique
            if texte.count(avant) != 1:
                problemes.append(f"{nom} : passage {numero} introuvable (fichier different de la version attendue)")
                break
            texte = texte.replace(avant, apres)
        if texte != initial:
            ecritures[nom] = (bom + texte.replace("\n", fin)).encode("utf-8")
    return ecritures, problemes


def main():
    args = [a for a in sys.argv[1:] if a != "--verifier"]
    racine = Path(args[0] if args else ".").resolve()
    if not (racine / "angular.json").is_file():
        sys.exit(f"angular.json introuvable dans {racine} : lancez le script a la racine du projet.")

    ecritures, problemes = preparer(racine)
    if problemes:
        print("Aucun fichier n'a ete modifie :")
        for p in problemes:
            print("  -", p)
        sys.exit(1)
    if not ecritures:
        print("Tout est deja en place.")
        return
    if "--verifier" in sys.argv:
        print(f"Verification reussie : {len(ecritures)} fichier(s) seraient ecrits.")
        for nom in ecritures:
            print("  -", nom)
        return

    sauvegarde = racine / "_sauvegarde_design" / time.strftime("%Y%m%d-%H%M%S")
    for nom, octets in ecritures.items():
        cible = racine / nom
        if cible.exists():
            copie = sauvegarde / nom
            copie.parent.mkdir(parents=True, exist_ok=True)
            copie.write_bytes(cible.read_bytes())
        cible.parent.mkdir(parents=True, exist_ok=True)
        cible.write_bytes(octets)
        print("ecrit :", nom)
    print(f"\nTermine. Originaux copies dans {sauvegarde}")
    print("Redemarrez ensuite le serveur : npm run dev")


if __name__ == "__main__":
    main()
