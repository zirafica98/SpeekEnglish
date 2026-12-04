import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { IconComponent, LogoComponent } from './icon.component';

const NAV = [
  { path: '/', icon: 'home', label: 'Početna', exact: true },
  { path: '/topics', icon: 'topics', label: 'Teme', exact: false },
  { path: '/progress', icon: 'chart', label: 'Napredak', exact: false },
  { path: '/profile', icon: 'user', label: 'Profil', exact: false },
];

/** Pages with the menu: bottom bar on phones, sidebar on desktop. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, LogoComponent],
  template: `
    <nav class="side-nav" aria-label="Glavni meni">
      <a routerLink="/" style="text-decoration:none"><app-logo [size]="34" /></a>
      @for (n of nav; track n.path) {
        <a class="nav-item" [routerLink]="n.path" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: n.exact }"><app-icon [name]="n.icon" />{{ n.label }}</a>
      }
    </nav>
    <main class="shell-main"><router-outlet /></main>
    <nav class="bottom-nav" aria-label="Glavni meni">
      @for (n of nav; track n.path) {
        <a class="nav-item" [routerLink]="n.path" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: n.exact }"><app-icon [name]="n.icon" [size]="24" />{{ n.label }}</a>
      }
    </nav>
  `,
})
export class ShellComponent {
  protected readonly nav = NAV;
}
