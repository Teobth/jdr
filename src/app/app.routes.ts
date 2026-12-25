import { Routes } from '@angular/router';
import { LieuComponent } from './features/lieu/lieu'; 
import { PersonnageListComponent } from './features/personnage/personnage-list/personnage-list'; 
import { PersonnageDetailComponent } from './features/personnage/personnage-detail/personnage-detail';
import { DocumentListComponent } from './features/documents/document-list/document-list';
import { AdminComponent } from './features/admin/admin';
import { DocumentDetailComponent } from './features/documents/document-detail/document-detail';
import { ScenarioAdminComponent } from './features/admin/admin-scenario/admin-scenario';
import { AfficheComponent } from './features/admin/admin-affiche/admin-affiche';
import { LoginComponent } from './features/login/login';
import { MonPersonnageComponent } from './features/personnage/mon-perso/mon-perso';
import { CreationFicheComponent } from './features/personnage/creation-fiche/creation-fiche';
import { CarteComponent } from './features/carte/carte';
import { AdminCarteComponent } from './features/admin/admin-carte/admin-carte';
import { authGuard } from './core/auth/auth.guard';
import { adminGuard } from './core/auth/admin.guard';
import { AdminFichePersonnageComponent } from './features/admin/admin-fiche-personnage/admin-fiche-personnage';
import { AdminBoardComponent } from './features/admin/admin-board/admin-board';
import { CarteBoardComponent } from './features/enquete/board';
import { AdminJoueursComponent } from './features/admin/admin-joueurs/admin-joueurs';
import { AdminSonsComponent } from './features/admin/admin-son/admin-son';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },

  { path: '', component: MonPersonnageComponent, canActivate: [authGuard] },

  // Création du personnage à la première connexion (fiche absente ou pvMax non renseigné)
  { path: 'creation-personnage', component: CreationFicheComponent, canActivate: [authGuard] },

  { path: 'carte', component: CarteComponent, canActivate: [authGuard] },

  { path: 'lieu', component: LieuComponent, canActivate: [authGuard]},

  { path: 'personnages', component: PersonnageListComponent, canActivate: [authGuard] },
  
  { path: 'personnages/:nom', component: PersonnageDetailComponent, canActivate: [authGuard] },

  { path: 'documents', component: DocumentListComponent, canActivate: [authGuard] },

  { path: 'documents/:id', component: DocumentDetailComponent, canActivate: [authGuard] },

  { path: 'enquete', component: CarteBoardComponent, canActivate: [authGuard] },

  {
    path: 'admin',
    component: AdminComponent,
    canActivate: [adminGuard],
    children: [
      { path: 'board', component: AdminBoardComponent },
      { path: 'scenario', component: ScenarioAdminComponent },
      { path: 'affiches', component: AfficheComponent },
      { path: 'carte', component: AdminCarteComponent },
      { path: '', redirectTo: 'scenario', pathMatch: 'full' },
      { path: 'personnages/:nom/fiche', component: AdminFichePersonnageComponent },
      { path: 'joueurs', component: AdminJoueursComponent },
      { path: 'sons', component: AdminSonsComponent },
    ]
  }

];