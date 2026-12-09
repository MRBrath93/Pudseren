<script setup>
// Atom: Log ind-knap formet som et pengeskab. Skiven drejer i takt med lyden, og til sidst vises et flueben.
// Svarer serveren langsomt, holder knappen pause i et stille sted i lyden og viser tre hoppende prikker.
import { onBeforeUnmount, ref } from 'vue';

defineProps({
  type: { type: String, default: 'submit' },
});

// Tidsplan, der passer præcist til lydfilen: [sekunder inde i lyden, hvor langt skiven er drejet].
// Må ikke ændres uden en ny lyd.
const TICKS = [[0.3743, 30], [0.4486, 60], [0.5229, 90], [0.5971, 120], [0.6714, 150], [0.7457, 180], [0.82, 210], [1.002, 180], [1.064, 150], [1.126, 120], [1.188, 90], [1.25, 60], [1.312, 30], [1.374, 0], [1.436, -30], [1.498, -60], [1.56, -90], [1.765, -60], [1.85, -30], [1.935, 0], [2.02, 30]];
const CHECK = 2.28; // fluebenet kommer frem
const TOTAL = 3.68; // lyden er slut
// Lyden er stille mellem ca. 2,04 og 2,10 s. Er login ikke færdigt her, venter vi.
const HOLD = 2.06;

// Lyden af pengeskabet.
const sound = new Audio(`${import.meta.env.BASE_URL}login-lyd.mp3`);
sound.preload = 'auto';
sound.volume = 1.0; // 0 = lydløs, 1 = fuld styrke

const running = ref(false); // trykket er modtaget
const busy = ref(false);    // animationen kører
const waiting = ref(false); // prikkerne hopper, mens vi venter på serveren
const open = ref(false);    // fluebenet er vist
const angle = ref(0); // hvor langt skiven er drejet
let timers = []; // ventende trin i animationen
let pending = null; // venter på, at lyden starter
let run = 0; // tæller op ved hver nulstilling, så en gammel omgang ikke blander sig i en ny

// Kør fn om et antal sekunder.
const at = (seconds, fn) => timers.push(setTimeout(fn, seconds * 1000));

// Stopper ventende trin i animationen, fx når knappen forsvinder midt i den.
function clearTimers() {
  for (const timer of timers) clearTimeout(timer);
  timers = [];
}

// Spiller lyden fra et bestemt sekund og starter animationen, når lyden faktisk spiller.
// Er lyden blokeret eller langsom, starter animationen alligevel efter 250 ms.
function startSound(from, fn) {
  let called = false;
  // Animationen må kun starte én gang, uanset om lyden eller tidsgrænsen kommer først.
  const once = () => {
    if (called) return;
    called = true;
    sound.removeEventListener('playing', once);
    pending = null;
    fn();
  };
  pending = once;
  sound.currentTime = from;
  sound.addEventListener('playing', once);
  sound.play().catch(once);
  timers.push(setTimeout(once, 250));
}

// Gør knappen klar igen, fx hvis login fejler.
function reset() {
  run++;
  clearTimers();
  if (pending) sound.removeEventListener('playing', pending);
  pending = null;
  sound.pause();
  running.value = busy.value = waiting.value = open.value = false;
  angle.value = 0;
}

// Starter lyd og animation. Skal kaldes direkte fra trykket, ellers blokerer browseren lyden.
// ready er svaret fra login. onDone kører, når fluebenet er vist.
function play(onDone, ready = Promise.resolve()) {
  if (running.value) return;
  running.value = true;
  const id = ++run;
  let loggedIn = false;
  // Fejler login, nulstiller siden knappen. Her skal fejlen bare ikke stoppe noget.
  ready.then(() => { loggedIn = true; }, () => {});

  // Resten af tidsplanen fra det sekund i lyden, vi er nået til.
  const finish = (from) => {
    at(CHECK - from, () => { open.value = true; });
    at(TOTAL - from, () => onDone?.());
  };

  // Start fra begyndelsen: skiven drejer efter tidsplanen.
  startSound(0, () => {
    if (id !== run) return;
    busy.value = true;
    for (const [t, a] of TICKS) at(t, () => { angle.value = a; });
    at(HOLD, () => {
      if (loggedIn) return;
      // Login er ikke færdigt: stop i det stille sted og vis prikker, til svaret kommer.
      clearTimers();
      sound.pause();
      waiting.value = true;
      ready.then(() => {
        if (id !== run) return;
        waiting.value = false;
        startSound(HOLD, () => {
          if (id === run) finish(HOLD);
        });
      }, () => {});
    });
    finish(0);
  });
}

// Stop animationen, hvis knappen forsvinder fra siden.
onBeforeUnmount(clearTimers);
// Siden kan starte og nulstille knappen.
defineExpose({ play, reset });
</script>

<template>
  <button :type="type" class="safe-btn" :class="{ busy, waiting, open }" :aria-busy="running">
    <span class="txt"><slot>Log ind</slot></span>
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <g class="scale">
        <line x1="50.0" y1="13.0" x2="50.0" y2="4.0" class="big" />
        <line x1="59.6" y1="14.3" x2="60.9" y2="9.4" />
        <line x1="68.5" y1="18.0" x2="71.0" y2="13.6" />
        <line x1="76.2" y1="23.8" x2="79.7" y2="20.3" />
        <line x1="82.0" y1="31.5" x2="86.4" y2="29.0" />
        <line x1="85.7" y1="40.4" x2="90.6" y2="39.1" />
        <line x1="87.0" y1="50.0" x2="96.0" y2="50.0" class="big" />
        <line x1="85.7" y1="59.6" x2="90.6" y2="60.9" />
        <line x1="82.0" y1="68.5" x2="86.4" y2="71.0" />
        <line x1="76.2" y1="76.2" x2="79.7" y2="79.7" />
        <line x1="68.5" y1="82.0" x2="71.0" y2="86.4" />
        <line x1="59.6" y1="85.7" x2="60.9" y2="90.6" />
        <line x1="50.0" y1="87.0" x2="50.0" y2="96.0" class="big" />
        <line x1="40.4" y1="85.7" x2="39.1" y2="90.6" />
        <line x1="31.5" y1="82.0" x2="29.0" y2="86.4" />
        <line x1="23.8" y1="76.2" x2="20.3" y2="79.7" />
        <line x1="18.0" y1="68.5" x2="13.6" y2="71.0" />
        <line x1="14.3" y1="59.6" x2="9.4" y2="60.9" />
        <line x1="13.0" y1="50.0" x2="4.0" y2="50.0" class="big" />
        <line x1="14.3" y1="40.4" x2="9.4" y2="39.1" />
        <line x1="18.0" y1="31.5" x2="13.6" y2="29.0" />
        <line x1="23.8" y1="23.8" x2="20.3" y2="20.3" />
        <line x1="31.5" y1="18.0" x2="29.0" y2="13.6" />
        <line x1="40.4" y1="14.3" x2="39.1" y2="9.4" />
      </g>
      <g class="dial" :style="{ transform: `rotate(${angle}deg)` }">
        <circle class="disc" cx="50" cy="50" r="30" />
        <line class="marker" x1="50" y1="25" x2="50" y2="39" />
      </g>
      <!-- Tre prikker på skiven, mens vi venter på serveren. De drejer ikke med skiven. -->
      <g class="dots">
        <circle cx="38" cy="50" r="4.5" />
        <circle cx="50" cy="50" r="4.5" />
        <circle cx="62" cy="50" r="4.5" />
      </g>
      <path class="check" d="M37 51 l9 9 l17 -19" />
    </svg>
  </button>
</template>

<style scoped>
.safe-btn {
  --safe-color: var(--accent); /* projektets knapfarve, også farven på stregen på skiven */
  --safe-fg: var(--on-accent); /* tekst, skive og flueben */
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  height: 56px;
  border: 0;
  border-radius: 28px;
  background: var(--safe-color);
  color: var(--safe-fg);
  font: inherit;
  font-weight: 600;
  font-size: var(--text-base);
  cursor: pointer;
  overflow: hidden;
}

.safe-btn:hover:not(:disabled) {
  background: var(--accent-dark);
}

.safe-btn:disabled:not([aria-busy='true']) {
  opacity: 0.5;
  cursor: not-allowed;
}

.safe-btn:focus-visible {
  outline: 3px solid var(--safe-color);
  outline-offset: 3px;
}

.safe-btn > * {
  grid-area: 1 / 1;
}

.safe-btn .txt {
  transition: opacity 0.15s, transform 0.2s;
}

.safe-btn svg {
  width: 46px;
  height: 46px;
  opacity: 0;
  transform: scale(0.6);
  transition: opacity 0.18s 0.08s, transform 0.3s cubic-bezier(0.3, 1.4, 0.6, 1) 0.08s;
}

.safe-btn.busy {
  cursor: default;
}

.safe-btn.busy .txt {
  opacity: 0;
  transform: translateY(-6px);
}

.safe-btn.busy svg {
  opacity: 1;
  transform: scale(1);
}

.safe-btn .scale line {
  stroke: currentColor;
  stroke-width: 3;
  stroke-linecap: round;
  opacity: 0.6;
}

.safe-btn .scale line.big {
  stroke-width: 4;
  opacity: 1;
}

.safe-btn .scale {
  transform-origin: 50px 50px;
  transition: transform 0.25s cubic-bezier(0.5, 0, 0.75, 0), opacity 0.2s;
}

.safe-btn .dial {
  transform-origin: 50px 50px;
  transition: transform 0.07s cubic-bezier(0.2, 0.9, 0.3, 1.3);
}

.safe-btn .disc {
  fill: currentColor;
  stroke: currentColor;
  stroke-width: 6;
  transition: fill-opacity 0.22s;
}

.safe-btn .marker {
  stroke: var(--safe-color);
  stroke-width: 6;
  stroke-linecap: round;
  transition: opacity 0.15s;
}

.safe-btn .check {
  fill: none;
  stroke: currentColor;
  stroke-width: 7;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 42;
  stroke-dashoffset: 42;
}

.safe-btn.open .scale {
  transform: scale(0.85) rotate(20deg);
  opacity: 0;
}

.safe-btn.open .disc {
  fill-opacity: 0;
}

.safe-btn.open .marker {
  opacity: 0;
}

.safe-btn.open .dial {
  animation: safe-pulse 0.35s ease;
}

.safe-btn.open .check {
  transition: stroke-dashoffset 0.28s cubic-bezier(0.3, 1.4, 0.6, 1) 0.14s;
  stroke-dashoffset: 0;
}

/* Ventetid: stregen på skiven skjules, og tre prikker hopper på skift. */
.safe-btn .dots {
  opacity: 0;
  transition: opacity 0.15s;
}

.safe-btn .dots circle {
  fill: var(--safe-color);
  transform-box: fill-box;
  transform-origin: center;
}

.safe-btn.waiting .marker {
  opacity: 0;
}

.safe-btn.waiting .dots {
  opacity: 1;
}

.safe-btn.waiting .dots circle {
  animation: safe-dot 0.9s ease-in-out infinite;
}

.safe-btn.waiting .dots circle:nth-child(2) {
  animation-delay: 0.15s;
}

.safe-btn.waiting .dots circle:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes safe-pulse {
  40% {
    scale: 1.1;
  }
}

@keyframes safe-dot {
  0%, 60%, 100% {
    transform: translateY(0);
  }
  30% {
    transform: translateY(-6px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .safe-btn *,
  .safe-btn .dial {
    transition: none !important;
    animation: none !important;
  }
}
</style>
