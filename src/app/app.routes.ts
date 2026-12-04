import { Routes } from '@angular/router';
import { HomePage } from './pages/home/home';
import { ShellComponent } from './shared/shell.component';
import { authGuard, guestGuard, onboardingGuard } from './core/guards';

export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard], loadComponent: () => import('./pages/login/login').then(m => m.LoginPage), title: 'Prijava – SpeekEnglish' },
  { path: 'privacy', loadComponent: () => import('./pages/privacy/privacy').then(m => m.PrivacyPage), title: 'Privatnost – SpeekEnglish' },
  { path: 'welcome', canActivate: [authGuard], loadComponent: () => import('./pages/welcome/welcome').then(m => m.WelcomePage), title: 'Dobro došao – SpeekEnglish' },
  { path: 'level-test', canActivate: [authGuard], loadComponent: () => import('./pages/level-test/level-test').then(m => m.LevelTestPage), title: 'Test nivoa – SpeekEnglish' },
  {
    path: '', canActivate: [authGuard, onboardingGuard], children: [
      // ?topic=<id>  or  ?free=<text>&persona=<id>  (+ mode=coach)
      { path: 'meeting', loadComponent: () => import('./pages/meeting/meeting').then(m => m.MeetingPage), title: 'Razgovor – SpeekEnglish' },
      {
        path: '', component: ShellComponent, children: [
          { path: '', component: HomePage, title: 'SpeekEnglish' },
          { path: 'topics', loadComponent: () => import('./pages/topics/topics').then(m => m.TopicsPage), title: 'Teme – SpeekEnglish' },
          { path: 'report/:date', loadComponent: () => import('./pages/report/report').then(m => m.ReportPage), title: 'Izveštaj – SpeekEnglish' },
          { path: 'progress', loadComponent: () => import('./pages/progress/progress').then(m => m.ProgressPage), title: 'Moj napredak – SpeekEnglish' },
          { path: 'profile', loadComponent: () => import('./pages/profile/profile').then(m => m.ProfilePage), title: 'Profil – SpeekEnglish' },
          { path: 'account', redirectTo: 'profile' },
        ],
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
