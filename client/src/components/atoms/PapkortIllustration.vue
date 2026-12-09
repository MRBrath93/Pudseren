<script setup>
// Atom: tegning af papkortet (log ind i mockup v2). Tre kort i en bunke, og det øverste er udfyldt
// i hånden som chefens rigtige kort: navn, adresse, by og "24" i de måneder, kunden skal pudses (4. rul).
// Tegningen er inline SVG fra Figma, så der ikke er en billedfil at hente.
// Håndskriften er Rancho som i Figma. Den ligger som en lille fil i appen (ca. 24 kB) og hentes kun
// på log ind-siden, fordi den kun bruges her. De trykte felter bruger systemets skrift med fødder.
import '@fontsource/rancho/latin-400.css';
</script>

<template>
  <svg class="papkort" viewBox="0 0 790 777" fill="none" aria-hidden="true" focusable="false">
    <!-- To kort under det øverste, drejet lidt mere, så det ligner en bunke. -->
    <g opacity="0.55">
      <rect x="34.012" y="222.203" width="760" height="478.455" rx="6.9" transform="rotate(-17 34.012 222.203)" style="fill: var(--on-accent)" fill-opacity="0.07" />
      <rect x="35.63" y="223.063" width="757.409" height="475.864" rx="5.6" transform="rotate(-17 35.63 223.063)" style="stroke: var(--on-accent)" stroke-opacity="0.85" stroke-width="2.6" />
    </g>
    <g opacity="0.8">
      <rect x="13.234" y="240.068" width="760" height="478.455" rx="6.9" transform="rotate(-12 13.234 240.068)" style="fill: var(--on-accent)" fill-opacity="0.07" />
      <rect x="14.771" y="241.066" width="757.409" height="475.864" rx="5.6" transform="rotate(-12 14.771 241.066)" style="stroke: var(--on-accent)" stroke-opacity="0.85" stroke-width="2.6" />
    </g>

    <!-- Det øverste kort med felter og håndskrift. -->
    <g clip-path="url(#papkort-klip)">
      <rect y="257.007" width="760" height="478.455" rx="6.9" transform="rotate(-7 0 257.007)" style="fill: var(--papkort)" fill-opacity="0.94" />
      <g style="fill: var(--on-accent)" fill-opacity="0.7">
        <rect x="5.423" y="301.172" width="573.8" height="1.727" transform="rotate(-7 5.423 301.172)" />
        <rect x="10.846" y="345.336" width="573.8" height="1.727" transform="rotate(-7 10.846 345.336)" />
        <rect x="16.268" y="389.501" width="573.8" height="1.727" transform="rotate(-7 16.268 389.501)" />
        <rect x="21.691" y="433.665" width="573.8" height="1.727" transform="rotate(-7 21.691 433.665)" />
        <rect x="167.135" y="370.977" width="1.727" height="44.496" transform="rotate(-7 167.135 370.977)" />
        <rect x="21.691" y="433.665" width="760" height="1.727" transform="rotate(-7 21.691 433.665)" />
        <rect x="26.006" y="468.807" width="760" height="1.727" transform="rotate(-7 26.006 468.807)" />
      </g>
      <g style="fill: var(--on-accent)" fill-opacity="0.5">
        <rect x="30.621" y="506.391" width="760" height="1.727" transform="rotate(-7 30.621 506.391)" />
        <rect x="35.235" y="543.975" width="760" height="1.727" transform="rotate(-7 35.235 543.975)" />
        <rect x="39.85" y="581.559" width="760" height="1.727" transform="rotate(-7 39.85 581.559)" />
        <rect x="44.465" y="619.143" width="760" height="1.727" transform="rotate(-7 44.465 619.143)" />
        <rect x="49.079" y="656.727" width="760" height="1.727" transform="rotate(-7 49.079 656.727)" />
        <rect x="53.694" y="694.311" width="760" height="1.727" transform="rotate(-7 53.694 694.311)" />
      </g>
      <g style="fill: var(--on-accent)" fill-opacity="0.6">
        <rect x="114.046" y="422.326" width="1.727" height="300.469" transform="rotate(-7 114.046 422.326)" />
        <rect x="173.63" y="415.01" width="1.727" height="300.469" transform="rotate(-7 173.63 415.01)" />
        <rect x="237.981" y="407.108" width="1.727" height="300.469" transform="rotate(-7 237.981 407.108)" />
        <rect x="297.565" y="399.792" width="1.727" height="300.469" transform="rotate(-7 297.565 399.792)" />
        <rect x="357.15" y="392.476" width="1.727" height="300.469" transform="rotate(-7 357.15 392.476)" />
        <rect x="414.946" y="385.38" width="1.727" height="300.469" transform="rotate(-7 414.946 385.38)" />
        <rect x="472.743" y="378.283" width="1.727" height="300.469" transform="rotate(-7 472.743 378.283)" />
      </g>

      <!-- Trykte felter på kortet -->
      <g class="print" style="fill: var(--on-accent)" fill-opacity="0.85" font-size="16.3">
        <text transform="translate(7.625 259.717) rotate(-7)" y="15">Navn</text>
        <text transform="translate(13.048 303.882) rotate(-7)" y="15">Adresse</text>
        <text transform="translate(18.47 348.046) rotate(-7)" y="15">Bystednavn</text>
        <text transform="translate(23.893 392.211) rotate(-7)" y="15">Post nr.</text>
        <text transform="translate(174.76 373.687) rotate(-7)" y="15">By</text>
      </g>
      <g class="print" style="fill: var(--on-accent)" font-size="22.6">
        <text transform="translate(52.957 434.107) rotate(-7)" y="20.6">Jan</text>
        <text transform="translate(127.212 424.99) rotate(-7)" y="20.6">Feb</text>
        <text transform="translate(179.75 418.539) rotate(-7)" y="20.6">Marts</text>
        <text transform="translate(244.29 410.614) rotate(-7)" y="20.6">April</text>
        <text transform="translate(309.017 402.667) rotate(-7)" y="20.6">Maj</text>
        <text transform="translate(367.707 395.461) rotate(-7)" y="20.6">Juni</text>
        <text transform="translate(428.076 388.048) rotate(-7)" y="20.6">Juli</text>
        <text transform="translate(483.337 381.263) rotate(-7)" y="20.6">Aug</text>
      </g>

      <!-- Det, chefen har skrevet i hånden -->
      <g class="hand" style="fill: var(--on-accent)" font-size="27.1">
        <text transform="translate(109.085 254.552) rotate(-7)" y="24.8">Anne Kjær</text>
        <text transform="translate(114.508 298.716) rotate(-7)" y="24.8">Skolevej 4</text>
        <text transform="translate(155.852 338.47) rotate(-7)" y="24.8">Flauenskjold</text>
        <text transform="translate(82.69 395.93) rotate(-7)" y="24.8">9330</text>
        <text transform="translate(212.004 380.052) rotate(-7)" y="24.8">Dronninglund</text>
      </g>
      <g class="hand" style="fill: var(--on-accent)" font-size="28.5">
        <text transform="translate(197.493 449.659) rotate(-7)" y="25.7">24</text>
        <text transform="translate(319.045 434.734) rotate(-7)" y="25.7">24</text>
        <text transform="translate(494.222 413.225) rotate(-7)" y="25.7">24</text>
      </g>
    </g>
    <rect x="1.444" y="258.135" width="757.409" height="475.864" rx="5.6" transform="rotate(-7 1.444 258.135)" style="stroke: var(--on-accent)" stroke-opacity="0.85" stroke-width="2.6" />
    <defs>
      <clipPath id="papkort-klip">
        <rect y="257.007" width="760" height="478.455" rx="6.9" transform="rotate(-7 0 257.007)" />
      </clipPath>
    </defs>
  </svg>
</template>

<style scoped>
.papkort {
  display: block;
  width: 100%;
  height: auto;
}

.print {
  font-family: 'Times New Roman', Tinos, Georgia, serif;
}

.hand {
  font-family: Rancho, 'Bradley Hand', 'Segoe Print', cursive;
}
</style>
