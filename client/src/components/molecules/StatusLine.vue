<script setup>
// Molekyle: en linje med en farvet prik og tekst, fx "3 kunder mangler arbejdsseddel".
// Farven er aldrig det eneste tegn: teksten siger altid det samme.
defineProps({
  tone: { type: String, default: 'ok' }, // ok | warn | info | grey
});
</script>

<template>
  <span class="line" :class="tone">
    <span class="dot" aria-hidden="true"></span>
    <span><slot /></span>
  </span>
</template>

<style scoped>
.line {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  transform: translateY(-1px);
}

.ok .dot {
  background: #1e8e3e;
}

.warn .dot {
  background: #c4590b;
}

.grey .dot {
  background: var(--outline);
}

/* Noget, der er i gang, fx "7 kunder mangler at blive pudset". */
.info .dot {
  background: var(--accent);
}
</style>
