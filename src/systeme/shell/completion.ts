import type { SystemeFichiersVirtuel } from '../vfs/vfs';
import { ExtraireDossierParent, ExtraireNomBase } from '../vfs/chemin';

export interface SuggestionCompletion {
  libelle: string;
  insertion: string;
  est_dossier: boolean;
  est_commande?: boolean;
}

export interface ResultatCompletion {
  ligne_completee: string;
  suggestions: SuggestionCompletion[];
  deplacement_curseur?: number;
}

export interface ContexteCompletion {
  ligne_avant_curseur: string;
  dossier_courant: string;
  variables_env: Record<string, string>;
  vfs: SystemeFichiersVirtuel;
  commandes_disponibles: string[];
  applications_disponibles?: string[];
}

function TrouverPrefixeCommun(chaines: string[]): string {
  if (chaines.length === 0) return '';
  let prefixe = chaines[0];

  for (let index = 1; index < chaines.length; index++) {
    const courant = chaines[index];
    while (!courant.startsWith(prefixe) && prefixe.length > 0) {
      prefixe = prefixe.slice(0, -1);
    }
    if (!prefixe) return '';
  }

  return prefixe;
}

function EchappeSiBesoin(texte: string): string {
  if (/[\s"'|><&;]/.test(texte)) {
    return `"${texte.replace(/"/g, '\\"')}"`;
  }
  return texte;
}

function CompleterCheminVfs(
  motif_chemin: string,
  dossier_courant: string,
  vfs: SystemeFichiersVirtuel,
  uniquement_dossiers = false
): SuggestionCompletion[] {
  const index_slash = motif_chemin.lastIndexOf('/');
  const prefixe_dossier = index_slash >= 0 ? motif_chemin.slice(0, index_slash + 1) : '';
  const filtre_nom = index_slash >= 0 ? motif_chemin.slice(index_slash + 1) : motif_chemin;

  const dossier_cible_brut = prefixe_dossier || '.';
  const chemin_dossier_resolu = vfs.Resoudre(dossier_cible_brut, dossier_courant);
  const liste = vfs.ListerDossier(chemin_dossier_resolu);

  if (!liste.ok || !liste.donnees) return [];

  const inclure_caches = filtre_nom.startsWith('.');

  return liste.donnees
    .filter((noeud) => {
      if (!inclure_caches && noeud.nom.startsWith('.')) return false;
      if (uniquement_dossiers && noeud.type !== 'dossier') return false;
      return noeud.nom.startsWith(filtre_nom);
    })
    .map((noeud) => {
      const est_dossier = noeud.type === 'dossier';
      const nom_affiche = est_dossier ? `${noeud.nom}/` : noeud.nom;
      const chemin_reconstruit = `${prefixe_dossier}${nom_affiche}`;
      const insertion = est_dossier
        ? EchappeSiBesoin(chemin_reconstruit)
        : `${EchappeSiBesoin(chemin_reconstruit)} `;

      return {
        libelle: nom_affiche,
        insertion,
        est_dossier,
      };
    });
}

export function CalculerCompletion(contexte: ContexteCompletion): ResultatCompletion {
  const {
    ligne_avant_curseur,
    dossier_courant,
    variables_env,
    vfs,
    commandes_disponibles,
    applications_disponibles = [],
  } = contexte;

  if (!ligne_avant_curseur.trim()) {
    const suggestions: SuggestionCompletion[] = commandes_disponibles.map((cmd) => ({
      libelle: cmd,
      insertion: `${cmd} `,
      est_dossier: false,
      est_commande: true,
    }));
    return {
      ligne_completee: ligne_avant_curseur,
      suggestions,
    };
  }

  // Détecte si l'on est en train de taper un séparateur de pipeline / chaîne
  const match_separateur = ligne_avant_curseur.match(/(.*?(?:\||&&|;)\s*)([^\s|><&;]*)$/);
  const debut_commande_courante = match_separateur ? match_separateur[1] : '';
  const partie_active = match_separateur ? match_separateur[2] : ligne_avant_curseur;

  // Sépare les mots déjà terminés (suivis d'un espace) du jeton en cours de frappe
  const match_jeton = partie_active.match(/^(.*\s+)(\S*)$/);
  const prefixe_mots = match_jeton ? match_jeton[1] : '';
  const jeton_courant = match_jeton ? match_jeton[2] : partie_active;
  const est_premiere_position = prefixe_mots.trim() === '';

  // Complétion de variable $VAR
  const match_variable = jeton_courant.match(/^(.*)\$(\w*)$/);
  if (match_variable) {
    const avant_dollar = match_variable[1];
    const nom_partiel = match_variable[2];
    const correspondances = Object.keys(variables_env)
      .filter((cle) => cle.startsWith(nom_partiel))
      .sort((a, b) => a.localeCompare(b, 'fr'))
      .map((cle) => ({
        libelle: `$${cle}`,
        insertion: `${avant_dollar}$${cle} `,
        est_dossier: false,
      }));

    if (correspondances.length === 0) {
      return { ligne_completee: ligne_avant_curseur, suggestions: [] };
    }

    if (correspondances.length === 1) {
      return {
        ligne_completee: `${debut_commande_courante}${prefixe_mots}${correspondances[0].insertion}`,
        suggestions: correspondances,
      };
    }

    const prefixe_commun = TrouverPrefixeCommun(correspondances.map((c) => c.libelle.slice(1)));
    return {
      ligne_completee: `${debut_commande_courante}${prefixe_mots}${avant_dollar}$${prefixe_commun}`,
      suggestions: correspondances,
    };
  }

  // Position de commande (ex. `cd`, `ls`, `cat`...)
  if (est_premiere_position) {
    const correspondances = commandes_disponibles
      .filter((cmd) => cmd.startsWith(jeton_courant))
      .sort((a, b) => a.localeCompare(b, 'fr'))
      .map((cmd) => ({
        libelle: cmd,
        insertion: `${cmd} `,
        est_dossier: false,
        est_commande: true,
      }));

    if (correspondances.length === 0) {
      return { ligne_completee: ligne_avant_curseur, suggestions: [] };
    }

    if (correspondances.length === 1) {
      return {
        ligne_completee: `${debut_commande_courante}${prefixe_mots}${correspondances[0].insertion}`,
        suggestions: correspondances,
      };
    }

    const prefixe_commun = TrouverPrefixeCommun(correspondances.map((c) => c.libelle));
    return {
      ligne_completee: `${debut_commande_courante}${prefixe_mots}${prefixe_commun}`,
      suggestions: correspondances,
    };
  }

  // Détermine la commande en cours pour adapter les suggestions d'arguments
  const commande_en_cours = prefixe_mots.trim().split(/\s+/)[0] ?? '';
  const uniquement_dossiers = commande_en_cours === 'cd';

  const suggestions_vfs = CompleterCheminVfs(
    jeton_courant,
    dossier_courant,
    vfs,
    uniquement_dossiers
  );

  const suggestions_apps: SuggestionCompletion[] =
    commande_en_cours === 'open'
      ? applications_disponibles
          .filter((id_app) => id_app.startsWith(jeton_courant))
          .map((id_app) => ({
            libelle: id_app,
            insertion: `${id_app} `,
            est_dossier: false,
            est_commande: true,
          }))
      : [];

  const toutes_suggestions = [...suggestions_apps, ...suggestions_vfs];

  if (toutes_suggestions.length === 0) {
    return { ligne_completee: ligne_avant_curseur, suggestions: [] };
  }

  if (toutes_suggestions.length === 1) {
    return {
      ligne_completee: `${debut_commande_courante}${prefixe_mots}${toutes_suggestions[0].insertion}`,
      suggestions: toutes_suggestions,
    };
  }

  // Plusieurs choix : complète jusqu'au préfixe commun et affiche toutes les options
  const libelles_sans_slash = toutes_suggestions.map((s) =>
    s.est_dossier ? s.libelle.slice(0, -1) : s.libelle
  );
  const prefixe_commun_nom = TrouverPrefixeCommun(libelles_sans_slash);
  const index_slash = jeton_courant.lastIndexOf('/');
  const prefixe_chemin = index_slash >= 0 ? jeton_courant.slice(0, index_slash + 1) : '';
  const nouveau_jeton = `${prefixe_chemin}${prefixe_commun_nom}`;

  return {
    ligne_completee: `${debut_commande_courante}${prefixe_mots}${nouveau_jeton}`,
    suggestions: toutes_suggestions,
  };
}
