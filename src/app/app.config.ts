import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withNavigationErrorHandler } from '@angular/router';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      // After `npm start` rebuilds the app, an already open tab may ask for old file names → reload the page.
      withNavigationErrorHandler(e => {
        if (/dynamically imported module|Failed to fetch/i.test(String(e.error?.message ?? e.error))) location.assign(e.url);
      }),
    ),
  ],
};
