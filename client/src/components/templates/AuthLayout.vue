<script setup>
// Skabelon: log ind og to-faktor (C0a, C0b og M-login i mockup v2).
// Computer: blå flade til venstre med logo og en tegning af papkortet, formularen til højre.
// Telefon: den blå flade står øverst med runde hjørner forneden, og formularen under.
// Tegningen viser, at appen er papkortene i digital form, så det første, brugeren ser, er genkendeligt.
import AppLogo from '../atoms/AppLogo.vue';
import PapkortIllustration from '../atoms/PapkortIllustration.vue';
</script>

<template>
  <div class="auth">
    <aside class="brand">
      <AppLogo :height="34" class="logo" />
      <p class="tagline">
        <span class="wide">Kunder, rul og arbejdssedler ét sted.</span>
        <span class="narrow">Dagens rute på telefonen.</span>
      </p>
      <PapkortIllustration class="art" />
    </aside>

    <main class="content">
      <h1 class="title"><slot name="title" /></h1>
      <slot />
    </main>
  </div>
</template>

<style scoped>
.auth {
  display: grid;
  grid-template-columns: minmax(360px, 39%) 1fr;
  min-height: 100dvh;
}

.brand {
  position: relative;
  overflow: hidden;
  padding: 72px;
  background: var(--accent-flat);
  background: linear-gradient(160deg in oklch, var(--accent-light), var(--accent-deep));
  color: var(--on-accent);
}

.tagline {
  margin: 28px 0 0;
  font-size: var(--text-xl);
  color: var(--on-accent-muted);
}

.narrow {
  display: none;
}

/* Tegningen går ud over kanten, ligesom en bunke kort, der ligger på bordet. Den vokser med fladen,
   så kortene altid fortsætter ud over højre kant, også på store skærme. Forholdet er det samme som
   i Figma, hvor tegningen er 790 px bred på en 560 px bred flade (ca. 141 %). */
.art {
  position: absolute;
  left: 7%;
  top: 14%;
  width: max(790px, 141%);
  max-width: none;
}

.content {
  align-self: center;
  justify-self: center;
  width: min(400px, calc(100% - 48px));
  padding: var(--space-12) 0;
}

.title {
  margin: 0 0 var(--space-3);
  font-size: 2.25rem;
  font-weight: 700;
  letter-spacing: -0.02em;
}

/* Telefon: den blå flade øverst og formularen under. */
@media (max-width: 800px) {
  .auth {
    grid-template-columns: 1fr;
    grid-template-rows: auto 1fr;
  }

  /* Lav nok til, at felterne kan ses uden at scrolle på en telefon (brugertest, medarbejderen). */
  .brand {
    height: 200px;
    padding: var(--space-6);
    border-radius: 0 0 28px 28px;
  }

  .tagline {
    margin-top: var(--space-2);
    font-size: var(--text-base);
  }

  .wide {
    display: none;
  }

  .narrow {
    display: inline;
  }

  .art {
    left: 10px;
    top: 26px;
    width: 553px;
  }

  .content {
    align-self: start;
    padding: var(--space-6) 0 var(--space-8);
  }
}
</style>
