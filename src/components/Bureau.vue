<script setup lang="ts">
import { computed, ref } from 'vue';
import { shell_store } from '../stores/shell';
import { bureau_store } from '../stores/bureau';
import type { NoeudVfs } from '../systeme/vfs/types';

const shell = shell_store();
const bureau = bureau_store();

const chemin_selectionne = ref<string | null>(null);

const elements_bureau = computed<NoeudVfs[]>(() => {
  // Dépendance réactive pour rafraîchir après mkdir / touch / rm / mv...
  void shell.version_arborescence;
  if (!bureau.configuration.afficher_icones) return [];

  const resultat = shell.vfs.ListerDossier(bureau.configuration.chemin_dossier);
  if (!resultat.ok || !resultat.donnees) return [];

  return resultat.donnees.filter(
    (noeud) => bureau.configuration.afficher_fichiers_caches || !noeud.nom.startsWith('.')
  );
});

const style_fond = computed(() => {
  const styles: Record<string, string> = {
    backgroundColor: bureau.configuration.couleur_fond,
  };

  if (bureau.configuration.fond_ecran_url) {
    styles.backgroundImage = `url("${bureau.configuration.fond_ecran_url}")`;
    styles.backgroundSize = 'cover';
    styles.backgroundPosition = 'center';
  }

  return styles;
});

function SelectionnerElement(chemin: string): void {
  chemin_selectionne.value = chemin;
}

function Deselectionner(): void {
  chemin_selectionne.value = null;
}

async function OuvrirElement(element: NoeudVfs): Promise<void> {
  if (element.type === 'dossier') {
    await shell.Executer(`cd "${element.chemin}" && open dolphin`, {
      id_app_source: 'bureau',
    });
    return;
  }

  await shell.Executer(`open "${element.chemin}"`, {
    id_app_source: 'bureau',
  });
}
</script>

<template>
  <section
    class="bureau_fond"
    :style="style_fond"
    @click="Deselectionner"
  >
    <div
      v-if="bureau.configuration.afficher_icones"
      class="grille_bureau"
      :class="[
        `taille_${bureau.configuration.taille_icones}`,
        `alignement_${bureau.configuration.alignement}`,
      ]"
    >
      <button
        v-for="element in elements_bureau"
        :key="element.chemin"
        type="button"
        class="icone_bureau"
        :class="{ est_selectionne: chemin_selectionne === element.chemin }"
        @click.stop="SelectionnerElement(element.chemin)"
        @dblclick.stop="OuvrirElement(element)"
      >
        <span class="visuel_icone">
          {{ element.type === 'dossier' ? '📁' : element.type === 'lien_symbolique' ? '🔗' : '📄' }}
        </span>
        <span class="nom_icone">{{ element.nom }}</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.bureau_fond {
  position: fixed;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  user-select: none;
}

.grille_bureau {
  width: 100%;
  height: 100%;
  padding: 16px;
  padding-bottom: 64px; /* Laisse la place à la barre des tâches */
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 12px;
}

.grille_bureau.alignement_haut_droite {
  align-content: flex-end;
}

.icone_bureau {
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;
  color: #f0f4f8;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 6px;
  padding: 8px 6px;
  cursor: default;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.85);
}

.icone_bureau:hover {
  background-color: rgba(255, 255, 255, 0.1);
  border-color: rgba(255, 255, 255, 0.2);
}

.icone_bureau.est_selectionne {
  background-color: rgba(77, 163, 255, 0.28);
  border-color: rgba(77, 163, 255, 0.75);
}

/* Tailles personnalisables */
.taille_petite .icone_bureau {
  width: 78px;
}
.taille_petite .visuel_icone {
  font-size: 32px;
}
.taille_petite .nom_icone {
  font-size: 12px;
}

.taille_moyenne .icone_bureau {
  width: 96px;
}
.taille_moyenne .visuel_icone {
  font-size: 42px;
}
.taille_moyenne .nom_icone {
  font-size: 13px;
}

.taille_grande .icone_bureau {
  width: 118px;
}
.taille_grande .visuel_icone {
  font-size: 54px;
}
.taille_grande .nom_icone {
  font-size: 14px;
}

.nom_icone {
  text-align: center;
  word-break: break-word;
  line-height: 1.25;
}
</style>
