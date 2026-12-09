<script setup>
// Molekyle: kortet på Konto-siden med avatar, navn og e-mail. Klik på avataren for at vælge et billede
// på computeren eller telefonen. Billedet gøres lille i browseren, før det sendes, så det fylder lidt
// på serveren og ikke koster medarbejderen meget data.
import { ref } from 'vue';
import { PhCamera } from '@phosphor-icons/vue';
import { api } from '../../api.js';
import { useAuth } from '../../composables/useAuth.js';
import { shrinkImage } from '../../lib/avatar.js';
import AppAvatar from '../atoms/AppAvatar.vue';
import AppButton from '../atoms/AppButton.vue';

const auth = useAuth();
const busy = ref(false);
const error = ref('');

async function choose(event) {
  const file = event.target.files[0];
  // Nulstil feltet, så det samme billede kan vælges igen.
  event.target.value = '';
  if (!file) return;
  busy.value = true;
  error.value = '';
  try {
    const image = await shrinkImage(file);
    const data = await api.put('/avatar', { image });
    auth.setAvatar(data.avatar);
  } catch (e) {
    // Fejl fra serveren har en status. Ellers kunne browseren ikke læse filen, fx et billede i HEIC.
    error.value = e.status === undefined ? 'Billedet kunne ikke læses. Vælg et JPEG- eller PNG-billede.' : e.message;
  } finally {
    busy.value = false;
  }
}

async function remove() {
  busy.value = true;
  error.value = '';
  try {
    await api.delete('/avatar');
    auth.setAvatar(null);
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="profile">
    <label class="pick" :class="{ busy }">
      <AppAvatar :name="auth.user.value?.name ?? ''" :src="auth.avatarSrc.value" :size="96" />
      <span class="camera" aria-hidden="true"><PhCamera weight="duotone" :size="18" /></span>
      <input type="file" accept="image/*" class="visually-hidden" :disabled="busy" aria-label="Vælg profilbillede" @change="choose" />
    </label>
    <div class="text">
      <strong>{{ auth.user.value?.name }}</strong>
      <span class="muted">{{ auth.user.value?.email }}</span>
      <span class="muted hint">{{ busy ? 'Gemmer …' : 'Tryk på billedet for at skifte det.' }}</span>
      <AppButton v-if="auth.avatarSrc.value" variant="text" class="remove" :disabled="busy" @click="remove">Fjern billede</AppButton>
    </div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.profile {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: var(--space-5);
}

.pick {
  position: relative;
  border-radius: 50%;
  cursor: pointer;
}

.pick:focus-within {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}

.pick.busy {
  opacity: 0.6;
  cursor: progress;
}

/* Kameraet viser, at billedet kan skiftes. */
.camera {
  position: absolute;
  right: 0;
  bottom: 0;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 2px solid var(--surface);
  border-radius: 50%;
  background: var(--accent);
  color: var(--on-accent);
}

.text {
  display: grid;
  justify-items: start;
  gap: 2px;
}

.hint {
  margin-top: var(--space-2);
  font-size: var(--text-sm);
}

.remove {
  margin-left: calc(-1 * var(--space-3));
}

.error {
  grid-column: 1 / -1;
}
</style>
