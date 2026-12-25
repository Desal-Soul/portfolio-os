import type { NoeudFichierVfs } from './types';

export interface ResultatChargementFichier {
  ok: boolean;
  erreur?: string;
  contenu_texte?: string;
  contenu_binaire?: ArrayBuffer;
}

export type ChargeurStockageLocal = (cle_stockage: string) => Promise<Blob | null>;
export type ChargeurGoogleDrive = (id_fichier_drive: string) => Promise<Response | string | null>;

export interface OptionsChargeurFichiers {
  charger_depuis_stockage_local?: ChargeurStockageLocal;
  charger_depuis_drive?: ChargeurGoogleDrive;
}

export class ChargeurFichiers {
  private charger_depuis_stockage_local?: ChargeurStockageLocal;
  private charger_depuis_drive?: ChargeurGoogleDrive;

  constructor(options?: OptionsChargeurFichiers) {
    this.charger_depuis_stockage_local = options?.charger_depuis_stockage_local;
    this.charger_depuis_drive = options?.charger_depuis_drive;
  }

  public async LireContenuFichier(noeud: NoeudFichierVfs): Promise<ResultatChargementFichier> {
    if (noeud.contenu_cache !== undefined) {
      if (typeof noeud.contenu_cache === 'string') {
        return { ok: true, contenu_texte: noeud.contenu_cache };
      }
      return { ok: true, contenu_binaire: noeud.contenu_cache };
    }

    const source = noeud.source ?? {
      type_source: 'memoire' as const,
      contenu_memoire: typeof noeud.contenu_cache === 'string' ? noeud.contenu_cache : '',
    };

    if (source.type_source === 'memoire') {
      const texte = source.contenu_memoire ?? '';
      noeud.contenu_cache = texte;
      return { ok: true, contenu_texte: texte };
    }

    if (source.type_source === 'url_distante') {
      if (!source.url) {
        return { ok: false, erreur: `${noeud.chemin}: URL distante manquante` };
      }

      try {
        const reponse = await fetch(source.url);
        if (!reponse.ok) {
          return {
            ok: false,
            erreur: `${noeud.chemin}: Erreur HTTP ${reponse.status}`,
          };
        }

        if (source.est_binaire) {
          const tampon = await reponse.arrayBuffer();
          noeud.contenu_cache = tampon;
          return { ok: true, contenu_binaire: tampon };
        }

        const texte = await reponse.text();
        noeud.contenu_cache = texte;
        return { ok: true, contenu_texte: texte };
      } catch {
        return {
          ok: false,
          erreur: `${noeud.chemin}: Impossible de charger la ressource distante (réseau ou CORS)`,
        };
      }
    }

    if (source.type_source === 'stockage_local') {
      if (!source.cle_stockage) {
        return { ok: false, erreur: `${noeud.chemin}: Clé de stockage local manquante` };
      }
      if (!this.charger_depuis_stockage_local) {
        return { ok: false, erreur: `${noeud.chemin}: Chargeur de stockage local non configuré` };
      }

      const blob = await this.charger_depuis_stockage_local(source.cle_stockage);
      if (!blob) {
        return { ok: false, erreur: `${noeud.chemin}: Fichier introuvable dans le stockage local` };
      }

      if (source.est_binaire) {
        const tampon = await blob.arrayBuffer();
        noeud.contenu_cache = tampon;
        return { ok: true, contenu_binaire: tampon };
      }

      const texte = await blob.text();
      noeud.contenu_cache = texte;
      return { ok: true, contenu_texte: texte };
    }

    if (source.type_source === 'google_drive') {
      if (!source.id_fichier_drive) {
        return { ok: false, erreur: `${noeud.chemin}: Identifiant Google Drive manquant` };
      }
      if (!this.charger_depuis_drive) {
        return { ok: false, erreur: `${noeud.chemin}: Chargeur Google Drive non configuré` };
      }

      const resultat_drive = await this.charger_depuis_drive(source.id_fichier_drive);
      if (!resultat_drive) {
        return { ok: false, erreur: `${noeud.chemin}: Impossible de récupérer le fichier Drive` };
      }

      if (typeof resultat_drive === 'string') {
        noeud.contenu_cache = resultat_drive;
        return { ok: true, contenu_texte: resultat_drive };
      }

      if (!resultat_drive.ok) {
        return {
          ok: false,
          erreur: `${noeud.chemin}: Erreur Google Drive (${resultat_drive.status})`,
        };
      }

      if (source.est_binaire) {
        const tampon = await resultat_drive.arrayBuffer();
        noeud.contenu_cache = tampon;
        return { ok: true, contenu_binaire: tampon };
      }

      const texte = await resultat_drive.text();
      noeud.contenu_cache = texte;
      return { ok: true, contenu_texte: texte };
    }

    return { ok: false, erreur: `${noeud.chemin}: Type de source non pris en charge` };
  }
}
