<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { applications } from '../chargement'
import type { Application } from '../interfaces'
import { UtiliserRecherche } from '../../composables/recherche'
import { fenetres_store } from '../../stores/fenetres'
import { NOM_UTILISATEUR } from '../../systeme/config'

const ID_APPLICATION = 'lanceur'
// Identifiants des deux sections fixes (une catégorie est identifiée par son nom)
const FAVORIS = '@favoris'
const TOUTES = '@toutes'

const fenetres = fenetres_store()
const racine_ref = ref<HTMLElement | null>(null)
const champ_ref = ref<HTMLInputElement | null>(null)
const section = ref<string>(FAVORIS)

function CategorieDe(app: Application): string {
  return app.categorie ?? 'Autres'
}

// Le lanceur ne se liste pas lui-même ; tri alphabétique
const apps_lancables = applications
  .filter((app) => app.id !== ID_APPLICATION)
  .sort((a, b) => a.titre.localeCompare(b.titre, 'fr'))

const categories = [...new Set(apps_lancables.map(CategorieDe))].sort((a, b) =>
  a.localeCompare(b, 'fr')
)

const { requete, resultats } = UtiliserRecherche(() => apps_lancables, [
  { valeur: (app) => app.titre, poids: 5 },
  { valeur: (app) => CategorieDe(app), poids: 2 },
  { valeur: (app) => app.descrition, poids: 1 },
])

const par_section = computed(() => {
  if (section.value === FAVORIS) return apps_lancables.filter((app) => app.est_epingler)
  if (section.value === TOUTES) return apps_lancables
  return apps_lancables.filter((app) => CategorieDe(app) === section.value)
})

const recherche_active = computed(() => requete.value.trim() !== '')
const liste_affichee = computed(() =>
  recherche_active.value ? resultats.value : par_section.value
)

function ChoisirSection(id: string): void {
  section.value = id
  requete.value = ''
}

// Ouvre l'application puis referme le lanceur
function Lancer(app: Application): void {
  fenetres.ouvrir(app.id)
  fenetres.fermer(ID_APPLICATION)
}

function LancerPremier(): void {
  const premiere = liste_affichee.value[0]
  if (premiere) Lancer(premiere)
}

function Fermer(): void {
  fenetres.fermer(ID_APPLICATION)
}

// Un mousedown en dehors du panneau le ferme.
// L'icône du lanceur dans la barre des tâches est exclue : son propre clic s'en charge.
function FermerSiClicExterieur(evenement: MouseEvent): void {
  const cible = evenement.target
  if (!(cible instanceof Element)) return

  const zone = racine_ref.value?.closest('.fenetre') ?? racine_ref.value
  if (zone?.contains(cible)) return
  if (cible.closest(`[data-app="${ID_APPLICATION}"]`)) return

  Fermer()
}

// Un clic dans une iframe (ex. Zen) ne remonte pas jusqu'à document :
// la page perd le focus au profit de l'iframe, ce qui déclenche « blur » sur window.
// Le délai laisse au navigateur le temps de mettre à jour l'élément actif.
function FermerSiFocusDansIframe(): void {
  window.setTimeout(() => {
    if (document.activeElement instanceof HTMLIFrameElement) Fermer()
  }, 0)
}

async function Reinitialiser(): Promise<void> {
  requete.value = ''
  section.value = FAVORIS
  await nextTick()
  champ_ref.value?.focus()
}

// Un clic sur l'icône de la barre des tâches réduit le lanceur au lieu de le fermer :
// on repart d'un état propre quand il redevient visible.
watch(
  () => fenetres.est_reduite(ID_APPLICATION),
  (reduite) => {
    if (!reduite) void Reinitialiser()
  }
)

onMounted(() => {
  champ_ref.value?.focus()
  // capture = true : l'écouteur voit le clic même si un élément en bloque la propagation
  document.addEventListener('mousedown', FermerSiClicExterieur, true)
  window.addEventListener('blur', FermerSiFocusDansIframe)
})

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', FermerSiClicExterieur, true)
  window.removeEventListener('blur', FermerSiFocusDansIframe)
})
</script>

<template>
    <div ref="racine_ref" class="lanceur_app" @keydown.esc="Fermer">
    <div class="lanceur_entete">
      <span class="lanceur_avatar">{{ NOM_UTILISATEUR.charAt(0).toUpperCase() }}</span>
      <span class="lanceur_nom">{{ NOM_UTILISATEUR }}</span>
      <div class="lanceur_recherche">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
          <path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
        </svg>
        <input
          ref="champ_ref"
          v-model="requete"
          type="text"
          placeholder="Rechercher..."
          spellcheck="false"
          @keydown.enter="LancerPremier"
        />
      </div>
    </div>

    <div class="lanceur_corps">
      <nav class="lanceur_lateral">
        <button
          type="button"
          class="lanceur_section"
          :class="{ actif: section === FAVORIS && !recherche_active }"
          @click="ChoisirSection(FAVORIS)"
        >
          Favoris
        </button>
        <button
          type="button"
          class="lanceur_section"
          :class="{ actif: section === TOUTES && !recherche_active }"
          @click="ChoisirSection(TOUTES)"
        >
          Toutes les applications
        </button>

        <div class="lanceur_separateur"></div>

        <button
          v-for="categorie in categories"
          :key="categorie"
          type="button"
          class="lanceur_section"
          :class="{ actif: section === categorie && !recherche_active }"
          @click="ChoisirSection(categorie)"
        >
          {{ categorie }}
        </button>
      </nav>

      <div class="lanceur_grille">
        <button
          v-for="app in liste_affichee"
          :key="app.id"
          type="button"
          class="lanceur_tuile"
          :title="app.descrition"
          @click="Lancer(app)"
        >
          <img v-if="app.icon" :src="app.icon" :alt="app.titre" class="lanceur_icone" />
          <span v-else class="lanceur_icone lanceur_icone_lettre">{{ app.titre.charAt(0) }}</span>
          <span class="lanceur_tuile_nom">{{ app.titre }}</span>
        </button>

        <p v-if="liste_affichee.length === 0" class="lanceur_vide">Aucune application trouvée</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.lanceur_app {
  --l-fond: #1b1e20;
  --l-chrome: #232629;
  --l-survol: #31363b;
  --l-bordure: #3b4045;
  --l-texte: #eff0f1;
  --l-discret: #7f8c8d;
  --l-accent: #1cdc9a;

  height: 100%;
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: var(--l-fond);
  color: var(--l-texte);
  font-size: 14px;
}

/* En-tête : utilisateur et recherche */
.lanceur_entete {
  padding: 10px 14px;
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
  background-color: var(--l-chrome);
  border-bottom: 1px solid var(--l-bordure);
}

.lanceur_avatar {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background-color: var(--l-accent);
  color: #111;
  font-weight: 700;
}

.lanceur_nom {
  font-size: 16px;
}

.lanceur_recherche {
  flex: 1;
  height: 34px;
  margin-left: 8px;
  padding: 0 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  border: 1px solid var(--l-bordure);
  border-radius: 6px;
  background-color: #141618;
}

.lanceur_recherche:focus-within {
  border-color: var(--l-accent);
}

.lanceur_recherche svg {
  flex-shrink: 0;
  color: var(--l-discret);
}

.lanceur_recherche input {
  flex: 1;
  min-width: 0;
  outline: none;
  background: transparent;
  color: var(--l-texte);
  font-size: 14px;
}

/* Corps : sections et grille */
.lanceur_corps {
  flex: 1;
  min-height: 0;
  display: flex;
}

.lanceur_lateral {
  width: 240px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex-shrink: 0;
  overflow-y: auto;
  background-color: var(--l-chrome);
  border-right: 1px solid var(--l-bordure);
}

.lanceur_section {
  padding: 9px 12px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--l-texte);
  text-align: left;
  cursor: pointer;
}

.lanceur_section:hover {
  background-color: var(--l-survol);
}

.lanceur_section.actif {
  border-color: var(--l-accent);
  background-color: rgba(28, 220, 154, 0.18);
}

.lanceur_separateur {
  height: 1px;
  margin: 6px 4px;
  background-color: var(--l-bordure);
}

.lanceur_grille {
  flex: 1;
  min-width: 0;
  padding: 12px;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(124px, 1fr));
  gap: 4px;
  align-content: start;
  overflow-y: auto;
}

.lanceur_tuile {
  padding: 12px 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--l-texte);
  cursor: pointer;
}

.lanceur_tuile:hover,
.lanceur_tuile:focus-visible {
  border-color: var(--l-accent);
  background-color: rgba(28, 220, 154, 0.18);
  outline: none;
}

.lanceur_icone {
  width: 48px;
  height: 48px;
  object-fit: contain;
}

.lanceur_icone_lettre {
  display: grid;
  place-items: center;
  border-radius: 10px;
  background-color: var(--l-survol);
  color: var(--l-accent);
  font-size: 22px;
  font-weight: 700;
}

.lanceur_tuile_nom {
  text-align: center;
  line-height: 1.25;
}

.lanceur_vide {
  grid-column: 1 / -1;
  padding: 20px;
  text-align: center;
  color: var(--l-discret);
}
</style>
