<script setup>
// Side: login i op til to trin (C0a, C0b og M-login i mockup v2): adgangskode og derefter kode fra
// appen, hvis brugeren har to-faktor. Log ind-knappen er pengeskabet (SafeButton).
import { nextTick, ref } from 'vue';
import { useRouter } from 'vue-router';
import { PhEye, PhEyeSlash } from '@phosphor-icons/vue';
import { useAuth } from '../composables/useAuth.js';
import AppButton from '../components/atoms/AppButton.vue';
import CodeInput from '../components/molecules/CodeInput.vue';
import InstallHint from '../components/molecules/InstallHint.vue';
import SafeButton from '../components/atoms/SafeButton.vue';
import TextField from '../components/molecules/TextField.vue';
import AuthLayout from '../components/templates/AuthLayout.vue';

const auth = useAuth();
const router = useRouter();

// Hvilket trin der vises: 'password' (e-mail og adgangskode) eller 'code' (koden fra appen).
const step = ref('password');
const email = ref('');
const password = ref('');
const showPassword = ref(false);
const code = ref('');
const useRecoveryCode = ref(false); // true, når chefen skriver en gendannelseskode i stedet
const error = ref('');
const busy = ref(false);
// Felterne og knappen selv, så siden kan sætte markøren i kodefeltet og starte pengeskabet.
const codeField = ref(null);
const safeButton = ref(null);

// Første trin: e-mail og adgangskode. Chefen skal bagefter skrive koden fra sin app.
async function submitPassword() {
  if (busy.value) return;
  error.value = '';
  busy.value = true;
  // Lyd og animation startes med det samme i trykket. Knappen venter med fluebenet, til login har svaret.
  const login = auth.login(email.value, password.value);
  const unlocked = new Promise((resolve) => safeButton.value.play(resolve, login));
  try {
    const needsCode = await login; // true, hvis brugeren også skal skrive en kode
    password.value = '';
    await unlocked; // brugeren sendes først videre, når fluebenet er vist
    if (!needsCode) return router.replace(auth.homeRoute.value);
    step.value = 'code';
    await nextTick();
    codeField.value?.focus();
  } catch (e) {
    safeButton.value?.reset();
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}

// Andet trin for chefen: koden fra appen eller en gendannelseskode.
async function submitCode() {
  error.value = '';
  busy.value = true;
  try {
    const payload = useRecoveryCode.value ? { recoveryCode: code.value } : { code: code.value };
    await auth.verifyTwoFactor(payload);
    router.replace(auth.homeRoute.value);
  } catch (e) {
    // Er de 5 minutter gået, skal adgangskoden skrives igen.
    if (e.status === 401) step.value = 'password';
    error.value = e.message;
    code.value = '';
  } finally {
    busy.value = false;
  }
}

// Skifter mellem koden fra appen og en gendannelseskode, hvis telefonen er væk.
function toggleRecovery() {
  useRecoveryCode.value = !useRecoveryCode.value;
  code.value = '';
  error.value = '';
}
</script>

<template>
  <AuthLayout v-if="step === 'password'">
    <template #title>Log ind</template>

    <form class="form" novalidate @submit.prevent="submitPassword">
      <p class="muted lead">Brug den e-mail og adgangskode, du har fået af chefen.</p>
      <TextField
        id="email"
        v-model="email"
        label="E-mail"
        type="email"
        autocomplete="username"
        inputmode="email"
        required
      />
      <TextField
        id="password"
        v-model="password"
        label="Adgangskode"
        :type="showPassword ? 'text' : 'password'"
        autocomplete="current-password"
        required
      >
        <template #trailing>
          <button
            type="button"
            class="icon-button"
            :aria-label="showPassword ? 'Skjul adgangskode' : 'Vis adgangskode'"
            :aria-pressed="showPassword"
            @click="showPassword = !showPassword"
          >
            <PhEyeSlash weight="duotone" v-if="showPassword" :size="22" aria-hidden="true" />
            <PhEye weight="duotone" v-else :size="22" aria-hidden="true" />
          </button>
        </template>
      </TextField>

      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <SafeButton ref="safeButton" :disabled="busy || !email || !password">Log ind</SafeButton>

      <p class="muted small">
        Efter 3 forkerte forsøg skal du vente 15 minutter. Glemt adgangskoden? Spørg chefen – han kan lave en ny til dig.
      </p>
    </form>
    <InstallHint class="install" />
  </AuthLayout>

  <AuthLayout v-else>
    <template #title>{{ useRecoveryCode ? 'Gendannelseskode' : 'Indtast koden' }}</template>

    <form class="form" novalidate @submit.prevent="submitCode">
      <p class="muted lead">
        {{ useRecoveryCode
          ? 'Skriv en af de gendannelseskoder, du gemte, da du slog to-faktor til.'
          : 'Åbn din authenticator-app, og indtast den 6-cifrede kode for Pudseren.' }}
      </p>

      <!-- Seks felter til koden fra appen. En gendannelseskode har bogstaver og bindestreg, så den får ét felt. -->
      <TextField
        v-if="useRecoveryCode"
        id="code"
        v-model="code"
        ref="codeField"
        label="Gendannelseskode"
        :maxlength="20"
        required
      />
      <CodeInput v-else v-model="code" ref="codeField" />

      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <AppButton size="large" type="submit" :disabled="busy || (useRecoveryCode ? !code : code.length < 6)">
        {{ busy ? 'Tjekker …' : 'Bekræft' }}
      </AppButton>

      <button class="link" type="button" @click="toggleRecovery">
        {{ useRecoveryCode ? 'Brug koden fra appen' : 'Har du mistet telefonen? Brug en gendannelseskode' }}
      </button>

      <p class="muted small">
        Koden skifter hvert 30. sekund. Du har 5 minutter, før du skal skrive adgangskoden igen.
        Har du mistet adgang til appen og gendannelseskoderne, skal du kontakte den, der har sat systemet op.
      </p>
    </form>
  </AuthLayout>
</template>

<style scoped>
.form {
  display: grid;
  gap: var(--space-6);
}

.lead {
  margin: 0;
}

.install {
  margin-top: var(--space-8);
}

.icon-button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-right: 6px;
  border: 0;
  border-radius: 50%;
  background: none;
  color: var(--ink-2);
  cursor: pointer;
}

.icon-button:hover {
  background: var(--soft);
}

.link {
  justify-self: start;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-size: var(--text-md);
  font-weight: 600;
  color: var(--accent);
  cursor: pointer;
}

.small {
  margin: 0;
  font-size: 0.8125rem;
}
</style>
