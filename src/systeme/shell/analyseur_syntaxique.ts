import { DécouperEnJetons } from './analyseur_lexical';
import type { CommandeAnalysee, PipelineAnalyse } from './types';

export function AnalyserLigneCommande(
  ligne_commande: string,
  variables_env: Record<string, string> = {}
): PipelineAnalyse[] {
  const jetons = DécouperEnJetons(ligne_commande, variables_env);
  const pipelines: PipelineAnalyse[] = [];

  let commandes_courantes: CommandeAnalysee[] = [];
  let commande_en_cours: CommandeAnalysee | null = null;
  let mode_redirection: 'ecraser' | 'ajouter' | null = null;

  const ValiderCommande = () => {
    if (commande_en_cours && commande_en_cours.nom_commande) {
      commandes_courantes.push(commande_en_cours);
    }
    commande_en_cours = null;
    mode_redirection = null;
  };

  const ValiderPipeline = (operateur_suivant?: '&&' | ';') => {
    ValiderCommande();
    if (commandes_courantes.length > 0) {
      pipelines.push({
        commandes: commandes_courantes,
        operateur_suivant,
      });
      commandes_courantes = [];
    }
  };

  for (const jeton of jetons) {
    if (jeton.type === 'mot') {
      if (mode_redirection && commande_en_cours) {
        commande_en_cours.redirection = {
          cible: jeton.valeur,
          mode_ajout: mode_redirection === 'ajouter',
        };
        mode_redirection = null;
        continue;
      }

      if (!commande_en_cours) {
        commande_en_cours = {
          nom_commande: jeton.valeur,
          arguments: [],
        };
      } else {
        commande_en_cours.arguments.push(jeton.valeur);
      }
    } else if (jeton.type === 'redirection_ecraser') {
      mode_redirection = 'ecraser';
    } else if (jeton.type === 'redirection_ajouter') {
      mode_redirection = 'ajouter';
    } else if (jeton.type === 'pipe') {
      ValiderCommande();
    } else if (jeton.type === 'et_logique') {
      ValiderPipeline('&&');
    } else if (jeton.type === 'point_virgule') {
      ValiderPipeline(';');
    }
  }

  ValiderPipeline();
  return pipelines;
}
