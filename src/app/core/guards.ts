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

/** New users first go through the welcome steps (name, AI key, level test). */
export const onboardingGuard: CanActivateFn = async () => {
  const auth = inject(AuthService), router = inject(Router);
  await auth.loadProfile().catch(() => null);
  const profile = auth.profile(); // the live copy (updated after the test), not the first loaded row
  if (!profile || profile.onboarding_done) return true;
  return router.createUrlTree(['/welcome']);
};

/** The login page is only for logged-out visitors. */
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService), router = inject(Router);
  await auth.ready;
  return auth.loggedIn() ? router.createUrlTree(['/']) : true;
};
