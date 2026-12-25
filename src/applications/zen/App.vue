<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  EstNavigationAutorisee,
  ResoudreCheminZen,
  TrouverEntreeAutorisee,
} from '../../systeme/zen/registre_voxtek';
import { IndexeurVoxTek } from '../../systeme/zen/indexeur_voxtek';

interface OngletZen {
  id: string;
  titre: string;
  icone: string;
  url: string;
  historique: string[];
  index_historique: number;
}

const emit = defineEmits<{ minimize: []; maximize: []; close: [] }>();

const URL_VOXTEK = 'zen/pages/voxtek.html';
const URL_404 = 'zen/pages/404.html';
const indexeur = new IndexeurVoxTek();

const sidebar_reduite = ref(false);
const iframe_ref = ref<HTMLIFrameElement | null>(null);
const texte_recherche = ref('');

const onglets = ref<OngletZen[]>([
  {
    id: 'onglet_voxtek',
    titre: 'VoxTek',
    icone: '📺',
    url: URL_VOXTEK,
    historique: [URL_VOXTEK],
    index_historique: 0,
  },
  {
    id: 'onglet_accueil',
    titre: 'Accueil',
    icone: '🏠',
    url: 'zen/pages/accueil.html',
    historique: ['zen/pages/accueil.html'],
    index_historique: 0,
  },
  {
    id: 'onglet_cv',
    titre: 'cv',
    icone: '📃',
    url: 'zen/pages/cv.html',
    historique: ['zen/pages/cv.html'],
    index_historique: 0,
  },
]);

const id_onglet_actif = ref<string>('onglet_voxtek');

const onglet_actif = computed(
  () => onglets.value.find((o) => o.id === id_onglet_actif.value) ?? onglets.value[0]
);

// Convertit l'URL interne d'un onglet en ce qui s'affiche dans la barre d'adresse
function AdresseAffichee(url: string): string {
  const [base, requete] = url.split('?');
  const parametres = new URLSearchParams(requete ?? '');

  // Page 404 : on affiche ce que l'utilisateur avait saisi
  const cible = parametres.get('cible');
  if (cible) return cible;

  // Page de résultats VoxTek : on affiche la requête, comme Google
  const terme = parametres.get('q');
  if (terme) return terme;

  // Page de la liste blanche : domaine + extension, sans protocole
  const entree = TrouverEntreeAutorisee(base);
  return entree ? `${entree.domaine}${entree.extention}` : url;
}

watch(
  () => onglet_actif.value?.url,
  (nouvelle_url) => {
    if (nouvelle_url) {
      texte_recherche.value = AdresseAffichee(nouvelle_url);
    }
  },
  { immediate: true }
);

const peut_reculer = computed(() =>
  onglet_actif.value ? onglet_actif.value.index_historique > 0 : false
);

const peut_avancer = computed(() =>
  onglet_actif.value
    ? onglet_actif.value.index_historique < onglet_actif.value.historique.length - 1
    : false
);

const url_iframe_active = computed(() => {
  if (!onglet_actif.value) return '';
  const url = onglet_actif.value.url;
  const [chemin, requete] = url.split('?');
  const resolu = ResoudreCheminZen(chemin);
  return requete ? `${resolu}?${requete}` : resolu;
});

function SelectionnerOnglet(onglet: OngletZen): void {
  id_onglet_actif.value = onglet.id;
  texte_recherche.value = AdresseAffichee(onglet.url);
}

function OuvrirPage404(cible: string): void {
  const courant = onglet_actif.value;
  if (!courant) return;
  const url_404 = `${URL_404}?cible=${encodeURIComponent(cible.trim())}`;
  courant.url = url_404;
  courant.titre = '404 — Introuvable';
  texte_recherche.value = cible.trim();
}

function NaviguerDansOngletActif(cible: string, ajouter_historique = true): void {
  const courant = onglet_actif.value;
  if (!courant) return;

  const propre = cible.trim();
  if (!propre) return;

  const [base, requete] = propre.split('?');
  const verification = EstNavigationAutorisee(base, courant.url);
  if (!verification.autorise) {
    OuvrirPage404(propre);
    return;
  }

  const chemin_base = verification.entree?.chemin_relatif ?? base;
  const chemin_final = requete ? `${chemin_base}?${requete}` : chemin_base;
  const terme = new URLSearchParams(requete ?? '').get('q');

  courant.url = chemin_final;
  courant.titre = terme
    ? `${terme} — VoxTek`
    : (verification.entree?.titre_defaut ??
        (chemin_base.split('/').pop()?.replace(/\.html?$/i, '') || 'Page'));
  texte_recherche.value = AdresseAffichee(chemin_final);

  if (ajouter_historique) {
    const coupe = courant.historique.slice(0, courant.index_historique + 1);
    coupe.push(chemin_final);
    courant.historique = coupe;
    courant.index_historique = coupe.length - 1;
  }
}

// Une saisie est une adresse si elle ressemble à une URL ou à un chemin,
// ou si elle correspond à une adresse virtuelle (accueil.fr).
// Un mot seul (« accueil ») reste une recherche.
function EstAdresse(saisie: string): boolean {
  if (/^https?:\/\//i.test(saisie) || saisie.includes('/') || /\.html?$/i.test(saisie)) {
    return true;
  }
  const entree = TrouverEntreeAutorisee(saisie);
  return entree !== null && saisie.toLowerCase() !== entree.id.toLowerCase();
}

function SoumettreBarreRecherche(): void {
  const saisie = texte_recherche.value.trim();
  if (!saisie) {
    NaviguerDansOngletActif(URL_VOXTEK);
    return;
  }

  if (EstAdresse(saisie)) {
    NaviguerDansOngletActif(saisie);
    return;
  }

  NaviguerDansOngletActif(`${URL_VOXTEK}?q=${encodeURIComponent(saisie)}`);
}

function Reculer(): void {
  const courant = onglet_actif.value;
  if (!courant || courant.index_historique <= 0) return;
  courant.index_historique -= 1;
  const cible = courant.historique[courant.index_historique];
  courant.url = cible;
  texte_recherche.value = AdresseAffichee(cible);
}

function Avancer(): void {
  const courant = onglet_actif.value;
  if (!courant || courant.index_historique >= courant.historique.length - 1) return;
  courant.index_historique += 1;
  const cible = courant.historique[courant.index_historique];
  courant.url = cible;
  texte_recherche.value = AdresseAffichee(cible);
}

function Recharger(): void {
  if (!iframe_ref.value) return;
  iframe_ref.value.src = url_iframe_active.value;
}

function CreerNouvelOnglet(): void {
  const nouvel_onglet: OngletZen = {
    id: `onglet_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    titre: 'VoxTek',
    icone: '📺',
    url: URL_VOXTEK,
    historique: [URL_VOXTEK],
    index_historique: 0,
  };
  onglets.value.push(nouvel_onglet);
  SelectionnerOnglet(nouvel_onglet);
}

function FermerOnglet(id_onglet: string): void {
  if (onglets.value.length <= 1) return;
  const index = onglets.value.findIndex((o) => o.id === id_onglet);
  if (index === -1) return;

  onglets.value.splice(index, 1);
  if (id_onglet_actif.value === id_onglet) {
    const suivant = onglets.value[Math.max(0, index - 1)];
    SelectionnerOnglet(suivant);
  }
}

async function GererMessageIframe(evenement: MessageEvent): Promise<void> {
  if (evenement.origin !== window.location.origin) return;
  if (evenement.source !== iframe_ref.value?.contentWindow) return;

  const donnees = evenement.data;
  if (!donnees || typeof donnees !== 'object') return;

  if (donnees.type === 'voxtek:rechercher') {
    await indexeur.IndexerToutesLesPages();
    const categorie = typeof donnees.categorie === 'string' ? donnees.categorie : undefined;
    const pages = indexeur.Rechercher(String(donnees.requete ?? ''), categorie);
    iframe_ref.value?.contentWindow?.postMessage(
      { type: 'voxtek:resultats', pages },
      window.location.origin
    );
    return;
  }

  if (donnees.type === 'voxtek:ouvrir_page' && typeof donnees.chemin === 'string') {
    NaviguerDansOngletActif(donnees.chemin);
  }
}

onMounted(() => {
  window.addEventListener('message', GererMessageIframe);
  void indexeur.IndexerToutesLesPages();
});

onBeforeUnmount(() => {
  window.removeEventListener('message', GererMessageIframe);
});
</script>

<template>
  <div class="zen_app">
    <div class="zen_sidebar_controls">
      <button
        type="button"
        class="zen_icon_btn"
        title="Réduire / étendre la barre latérale"
        @click="sidebar_reduite = !sidebar_reduite"
      >
        ◫
      </button>

      <div class="zen_nav_btns">
        <button type="button" :disabled="!peut_reculer" title="Précédent" @click="Reculer">←</button>
        <button type="button" :disabled="!peut_avancer" title="Suivant" @click="Avancer">→</button>
        <button type="button" title="Recharger" @click="Recharger">↻</button>
      </div>

      <form class="zen_search_form" @submit.prevent="SoumettreBarreRecherche">
        <input
          v-model="texte_recherche"
          type="text"
          class="zen_search_input"
          placeholder="Rechercher dans VoxTek ou saisir une page autorisée..."
          spellcheck="false"
        />
      </form>

      <div class="zen_window_btns">
        <button type="button" title="Réduire" @click="emit('minimize')">⌄</button>
        <button type="button" title="Agrandir" @click="emit('maximize')">◇</button>
        <button type="button" title="Fermer" @click="emit('close')">⤫</button>
      </div>
    </div>

    <div class="zen_body">
      <aside class="zen_sidebar" :class="{ est_reduite: sidebar_reduite }">
        <div class="zen_tabs_list">
          <div
            v-for="onglet in onglets"
            :key="onglet.id"
            class="zen_tab_item"
            :class="{ actif: onglet.id === id_onglet_actif }"
            @click="SelectionnerOnglet(onglet)"
          >
            <span class="zen_tab_icon">{{ onglet.icone }}</span>
            <span v-if="!sidebar_reduite" class="zen_tab_titre">{{ onglet.titre }}</span>
            <button
              v-if="!sidebar_reduite && onglets.length > 1"
              type="button"
              class="zen_tab_close"
              title="Fermer l'onglet"
              @click.stop="FermerOnglet(onglet.id)"
            >
              ×
            </button>
          </div>
        </div>

        <button
          type="button"
          class="zen_new_tab_btn"
          title="Nouvel onglet (VoxTek)"
          @click="CreerNouvelOnglet"
        >
          <span>+</span>
          <span v-if="!sidebar_reduite">Nouvel onglet</span>
        </button>
      </aside>

      <main class="zen_viewport">
          <iframe
            ref="iframe_ref"
            :src="url_iframe_active"
            class="zen_iframe"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
            title="Contenu de l'onglet Zen"
          />
      </main>
    </div>
  </div>
</template>

<style scoped>
.zen_app {
  --zen-bg: #111113;
  --zen-surface: #1b1b1f;
  --zen-surface-hover: #26262c;
  --zen-surface-active: #2e2e36;
  --zen-border: #2a2a30;
  --zen-text: #ececef;
  --zen-muted: #9a9aa6;
  --zen-accent: #38e8ff;

  height: 100%;
  width: 100%;
  background-color: var(--zen-bg);
  color: var(--zen-text);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-family: system-ui, -apple-system, sans-serif;
}

.zen_sidebar_controls {
  width: 100%;
  height: 40px;
  padding: 0 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  background-color: var(--zen-bg);
  border-bottom: 1px solid var(--zen-border);
  box-sizing: border-box;
  flex-shrink: 0;
  user-select: none;
}

.zen_nav_btns,
.zen_window_btns {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.zen_icon_btn,
.zen_nav_btns button,
.zen_window_btns button {
  background: transparent;
  color: var(--zen-text);
  border: 0;
  border-radius: 6px;
  width: 28px;
  height: 28px;
  cursor: pointer;
  display: grid;
  place-items: center;
  font-size: 13px;
}

.zen_icon_btn:hover,
.zen_nav_btns button:hover:not(:disabled),
.zen_window_btns button:hover {
  background-color: var(--zen-surface-hover);
}

.zen_nav_btns button:disabled {
  color: #52525c;
  cursor: default;
}

.zen_search_form {
  flex: 1;
  min-width: 0;
  display: flex;
}

.zen_search_input {
  width: 100%;
  height: 28px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid var(--zen-border);
  background-color: var(--zen-surface);
  color: var(--zen-text);
  font-size: 12.5px;
  outline: none;
}

.zen_search_input:focus {
  border-color: var(--zen-accent);
}

.zen_body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: row;
  overflow: hidden;
}

.zen_sidebar {
  width: 232px;
  height: 100%;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background-color: var(--zen-bg);
  border-right: 1px solid var(--zen-border);
  transition: width 0.16s ease;
  box-sizing: border-box;
  flex-shrink: 0;
}

.zen_sidebar.est_reduite {
  width: 56px;
}

.zen_tabs_list {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
  overflow-y: auto;
}

.zen_tab_item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 8px;
  cursor: pointer;
  color: var(--zen-muted);
  font-size: 13px;
}

.zen_tab_item:hover {
  background-color: var(--zen-surface-hover);
  color: var(--zen-text);
}

.zen_tab_item.actif {
  background-color: var(--zen-surface-active);
  color: var(--zen-text);
  font-weight: 500;
}

.zen_tab_titre {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zen_tab_close {
  background: transparent;
  border: 0;
  color: var(--zen-muted);
  cursor: pointer;
  font-size: 15px;
  line-height: 1;
  padding: 0 3px;
}

.zen_tab_close:hover {
  color: var(--zen-text);
}

.zen_new_tab_btn {
  background: transparent;
  border: 0;
  border-radius: 8px;
  padding: 7px 10px;
  color: var(--zen-muted);
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  font-size: 13px;
  text-align: left;
}

.zen_new_tab_btn:hover {
  background-color: var(--zen-surface-hover);
  color: var(--zen-text);
}

.zen_viewport {
  flex: 1;
  height: 100%;
  padding: 8px;
  min-width: 0;
  background-color: var(--zen-bg);
  box-sizing: border-box;
}

.zen_iframe {
  width: 100%;
  height: 100%;
  border: 1px solid var(--zen-border);
  border-radius: 12px;
  background-color: #18181b;
  display: block;
}
</style>
