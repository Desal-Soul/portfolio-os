import type { GestionnaireCommande } from '../executeur';
import { AnalyserArguments } from './options';

export const CommandeRm: GestionnaireCommande = ({
  arguments: args,
  etat_shell,
  vfs,
  id_app_source,
}) => {
  const { drapeaux, positionnels } = AnalyserArguments(args);
  const recursif = drapeaux.has('r') || drapeaux.has('R');
  const forcer = drapeaux.has('f');

  if (positionnels.length === 0) {
    return {
      sortie_standard: '',
      sortie_erreur: forcer ? '' : 'rm: opérande manquant\n',
      code_retour: forcer ? 0 : 1,
    };
  }

  let sortie_erreur = '';
  let code_retour = 0;
  const chemins_supprimes: string[] = [];

  for (const cible of positionnels) {
    const chemin_resolu = vfs.Resoudre(cible, etat_shell.dossier_courant);
    const resultat = vfs.SupprimerNoeud(chemin_resolu, recursif, forcer);
    if (!resultat.ok) {
      sortie_erreur += `rm: ${resultat.erreur ?? 'Erreur'}\n`;
      code_retour = 1;
    } else if (resultat.donnees?.length) {
      chemins_supprimes.push(...resultat.donnees);
    }
  }

  return {
    sortie_standard: '',
    sortie_erreur,
    code_retour,
    signaux:
      chemins_supprimes.length > 0
        ? [{ type: 'arborescence_modifiee', chemins: chemins_supprimes, id_app_source }]
        : [],
  };
};
