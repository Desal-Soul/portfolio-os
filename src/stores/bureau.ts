import { defineStore } from 'pinia';
import { ref } from 'vue';

export type ModeDispositionBureau = 'grille' | 'libre';
export type TailleIconesBureau = 'petite' | 'moyenne' | 'grande';
export type AlignementBureau = 'haut_gauche' | 'haut_droite';

export interface ConfigBureau {
  chemin_dossier: string; // Par défaut '/home/desal/Bureau'
  afficher_icones: boolean;
  afficher_fichiers_caches: boolean;
  fond_ecran_url: string | null;
  couleur_fond: string;
  mode_disposition: ModeDispositionBureau;
  taille_icones: TailleIconesBureau;
  alignement: AlignementBureau;
  ordre_barre_taches: string[];
}

export const bureau_store = defineStore('bureau', () => {
  const configuration = ref<ConfigBureau>({
    chemin_dossier: '/home/desal/Bureau',
    afficher_icones: true,
    afficher_fichiers_caches: false,
    fond_ecran_url: `${import.meta.env.BASE_URL}assets/imgs/wallpapers/wallpaper.png`,
    couleur_fond: '#181a1f',
    mode_disposition: 'grille',
    taille_icones: 'moyenne',
    alignement: 'haut_gauche',
    ordre_barre_taches: ['konsole', 'dolphin', 'zen'],
  });

  function MettreAJourConfiguration(partiel: Partial<ConfigBureau>): void {
    configuration.value = {
      ...configuration.value,
      ...partiel,
    };
  }

  function ReinitialiserConfiguration(): void {
    configuration.value = {
      chemin_dossier: '/home/desal/Bureau',
      afficher_icones: true,
      afficher_fichiers_caches: false,
      fond_ecran_url: `${import.meta.env.BASE_URL}assets/imgs/wallpapers/wallpaper.png`,
      couleur_fond: '#181a1f',
      mode_disposition: 'grille',
      taille_icones: 'moyenne',
      alignement: 'haut_gauche',
      ordre_barre_taches: ['konsole', 'dolphin', 'zen'],
    };
  }

  return {
    configuration,
    MettreAJourConfiguration,
    ReinitialiserConfiguration,
  };
});
