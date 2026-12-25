<script setup lang="ts">
import { onMounted } from 'vue'
import { applications, applications_par_id } from './applications/chargement'
import { fenetres_store } from './stores/fenetres'
import Fenetre from './components/Fenetre.vue'
import BarreDesTaches from './components/BarreDesTaches.vue'

const fenetres = fenetres_store()

onMounted(() => {
  for (const app of applications) {
    if (app.lancer_au_demarrage) fenetres.ouvrir(app.id)
  }
})
</script>

<template>
  <main id="liste_fenetres">
    <Fenetre
      v-for="id in fenetres.ordre_rendu"
      :key="id"
      :app="applications_par_id[id]"
    />
  </main>
  <BarreDesTaches />
</template>
