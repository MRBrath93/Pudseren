import { computed, ref } from 'vue';
import { api } from '../api.js';
import { avatarUrl } from '../lib/avatar.js';

// Hvem der er logget ind. Variablerne ligger uden for funktionen, så alle komponenter,
// der kalder useAuth(), deler de samme data. Det er det, vi ellers ville bruge Pinia til.
const user = ref(null);
const loaded = ref(false);
// Sat lige efter login, så forsiden kan vise sin intro (fx tallet der ruller op) én gang.
// Ligger kun i hukommelsen, så en genindlæsning af siden nulstiller den.
let justLoggedIn = false;

const isChef = computed(() => user.value?.role === 'chef');
// Demobrugeren (til censor og eksaminator) kan det samme som chefen, men uden to-faktor.
const isDemo = computed(() => user.value?.role === 'demo');
const seesChefPages = computed(() => isChef.value || isDemo.value);

// Chefen skal have to-faktor slået til, før han kan se kunderne.
const needsTwoFactorSetup = computed(() => isChef.value && !user.value.twoFactor);

// Adressen til brugerens profilbillede, eller null, hvis der ikke er et.
const avatarSrc = computed(() => avatarUrl(user.value?.id, user.value?.avatar));

const homeRoute = computed(() => {
  if (!user.value) return '/login';
  if (needsTwoFactorSetup.value) return '/to-faktor';
  return seesChefPages.value ? '/rul' : '/dagens-rute';
});

async function fetchMe() {
  try {
    const data = await api.get('/auth/me');
    user.value = data.user;
  } catch {
    user.value = null;
  } finally {
    loaded.value = true;
  }
}

// Første trin. Returnerer true, hvis der også skal en kode til.
async function login(email, password) {
  const data = await api.post('/auth/login', { email, password });
  if (data.twoFactorRequired) return true;
  user.value = data.user;
  justLoggedIn = true;
  return false;
}

// Andet trin: { code } eller { recoveryCode }.
async function verifyTwoFactor(payload) {
  const data = await api.post('/auth/2fa/verify', payload);
  user.value = data.user;
  justLoggedIn = true;
  return data;
}

// Svarer true første gang efter et login og derefter false.
function takeJustLoggedIn() {
  const result = justLoggedIn;
  justLoggedIn = false;
  return result;
}

async function logout() {
  await api.post('/auth/logout');
  user.value = null;
}

function markTwoFactorEnabled() {
  user.value = { ...user.value, twoFactor: true };
}

// Efter et nyt eller fjernet profilbillede. version er tidspunktet fra serveren eller null.
function setAvatar(version) {
  user.value = { ...user.value, avatar: version };
}

export function useAuth() {
  return {
    user,
    loaded,
    isChef,
    isDemo,
    seesChefPages,
    needsTwoFactorSetup,
    avatarSrc,
    homeRoute,
    fetchMe,
    login,
    verifyTwoFactor,
    logout,
    markTwoFactorEnabled,
    setAvatar,
    takeJustLoggedIn,
  };
}
