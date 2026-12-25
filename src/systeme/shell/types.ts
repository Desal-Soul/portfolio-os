export type SignalShell =
  | { type: 'dossier_courant_modifie'; chemin_courant: string; id_app_source?: string }
  | { type: 'arborescence_modifiee'; chemins: string[]; id_app_source?: string }
  | { type: 'ouvrir_app'; id_app: string; arguments?: string[] }
  | { type: 'fermer_app'; id_app: string }
  | { type: 'effacer_terminal' };

export interface RedirectionCommande {
  cible: string;
  mode_ajout: boolean; // true pour '>>', false pour '>'
}

export interface CommandeAnalysee {
  nom_commande: string;
  arguments: string[];
  redirection?: RedirectionCommande;
}

export interface PipelineAnalyse {
  commandes: CommandeAnalysee[];
  operateur_suivant?: '&&' | ';';
}

export interface ResultatCommande {
  sortie_standard: string;
  sortie_erreur: string;
  code_retour: number; // 0 = succès
  signaux?: SignalShell[];
}
