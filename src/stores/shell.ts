import { defineStore } from 'pinia';
import { ref, shallowRef } from 'vue';
import { SystemeFichiersVirtuel } from '../systeme/vfs/vfs';
import { ChargeurFichiers } from '../systeme/vfs/chargeur_fichiers';
import { HistoriqueShell } from '../systeme/shell/historique';
import { ExecuteurShell } from '../systeme/shell/executeur';
import { CreerCommandesBase } from '../systeme/shell/commandes/registre';
import type { SignalShell } from '../systeme/shell/types';
import { fenetres_store } from './fenetres';

export const shell_store = defineStore('shell', () => {
  const fenetres = fenetres_store();

  const vfs = shallowRef(
    new SystemeFichiersVirtuel({
      dossier_maison: '/home/desal',
      proprietaire_defaut: 'desal',
    })
  );

  const chargeur_fichiers = shallowRef(new ChargeurFichiers());
  const historique = shallowRef(new HistoriqueShell());

  const dossier_courant = ref('/home/desal');
  const version_arborescence = ref(0);
  const derniers_signaux = ref<SignalShell[]>([]);

  const executeur = shallowRef(
    new ExecuteurShell({
      vfs: vfs.value,
      chargeur_fichiers: chargeur_fichiers.value,
      historique: historique.value,
      etat_initial: {
        utilisateur: 'desal',
        nom_hote: 'portfolio',
        dossier_courant: '/home/desal',
      },
      sur_signal: (signal) => {
        derniers_signaux.value = [...derniers_signaux.value.slice(-19), signal];

        if (signal.type === 'dossier_courant_modifie') {
          dossier_courant.value = signal.chemin_courant;
        } else if (signal.type === 'arborescence_modifiee') {
          version_arborescence.value += 1;
        } else if (signal.type === 'ouvrir_app') {
          fenetres.ouvrir(signal.id_app);
        } else if (signal.type === 'fermer_app') {
          fenetres.fermer(signal.id_app);
        }
      },
    })
  );

  executeur.value.EnregistrerCommandes(CreerCommandesBase());

  async function Executer(
    ligne_commande: string,
    options?: { id_app_source?: string; ajouter_historique?: boolean }
  ) {
    return executeur.value.Executer(ligne_commande, options);
  }

  return {
    vfs,
    chargeur_fichiers,
    historique,
    executeur,
    dossier_courant,
    version_arborescence,
    derniers_signaux,
    Executer,
  };
});
