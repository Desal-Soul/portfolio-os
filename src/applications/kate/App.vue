<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { fenetres_store } from '../../stores/fenetres'
import {
  DOSSIER_PAR_EXTENSION,
  fichiers_store,
  type ExtensionTexte,
} from '../../stores/fichiers'
import logo from './icon.png'

interface DocumentOuvert {
  chemin: string
  contenu: string // texte en cours d'édition
  enregistre: string // dernier texte enregistré
}

// Identifiant de l'onglet d'accueil : il ne peut pas entrer en conflit avec un chemin (qui contient « / »)
const ACCUEIL = 'accueil'
// Identifiant de cette application (voir app.ts) : sert à retrouver ses fichiers en attente
const ID_APPLICATION = 'kate'

const emit = defineEmits<{ minimize: []; maximize: []; close: [] }>()
const fichiers = fichiers_store()
const fenetres = fenetres_store()

const documents = ref<DocumentOuvert[]>([])
const id_actif = ref<string>(ACCUEIL)
const formulaire_ouvert = ref(false)
const nouveau_nom = ref('')
const nouvelle_extension = ref<ExtensionTexte>('txt')
const erreur = ref('')

const document_actif = computed(
  () => documents.value.find((d) => d.chemin === id_actif.value) ?? null
)

const groupes = computed(() =>
  Object.values(DOSSIER_PAR_EXTENSION).map((dossier) => ({
    dossier,
    chemins: fichiers.chemins.filter((chemin) => chemin.startsWith(`${dossier}/`)),
  }))
)

const titre_fenetre = computed(() => {
  const doc = document_actif.value
  if (!doc) return 'Accueil — Kate'
  return `${NomFichier(doc.chemin)}${EstModifie(doc) ? ' ●' : ''} — Kate`
})

function NomFichier(chemin: string): string {
  return chemin.split('/').pop() ?? chemin
}

function EstModifie(doc: DocumentOuvert): boolean {
  return doc.contenu !== doc.enregistre
}

async function Ouvrir(chemin: string): Promise<void> {
  erreur.value = ''
  if (!documents.value.some((d) => d.chemin === chemin)) {
    try {
      const contenu = await fichiers.lire(chemin)
      documents.value.push({ chemin, contenu, enregistre: contenu })
    } catch (e) {
      erreur.value = e instanceof Error ? e.message : 'Lecture impossible.'
      return
    }
  }
  id_actif.value = chemin
}

// Fichiers demandés par d'autres applications (ex. un clic dans Dolphin).
// immediate : traite aussi les demandes arrivées avant l'affichage de Kate.
watch(
  () => fenetres.fichiers_en_attente[ID_APPLICATION],
  async () => {
    for (const chemin of fenetres.consommer_attente(ID_APPLICATION)) {
      await Ouvrir(chemin)
    }
  },
  { immediate: true }
)

function Enregistrer(): void {
  const doc = document_actif.value
  if (!doc) return
  fichiers.ecrire(doc.chemin, doc.contenu)
  doc.enregistre = doc.contenu
}

function Fermer(chemin: string): void {
  const index = documents.value.findIndex((d) => d.chemin === chemin)
  if (index === -1) return

  const doc = documents.value[index]
  if (
    EstModifie(doc) &&
    !window.confirm(`« ${NomFichier(chemin)} » contient des modifications non enregistrées. Fermer quand même ?`)
  ) {
    return
  }

  documents.value.splice(index, 1)
  if (id_actif.value === chemin) {
    id_actif.value = documents.value[Math.max(0, index - 1)]?.chemin ?? ACCUEIL
  }
}

function AfficherNouveau(): void {
  id_actif.value = ACCUEIL
  formulaire_ouvert.value = true
}

async function CreerFichier(): Promise<void> {
  erreur.value = ''
  try {
    const chemin = fichiers.creer(nouveau_nom.value, nouvelle_extension.value)
    nouveau_nom.value = ''
    formulaire_ouvert.value = false
    await Ouvrir(chemin)
  } catch (e) {
    erreur.value = e instanceof Error ? e.message : 'Création impossible.'
  }
}

function Telecharger(): void {
  const doc = document_actif.value
  if (!doc) return

  const url = URL.createObjectURL(new Blob([doc.contenu], { type: 'text/plain;charset=utf-8' }))
  const lien = document.createElement('a')
  lien.href = url
  lien.download = NomFichier(doc.chemin)
  lien.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

onMounted(() => {
  void fichiers.charger_index()
})
</script>

<template>
  <div class="kate_app">
    <div class="kate_titre">
      <img :src="logo" alt="Kate" class="kate_logo" />
      <span class="kate_titre_texte">{{ titre_fenetre }}</span>
      <div class="kate_fenetre_btns">
        <button type="button" class="kate_btn" title="Réduire" @click="emit('minimize')">⌄</button>
        <button type="button" class="kate_btn" title="Agrandir" @click="emit('maximize')">◇</button>
        <button type="button" class="kate_btn" title="Fermer" @click="emit('close')">⤫</button>
      </div>
    </div>

    <div class="kate_barre_outils">
      <button type="button" class="kate_btn" @click="AfficherNouveau">Nouveau</button>
      <button type="button" class="kate_btn" @click="id_actif = ACCUEIL">Ouvrir</button>
      <button type="button" class="kate_btn" :disabled="!document_actif" @click="Enregistrer">
        Enregistrer
      </button>
      <button type="button" class="kate_btn" :disabled="!document_actif" @click="Telecharger">
        Télécharger
      </button>
    </div>

    <div class="kate_onglets">
      <div
        class="kate_onglet"
        :class="{ actif: id_actif === ACCUEIL }"
        @click="id_actif = ACCUEIL"
      >
        Accueil
      </div>
      <div
        v-for="doc in documents"
        :key="doc.chemin"
        class="kate_onglet"
        :class="{ actif: id_actif === doc.chemin }"
        :title="doc.chemin"
        @click="id_actif = doc.chemin"
      >
        <span>{{ NomFichier(doc.chemin) }}</span>
        <span v-if="EstModifie(doc)" class="kate_point">●</span>
        <button
          type="button"
          class="kate_onglet_fermer"
          title="Fermer"
          @click.stop="Fermer(doc.chemin)"
        >
          ×
        </button>
      </div>
    </div>

    <div class="kate_zone">
      <textarea
        v-if="document_actif"
        v-model="document_actif.contenu"
        class="kate_texte"
        spellcheck="false"
        @keydown.ctrl.s.prevent="Enregistrer"
      ></textarea>

      <div v-else class="kate_accueil">
        <div class="kate_accueil_entete">
          <img :src="logo" alt="" class="kate_accueil_logo" />
          <div>
            <h1>Bienvenue dans Kate</h1>
            <p class="kate_soustitre">Éditeur de texte pour fichiers .txt et .md</p>
          </div>
        </div>

        <div class="kate_accueil_actions">
          <button type="button" class="kate_btn principal" @click="formulaire_ouvert = !formulaire_ouvert">
            Nouveau fichier
          </button>
        </div>

        <form v-if="formulaire_ouvert" class="kate_formulaire" @submit.prevent="CreerFichier">
          <input v-model="nouveau_nom" type="text" placeholder="nom-du-fichier" spellcheck="false" />
          <select v-model="nouvelle_extension">
            <option value="txt">.txt</option>
            <option value="md">.md</option>
          </select>
          <button type="submit" class="kate_btn principal">Créer</button>
        </form>

        <p v-if="erreur" class="kate_erreur">{{ erreur }}</p>

        <h2>Documents</h2>
        <div v-for="groupe in groupes" :key="groupe.dossier" class="kate_groupe">
          <h3>{{ groupe.dossier }}/</h3>
          <p v-if="groupe.chemins.length === 0" class="kate_vide">Aucun fichier.</p>
          <button
            v-for="chemin in groupe.chemins"
            :key="chemin"
            type="button"
            class="kate_ligne"
            @click="Ouvrir(chemin)"
          >
            <span>{{ NomFichier(chemin) }}</span>
            <span class="kate_ligne_chemin">{{ chemin }}</span>
            <span v-if="fichiers.est_local(chemin)" class="kate_badge">local</span>
          </button>
        </div>
      </div>
    </div>

    <div class="kate_statut">
      <template v-if="document_actif">
        <span>{{ document_actif.chemin }}</span>
        <span>{{ document_actif.contenu.length }} caractères</span>
        <span>{{ EstModifie(document_actif) ? 'Modifié' : 'Enregistré' }}</span>
      </template>
      <span v-else>Prêt</span>
    </div>
  </div>
</template>

<style scoped>
.kate_app {
  --kate-bg: #1b1e20;
  --kate-chrome: #232629;
  --kate-survol: #31363b;
  --kate-bordure: #3b4045;
  --kate-texte: #eff0f1;
  --kate-discret: #7f8c8d;
  --kate-accent: #1cdc9a;

  height: 100%;
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: var(--kate-bg);
  color: var(--kate-texte);
  font-size: 14px;
}

.kate_btn {
  padding: 6px 12px;
  border-radius: 4px;
  background: transparent;
  color: var(--kate-texte);
  font-size: 13px;
  cursor: pointer;
}

.kate_btn:hover:not(:disabled) {
  background-color: var(--kate-survol);
}

.kate_btn:disabled {
  color: var(--kate-discret);
  cursor: default;
}

.kate_btn.principal {
  background-color: var(--kate-accent);
  color: #111;
}

.kate_btn.principal:hover:not(:disabled) {
  background-color: var(--kate-accent);
  filter: brightness(1.1);
}

/* Titre de la fenêtre */
.kate_titre {
  height: 32px;
  padding: 0 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  background-color: var(--kate-chrome);
  border-bottom: 1px solid var(--kate-bordure);
  user-select: none;
}

.kate_logo {
  width: 18px;
  height: 18px;
}

.kate_titre_texte {
  flex: 1;
  text-align: center;
}

.kate_fenetre_btns {
  display: flex;
  gap: 2px;
}

.kate_fenetre_btns .kate_btn {
  width: 28px;
  height: 24px;
  padding: 0;
}

/* Barre d'outils */
.kate_barre_outils {
  padding: 4px 8px;
  display: flex;
  gap: 4px;
  flex-shrink: 0;
  background-color: var(--kate-chrome);
  border-bottom: 1px solid var(--kate-bordure);
}

/* Onglets */
.kate_onglets {
  padding: 4px 8px 0;
  display: flex;
  align-items: flex-end;
  gap: 2px;
  flex-shrink: 0;
  overflow-x: auto;
  background-color: var(--kate-chrome);
  border-bottom: 1px solid var(--kate-bordure);
}

.kate_onglet {
  padding: 6px 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  border-radius: 4px 4px 0 0;
  color: var(--kate-discret);
  white-space: nowrap;
  cursor: pointer;
}

.kate_onglet:hover {
  background-color: var(--kate-survol);
  color: var(--kate-texte);
}

.kate_onglet.actif {
  background-color: var(--kate-bg);
  color: var(--kate-texte);
}

.kate_point {
  color: var(--kate-accent);
  font-size: 10px;
}

.kate_onglet_fermer {
  background: transparent;
  color: var(--kate-discret);
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
}

.kate_onglet_fermer:hover {
  color: var(--kate-texte);
}

/* Zone principale */
.kate_zone {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.kate_texte {
  display: block;
  width: 100%;
  height: 100%;
  padding: 12px 16px;
  box-sizing: border-box;
  resize: none;
  outline: none;
  background-color: var(--kate-bg);
  color: var(--kate-texte);
  font-family: 'JetBrains Mono', 'Fira Code', monospace;
  font-size: 14px;
  line-height: 1.5;
  tab-size: 4;
}

/* Page d'accueil */
.kate_accueil {
  max-width: 760px;
  margin: 0 auto;
  padding: 40px 24px;
}

.kate_accueil_entete {
  display: flex;
  align-items: center;
  gap: 20px;
}

.kate_accueil_logo {
  width: 72px;
  height: 72px;
}

.kate_accueil h1 {
  font-size: 26px;
  font-weight: 700;
}

.kate_soustitre {
  color: var(--kate-discret);
}

.kate_accueil_actions {
  margin-top: 28px;
}

.kate_formulaire {
  margin-top: 16px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.kate_formulaire input,
.kate_formulaire select {
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--kate-bordure);
  border-radius: 4px;
  background-color: var(--kate-chrome);
  color: var(--kate-texte);
}

.kate_formulaire input {
  flex: 1;
  min-width: 160px;
}

.kate_erreur {
  margin-top: 12px;
  color: #ff6b6b;
}

.kate_accueil h2 {
  margin-top: 32px;
  font-size: 16px;
  font-weight: 500;
}

.kate_groupe {
  margin-top: 16px;
}

.kate_groupe h3 {
  margin-bottom: 4px;
  font-size: 13px;
  font-weight: 500;
  color: var(--kate-discret);
}

.kate_vide {
  padding: 6px 10px;
  color: var(--kate-discret);
}

.kate_ligne {
  width: 100%;
  padding: 6px 10px;
  display: flex;
  align-items: center;
  gap: 12px;
  border-radius: 4px;
  background: transparent;
  color: var(--kate-texte);
  text-align: left;
  cursor: pointer;
}

.kate_ligne:hover {
  background-color: var(--kate-survol);
}

.kate_ligne_chemin {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--kate-discret);
}

.kate_badge {
  padding: 1px 8px;
  border-radius: 999px;
  background-color: var(--kate-survol);
  color: var(--kate-accent);
  font-size: 11px;
}

/* Barre d'état */
.kate_statut {
  padding: 4px 12px;
  display: flex;
  gap: 24px;
  flex-shrink: 0;
  background-color: var(--kate-chrome);
  border-top: 1px solid var(--kate-bordure);
  font-size: 12px;
  color: var(--kate-discret);
}
</style>
