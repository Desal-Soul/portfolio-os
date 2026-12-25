import type { GestionnaireCommande } from '../executeur';
import { AnalyserArguments } from './options';

export const CommandeMv: GestionnaireCommande = ({
  arguments: args,
  etat_shell,
  vfs,
  id_app_source,
}) => {
  const { positionnels } = AnalyserArguments(args);

  if (positionnels.length < 2) {
    return {
      sortie_standard: '',
      sortie_erreur: 'mv: opérande de fichier manquant\n',
      code_retour: 1,
    };
  }

  const destination_brute = positionnels.at(-1)!;
  const sources_brutes = positionnels.slice(0, -1);
  const chemin_destination = vfs.Resoudre(destination_brute, etat_shell.dossier_courant);

  if (sources_brutes.length > 1 && !vfs.EstDossier(chemin_destination, true)) {
    return {
      sortie_standard: '',
      sortie_erreur: `mv: la cible '${destination_brute}' n'est pas un dossier\n`,
      code_retour: 1,
    };
  }

  let sortie_erreur = '';
  let code_retour = 0;
  const chemins_modifies: string[] = [];

  for (const source_brute of sources_brutes) {
    const chemin_source = vfs.Resoudre(source_brute, etat_shell.dossier_courant);
    const resultat = vfs.DeplacerNoeud(chemin_source, chemin_destination);
    if (!resultat.ok) {
      sortie_erreur += `mv: ${resultat.erreur ?? 'Erreur'}\n`;
      code_retour = 1;
    } else if (resultat.donnees?.length) {
      chemins_modifies.push(...resultat.donnees);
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
