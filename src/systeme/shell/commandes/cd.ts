import type { GestionnaireCommande } from '../executeur';

export const CommandeCd: GestionnaireCommande = ({
  arguments: args,
  etat_shell,
  vfs,
  id_app_source,
}) => {
  const cible_brute = args[0] ?? etat_shell.variables_env.HOME ?? '/home/desal';
  const chemin_cible = vfs.Resoudre(cible_brute, etat_shell.dossier_courant);

  const noeud = vfs.ObtenirNoeud(chemin_cible, true);
  if (!noeud) {
    return {
      sortie_standard: '',
      sortie_erreur: `cd: ${cible_brute}: Aucun fichier ou dossier de ce nom\n`,
      code_retour: 1,
    };
  }

  if (noeud.type !== 'dossier') {
    return {
      sortie_standard: '',
      sortie_erreur: `cd: ${cible_brute}: N'est pas un dossier\n`,
      code_retour: 1,
    };
  }

  return {
    sortie_standard: '',
    sortie_erreur: '',
    code_retour: 0,
    signaux: [
      {
        type: 'dossier_courant_modifie',
        chemin_courant: noeud.chemin,
        id_app_source,
      },
    ],
  };
};
