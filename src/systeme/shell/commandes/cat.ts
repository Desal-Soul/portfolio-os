import type { GestionnaireCommande } from '../executeur';

export const CommandeCat: GestionnaireCommande = async ({
  arguments: args,
  entree_standard,
  etat_shell,
  vfs,
  chargeur_fichiers,
}) => {
  if (args.length === 0) {
    return {
      sortie_standard: entree_standard,
      sortie_erreur: '',
      code_retour: 0,
    };
  }

  let sortie_standard = '';
  let sortie_erreur = '';
  let code_retour = 0;

  for (const cible of args) {
    const chemin_resolu = vfs.Resoudre(cible, etat_shell.dossier_courant);
    const noeud = vfs.ObtenirNoeud(chemin_resolu, true);

    if (!noeud) {
      sortie_erreur += `cat: ${cible}: Aucun fichier ou dossier de ce nom\n`;
      code_retour = 1;
      continue;
    }

    if (noeud.type === 'dossier') {
      sortie_erreur += `cat: ${cible}: Est un dossier\n`;
      code_retour = 1;
      continue;
    }

    if (noeud.type !== 'fichier') {
      sortie_erreur += `cat: ${cible}: Type non pris en charge\n`;
      code_retour = 1;
      continue;
    }

    const resultat = await chargeur_fichiers.LireContenuFichier(noeud);
    if (!resultat.ok) {
      sortie_erreur += `${resultat.erreur ?? `cat: ${cible}: Erreur de lecture`}\n`;
      code_retour = 1;
      continue;
    }

    if (resultat.contenu_texte !== undefined) {
      sortie_standard += resultat.contenu_texte;
    } else if (resultat.contenu_binaire !== undefined) {
      sortie_erreur += `cat: ${cible}: Fichier binaire (${resultat.contenu_binaire.byteLength} octets)\n`;
      code_retour = 1;
    }
  }

  return { sortie_standard, sortie_erreur, code_retour };
};
