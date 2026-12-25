export type TypeSourceFichier =
  | 'memoire'
  | 'stockage_local'
  | 'url_distante'
  | 'google_drive';

export interface SourceFichierVfs {
  type_source: TypeSourceFichier;
  contenu_memoire?: string;
  cle_stockage?: string; // ex. clé dans IndexedDB
  url?: string; // URL distante ou asset local
  id_fichier_drive?: string; // ID fichier Google Drive
  est_binaire?: boolean; // ex. image, pdf, vidéo
}

export interface NoeudFichierVfs extends NoeudVfsBase {
  type: 'fichier';
  source: SourceFichierVfs;
  contenu_cache?: string | ArrayBuffer; // Mis en cache après chargement
}
