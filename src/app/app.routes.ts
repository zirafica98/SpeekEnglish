import { Routes } from '@angular/router';
import { HomePage } from './pages/home/home';

export const routes: Routes = [
  { path: '', component: HomePage, title: 'SpeekEnglish – Meeting practice' },
  // ?topic=<id>  or  ?free=<text>&persona=<id>
  { path: 'meeting', loadComponent: () => import('./pages/meeting/meeting').then(m => m.MeetingPage), title: 'Meeting – SpeekEnglish' },
  { path: 'report/:date', loadComponent: () => import('./pages/report/report').then(m => m.ReportPage), title: 'Izveštaj – SpeekEnglish' },
  { path: '**', redirectTo: '' },
];
