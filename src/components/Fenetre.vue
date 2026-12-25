<script setup lang="ts">
import { fenetres_store } from '../stores/fenetres'
import type { Application } from '../applications/interfaces'

defineProps<{ app: Application }>()

const fenetres = fenetres_store()
</script>

<template>
  <section
    class="fenetre"
    :class="{ minimize: fenetres.est_reduite(app.id), panneau: app.est_panneau }"
    :style="{ zIndex: fenetres.z_index(app.id) }"
    @mousedown="fenetres.ouvrir(app.id)"
  >
    <component
      :is="app.component"
      class="contenu"
      @minimize="fenetres.reduire(app.id)"
      @close="fenetres.fermer(app.id)"
    />
  </section>
</template>
