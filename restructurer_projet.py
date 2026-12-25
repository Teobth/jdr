#!/usr/bin/env python3
"""Range le projet JDR selon les conventions Angular. À lancer à la racine (à côté de angular.json).

  server/               serveur Node (ex src/app/ws-server)
  src/styles/           styles partagés entre plusieurs écrans
  src/app/core/         authentification, services, configuration
  src/app/shared/       réutilisé par plusieurs écrans
  src/app/layout/       présent sur toutes les pages joueur
  src/app/features/     un dossier par écran (.ts, .html, .css ensemble)
"""
import os, re, shutil, sys

A = 'src/app/'
plan = {}

def ecran(ancien, dossier, nouveau=None, css=()):
    nouveau = nouveau or ancien
    base = f'{A}{dossier}/{nouveau}/{nouveau}'
    plan[f'{A}Components/{ancien}.ts'] = base + '.ts'
    plan[f'{A}html/{ancien}.html'] = base + '.html'
    plan[f'{A}css/{ancien}.css'] = base + '.css'
    for c in css:
        plan[f'{A}css/{c}.css'] = f'{A}{dossier}/{nouveau}/{c}.css'

# Composant racine
plan[A + 'Components/app.ts'] = A + 'app.ts'
plan[A + 'html/app.html'] = A + 'app.html'
plan[A + 'css/app.css'] = A + 'app.css'

ecran('table-de-jeu', 'layout')
ecran('montrer', 'layout')
ecran('notes-privees', 'shared/components')
ecran('login', 'features')
ecran('lieu', 'features', css=['lieu-scene'])
ecran('carte', 'features', css=['carte-combat'])
ecran('board', 'features', 'enquete', css=['board-notes'])
# L'écran Enquête garde le nom « board », celui de sa classe
for k, v in list(plan.items()):
    if '/features/enquete/enquete.' in v:
        plan[k] = v.replace('/enquete/enquete.', '/enquete/board.')
ecran('monPerso', 'features/personnage', 'mon-perso', css=['fiche-personnage', 'fiche-mobile'])
ecran('creationFiche', 'features/personnage', 'creation-fiche')
ecran('chargeur', 'features/personnage')
ecran('personnage-list', 'features/personnage')
ecran('personnage-detail', 'features/personnage')
ecran('document-list', 'features/documents')
ecran('document-detail', 'features/documents')
ecran('admin', 'features', css=['admin-histoires-bouton'])
for nom in ['admin-affiche', 'admin-board', 'admin-combat', 'admin-fiche-personnage', 'admin-histoires',
            'admin-joueurs', 'admin-lieu', 'admin-scenario', 'admin-son']:
    ecran(nom, 'features/admin')
ecran('admin-carte', 'features/admin', css=['admin-carte-combat'])

# Styles utilisés par plusieurs écrans
for c in ['partage', 'admin', 'admin-board', 'personnage-detail']:
    plan[f'{A}css/{c}.css'] = f'src/styles/{c}.css'

# Services, gardes, configuration
plan.update({
    A + 'service/authService.ts': A + 'core/auth/auth.service.ts',
    A + 'service/authGuard.ts': A + 'core/auth/auth.guard.ts',
    A + 'service/adminGuard.ts': A + 'core/auth/admin.guard.ts',
    A + 'service/socketPartage.ts': A + 'core/websocket/socket-partage.ts',
    A + 'service/sessionWs.ts': A + 'core/websocket/session-ws.ts',
    A + 'service/decorsService.ts': A + 'shared/decors/decors.service.ts',
    A + 'service/decorsMurs.ts': A + 'shared/decors/decors-murs.ts',
    A + 'regles.ts': A + 'shared/regles.ts',
    A + 'constante.ts': A + 'core/config/constante.ts',
    A + 'fauxServeur.ts': A + 'core/demo/faux-serveur.ts',
})
for nom in ['carte', 'creationFiche', 'des', 'document', 'histoire', 'imageBuilder', 'liensJoueurs', 'liens',
            'lieu', 'notesPrivees', 'nouveautes', 'personnage', 'positionsJoueurs', 'positions', 'scenario', 'sons']:
    kebab = re.sub(r'([A-Z])', lambda m: '-' + m[1].lower(), nom)
    plan[f'{A}service/{nom}Service.ts'] = f'{A}core/services/{kebab}.service.ts'

ANCIEN_SERVEUR, SERVEUR = A + 'ws-server', 'server'

def lire(f):
    with open(f, encoding='utf-8', newline='') as h:
        return h.read()

def ecrire(f, texte):
    os.makedirs(os.path.dirname(f) or '.', exist_ok=True)
    with open(f, 'w', encoding='utf-8', newline='') as h:
        h.write(texte)

def arreter(message):
    sys.exit('Rien n\'a été modifié. ' + message)

# --- Vérifications avant de toucher à quoi que ce soit
if not os.path.isfile('angular.json'):
    arreter('Lance ce script à la racine du projet (à côté de angular.json).')
if os.path.isdir(A + 'core'):
    arreter('Le projet semble déjà rangé.')
if not os.path.isfile(A + 'Components/montrer.ts'):
    arreter('Applique d\'abord appliquer_combat.py.')
if os.path.exists(SERVEUR) or not os.path.isdir(ANCIEN_SERVEUR):
    arreter('Un dossier « server » existe déjà, ou src/app/ws-server est introuvable.')
plan = {a: n for a, n in plan.items() if os.path.isfile(a)}
pris = [n for n in plan.values() if os.path.exists(n)]
if pris:
    arreter('Ces fichiers existent déjà : ' + ', '.join(pris))

# --- Calcul des nouveaux contenus
def nouveau_chemin(cible):
    for candidat in (cible, cible + '.ts'):
        if candidat in plan:
            n = plan[candidat]
            return n if candidat == cible else n[:-3]
        if os.path.isfile(candidat):
            return cible
    return None

introuvables = []

def recibler(fichier, texte):
    destination = plan.get(fichier, fichier)
    def remplace(m):
        cible = os.path.normpath(os.path.join(os.path.dirname(fichier), m[2])).replace(os.sep, '/')
        n = nouveau_chemin(cible)
        if n is None:
            if cible.startswith('src/'):
                introuvables.append(f'{fichier} : {m[2]}')
            return m[0]
        rel = os.path.relpath(n, os.path.dirname(destination)).replace(os.sep, '/')
        if not rel.startswith('.'):
            rel = './' + rel
        return m[1] + rel + m[1]
    return re.sub(r'''(['"])(\.\.?/[^'"\n]*)\1''', remplace, texte)

anciens_noms = dict(plan)
anciens_noms[A + 'html/admin-sons.html'] = plan.get(A + 'html/admin-son.html', '')
anciens_noms[A + 'Components/admin-sons.ts'] = plan.get(A + 'Components/admin-son.ts', '')
anciens_noms[A + 'css/admin-sons.css'] = plan.get(A + 'css/admin-son.css', '')

def commentaires(texte):
    for a, n in anciens_noms.items():
        if n:
            texte = texte.replace(a, n)
    return texte.replace(ANCIEN_SERVEUR, SERVEUR)

contenus = {}
sources = [os.path.join(d, f).replace(os.sep, '/') for d, sous, fs in os.walk('src')
           for f in fs if not d.replace(os.sep, '/').startswith(ANCIEN_SERVEUR) and f.endswith(('.ts', '.html', '.css'))]
for f in sources:
    texte = lire(f)
    neuf = texte
    if f.endswith('.ts') or f == 'src/styles.css':
        neuf = recibler(f, neuf)
    neuf = commentaires(neuf)
    if neuf != texte:
        contenus[f] = neuf

# --- Déplacements
for ancien, neuf in plan.items():
    os.makedirs(os.path.dirname(neuf), exist_ok=True)
    os.rename(ancien, neuf)
for f, texte in contenus.items():
    ecrire(plan.get(f, f), texte)
os.rename(ANCIEN_SERVEUR, SERVEUR)  # node_modules compris

for f in ['package.json', 'jdr.sh', '.vscode/launch.json']:
    if os.path.isfile(f):
        ecrire(f, commentaires(lire(f)))
for d, sous, fs in os.walk(SERVEUR):
    sous[:] = [s for s in sous if s != 'node_modules']
    for f in fs:
        if f.endswith('.js'):
            chemin = os.path.join(d, f)
            texte = lire(chemin)
            if commentaires(texte) != texte:
                ecrire(chemin, commentaires(texte))

if os.path.isfile('README.md') and '## Organisation' not in lire('README.md'):
    readme = lire('README.md')
    fin = '\r\n' if '\r\n' in readme else '\n'
    bloc = fin.join(['## Organisation', '', '```', 'server/              serveur Node (WebSocket et images) et ses tests',
        'src/styles/          styles partagés entre plusieurs écrans', 'src/app/core/        authentification, services, configuration',
        'src/app/shared/      éléments réutilisés par plusieurs écrans', 'src/app/layout/      éléments présents sur toutes les pages joueur',
        'src/app/features/    un dossier par écran (.ts, .html, .css ensemble)', '```', '', ''])
    ecrire('README.md', readme.replace('## Lancer le projet', bloc + '## Lancer le projet', 1))

restes = []
for d in ['Components', 'html', 'css', 'service']:
    chemin = A + d
    if os.path.isdir(chemin):
        if os.listdir(chemin):
            restes += [f'{chemin}/{f}' for f in os.listdir(chemin)]
        else:
            os.rmdir(chemin)

print(f'{len(plan)} fichiers rangés, serveur déplacé dans server/.')
if restes:
    print('Fichiers que je ne connaissais pas, laissés en place :', *restes, sep='\n  ')
if introuvables:
    print('Imports à vérifier :', *introuvables, sep='\n  ')
