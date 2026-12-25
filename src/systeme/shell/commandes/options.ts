export interface ArgumentsAnalyses {
  drapeaux: Set<string>;
  options_valeur: Record<string, string>;
  positionnels: string[];
}

export function AnalyserArguments(
  arguments_bruts: string[],
  drapeaux_avec_valeur: string[] = []
): ArgumentsAnalyses {
  const drapeaux = new Set<string>();
  const options_valeur: Record<string, string> = {};
  const positionnels: string[] = [];
  const avec_valeur = new Set(drapeaux_avec_valeur);

  let fin_options = false;
  let drapeau_en_attente: string | null = null;

  for (const arg of arguments_bruts) {
    if (drapeau_en_attente) {
      options_valeur[drapeau_en_attente] = arg;
      drapeau_en_attente = null;
      continue;
    }

    if (fin_options) {
      positionnels.push(arg);
      continue;
    }

    if (arg === '--') {
      fin_options = true;
      continue;
    }

    if (arg.startsWith('-') && arg.length > 1) {
      const lettres = arg.slice(1).split('');
      for (let index = 0; index < lettres.length; index++) {
        const lettre = lettres[index];
        if (avec_valeur.has(lettre)) {
          const reste = lettres.slice(index + 1).join('');
          if (reste) {
            options_valeur[lettre] = reste;
          } else {
            drapeau_en_attente = lettre;
          }
          break;
        }
        drapeaux.add(lettre);
      }
      continue;
    }

    positionnels.push(arg);
  }

  return { drapeaux, options_valeur, positionnels };
}
