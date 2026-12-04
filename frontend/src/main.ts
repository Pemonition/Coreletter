import { PersonalizedApp } from './personalized-app';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { App } from './app/app';
import { Feed } from './app/feed';
import { SavedPage } from './app/saved';
import { Login } from './app/login';
import { Plans } from './app/plans';
import { AdminPage } from './app/admin';

bootstrapApplication(App, {
  providers: [
    provideRouter([
      { path: '', component: Feed },
      { path: 'guardadas', component: SavedPage },
      { path: 'planos', component: Plans },
      { path: 'entrar', component: Login },
      { path: 'personalizado', component: PersonalizedApp },
      { path: 'admin', component: AdminPage },
      { path: '**', redirectTo: '' },
    ]),
    provideHttpClient(),
  ],
}).catch(console.error);
