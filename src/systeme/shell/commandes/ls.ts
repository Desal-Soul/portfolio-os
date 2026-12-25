import type { NoeudVfs } from '../../vfs/types';
import type { GestionnaireCommande } from '../executeur';
import { AnalyserArguments } from './options';

function FormaterPrefixeType(noeud: NoeudVfs): string {
  if (noeud.type === 'dossier') return 'd';
  if (noeud.type === 'lien_symbolique') return 'l';
  return '-';
}

function FormaterDateCourte(horodatage: number): string {
  const date = new Date(horodatage);
  const mois = date.toLocaleString('fr-FR', { month: 'short' });
  const jour = String(date.getDate()).padStart(2, ' ');
  const heures = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${mois} ${jour} ${heures}:${minutes}`;
}

export const CommandeLs: GestionnaireCommande = ({
  arguments: args,
  etat_shell,
  vfs,
}) => {
  const { drapeaux, positionnels } = AnalyserArguments(args);
  const afficher_caches = drapeaux.has('a');
  const mode_detaille = drapeaux.has('l');

  const cibles = positionnels.length > 0 ? positionnels : ['.'];
  let sortie_standard = '';
  let sortie_erreur = '';
  let code_retour = 0;

  for (let index = 0; index < cibles.length; index++) {
    const cible = cibles[index];
    const chemin_resolu = vfs.Resoudre(cible, etat_shell.dossier_courant);
    const noeud = vfs.ObtenirNoeud(chemin_resolu, true);

    if (!noeud) {
      sortie_erreur += `ls: impossible d'accéder à '${cible}': Aucun fichier ou dossier de ce nom\n`;
      code_retour = 1;
      continue;
    }

    const afficher_entete = cibles.length > 1 && noeud.type === 'dossier';
    if (afficher_entete) {
      sortie_standard += `${cible}:\n`;
    }

    if (noeud.type !== 'dossier') {
      sortie_standard += mode_detaille
        ? `${FormaterPrefixeType(noeud)}${noeud.permissions.mode} ${noeud.permissions.proprietaire} ${String(noeud.taille).padStart(6, ' ')} ${FormaterDateCourte(noeud.date_modification)} ${noeud.nom}\n`
        : `${noeud.nom}\n`;
      continue;
    }

    const res_liste = vfs.ListerDossier(noeud.chemin);
    if (!res_liste.ok || !res_liste.donnees) {
      sortie_erreur += `ls: ${res_liste.erreur ?? 'Erreur de lecture'}\n`;
      code_retour = 1;
      continue;
    }

    const elements = res_liste.donnees.filter(
      (element) => afficher_caches || !element.nom.startsWith('.')
    );

    if (mode_detaille) {
      sortie_standard += `total ${elements.length}\n`;
      for (const element of elements) {
        const suffixe_lien =
          element.type === 'lien_symbolique' ? ` -> ${element.cible}` : '';
        sortie_standard += `${FormaterPrefixeType(element)}${element.permissions.mode} ${element.permissions.proprietaire} ${String(element.taille).padStart(6, ' ')} ${FormaterDateCourte(element.date_modification)} ${element.nom}${suffixe_lien}\n`;
      }
    } else if (elements.length > 0) {
      sortie_standard += `${elements.map((e) => e.nom).join('  ')}\n`;
    }

    if (index < cibles.length - 1) {
      sortie_standard += '\n';
    }
  }

  return { sortie_standard, sortie_erreur, code_retour };
};
