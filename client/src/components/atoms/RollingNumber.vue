<script setup>
// Atom: et tal, der ruller op som hjulene på en kodelås. Hvert ciffer er sit eget hjul.
// Alle hjul bruger samme tid, så et hjul, der skal langt (fx 9), ruller hurtigere end et,
// der skal kort (fx 1), og de falder i hak på samme tid.
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps({
  value: { type: Number, required: true },
  // true: tallet ruller op fra 0 med lyd, når det vises. false: tallet står der bare.
  // Senere ændringer, fx et filter, fader ud og ind uden lyd.
  intro: { type: Boolean, default: false },
});

// Lyden er lavet til præcis denne tid: hjulene snurrer i 1,40 s, og så kommer klikket.
const DURATION = 1400;
const SETTLE = 180; // det lille hak, når hjulene låser
const FADE = 150; // ud og ind, når tallet skifter

// Hjulene gemmes fra højre: plads 0 er enerne, plads 1 er tierne osv.
const wheels = ref([]);
const settled = ref(false); // true i det korte øjeblik, hjulene falder i hak
const faded = ref(false);   // tallet er fadet ud
const instant = ref(false); // hjulene skifter uden at rulle
let timers = []; // ventende trin i animationen
let run = 0; // tæller op ved hver ændring, så en gammel ændring ikke blander sig i en ny

// Venter, til browseren har tegnet skærmen to gange, før næste skridt.
function afterPaint(fn) {
  const id = run;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (id === run) fn();
  }));
}

// Har brugeren slået animationer fra på sin computer, springer tallet direkte på plads.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// Lyden af kodelåsen.
const audio = new Audio(`${import.meta.env.BASE_URL}kodelaas.mp3`);
audio.preload = 'auto';
audio.volume = 1;

// 128 → [8, 2, 1]: enerne først, så hjulene står fast fra højre, når tallet får flere cifre.
function digitsOf(value) {
  const text = String(Math.max(0, Math.round(value)));
  const digits = [];
  for (let i = text.length - 1; i >= 0; i--) digits.push(Number(text[i]));
  return digits;
}

// Stopper ventende animationer, fx når tallet skifter, før de forrige er færdige.
function clearTimers() {
  for (const timer of timers) clearTimeout(timer);
  timers = [];
}

// Intro: alle hjul ruller op fra 0 med lyd.
function rollIn(value) {
  const target = digitsOf(value);
  if (reducedMotion) {
    wheels.value = target;
    return;
  }
  wheels.value = new Array(target.length).fill(0);
  afterPaint(() => {
    wheels.value = target;
    audio.currentTime = 0;
    audio.play().catch((e) => console.info('Kodelås-lyden blev ikke afspillet:', e.name));
    timers.push(setTimeout(() => { settled.value = true; }, DURATION));
    timers.push(setTimeout(() => { settled.value = false; }, DURATION + SETTLE));
  });
}

// Når tallet skifter, fx ved et filter: det gamle tal fader ud, hjulene springer til det nye, og det fader ind.
function fadeTo(value) {
  run++;
  clearTimers();
  audio.pause(); // skiftes der midt i intro, stopper lyden også
  settled.value = false;
  faded.value = true;
  timers.push(setTimeout(() => {
    instant.value = true;
    wheels.value = digitsOf(value);
    afterPaint(() => {
      instant.value = false;
      faded.value = false;
    });
  }, reducedMotion ? 0 : FADE));
}

// Uden intro vises tallet med det samme, uden animation og lyd.
if (!props.intro) wheels.value = digitsOf(props.value);
// Med intro ruller tallet op, når det vises. Skifter tallet bagefter, fader det over til det nye.
onMounted(() => {
  if (props.intro) rollIn(props.value);
});
watch(() => props.value, fadeTo);
// Stop animationen, hvis tallet forsvinder fra siden.
onBeforeUnmount(clearTimers);
</script>

<template>
  <span
    class="rolling"
    :class="{ settled, faded, instant }"
    :style="{ '--roll-duration': `${DURATION}ms`, '--fade-duration': `${FADE}ms` }"
  >
    <span
      v-for="(digit, i) in [...wheels].reverse()"
      :key="wheels.length - 1 - i"
      class="wheel"
    >
      <span class="strip" :style="{ transform: `translateY(${-digit * 10}%)` }">
        <span v-for="n in 10" :key="n" class="digit">{{ n - 1 }}</span>
      </span>
    </span>
  </span>
</template>

<style scoped>
.rolling {
  display: inline-flex;
  font-variant-numeric: tabular-nums;
  transition: opacity var(--fade-duration) ease;
}

.faded {
  opacity: 0;
}

/* Mens tallet er fadet ud, springer hjulene direkte til det nye tal i stedet for at rulle. */
.instant .strip {
  transition: none;
}

/* Kun top og bund klippes, så cifrenes højre kant ikke skæres af.
   Den stramme afstand fra .count laves med margin i stedet for letter-spacing. */
.wheel {
  display: block;
  height: 1em;
  overflow-x: visible;
  overflow-y: clip;
  letter-spacing: 0;
}

.wheel:not(:last-child) {
  margin-right: -0.06em;
}

.strip {
  display: block;
  /* Starter roligt, får fart på og bremser ned mod det rigtige tal, som et hjul der bliver drejet. */
  transition: transform var(--roll-duration) cubic-bezier(0.45, 0.05, 0.2, 1);
}

.digit {
  display: block;
  height: 1em;
  line-height: 1;
}

/* Hjulene falder i hak med et lille ryk nedad og tilbage. */
.settled .wheel {
  animation: lock-in 180ms ease-out;
}

@keyframes lock-in {
  40% {
    transform: translateY(0.035em);
  }
}

@media (prefers-reduced-motion: reduce) {
  .strip,
  .settled .wheel {
    transition: none;
    animation: none;
  }
}
</style>
