<script setup lang="ts">
import { CalculerCompletion } from '../../systeme/shell/completion';
import { applications } from '../../applications/chargement';
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { shell_store } from '../../stores/shell';

interface LigneJournalTerminal {
  id: number;
  type: 'commande' | 'sortie' | 'erreur' | 'liste_ls';
  texte: string;
  chemin_invite?: string;
  duree_ms?: number;
  elements_ls?: { nom: string; est_dossier: boolean }[];
}

const emit = defineEmits<{ minimize: []; maximize: []; close: [] }>();
const shell = shell_store();

const saisie_commande = ref('');
const en_cours_execution = ref(false);
const derniere_duree_ms = ref<number>(7);
const niveau_batterie = ref<number>(14);

const journal = ref<LigneJournalTerminal[]>([
  {
    id: 1,
    type: 'sortie',
    texte: 'Konsole prête. Commandes : ls, cd, cat, mkdir, touch, rm, cp, mv, grep, history, clear.',
  },
]);

const champ_saisie = ref<HTMLInputElement | null>(null);
const zone_sortie = ref<HTMLElement | null>(null);
let prochain_id_ligne = 2;

const chemin_affiche = computed(() => {
  const maison = shell.executeur.etat.variables_env.HOME ?? '/home/desal';
  const courant = shell.dossier_courant;
  if (courant === maison) return '~';
  if (courant.startsWith(`${maison}/`)) {
    return `~${courant.slice(maison.length)}`;
  }
  return courant;
});

function ExtraireElementsLs(texte_sortie: string, chemin_base: string): { nom: string; est_dossier: boolean }[] | null {
  const lignes = texte_sortie.trimEnd().split('\n').filter(Boolean);
  if (lignes.length !== 1) return null;

  const ligne = lignes[0];
  // Format simple produit par `ls` (sans -l) : éléments séparés par deux espaces
  if (ligne.startsWith('total ')) return null;

  const noms = ligne.split('  ').map((n) => n.trim()).filter(Boolean);
  if (noms.length === 0) return null;

  return noms.map((nom) => {
    const chemin_complet = chemin_base === '/' ? `/${nom}` : `${chemin_base}/${nom}`;
    const noeud = shell.vfs.ObtenirNoeud(chemin_complet, true);
    return {
      nom,
      est_dossier: noeud?.type === 'dossier',
    };
  });
}

function AjouterLigne(ligne: Omit<LigneJournalTerminal, 'id'>): void {
  journal.value.push({
    id: prochain_id_ligne++,
    ...ligne,
  });
}

async function DefilerEnBas(): Promise<void> {
  await nextTick();
  if (zone_sortie.value) {
    zone_sortie.value.scrollTop = zone_sortie.value.scrollHeight;
  }
}

watch(
  () => shell.derniers_signaux.at(-1),
  async (signal) => {
    if (!signal) return;
    if (signal.type === 'effacer_terminal') {
      journal.value = [];
      await DefilerEnBas();
    }
  }
);

function DonnerFocus(): void {
  champ_saisie.value?.focus();
}

async function SoumettreCommande(): Promise<void> {
  if (en_cours_execution.value) return;

  const ligne_brute = saisie_commande.value;
  const chemin_au_moment = chemin_affiche.value;
  const dossier_au_moment = shell.dossier_courant;

  saisie_commande.value = '';
  en_cours_execution.value = true;

  AjouterLigne({
    type: 'commande',
    texte: ligne_brute,
    chemin_invite: chemin_au_moment,
  });

  const debut_ms = performance.now();

  try {
    const resultat = await shell.Executer(ligne_brute, { id_app_source: 'konsole' });
    const duree = Math.max(1, Math.round(performance.now() - debut_ms));
    derniere_duree_ms.value = duree;

    // Attache la durée à la ligne de commande venant d'être exécutée
    const ligne_cmd = [...journal.value].reverse().find((l) => l.type === 'commande');
    if (ligne_cmd) {
      ligne_cmd.duree_ms = duree;
    }

    if (resultat.sortie_standard) {
      const texte_propre = resultat.sortie_standard.replace(/\n$/, '');
      const elements_ls = ExtraireElementsLs(texte_propre, dossier_au_moment);

      if (elements_ls) {
        AjouterLigne({
          type: 'liste_ls',
          texte: texte_propre,
          elements_ls,
        });
      } else {
        AjouterLigne({
          type: 'sortie',
          texte: texte_propre,
        });
      }
    }

    if (resultat.sortie_erreur) {
      AjouterLigne({
        type: 'erreur',
        texte: resultat.sortie_erreur.replace(/\n$/, ''),
      });
    }
  } finally {
    en_cours_execution.value = false;
    await DefilerEnBas();
    DonnerFocus();
  }
}

function GererTouche(evenement: KeyboardEvent): void {
  if (evenement.key === 'ArrowUp') {
    evenement.preventDefault();
    const commande_precedente = shell.historique.Precedente(saisie_commande.value);
    if (commande_precedente !== null) {
      saisie_commande.value = commande_precedente;
    }
  } else if (evenement.key === 'ArrowDown') {
    evenement.preventDefault();
    const commande_suivante = shell.historique.Suivante();
    if (commande_suivante !== null) {
      saisie_commande.value = commande_suivante;
    }
  } else if (evenement.key === 'l' && evenement.ctrlKey) {
    evenement.preventDefault();
    journal.value = [];
    shell.historique.ReinitialiserNavigation();
  } if (evenement.key === 'Tab') {
    evenement.preventDefault();
    if (en_cours_execution.value) return;

    const position_curseur =
      champ_saisie.value?.selectionStart ?? saisie_commande.value.length;
    const avant_curseur = saisie_commande.value.slice(0, position_curseur);
    const apres_curseur = saisie_commande.value.slice(position_curseur);

    const resultat = CalculerCompletion({
      ligne_avant_curseur: avant_curseur,
      dossier_courant: shell.dossier_courant,
      variables_env: shell.executeur.etat.variables_env,
      vfs: shell.vfs,
      commandes_disponibles: shell.executeur.ListerCommandes(),
      applications_disponibles: applications.map((a) => a.id),
    });

    saisie_commande.value = `${resultat.ligne_completee}${apres_curseur}`;

    if (resultat.suggestions.length > 1) {
      AjouterLigne({
        type: 'liste_ls',
        texte: resultat.suggestions.map((s) => s.libelle).join('  '),
        elements_ls: resultat.suggestions.map((s) => ({
          nom: s.libelle,
          est_dossier: s.est_dossier,
        })),
      });
      void DefilerEnBas();
    }
  }
}

onMounted(async () => {
  DonnerFocus();
  try {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{ level: number }>;
    };
    if (nav.getBattery) {
      const batterie = await nav.getBattery();
      niveau_batterie.value = Math.round(batterie.level * 100);
    }
  } catch {
    // Garde la valeur par défaut en cas d'indisponibilité navigateur
  }
});
</script>

<template>
  <div class="konsole_app" @click="DonnerFocus">
    <header class="barre_titre">
      <div class="titre_gauche">
        <span class="icone_appli">⌘</span>
        <span class="titre_fenetre">Konsole — {{ shell.dossier_courant }}</span>
      </div>
      <div class="boutons_fenetre">
        <button type="button" title="Réduire" @click.stop="emit('minimize')">⌄</button>
        <button type="button" title="Agrandir" @click.stop="emit('maximize')">◇</button>
        <button type="button" title="Fermer" @click.stop="emit('close')">⤫</button>
      </div>
    </header>

    <main ref="zone_sortie" class="zone_sortie">
      <div v-for="ligne in journal" :key="ligne.id" class="bloc_entree">
        <template v-if="ligne.type === 'commande'">
          <div class="barre_powerline">
            <div class="powerline_gauche">
              <span class="bloc_icone">⌘</span>
              <span class="bloc_chemin">
                <span class="symbole_maison">{{ ligne.chemin_invite === '~' ? '⌂' : '⌂' }}</span>
                <span class="texte_chemin">{{ ligne.chemin_invite === '~' ? '' : ligne.chemin_invite }}</span>
              </span>
              <span class="separateur_chevron">▸</span>
              <span class="ligne_pointillee"></span>
            </div>
            <div class="powerline_droite">
              <span class="separateur_retour">◂</span>
              <span class="pill_stat">◷ {{ ligne.duree_ms ?? derniere_duree_ms }}ms</span>
              <span class="pill_stat">▮ {{ niveau_batterie }}%</span>
            </div>
          </div>
          <div class="ligne_commande">
            <span class="invite_fleche">··▸</span>
            <span class="texte_commande">{{ ligne.texte }}</span>
          </div>
        </template>

        <div v-else-if="ligne.type === 'liste_ls'" class="grille_ls">
          <span
            v-for="item in ligne.elements_ls"
            :key="item.nom"
            class="element_ls"
            :class="{ est_dossier: item.est_dossier }"
          >
            {{ item.nom }}
          </span>
        </div>

        <pre
          v-else
          class="texte_sortie"
          :class="{ est_erreur: ligne.type === 'erreur' }"
        >{{ ligne.texte }}</pre>
      </div>

      <!-- Prompt actif en bas -->
      <div class="bloc_prompt_actif">
        <div class="barre_powerline">
          <div class="powerline_gauche">
            <span class="bloc_icone">⌘</span>
            <span class="bloc_chemin">
              <span class="symbole_maison">⌂</span>
              <span class="texte_chemin">{{ chemin_affiche === '~' ? '' : chemin_affiche }}</span>
            </span>
            <span class="separateur_chevron">▸</span>
            <span class="ligne_pointillee"></span>
          </div>
          <div class="powerline_droite">
            <span class="separateur_retour">◂</span>
            <span class="pill_stat">◷ {{ derniere_duree_ms }}ms</span>
            <span class="pill_stat">▮ {{ niveau_batterie }}%</span>
          </div>
        </div>

        <form class="ligne_saisie" @submit.prevent="SoumettreCommande">
          <label class="invite_fleche" for="saisie_konsole">··▸</label>
          <input
            id="saisie_konsole"
            ref="champ_saisie"
            v-model="saisie_commande"
            type="text"
            class="champ_saisie"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            :disabled="en_cours_execution"
            @keydown="GererTouche"
          />
        </form>
      </div>
    </main>
  </div>
</template>

<style scoped>
.konsole_app {
  --fond_principal: #1d1f21;
  --fond_barre: #282c34;
  --bordure: #343841;
  --texte_principal: #d8dee9;
  --texte_attenué: #7a828e;
  --accent_dossier: #4da3ff;
  --accent_erreur: #ff6b6b;
  --bloc_powerline: #b9c4e6;
  --texte_powerline: #1a1d24;
  --bloc_icone: #252932;

  height: 100%;
  width: 100%;
  background-color: var(--fond_principal);
  color: var(--texte_principal);
  border: 1px solid var(--bordure);
  display: flex;
  flex-direction: column;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 13.5px;
}

.barre_titre {
  height: 30px;
  padding: 0 10px;
  background-color: var(--fond_barre);
  border-bottom: 1px solid var(--bordure);
  display: flex;
  align-items: center;
  justify-content: space-between;
  user-select: none;
}

.titre_gauche {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.icone_appli {
  color: var(--accent_dossier);
  font-weight: bold;
}

.titre_fenetre {
  font-size: 12px;
  color: #b8c0cc;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.boutons_fenetre {
  display: flex;
  gap: 4px;
}

.boutons_fenetre button {
  background: transparent;
  color: #c5cdd8;
  border: 0;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 4px;
}

.boutons_fenetre button:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

.zone_sortie {
  flex: 1;
  padding: 10px 12px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  cursor: text;
}

.bloc_entree,
.bloc_prompt_actif {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

/* Barre Powerline */
.barre_powerline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 22px;
  font-size: 12px;
  user-select: none;
}

.powerline_gauche {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
}

.bloc_icone {
  background-color: var(--bloc_icone);
  color: var(--accent_dossier);
  padding: 1px 7px;
  border-top-left-radius: 3px;
  border-bottom-left-radius: 3px;
  font-weight: bold;
}

.bloc_chemin {
  background-color: var(--bloc_powerline);
  color: var(--texte_powerline);
  padding: 1px 8px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.separateur_chevron {
  color: var(--bloc_powerline);
  margin-left: 2px;
  font-size: 13px;
}

.ligne_pointillee {
  flex: 1;
  height: 1px;
  border-bottom: 1px dotted #58606c;
  margin: 0 8px;
}

.powerline_droite {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.separateur_retour {
  color: #3a3f4b;
  font-size: 13px;
}

.pill_stat {
  background-color: #2b2f38;
  color: #c8d0dc;
  border: 1px solid #3c424f;
  padding: 1px 7px;
  border-radius: 3px;
  font-size: 11px;
}

/* Saisie et commande exécutée */
.ligne_commande,
.ligne_saisie {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-left: 2px;
}

.invite_fleche {
  color: #8b949e;
  font-weight: 700;
  white-space: nowrap;
  user-select: none;
}

.texte_commande {
  color: #f0f6fc;
}

.champ_saisie {
  flex: 1;
  background: transparent;
  border: 0;
  outline: none;
  color: #f0f6fc;
  font-family: inherit;
  font-size: inherit;
  min-width: 0;
}

/* Sorties et coloration ls */
.grille_ls {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  padding-left: 4px;
}

.element_ls {
  color: #cfd6e0;
}

.element_ls.est_dossier {
  color: var(--accent_dossier);
  font-weight: 600;
}

.texte_sortie {
  margin: 0;
  padding-left: 4px;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: inherit;
  color: var(--texte_principal);
}

.texte_sortie.est_erreur {
  color: var(--accent_erreur);
}
</style>
