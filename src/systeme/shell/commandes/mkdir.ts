import type { GestionnaireCommande } from '../executeur';
import { AnalyserArguments } from './options';

export const CommandeMkdir: GestionnaireCommande = ({
  arguments: args,
  etat_shell,
  vfs,
  id_app_source,
}) => {
  const { drapeaux, positionnels } = AnalyserArguments(args);
  const creer_parents = drapeaux.has('p');

  if (positionnels.length === 0) {
    return {
      sortie_standard: '',
      sortie_erreur: 'mkdir: opérande manquant\n',
      code_retour: 1,
    };
  }

  let sortie_erreur = '';
  let code_retour = 0;
  const chemins_modifies: string[] = [];

  for (const cible of positionnels) {
    const chemin_resolu = vfs.Resoudre(cible, etat_shell.dossier_courant);
    const resultat = vfs.CreerDossier(chemin_resolu, creer_parents);
    if (!resultat.ok) {
      sortie_erreur += `mkdir: ${resultat.erreur ?? 'Erreur'}\n`;
      code_retour = 1;
    } else {
      chemins_modifies.push(chemin_resolu);
    }
  }

  return {
    sortie_standard: '',
    sortie_erreur,
    code_retour,
    signaux:
      chemins_modifies.length > 0
        ? [{ type: 'arborescence_modifiee', chemins: chemins_modifies, id_app_source }]
        : [],
  };
};
