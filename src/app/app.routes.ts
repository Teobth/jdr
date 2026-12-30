import { Routes } from '@angular/router';
import { LoginComponent } from './features/login/login';
import { MonPersonnageComponent } from './features/personnage/mon-perso/mon-perso';
import { authGuard } from './core/auth/auth.guard';
import { adminGuard } from './core/auth/admin.guard';

// Seuls la connexion et l'accueil partent au premier chargement ; le reste arrive à la première visite.
export const routes: Routes = [
  { path: 'login', component: LoginComponent },

  { path: '', component: MonPersonnageComponent, canActivate: [authGuard] },

  // Création du personnage à la première connexion (fiche absente ou pvMax non renseigné)
  { path: 'creation-personnage', loadComponent: () => import('./features/personnage/creation-fiche/creation-fiche').then(m => m.CreationFicheComponent), canActivate: [authGuard] },

  { path: 'carte', loadComponent: () => import('./features/carte/carte').then(m => m.CarteComponent), canActivate: [authGuard] },

  { path: 'lieu', loadComponent: () => import('./features/lieu/lieu').then(m => m.LieuComponent), canActivate: [authGuard]},

  { path: 'personnages', loadComponent: () => import('./features/personnage/personnage-list/personnage-list').then(m => m.PersonnageListComponent), canActivate: [authGuard] },
  
  { path: 'personnages/:nom', loadComponent: () => import('./features/personnage/personnage-detail/personnage-detail').then(m => m.PersonnageDetailComponent), canActivate: [authGuard] },

  { path: 'documents', loadComponent: () => import('./features/documents/document-list/document-list').then(m => m.DocumentListComponent), canActivate: [authGuard] },

  { path: 'documents/:id', loadComponent: () => import('./features/documents/document-detail/document-detail').then(m => m.DocumentDetailComponent), canActivate: [authGuard] },

  { path: 'enquete', loadComponent: () => import('./features/enquete/board').then(m => m.CarteBoardComponent), canActivate: [authGuard] },

  {
    path: 'admin',
    loadComponent: () => import('./features/admin/admin').then(m => m.AdminComponent),
    canActivate: [adminGuard],
    children: [
      { path: 'board', loadComponent: () => import('./features/admin/admin-board/admin-board').then(m => m.AdminBoardComponent) },
      { path: 'scenario', loadComponent: () => import('./features/admin/admin-scenario/admin-scenario').then(m => m.ScenarioAdminComponent) },
      { path: 'affiches', loadComponent: () => import('./features/admin/admin-affiche/admin-affiche').then(m => m.AfficheComponent) },
      { path: 'carte', loadComponent: () => import('./features/admin/admin-carte/admin-carte').then(m => m.AdminCarteComponent) },
      { path: '', redirectTo: 'scenario', pathMatch: 'full' },
      { path: 'personnages/:nom/fiche', loadComponent: () => import('./features/admin/admin-fiche-personnage/admin-fiche-personnage').then(m => m.AdminFichePersonnageComponent) },
      { path: 'joueurs', loadComponent: () => import('./features/admin/admin-joueurs/admin-joueurs').then(m => m.AdminJoueursComponent) },
      { path: 'sons', loadComponent: () => import('./features/admin/admin-son/admin-son').then(m => m.AdminSonsComponent) },
    ]
  }

];