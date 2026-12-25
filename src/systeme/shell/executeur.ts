import type { SystemeFichiersVirtuel } from '../vfs/vfs';
import type { ChargeurFichiers } from '../vfs/chargeur_fichiers';
import { AnalyserLigneCommande } from './analyseur_syntaxique';
import type { HistoriqueShell } from './historique';
import type {
  CommandeAnalysee,
  ResultatCommande,
  SignalShell,
} from './types';

export interface EtatShell {
  dossier_courant: string;
  utilisateur: string;
  nom_hote: string;
  variables_env: Record<string, string>;
}

export interface ContexteExecutionCommande {
  arguments: string[];
  entree_standard: string;
  etat_shell: EtatShell;
  vfs: SystemeFichiersVirtuel;
  chargeur_fichiers: ChargeurFichiers;
  historique: HistoriqueShell;
  id_app_source?: string;
}

export type GestionnaireCommande = (
  contexte: ContexteExecutionCommande
) => Promise<ResultatCommande> | ResultatCommande;

export interface OptionsExecuteur {
  vfs: SystemeFichiersVirtuel;
  chargeur_fichiers: ChargeurFichiers;
  historique: HistoriqueShell;
  etat_initial?: Partial<EtatShell>;
  sur_signal?: (signal: SignalShell) => void;
}

export interface MetaCommande {
  gestionnaire: GestionnaireCommande;
  resume?: string;
  usage?: string;
}

export interface InfoCommandeAide {
  nom: string;
  resume: string;
  usage: string;
}

export interface ContexteExecutionCommande {
  arguments: string[];
  entree_standard: string;
  etat_shell: EtatShell;
  vfs: SystemeFichiersVirtuel;
  chargeur_fichiers: ChargeurFichiers;
  historique: HistoriqueShell;
  id_app_source?: string;
  lister_commandes?: () => InfoCommandeAide[];
}

export class ExecuteurShell {
  private vfs: SystemeFichiersVirtuel;
  private chargeur_fichiers: ChargeurFichiers;
  private historique: HistoriqueShell;
  private commandes: Map<string, GestionnaireCommande>;
  private sur_signal?: (signal: SignalShell) => void;
  private metadonnees_commandes: Map<string, InfoCommandeAide> = new Map();
  public etat: EtatShell;

  constructor(options: OptionsExecuteur) {
    this.vfs = options.vfs;
    this.chargeur_fichiers = options.chargeur_fichiers;
    this.historique = options.historique;
    this.sur_signal = options.sur_signal;
    this.commandes = new Map();

    const utilisateur = options.etat_initial?.utilisateur ?? 'desal';
    const dossier_maison =
      options.etat_initial?.variables_env?.HOME ?? `/home/${utilisateur}`;

    this.etat = {
      dossier_courant: options.etat_initial?.dossier_courant ?? dossier_maison,
      utilisateur,
      nom_hote: options.etat_initial?.nom_hote ?? 'portfolio',
      variables_env: {
        HOME: dossier_maison,
        USER: utilisateur,
        HOSTNAME: options.etat_initial?.nom_hote ?? 'portfolio',
        SHELL: '/bin/sh',
        PATH: '/usr/local/bin:/usr/bin:/bin',
        ...(options.etat_initial?.variables_env ?? {}),
      },
    };
  }

  public EnregistrerCommande(nom_commande: string, gestionnaire_ou_meta: GestionnaireCommande | MetaCommande): void {
    const est_objet = typeof gestionnaire_ou_meta === 'object';
    const gestionnaire = est_objet ? gestionnaire_ou_meta.gestionnaire : gestionnaire_ou_meta;

    this.commandes.set(nom_commande, gestionnaire);
    this.metadonnees_commandes.set(nom_commande, {
      nom: nom_commande,
      resume: est_objet ? (gestionnaire_ou_meta.resume ?? '') : '',
      usage: est_objet ? (gestionnaire_ou_meta.usage ?? nom_commande) : nom_commande,
    });
  }

  public EnregistrerCommandes(liste: Record<string, GestionnaireCommande | MetaCommande>): void {
    for (const [nom, gestionnaire_ou_meta] of Object.entries(liste)) {
      this.EnregistrerCommande(nom, gestionnaire_ou_meta);
    }
  }

  public ListerMetadonneesCommandes(): InfoCommandeAide[] {
    return Array.from(this.metadonnees_commandes.values()).sort((a, b) =>
      a.nom.localeCompare(b.nom, 'fr')
    );
  }

  public ListerCommandes(): string[] {
    return Array.from(this.commandes.keys()).sort((a, b) => a.localeCompare(b, 'fr'));
  }

  public async Executer(
    ligne_commande: string,
    options?: { id_app_source?: string; ajouter_historique?: boolean }
  ): Promise<ResultatCommande> {
    const ajouter_historique = options?.ajouter_historique ?? true;
    if (ajouter_historique) {
      this.historique.AjouterCommande(ligne_commande);
    }

    const pipelines = AnalyserLigneCommande(ligne_commande, this.etat.variables_env);
    if (pipelines.length === 0) {
      return { sortie_standard: '', sortie_erreur: '', code_retour: 0, signaux: [] };
    }

    let sortie_globale = '';
    let erreur_globale = '';
    let dernier_code_retour = 0;
    const signaux_globaux: SignalShell[] = [];

    for (let index = 0; index < pipelines.length; index++) {
      const pipeline = pipelines[index];
      const pipeline_precedent = index > 0 ? pipelines[index - 1] : undefined;

      if (
        pipeline_precedent?.operateur_suivant === '&&' &&
        dernier_code_retour !== 0
      ) {
        continue;
      }

      let tampon_pipe = '';
      let code_pipeline = 0;
      let erreur_pipeline = '';
      const signaux_pipeline: SignalShell[] = [];

      for (const commande of pipeline.commandes) {
        const resultat_commande = await this.ExecuterCommandeSimple(
          commande,
          tampon_pipe,
          options?.id_app_source
        );

        code_pipeline = resultat_commande.code_retour;
        if (resultat_commande.signaux?.length) {
          signaux_pipeline.push(...resultat_commande.signaux);
        }

        if (resultat_commande.sortie_erreur) {
          erreur_pipeline += resultat_commande.sortie_erreur;
        }

        if (code_pipeline !== 0) {
          tampon_pipe = '';
          break;
        }

        if (commande.redirection) {
          const chemin_cible = this.vfs.Resoudre(
            commande.redirection.cible,
            this.etat.dossier_courant
          );
          const res_ecriture = this.vfs.EcrireFichier(
            chemin_cible,
            resultat_commande.sortie_standard,
            commande.redirection.mode_ajout
          );

          if (!res_ecriture.ok) {
            erreur_pipeline += `${res_ecriture.erreur ?? 'Erreur de redirection'}\n`;
            code_pipeline = 1;
            tampon_pipe = '';
            break;
          }

          signaux_pipeline.push({
            type: 'arborescence_modifiee',
            chemins: [chemin_cible],
            id_app_source: options?.id_app_source,
          });
          tampon_pipe = '';
        } else {
          tampon_pipe = resultat_commande.sortie_standard;
        }
      }

      dernier_code_retour = code_pipeline;
      erreur_globale += erreur_pipeline;
      if (code_pipeline === 0 && tampon_pipe) {
        sortie_globale += tampon_pipe;
      }
      signaux_globaux.push(...signaux_pipeline);
    }

    for (const signal of signaux_globaux) {
      this.EmettreSignal(signal);
    }

    return {
      sortie_standard: sortie_globale,
      sortie_erreur: erreur_globale,
      code_retour: dernier_code_retour,
      signaux: signaux_globaux,
    };
  }

  public EmettreSignal(signal: SignalShell): void {
    if (signal.type === 'dossier_courant_modifie') {
      this.etat.dossier_courant = signal.chemin_courant;
      this.etat.variables_env.PWD = signal.chemin_courant;
    }
    this.sur_signal?.(signal);
  }

  private async ExecuterCommandeSimple(
      commande: CommandeAnalysee,
      entree_standard: string,
      id_app_source?: string
    ): Promise<ResultatCommande> {
      const gestionnaire = this.commandes.get(commande.nom_commande);
      if (!gestionnaire) {
        return {
          sortie_standard: '',
          sortie_erreur: `${commande.nom_commande}: commande introuvable\n`,
          code_retour: 127,
        };
      }

      return gestionnaire({
        arguments: commande.arguments,
        entree_standard,
        etat_shell: this.etat,
        vfs: this.vfs,
        chargeur_fichiers: this.chargeur_fichiers,
        historique: this.historique,
        id_app_source,
        lister_commandes: () => this.ListerMetadonneesCommandes(),
      });
    }
}
