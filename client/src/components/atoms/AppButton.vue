<script setup>
// Atom: knap i tre typer (Knap i Figma). Bruger klasserne fra base.css, så alle knapper ser ens ud.
//   filled    den fyldte knap til sidens vigtigste handling
//   outlined  knap med kant til en handling ved siden af
//   text      knap uden kant, fx Annuller
// Med "to" bliver knappen et link til en anden side i appen, men ser ud som en knap.
// Ekstra klasser, fx "danger", og klik sendes automatisk videre til knappen.
import { computed } from 'vue';

const props = defineProps({
  variant: { type: String, default: 'filled' }, // filled | outlined | text
  size: { type: String, default: 'medium' }, // medium | large
  type: { type: String, default: 'button' },
  to: { type: [String, Object], default: null },
});

// Klasserne fra base.css, der giver knappen dens udseende.
const classes = computed(() => {
  const result = ['btn'];
  switch (props.variant) {
    // Det mest almindelige først: den fyldte knap til den primære handling.
    case 'filled':
      result.push('btn-primary');
      break;
    case 'text':
      result.push('btn-text');
      break;
    // outlined: kun .btn, som har kanten.
  }
  if (props.size === 'large') result.push('btn-large');
  return result;
});
</script>

<template>
  <RouterLink v-if="to" :to="to" :class="classes">
    <slot name="icon" />
    <slot />
  </RouterLink>
  <button v-else :type="type" :class="classes">
    <slot name="icon" />
    <slot />
  </button>
</template>
