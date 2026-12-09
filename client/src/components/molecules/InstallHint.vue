<script setup>
// Molekyle: kort besked om at lægge Pudseren på hjemmeskærmen.
// Vises ikke, når appen allerede er åbnet fra hjemmeskærmen, eller når medarbejderen har lukket beskeden.
// På Android kan browseren selv installere appen (beforeinstallprompt). iPhone kræver, at man gør det i Del-menuen.
import { onBeforeUnmount, onMounted, ref } from 'vue';
import AppButton from '../atoms/AppButton.vue';

const KEY = 'pudseren-install-hint-lukket'; // navnet, beskeden huskes under i browseren
const show = ref(false);
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent); // iPhone får en anden forklaring
let installEvent = null; // browserens tilbud om at installere appen
const canInstall = ref(false); // true, når browseren har tilbudt at installere

// Har medarbejderen lukket beskeden før?
// Browserens lager kan være slået fra, fx i privat browsing. Så ignoreres fejlen.
function dismissed() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

// Skjuler beskeden og husker det i browseren, så den ikke kommer igen.
function close() {
  show.value = false;
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    // Beskeden kommer så igen næste gang. Det er ikke værre end det.
  }
}

// På Android og i Chrome tilbyder browseren selv at installere appen. Tilbuddet gemmes, til medarbejderen trykker på knappen.
function onPrompt(event) {
  event.preventDefault();
  installEvent = event;
  canInstall.value = true;
}

// Viser browserens egen installér-dialog.
async function install() {
  installEvent?.prompt();
  await installEvent?.userChoice;
  close();
}

// Når siden åbnes: vis beskeden, medmindre appen allerede er åbnet fra hjemmeskærmen eller beskeden er lukket.
onMounted(() => {
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  show.value = !standalone && !dismissed();
  window.addEventListener('beforeinstallprompt', onPrompt);
});

onBeforeUnmount(() => window.removeEventListener('beforeinstallprompt', onPrompt));
</script>

<template>
  <aside v-if="show && (canInstall || isIos)" class="hint">
    <p>
      <strong>Læg Pudseren på hjemmeskærmen.</strong>
      <template v-if="canInstall"> Så åbner den som en app.</template>
      <template v-else> Tryk på Del-knappen i Safari og vælg "Føj til hjemmeskærm".</template>
    </p>
    <div class="actions">
      <AppButton v-if="canInstall" @click="install">Installér</AppButton>
      <AppButton variant="text" @click="close">Ikke nu</AppButton>
    </div>
  </aside>
</template>

<style scoped>
.hint {
  display: grid;
  gap: var(--space-2);
  margin-bottom: var(--space-5);
  padding: 14px var(--space-4);
  border-radius: 14px;
  background: var(--accent-container);
  font-size: var(--text-md);
}

.hint p {
  margin: 0;
}

.actions {
  display: flex;
  gap: var(--space-2);
}
</style>
