<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { fenetres_store } from '../../stores/fenetres'
import { fichiers_store } from '../../stores/fichiers'
import {
  ConstruireArborescence,
  DOSSIERS_STANDARD,
  LibelleDossier,
  LibelleNoeud,
  TrouverDossier,
  type Noeud,
} from '../../systeme/fichiers/arborescence'
import { APPLICATION_PAR_EXTENSION } from '../../systeme/fichiers/associations'
import logo from './icon.png'

const emit = defineEmits<{ minimize: []; maximize: []; close: [] }>()
const fenetres = fenetres_store()
const fichiers = fichiers_store()

// Historique de navigation : liste de chemins + position courante
const historique = ref<string[]>([''])
const position = ref(0)

const chemin_courant = computed(() => historique.value[position.value])
const racine = computed(() => ConstruireArborescence(fichiers.chemins))
const dossier_courant = computed(() => TrouverDossier(racine.value, chemin_courant.value))
const peut_reculer = computed(() => position.value > 0)
const peut_avancer = computed(() => position.value < historique.value.length - 1)

const titre_fenetre = computed(() => {
  const nom = chemin_courant.value.split('/').pop() ?? ''
  return `${LibelleDossier(nom)} — Dolphin`
})

const emplacements = [
  { nom: LibelleDossier(''), chemin: '' },
  ...DOSSIERS_STANDARD.map((dossier) => ({ nom: LibelleDossier(dossier), chemin: dossier })),
]

// 'documents/md' -> [Dossier personnel, Documents, Md], chacun avec son chemin
const fil_ariane = computed(() => {
  const segments = chemin_courant.value === '' ? [] : chemin_courant.value.split('/')
  return ['', ...segments].map((nom, i) => ({
    nom: LibelleDossier(nom),
    chemin: segments.slice(0, i).join('/'),
  }))
})

function Aller(chemin: string): void {
  if (chemin === chemin_courant.value) return
  historique.value = [...historique.value.slice(0, position.value + 1), chemin]
  position.value = historique.value.length - 1
}

function Reculer(): void {
  if (peut_reculer.value) position.value -= 1
}

function Avancer(): void {
  if (peut_avancer.value) position.value += 1
}

function Activer(noeud: Noeud): void {
  if (noeud.type === 'dossier') {
    Aller(noeud.chemin)
    return
  }

  const application = APPLICATION_PAR_EXTENSION[noeud.extension]
  if (application) fenetres.ouvrir_avec(application, noeud.chemin)
}

onMounted(() => {
  void fichiers.charger_index()
})
</script>

<template>
  <div class="dolphin_app">
    <div class="dolphin_entete">
      <div class="dolphin_haut">
        <img :src="logo" alt="Dolphin" class="dolphin_logo" />
        <span class="dolphin_titre">{{ titre_fenetre }}</span>
        <div class="dolphin_btns">
          <button type="button" class="dolphin_btn" title="Réduire" @click="emit('minimize')">⌄</button>
          <button type="button" class="dolphin_btn" title="Agrandir" @click="emit('maximize')">◇</button>
          <button type="button" class="dolphin_btn" title="Fermer" @click="emit('close')">⤫</button>
        </div>
      </div>

      <div class="dolphin_bas">
        <div class="dolphin_nav">
          <button type="button" class="dolphin_btn" :disabled="!peut_reculer" title="Précédent" @click="Reculer">◀</button>
          <button type="button" class="dolphin_btn" :disabled="!peut_avancer" title="Suivant" @click="Avancer">▶</button>
        </div>

        <div class="dolphin_url">
          <template v-for="(partie, i) in fil_ariane" :key="partie.chemin">
            <span v-if="i > 0" class="dolphin_sep">›</span>
            <button type="button" class="dolphin_fil" @click="Aller(partie.chemin)">
              {{ partie.nom }}
            </button>
          </template>
        </div>
      </div>
    </div>

    <div class="dolphin_corps">
      <div class="dolphin_lateral">
        <span class="dolphin_lateral_titre">Emplacements</span>
        <button
          v-for="lieu in emplacements"
          :key="lieu.chemin"
          type="button"
          class="dolphin_lieu"
          :class="{ selectionne: lieu.chemin === chemin_courant }"
          @click="Aller(lieu.chemin)"
        >
          {{ lieu.nom }}
        </button>
      </div>

      <div class="dolphin_centre">
        <button
          v-for="noeud in dossier_courant?.enfants ?? []"
          :key="noeud.chemin"
          type="button"
          class="dolphin_element"
          :title="noeud.chemin"
          @click="Activer(noeud)"
        >
          <span class="dolphin_icone">{{ noeud.type === 'dossier' ? '📁' : '📄' }}</span>
          <span class="dolphin_nom">{{ LibelleNoeud(noeud) }}</span>
        </button>
        <p v-if="!dossier_courant || dossier_courant.enfants.length === 0" class="dolphin_vide">
          Dossier vide
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dolphin_app {
  --d-fond-sombre: #141618;
  --d-fond: #202326;
  --d-entete: #292c30;
  --d-bordure: #4c4e51;
  --d-titre: #8c8e91;
  --d-survol: rgba(43, 117, 48, 0.5);
  --d-survol-bordure: #68a53c;
  --demi-entete: 30px;

  height: 100%;
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-sizing: border-box;
  border: 1px solid var(--d-bordure);
  background-color: var(--d-fond);
  color: white;
  font-size: 14px;
}

/* En-tête */
.dolphin_entete {
  flex-shrink: 0;
  background-color: var(--d-entete);
}

.dolphin_haut,
.dolphin_bas {
  height: var(--demi-entete);
  padding: 0 6px;
  display: flex;
  align-items: center;
}

.dolphin_haut {
  user-select: none;
}

.dolphin_logo {
  width: 24px;
  height: 24px;
}

.dolphin_titre {
  flex: 1;
  text-align: center;
  color: var(--d-titre);
}

.dolphin_btns,
.dolphin_nav {
  display: flex;
  gap: 5px;
}

.dolphin_btn {
  width: 25px;
  height: 25px;
  border-radius: 100%;
  background: transparent;
  color: white;
  cursor: pointer;
}

.dolphin_btn:hover:not(:disabled) {
  background-color: rgba(50, 50, 50, 0.5);
}

.dolphin_btn:disabled {
  color: var(--d-bordure);
  cursor: default;
}

.dolphin_bas {
  gap: 8px;
  padding-bottom: 1px;
}

.dolphin_url {
  flex: 1;
  height: 24px;
  padding: 0 10px;
  display: flex;
  align-items: center;
  border: 1px solid var(--d-bordure);
  background-color: var(--d-fond-sombre);
}

.dolphin_fil {
  margin: 2px;
  padding: 0 5px;
  border-radius: 4px;
  background: transparent;
  color: white;
  font-size: 15px;
  cursor: pointer;
}

.dolphin_fil:hover {
  background-color: rgba(50, 50, 50, 0.5);
}

.dolphin_sep {
  color: var(--d-titre);
}

/* Corps */
.dolphin_corps {
  flex: 1;
  min-height: 0;
  display: flex;
  border-top: 1px solid var(--d-bordure);
}

.dolphin_lateral {
  width: 250px;
  flex-shrink: 0;
  padding-top: 4px;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  border-right: 1px solid var(--d-bordure);
}

.dolphin_lateral_titre {
  margin: 1px 10px;
  padding-left: 5px;
  color: var(--d-titre);
}

.dolphin_lieu {
  margin: 1px 10px;
  padding: 2px 5px;
  border: 1px solid transparent;
  border-radius: 5px;
  background: transparent;
  color: white;
  text-align: left;
  cursor: pointer;
}

.dolphin_lieu:hover {
  background-color: var(--d-survol);
  border-color: var(--d-survol-bordure);
}

.dolphin_lieu.selectionne {
  background-color: var(--d-survol);
}

.dolphin_centre {
  flex: 1;
  min-width: 0;
  padding: 5px;
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 5px;
  overflow: auto;
  background-color: var(--d-fond-sombre);
}

.dolphin_element {
  width: 130px;
  height: 130px;
  border-radius: 5px;
  background: transparent;
  color: white;
  font-size: 15px;
  text-align: center;
  cursor: default;
}

.dolphin_element:hover {
  background-color: var(--d-fond);
}

.dolphin_icone {
  display: block;
  height: 90px;
  margin-top: 10px;
  font-size: 64px;
  line-height: 90px;
}

.dolphin_nom {
  display: block;
  padding: 0 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dolphin_vide {
  margin: 20px;
  color: var(--d-titre);
}
</style>
