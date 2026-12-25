import type { GestionnaireCommande } from '../executeur';

export const CommandeHelp: GestionnaireCommande = ({
  arguments: args,
  lister_commandes,
}) => {
  const commandes = lister_commandes ? lister_commandes() : [];

  if (args.length > 0) {
    const cible = args[0];
    const info = commandes.find((c) => c.nom === cible);

    if (!info) {
      return {
        sortie_standard: '',
        sortie_erreur: `help: aucune aide disponible pour '${cible}'\n`,
        code_retour: 1,
      };
    }

    const lignes = [
      `${info.nom} — ${info.resume || 'Commande shell'}`,
      `Usage : ${info.usage || info.nom}`,
    ];

    return {
      sortie_standard: `${lignes.join('\n')}\n`,
      sortie_erreur: '',
      code_retour: 0,
    };
  }

  const largeur_nom = commandes.reduce(
    (max, c) => Math.max(max, c.nom.length),
    0
  );

  const lignes = [
    'Commandes disponibles (tapez "help <commande>" pour plus de détails) :',
    '',
    ...commandes.map((c) => {
      const nom_pad = c.nom.padEnd(largeur_nom + 2, ' ');
      return `  ${nom_pad}${c.resume}`;
    }),
  ];

  return {
    sortie_standard: `${lignes.join('\n')}\n`,
    sortie_erreur: '',
    code_retour: 0,
  };
};
