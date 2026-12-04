import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Pages of the app need a logged-in user. */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService), router = inject(Router);
  await auth.ready;
  if (auth.loggedIn()) return true;
  return router.createUrlTree(['/login'], { queryParams: state.url !== '/' ? { next: state.url } : {} });
};

/** New users first take the level test (they may skip it). */
export const onboardingGuard: CanActivateFn = async () => {
  const auth = inject(AuthService), router = inject(Router);
  const profile = await auth.loadProfile().catch(() => null);
  if (!profile || profile.onboarding_done) return true;
  return router.createUrlTree(['/level-test']);
};

/** The login page is only for logged-out visitors. */
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService), router = inject(Router);
  await auth.ready;
  return auth.loggedIn() ? router.createUrlTree(['/']) : true;
};
