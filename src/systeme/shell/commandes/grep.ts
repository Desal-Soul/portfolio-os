import type { GestionnaireCommande } from '../executeur';
import { AnalyserArguments } from './options';

export const CommandeGrep: GestionnaireCommande = async ({
  arguments: args,
  entree_standard,
  etat_shell,
  vfs,
  chargeur_fichiers,
}) => {
  const { drapeaux, positionnels } = AnalyserArguments(args);
  const insensible_casse = drapeaux.has('i');
  const afficher_numeros = drapeaux.has('n');

  if (positionnels.length === 0) {
    return {
      sortie_standard: '',
      sortie_erreur: 'grep: motif manquant\n',
      code_retour: 2,
    };
  }

  const motif = positionnels[0];
  const fichiers = positionnels.slice(1);
  const drapeaux_regex = insensible_casse ? 'i' : '';
  let expression: RegExp;

  try {
    expression = new RegExp(motif, drapeaux_regex);
  } catch {
    const motif_echappe = motif.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    expression = new RegExp(motif_echappe, drapeaux_regex);
  }

  let sortie_standard = '';
  let sortie_erreur = '';
  let code_retour = 1;

  const FiltrerTexte = (texte: string, prefixe_fichier?: string) => {
    const lignes = texte.split(/\r?\n/);
    if (lignes.at(-1) === '') lignes.pop();

    lignes.forEach((ligne, index_ligne) => {
      if (expression.test(ligne)) {
        code_retour = 0;
        const parties: string[] = [];
        if (prefixe_fichier) parties.push(prefixe_fichier);
        if (afficher_numeros) parties.push(String(index_ligne + 1));
        parties.push(ligne);
        sortie_standard += `${parties.join(':')}\n`;
      }
    });
  };

  if (fichiers.length === 0) {
    FiltrerTexte(entree_standard);
    return { sortie_standard, sortie_erreur, code_retour };
  }

  const afficher_nom_fichier = fichiers.length > 1;
  for (const cible of fichiers) {
    const chemin_resolu = vfs.Resoudre(cible, etat_shell.dossier_courant);
    const noeud = vfs.ObtenirNoeud(chemin_resolu, true);

    if (!noeud) {
      sortie_erreur += `grep: ${cible}: Aucun fichier ou dossier de ce nom\n`;
      code_retour = 2;
      continue;
    }
    if (noeud.type === 'dossier') {
      sortie_erreur += `grep: ${cible}: Est un dossier\n`;
      code_retour = 2;
      continue;
    }
    if (noeud.type !== 'fichier') continue;

    const resultat = await chargeur_fichiers.LireContenuFichier(noeud);
    if (!resultat.ok || resultat.contenu_texte === undefined) {
      sortie_erreur += `${resultat.erreur ?? `grep: ${cible}: Impossible de lire le fichier`}\n`;
      code_retour = 2;
      continue;
    }

    FiltrerTexte(resultat.contenu_texte, afficher_nom_fichier ? cible : undefined);
  }

  return { sortie_standard, sortie_erreur, code_retour };
};
