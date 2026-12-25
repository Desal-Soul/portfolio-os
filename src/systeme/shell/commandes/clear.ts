import type { GestionnaireCommande } from '../executeur';

export const CommandeClear: GestionnaireCommande = () => {
  return {
    sortie_standard: '',
    sortie_erreur: '',
    code_retour: 0,
    signaux: [{ type: 'effacer_terminal' }],
  };
};
