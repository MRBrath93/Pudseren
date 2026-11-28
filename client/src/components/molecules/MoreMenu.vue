<script setup>
// Molekyle: ⋯-menu (C5 i Figma). Hver handling har en forklarende undertekst, så chefen kan se,
// hvad der sker, før han trykker. Grupperne er adskilt med en streg (heuristisk evaluering, fund 46).
// Lukker ved klik udenfor og ved Escape.
import { onBeforeUnmount, ref } from 'vue';

defineProps({
  label: { type: String, required: true }, // fx "Handlinger for Erik Nørgaard"
  groups: { type: Array, required: true }, // [[{ title, text, action }], …]
});

const open = ref(false);
const root = ref(null);

function onDocumentClick(event) {
  if (!root.value?.contains(event.target)) close();
}

function onKey(event) {
  if (event.key === 'Escape') close();
}

function toggle() {
  open.value = !open.value;
  if (open.value) {
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('keydown', onKey);
  } else {
    close();
  }
}

function close() {
  open.value = false;
  document.removeEventListener('click', onDocumentClick);
  document.removeEventListener('keydown', onKey);
}

function choose(item) {
  close();
  item.action();
}

onBeforeUnmount(close);
</script>

<template>
  <span ref="root" class="more">
    <button type="button" class="dots" :aria-label="label" :aria-expanded="open" @click.stop="toggle">⋯</button>
    <div v-if="open" class="menu" role="menu">
      <template v-for="(group, g) in groups.filter((x) => x.length)" :key="g">
        <hr v-if="g > 0" />
        <button v-for="item in group" :key="item.title" type="button" role="menuitem" class="item" @click="choose(item)">
          <strong>{{ item.title }}</strong>
          <span v-if="item.text">{{ item.text }}</span>
        </button>
      </template>
    </div>
  </span>
</template>

<style scoped>
.more {
  position: relative;
}

.dots {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: #5c606b;
  font-size: 22px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
}

.dots:hover,
.dots[aria-expanded='true'] {
  background: var(--soft);
  color: var(--ink);
}

.menu {
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  z-index: 15;
  width: 280px;
  padding: 6px;
  border-radius: 14px;
  background: var(--surface);
  box-shadow: 0 8px 30px rgb(11 12 15 / 0.18);
  animation: menu-in 0.12s ease-out;
  transform-origin: top right;
}

.item {
  display: grid;
  gap: 2px;
  width: 100%;
  padding: 10px 12px;
  border: 0;
  border-radius: 10px;
  background: none;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.item:hover,
.item:focus-visible {
  background: var(--soft);
}

.item strong {
  font-size: 0.9rem;
}

.item span {
  font-size: 0.8rem;
  color: var(--ink-2);
}

hr {
  margin: 4px 0;
  border: 0;
  border-top: 1px solid var(--line);
}

@keyframes menu-in {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
}
</style>
