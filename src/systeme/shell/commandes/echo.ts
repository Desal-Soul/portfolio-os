import type { GestionnaireCommande } from '../executeur';
import { AnalyserArguments } from './options';

export const CommandeEcho: GestionnaireCommande = ({ arguments: args }) => {
  const { drapeaux, positionnels } = AnalyserArguments(args);
  const sans_retour_ligne = drapeaux.has('n');
  const texte = positionnels.join(' ');

  return {
    sortie_standard: sans_retour_ligne ? texte : `${texte}\n`,
    sortie_erreur: '',
    code_retour: 0,
  };
};
