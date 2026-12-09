// Siderne i appen: hvilken adresse der viser hvilken side, og hvem der må se dem.
import { createRouter, createWebHistory } from 'vue-router';
import { useAuth } from '../composables/useAuth.js';

// Siderne indlæses først, når de bruges (lazy loading), så medarbejderens telefon
// ikke henter chefens sider og omvendt.

const routes = [
  { path: '/login', component: () => import('../views/LoginView.vue'), meta: { guest: true } },
  {
    // Chefens sider deler menuen i ChefLayout.
    path: '/',
    component: () => import('../components/templates/ChefLayout.vue'),
    // Demobrugeren ser de samme sider som chefen og kan det samme.
    meta: { roles: ['chef', 'demo'] },
    children: [
      { path: '', redirect: '/rul' },
      // Rul i måneden → ét rul → én by. Måneden står i adressen, fx /rul/4?year=2026&month=11.
      { path: 'rul', component: () => import('../views/RollsView.vue') },
      { path: 'rul/:roll', component: () => import('../views/RollView.vue') },
      { path: 'rul/:roll/:town', component: () => import('../views/TownView.vue') },
      { path: 'kunder', component: () => import('../views/CustomersView.vue') },
      { path: 'uge', component: () => import('../views/WeekView.vue') },
      { path: 'konto', component: () => import('../views/ChefAccountView.vue') },
    ],
  },
  {
    // Medarbejderens telefon: dagens rute og én kunde ad gangen.
    path: '/dagens-rute',
    component: () => import('../components/templates/WorkerLayout.vue'),
    meta: { roles: ['medarbejder'] },
    children: [
      { path: '', component: () => import('../views/WorkerTodayView.vue') },
      { path: 'kunde/:id', component: () => import('../views/WorkerVisitView.vue') },
      // Nøglekoden fylder hele skærmen uden overskrift og faner (bare).
      { path: 'kunde/:id/noeglekode', component: () => import('../views/WorkerKeyCodeView.vue'), meta: { bare: true } },
      { path: 'uge', component: () => import('../views/WorkerWeekView.vue') },
      { path: 'konto', component: () => import('../views/WorkerAccountView.vue') },
    ],
  },
  { path: '/to-faktor', component: () => import('../views/TwoFactorSetupView.vue'), meta: { roles: ['chef', 'medarbejder'] } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

// Routeren bruger almindelige adresser som /rul/4 (uden # i adressen).
const router = createRouter({
  history: createWebHistory(),
  routes,
});

// Beskytter siderne efter rolle. Serveren tjekker også rollen på hvert API-kald,
// så dette er for brugervenlighed – ikke sikkerheden i sig selv.
router.beforeEach(async (to) => {
  // Første gang spørges serveren, hvem der er logget ind.
  const auth = useAuth();
  if (!auth.loaded.value) await auth.fetchMe();
  const user = auth.user.value;

  // Det mest sandsynlige først: en logget ind bruger på en side, han har adgang til.
  if (user && to.meta.roles?.includes(user.role)) {
    // Chefen skal slå to-faktor til, før han må se de andre sider.
    if (auth.needsTwoFactorSetup.value && to.path !== '/to-faktor') return '/to-faktor';
    return true;
  }
  // Log ind-siden: er man allerede logget ind, sendes man videre til sin forside.
  if (to.meta.guest) return user ? auth.homeRoute.value : true;
  // Ikke logget ind: til log ind. Forkert rolle: til sin egen forside.
  if (!user) return '/login';
  return auth.homeRoute.value;
});

export default router;
