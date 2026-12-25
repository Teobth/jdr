# JDR – Interface de gestion de campagne de jeu de rôle

Application web full-stack développée en autonomie pour gérer les personnages,
scénarios et événements d'une campagne de jeu de rôle.

🔗 **Démo en ligne :** [musical-longma-becd68.netlify.app](https://musical-longma-becd68.netlify.app/login)

## Fonctionnalités

- Suivi des personnages, scénarios et événements de campagne
- Communication en temps réel via **WebSocket** (mises à jour instantanées entre joueurs)
- Rendu côté serveur (**SSR**) pour des performances optimales

## Stack technique

| Couche | Technologie |
|--------|------------|
| Frontend | Angular 22 (SSR) |
| Backend | Node.js / Express |
| Temps réel | WebSocket |
| Outillage | Angular CLI, TypeScript 6 |

## Organisation

```
server/              serveur Node (WebSocket et images) et ses tests
src/styles/          styles partagés entre plusieurs écrans
src/app/core/        authentification, services, configuration
src/app/shared/      éléments réutilisés par plusieurs écrans
src/app/layout/      éléments présents sur toutes les pages joueur
src/app/features/    un dossier par écran (.ts, .html, .css ensemble)
```

## Lancer le projet en local

### Prérequis

- Node.js ≥ 20
- npm

### Installation

```bash
npm install
```

### Démarrage (frontend + serveur WebSocket en parallèle)

```bash
npm run dev
```

L'application est accessible sur `http://localhost:4200/`.

### Build de production

```bash
npm run build
```

## À propos

Projet personnel développé et maintenu en autonomie, déployé en production sur Netlify.
