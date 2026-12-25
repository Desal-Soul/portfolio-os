import {
  FormaterUrlVirtuelle,
  LISTE_BLANCHE_ZEN,
  ResoudreCheminZen,
  type PageIndexee,
} from './registre_voxtek';

export class IndexeurVoxTek {
  private pages: PageIndexee[] = [];
  private charge = false;

  public async IndexerToutesLesPages(forcer = false): Promise<PageIndexee[]> {
    if (this.charge && !forcer) return this.pages;

    const resultats = await Promise.all(
      LISTE_BLANCHE_ZEN.map(async (entree): Promise<PageIndexee> => {
        const url_virtuelle = FormaterUrlVirtuelle(entree);
        const url_resolue = ResoudreCheminZen(entree.chemin_relatif);

        try {
          const reponse = await fetch(url_resolue, { cache: 'no-cache' });
          if (!reponse.ok) {
            throw new Error(`HTTP ${reponse.status}`);
          }

          const html = await reponse.text();
          const doc = new DOMParser().parseFromString(html, 'text/html');

          const titre =
            doc.querySelector('title')?.textContent?.trim() ||
            doc.querySelector('h1')?.textContent?.trim() ||
            entree.titre_defaut;

          const description =
            doc
              .querySelector('meta[name="description"]')
              ?.getAttribute('content')
              ?.trim() || '';

          const meta_keywords =
            doc
              .querySelector('meta[name="keywords"]')
              ?.getAttribute('content')
              ?.split(',')
              .map((m) => m.trim().toLowerCase())
              .filter(Boolean) ?? [];

          // Le code des balises script/style ne doit pas être indexé comme du texte
          doc.querySelectorAll('script, style').forEach((noeud) => noeud.remove());

          const texte_brut = (doc.body?.textContent ?? '')
            .replace(/\s+/g, ' ')
            .trim();

          return {
            ...entree,
            url_virtuelle,
            url_resolue,
            titre,
            description,
            mots_cles: Array.from(new Set([...entree.tags, ...meta_keywords])),
            extrait: texte_brut.slice(0, 180),
            contenu: texte_brut,
            indexee: true,
          };
        } catch {
          return {
            ...entree,
            url_virtuelle,
            url_resolue,
            titre: entree.titre_defaut,
            description: 'Métadonnées indisponibles (page non chargée).',
            mots_cles: entree.tags,
            extrait: '',
            contenu: '',
            indexee: false,
          };
        }
      })
    );

    this.pages = resultats;
    this.charge = true;
    return this.pages;
  }

  public Rechercher(requete: string, categorie?: string): PageIndexee[] {
    const termes = requete
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    const base = this.pages.filter(
      (p) => p.categorie !== 'systeme' && p.categorie !== 'voxtek'
    );
    const filtrees =
      categorie && categorie !== 'tout'
        ? base.filter((p) => p.categorie === categorie)
        : base;

    if (termes.length === 0) return filtrees;

    return filtrees
      .map((page) => {
        let score = 0;
        const titre = page.titre.toLowerCase();
        const desc = page.description.toLowerCase();
        const url_virtuelle = page.url_virtuelle.toLowerCase();
        const tags = page.mots_cles.join(' ').toLowerCase();
        const contenu = page.contenu.toLowerCase();

        for (const terme of termes) {
          if (titre.includes(terme)) score += 5;
          if (url_virtuelle.includes(terme)) score += 4;
          if (tags.includes(terme)) score += 4;
          if (desc.includes(terme)) score += 3;
          if (contenu.includes(terme)) score += 1;
        }

        return { page, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.page);
  }
}
