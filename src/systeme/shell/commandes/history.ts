import type { GestionnaireCommande } from '../executeur';

export const CommandeHistory: GestionnaireCommande = ({ historique }) => {
  const entrees = historique.ObtenirEntrees();
  const lignes = entrees.map(
    (commande, index) => `${String(index + 1).padStart(4, ' ')}  ${commande}`
  );

  return {
    sortie_standard: lignes.length > 0 ? `${lignes.join('\n')}\n` : '',
    sortie_erreur: '',
    code_retour: 0,
  };
};
