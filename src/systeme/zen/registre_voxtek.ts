export type ProtocoleVirtuel = 'https' | 'http';
export type ExtentionVirtuelle = '.fr' | '.com' | '.io' | '.dev' | '.org' | '.tv';

export interface EntreePageAutorisee {
  id: string;
  chemin_relatif: string; // Chemin réel dans public/ (ex. 'zen/pages/accueil.html')
  protocole: ProtocoleVirtuel;
  domaine: string; // Ex. 'voxtek', 'accueil', 'projets'
  extention: ExtentionVirtuelle; // Ex. '.io', '.fr', '.com'
  titre_defaut: string;
  categorie: 'systeme' | 'portfolio' | 'archive' | 'voxtek';
  tags: string[];
  liens_autorises?: string[];
}

export interface PageIndexee extends EntreePageAutorisee {
  url_virtuelle: string; // Ex. 'https://voxtek.io'
  url_resolue: string; // Ex. '/portfolio/zen/pages/voxtek.html'
  titre: string;
  description: string;
  mots_cles: string[];
  extrait: string;
  contenu: string; // Texte complet de la page, utilisé pour la recherche
  indexee: boolean;
}

export function FormaterUrlVirtuelle(
  entree: Pick<EntreePageAutorisee, 'protocole' | 'domaine' | 'extention'>
): string {
  return `${entree.protocole}://${entree.domaine}${entree.extention}`;
}

export const LISTE_BLANCHE_ZEN: EntreePageAutorisee[] = [
  {
    id: 'voxtek',
    chemin_relatif: 'zen/pages/voxtek.html',
    protocole: 'https',
    domaine: 'voxtek',
    extention: '.tv',
    titre_defaut: 'VoxTek Search',
    categorie: 'voxtek',
    tags: ['recherche', 'moteur', 'vox', 'index'],
  },
  {
    id: 'accueil',
    chemin_relatif: 'zen/pages/accueil.html',
    protocole: 'https',
    domaine: 'accueil',
    extention: '.fr',
    titre_defaut: 'Présentation',
    categorie: 'portfolio',
    tags: ['accueil', 'profil', 'portfolio'],
  },
  {
    id: 'erreur_404',
    chemin_relatif: 'zen/pages/404.html',
    protocole: 'https',
    domaine: 'signal',
    extention: '.dev',
    titre_defaut: '404 — Introuvable',
    categorie: 'systeme',
    tags: ['404', 'erreur', 'introuvable'],
  },
  {
    id: 'cv',
    chemin_relatif: 'zen/pages/cv.html',
    protocole: 'https',
    domaine: 'cv.alexandre.deschanel',
    extention: '.fr',
    titre_defaut: 'CV',
    categorie: 'portfolio',
    tags: ['mail', 'reseaux', 'contacte', 'cv', 'compétences', 'Alexandre', 'Deschanel', 'Amili', 'C#', 'Java', 'HTML', 'PHP', 'CSS', 'JS', 'Javascript', 'Typescript'],
  },
  {
    id: 'znake',
    chemin_relatif: 'zen/pages/znake.html',
    protocole: 'https',
    domaine: 'magoyond',
    extention: '.com',
    titre_defaut: 'Znake II',
    categorie: 'archive',
    tags: ['SPZ', 'ZNAKE', 'Jeu', 'Stage', 'projet', 'js', 'node', 'HTML', 'CSS', 'SQL'],
  },
  {
    id: 'contact',
    chemin_relatif: 'zen/pages/metall_pulver.html',
    protocole: 'https',
    domaine: 'metall.pulver',
    extention: '.org',
    titre_defaut: 'Metall & Pulver',
    categorie: 'archive',
    tags: ['site', 'vente', 'projet', 'js', 'HTML', 'PHP', 'CSS', 'SQL'],
  },

  /*
  {
    id: 'contact',
    chemin_relatif: 'zen/pages/contact.html',
    protocole: 'https',
    domaine: 'contact',
    extention: '.org',
    titre_defaut: 'Contact',
    categorie: 'archive',
    tags: ['mail', 'reseaux'],
    liens_autorises: [],
  },
   */
];

export function ResoudreCheminZen(chemin_ou_url: string): string {
  const propre = chemin_ou_url.trim();
  const entree = TrouverEntreeAutorisee(propre);
  const cible_reelle = entree ? entree.chemin_relatif : propre;
  const relatif = cible_reelle.replace(/^\/+/, '');
  return `${import.meta.env.BASE_URL}${relatif}`;
}

// Retire le protocole, la requête, l'ancre et le « / » final :
// 'https://accueil.fr/?x=1' et 'accueil.fr' donnent le même résultat.
function NormaliserCible(cible: string): string {
  return cible
    .trim()
    .toLowerCase()
    .split(/[?#]/)[0]
    .replace(/^https?:\/\//, '')
    .replace(/\/+$/, '');
}

export function TrouverEntreeAutorisee(cible: string): EntreePageAutorisee | null {
  const normalisee = NormaliserCible(cible);

  return (
    LISTE_BLANCHE_ZEN.find(
      (entree) =>
        NormaliserCible(FormaterUrlVirtuelle(entree)) === normalisee ||
        entree.chemin_relatif.toLowerCase() === normalisee ||
        entree.id.toLowerCase() === normalisee
    ) ?? null
  );
}

export function EstNavigationAutorisee(
  cible: string,
  page_source_url?: string
): { autorise: boolean; raison?: string; entree?: EntreePageAutorisee; url_cible?: string } {
  const propre = cible.trim();
  if (!propre) {
    return { autorise: false, raison: 'Adresse vide.' };
  }

  if (/^(javascript|data|vbscript|file):/i.test(propre)) {
    return { autorise: false, raison: 'Protocole interdit par VoxTek Guard.' };
  }

  const entree_locale = TrouverEntreeAutorisee(propre);
  if (entree_locale) {
    return {
      autorise: true,
      entree: entree_locale,
      url_cible: ResoudreCheminZen(entree_locale.chemin_relatif),
    };
  }

  if (page_source_url) {
    const source = TrouverEntreeAutorisee(page_source_url);
    if (source?.liens_autorises?.includes(propre)) {
      return {
        autorise: true,
        url_cible: propre,
      };
    }
  }

  return {
    autorise: false,
    raison: `Accès refusé : "${propre}" ne figure pas dans la liste blanche VoxTek.`,
  };
}
