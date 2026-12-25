import { Routes } from '@angular/router';

const form = () => import('./components/station-form/station-form.component').then((m) => m.StationFormComponent);

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./components/home/home.component').then((m) => m.HomeComponent),
  },
  { path: 'add', loadComponent: form },
  { path: 'station/:name/edit', loadComponent: form },
  {
    path: 'station/:name',
    loadComponent: () =>
      import('./components/station-detail/station-detail.component').then((m) => m.StationDetailComponent),
  },
  {
    path: 'data',
    loadComponent: () => import('./components/data-page/data-page.component').then((m) => m.DataPageComponent),
  },
  { path: '**', redirectTo: '' },
];
