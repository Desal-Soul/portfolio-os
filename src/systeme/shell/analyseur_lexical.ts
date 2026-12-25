export type TypeJeton =
  | 'mot'
  | 'pipe'
  | 'redirection_ecraser'
  | 'redirection_ajouter'
  | 'et_logique'
  | 'point_virgule';

export interface JetonShell {
  type: TypeJeton;
  valeur: string;
}

export function DécouperEnJetons(
  ligne_commande: string,
  variables_env: Record<string, string> = {}
): JetonShell[] {
  const jetons: JetonShell[] = [];
  let tampon_mot = '';
  let en_mot = false;
  let guillemet_actif: "'" | '"' | null = null;
  let echappement_actif = false;

  const ValiderMot = () => {
    if (en_mot) {
      jetons.push({ type: 'mot', valeur: tampon_mot });
      tampon_mot = '';
      en_mot = false;
    }
  };

  for (let index = 0; index < ligne_commande.length; index++) {
    const caractere = ligne_commande[index];

    if (echappement_actif) {
      tampon_mot += caractere;
      en_mot = true;
      echappement_actif = false;
      continue;
    }

    if (caractere === '\\' && guillemet_actif !== "'") {
      echappement_actif = true;
      en_mot = true;
      continue;
    }

    if (guillemet_actif) {
      if (caractere === guillemet_actif) {
        guillemet_actif = null;
      } else if (caractere === '$' && guillemet_actif === '"') {
        const reste = ligne_commande.slice(index + 1);
        const correspondance = reste.match(/^([A-Za-z_][A-Za-z0-9_]*)/);
        if (correspondance) {
          const nom_variable = correspondance[1];
          tampon_mot += variables_env[nom_variable] ?? '';
          index += nom_variable.length;
        } else {
          tampon_mot += '$';
        }
      } else {
        tampon_mot += caractere;
      }
      continue;
    }

    if (caractere === "'" || caractere === '"') {
      guillemet_actif = caractere;
      en_mot = true;
      continue;
    }

    if (caractere === '$' && !guillemet_actif) {
      const reste = ligne_commande.slice(index + 1);
      const correspondance = reste.match(/^([A-Za-z_][A-Za-z0-9_]*)/);
      if (correspondance) {
        const nom_variable = correspondance[1];
        tampon_mot += variables_env[nom_variable] ?? '';
        en_mot = true;
        index += nom_variable.length;
        continue;
      }
    }

    if (/\s/.test(caractere)) {
      ValiderMot();
      continue;
    }

    const deux_caracteres = ligne_commande.slice(index, index + 2);
    if (deux_caracteres === '>>' || deux_caracteres === '&&') {
      ValiderMot();
      jetons.push({
        type: deux_caracteres === '>>' ? 'redirection_ajouter' : 'et_logique',
        valeur: deux_caracteres,
      });
      index += 1;
      continue;
    }

    if (caractere === '|' || caractere === '>' || caractere === ';') {
      ValiderMot();
      const type_operateur: TypeJeton =
        caractere === '|'
          ? 'pipe'
          : caractere === '>'
            ? 'redirection_ecraser'
            : 'point_virgule';
      jetons.push({ type: type_operateur, valeur: caractere });
      continue;
    }

    tampon_mot += caractere;
    en_mot = true;
  }

  ValiderMot();
  return jetons;
}
