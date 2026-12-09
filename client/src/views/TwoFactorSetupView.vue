<script setup>
// Side: chefen slår to-faktor til, før han kan se kunderne. Han scanner en QR-kode med sin app,
// skriver den første kode og gemmer sine gendannelseskoder.
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../api.js';
import { useAuth } from '../composables/useAuth.js';
import AppButton from '../components/atoms/AppButton.vue';
import CodeInput from '../components/molecules/CodeInput.vue';
import AppHeader from '../components/organisms/AppHeader.vue';

const auth = useAuth();
const router = useRouter();

// Trinene: henter QR-kode → skriv første kode → gem gendannelseskoder → færdig.
const step = ref('loading');
const qr = ref(''); // QR-koden som billede
const secret = ref(''); // samme hemmelighed som tekst
const code = ref('');
const recoveryCodes = ref([]);
const saved = ref(false); // chefen har sat flueben ved, at koderne er gemt
const error = ref('');
const busy = ref(false);

// Hemmeligheden vises i grupper af 4, så den er lettere at skrive af, hvis QR-koden ikke kan scannes.
const secretGroups = computed(() => {
  const groups = [];
  for (let i = 0; i < secret.value.length; i += 4) groups.push(secret.value.slice(i, i + 4));
  return groups.join(' ');
});

// Når siden åbnes, laver serveren en ny hemmelighed og sender QR-koden.
onMounted(async () => {
  try {
    const data = await api.post('/auth/2fa/setup');
    qr.value = data.qr;
    secret.value = data.secret;
    step.value = 'scan';
  } catch (e) {
    // Fejl 409 betyder, at to-faktor allerede er slået til.
    step.value = e.status === 409 ? 'already' : 'error';
    error.value = e.message;
  }
});

// Tjekker den første kode fra appen. Passer den, slås to-faktor til, og gendannelseskoderne vises.
async function enable() {
  error.value = '';
  busy.value = true;
  try {
    const data = await api.post('/auth/2fa/enable', { code: code.value });
    recoveryCodes.value = data.recoveryCodes;
    // Hemmeligheden behøver ikke længere at ligge i browserens hukommelse.
    qr.value = '';
    secret.value = '';
    step.value = 'recovery';
  } catch (e) {
    error.value = e.message;
    code.value = '';
  } finally {
    busy.value = false;
  }
}

// Gemmer gendannelseskoderne som en tekstfil, chefen kan lægge et sikkert sted.
function downloadCodes() {
  const text = `Pudseren – gendannelseskoder for ${auth.user.value.email}\n` +
    'Hver kode kan bruges én gang, hvis du mister telefonen.\n\n' +
    recoveryCodes.value.join('\n') + '\n';
  // Et usynligt link, der henter teksten som en fil, klikkes én gang og fjernes igen.
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  link.download = 'pudseren-gendannelseskoder.txt';
  link.click();
  URL.revokeObjectURL(link.href);
}

// Færdig: koderne glemmes i browseren, og chefen sendes videre til sine sider.
function finish() {
  auth.markTwoFactorEnabled();
  recoveryCodes.value = [];
  router.replace(auth.homeRoute.value);
}
</script>

<template>
  <AppHeader />
  <main class="page narrow">
    <h1>Slå to-faktor til</h1>

    <p v-if="step === 'loading'" class="muted">Henter …</p>

    <template v-else-if="step === 'scan'">
      <p class="muted">
        Som chef kan du se alle kunder og nøglekoder. Derfor skal du ud over adgangskoden
        også bruge en kode fra din telefon, når du logger ind.
      </p>

      <ol class="steps">
        <li>
          Installér en authenticator-app på din telefon, fx Microsoft Authenticator, Google Authenticator eller 1Password.
        </li>
        <li>
          Scan QR-koden med appen.
          <img :src="qr" alt="QR-kode til authenticator-appen" width="240" height="240" class="qr" />
          <details>
            <summary>Kan du ikke scanne? Skriv koden ind i stedet</summary>
            <code class="secret">{{ secretGroups }}</code>
          </details>
        </li>
        <li>
          <form class="code-form" novalidate @submit.prevent="enable">
            <p>Skriv den 6-cifrede kode, appen viser</p>
            <CodeInput v-model="code" label="Koden fra appen" class="code" />
            <AppButton type="submit" :disabled="busy || code.length !== 6">
              {{ busy ? 'Tjekker …' : 'Slå til' }}
            </AppButton>
            <p v-if="error" class="error" role="alert">{{ error }}</p>
          </form>
        </li>
      </ol>
    </template>

    <template v-else-if="step === 'recovery'">
      <p>To-faktor er slået til.</p>
      <div class="card">
        <h2>Gem dine gendannelseskoder</h2>
        <p class="muted">
          Mister du telefonen, kan du logge ind med en af disse koder. Hver kode kan bruges én gang.
          De vises kun nu – gem dem i din adgangskodemanager eller print dem.
        </p>
        <ul class="codes">
          <li v-for="recoveryCode in recoveryCodes" :key="recoveryCode"><code>{{ recoveryCode }}</code></li>
        </ul>
        <AppButton variant="outlined" @click="downloadCodes">Download som tekstfil</AppButton>
        <label class="check">
          <input v-model="saved" type="checkbox" />
          Jeg har gemt mine gendannelseskoder
        </label>
        <AppButton :disabled="!saved" @click="finish">Fortsæt</AppButton>
      </div>
    </template>

    <template v-else-if="step === 'already'">
      <p>To-faktor er allerede slået til for din konto.</p>
      <AppButton @click="finish">Fortsæt</AppButton>
    </template>

    <p v-else class="error" role="alert">{{ error }}</p>
  </main>
</template>

<style scoped>
.narrow {
  max-width: 640px;
}

.steps {
  display: grid;
  gap: var(--space-6);
  padding-left: var(--space-5);
}

.qr {
  display: block;
  margin: var(--space-3) 0;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--surface);
}

.secret {
  display: inline-block;
  margin-top: var(--space-2);
  font-size: var(--text-lg);
  letter-spacing: 0.05em;
  word-break: break-all;
}

.code-form {
  display: grid;
  gap: var(--space-3);
  justify-items: start;
}

.code-form p {
  margin: 0;
}

/* Koden får samme seks felter som ved log ind (CodeInput), men holdes smal på en bred skærm. */
.code {
  width: 100%;
  max-width: 360px;
}

.card {
  display: grid;
  gap: var(--space-4);
}

.card h2 {
  margin: 0;
}

.codes {
  display: grid;
  grid-template-columns: repeat(2, max-content);
  gap: var(--space-2) var(--space-8);
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--text-lg);
}

.check {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}
</style>
