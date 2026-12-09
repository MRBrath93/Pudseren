<script setup>
// Side: chefens Konto. Chefen kommer hertil ved at klikke på sin avatar i menuen og kan skifte sit billede.
import PageBanner from '../components/organisms/PageBanner.vue';
import ProfileCard from '../components/molecules/ProfileCard.vue';
</script>

<template>
  <div class="page">
    <PageBanner title="Konto">Billedet vises ved din avatar i menuen.</PageBanner>
    <ProfileCard class="card" />
  </div>
</template>

<style scoped>
.card {
  max-width: 560px;
}
</style>
