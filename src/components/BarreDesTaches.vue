<script setup lang="ts">
import { computed } from 'vue';
import { applications } from '../applications/chargement';
import { fenetres_store } from '../stores/fenetres';
import { bureau_store } from '../stores/bureau';

const fenetres = fenetres_store();
const bureau = bureau_store();

const visibles = computed(() => {
  const ordre = bureau.configuration.ordre_barre_taches;

  return applications
    .filter((a) => a.est_epingler || fenetres.est_ouverte(a.id))
    .sort((a, b) => {
      // Les panneaux (le lanceur) passent toujours en premier
      const panneau_a = Number(Boolean(a.est_panneau));
      const panneau_b = Number(Boolean(b.est_panneau));
      if (panneau_a !== panneau_b) return panneau_b - panneau_a;

      const index_a = ordre.indexOf(a.id);
      const index_b = ordre.indexOf(b.id);

      // Les deux apps sont dans la liste d'ordre défini
      if (index_a !== -1 && index_b !== -1) return index_a - index_b;
      // Une seule est dans la liste : elle passe avant
      if (index_a !== -1) return -1;
      if (index_b !== -1) return 1;
      // Sinon, ordre alphabétique
      return a.titre.localeCompare(b.titre, 'fr');
    });
});
</script>

<template>
  <footer id="barre_des_taches">
    <div
      v-for="app in visibles"
      :key="app.id"
      class="icone_barre_des_taches"
      :class="{
        app_opened: fenetres.est_ouverte(app.id),
        app_is_on_top: fenetres.au_premier_plan === app.id,
      }"
      :data-app="app.id"
      :title="app.titre"
      @click="fenetres.basculer_depuis_barre(app.id)"
    >
      <img v-if="app.icon" :src="app.icon" :alt="app.titre" />
      <img v-else src="../assets/imgs/icons/default.png" :alt="app.titre" />
    </div>
  </footer>
</template>
