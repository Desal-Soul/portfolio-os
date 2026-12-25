import type { GestionnaireCommande } from '../executeur';


export const CommandeOpen: GestionnaireCommande = ({
  arguments: args,
  etat_shell,
  vfs,
}) => {
  const cible = args[0];
  if (!cible) {
    return {
      sortie_standard: '',
      sortie_erreur: 'open: opérande manquant\n',
      code_retour: 1,
    };
  }

  const chemin_resolu = vfs.Resoudre(cible, etat_shell.dossier_courant);
  const noeud = vfs.ObtenirNoeud(chemin_resolu, true);

  if (noeud?.metadonnees?.id_app) {
    return {
      sortie_standard: '',
      sortie_erreur: '',
      code_retour: 0,
      signaux: [
        {
          type: 'ouvrir_app',
          id_app: noeud.metadonnees.id_app,
          arguments: [chemin_resolu],
        },
      ],
    };
  }

  return {
    sortie_standard: '',
    sortie_erreur: '',
    code_retour: 0,
    signaux: [
      {
        type: 'ouvrir_app',
        id_app: cible,
        arguments: args.slice(1),
      },
    ],
  };
};
