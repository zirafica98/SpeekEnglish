import { Routes } from '@angular/router';
import { HomePage } from './pages/home/home';
import { authGuard, guestGuard, onboardingGuard } from './core/guards';

export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard], loadComponent: () => import('./pages/login/login').then(m => m.LoginPage), title: 'Prijava – SpeekEnglish' },
  { path: 'privacy', loadComponent: () => import('./pages/privacy/privacy').then(m => m.PrivacyPage), title: 'Privatnost – SpeekEnglish' },
  { path: 'level-test', canActivate: [authGuard], loadComponent: () => import('./pages/level-test/level-test').then(m => m.LevelTestPage), title: 'Test nivoa – SpeekEnglish' },
  {
    path: '', canActivate: [authGuard, onboardingGuard], children: [
      { path: '', component: HomePage, title: 'SpeekEnglish – Meeting practice' },
      // ?topic=<id>  or  ?free=<text>&persona=<id>
      { path: 'meeting', loadComponent: () => import('./pages/meeting/meeting').then(m => m.MeetingPage), title: 'Meeting – SpeekEnglish' },
      { path: 'report/:date', loadComponent: () => import('./pages/report/report').then(m => m.ReportPage), title: 'Izveštaj – SpeekEnglish' },
      { path: 'progress', loadComponent: () => import('./pages/progress/progress').then(m => m.ProgressPage), title: 'Moj napredak – SpeekEnglish' },
      { path: 'account', loadComponent: () => import('./pages/account/account').then(m => m.AccountPage), title: 'Nalog – SpeekEnglish' },
    ],
  },
  { path: '**', redirectTo: '' },
];
