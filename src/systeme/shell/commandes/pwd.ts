import type { GestionnaireCommande } from '../executeur';

export const CommandePwd: GestionnaireCommande = ({ etat_shell }) => {
  return {
    sortie_standard: `${etat_shell.dossier_courant}\n`,
    sortie_erreur: '',
    code_retour: 0,
  };
};
