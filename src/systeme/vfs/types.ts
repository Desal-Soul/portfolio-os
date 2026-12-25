export type TypeSourceFichier =
  | 'memoire'
  | 'stockage_local'
  | 'url_distante'
  | 'google_drive';

export interface SourceFichierVfs {
  type_source: TypeSourceFichier;
  contenu_memoire?: string;
  cle_stockage?: string;
  url?: string;
  id_fichier_drive?: string;
  est_binaire?: boolean;
}

export interface PermissionsVfs {
  proprietaire: string;
  groupe: string;
  mode: string;
}

export interface MetadonneesVfs {
  type_mime?: string;
  donnees_sup?: Record<string, string>;
  id_app?: string;
}

export interface NoeudVfsBase {
  nom: string;
  chemin: string;
  permissions: PermissionsVfs;
  taille: number;
  date_creation: number;
  date_modification: number;
  metadonnees?: MetadonneesVfs | undefined;
}

export interface NoeudDossierVfs extends NoeudVfsBase {
  type: 'dossier';
  enfants: string[];
}

export interface NoeudFichierVfs extends NoeudVfsBase {
  type: 'fichier';
  contenu: string;
  source?: SourceFichierVfs;
  contenu_cache?: string | ArrayBuffer;
}

export interface NoeudLienSymboliqueVfs extends NoeudVfsBase {
  type: 'lien_symbolique';
  cible: string;
}

export type NoeudVfs =
  | NoeudFichierVfs
  | NoeudDossierVfs
  | NoeudLienSymboliqueVfs;
