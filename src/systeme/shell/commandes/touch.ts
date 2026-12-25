import type { GestionnaireCommande } from '../executeur';

export const CommandeTouch: GestionnaireCommande = ({
  arguments: args,
  etat_shell,
  vfs,
  id_app_source,
}) => {
  if (args.length === 0) {
    return {
      sortie_standard: '',
      sortie_erreur: 'touch: opérande de fichier manquant\n',
      code_retour: 1,
    };
  }

  let sortie_erreur = '';
  let code_retour = 0;
  const chemins_modifies: string[] = [];

  for (const cible of args) {
    const chemin_resolu = vfs.Resoudre(cible, etat_shell.dossier_courant);
    const existant = vfs.ObtenirNoeudBrut(chemin_resolu);

    if (existant) {
      existant.date_modification = Date.now();
      chemins_modifies.push(chemin_resolu);
      continue;
    }

    const resultat = vfs.EcrireFichier(chemin_resolu, '', true);
    if (!resultat.ok) {
      sortie_erreur += `touch: ${resultat.erreur ?? 'Erreur'}\n`;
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
