export function ResoudreChemin(
  chemin_cible: string,
  dossier_courant: string,
  dossier_maison = '/home/desal'
): string {
  let chemin_brut = chemin_cible.trim();

  if (chemin_brut === '~') {
    chemin_brut = dossier_maison;
  } else if (chemin_brut.startsWith('~/')) {
    chemin_brut = `${dossier_maison}/${chemin_brut.slice(2)}`;
  }

  const chemin_absolu = chemin_brut.startsWith('/')
    ? chemin_brut
    : `${dossier_courant}/${chemin_brut}`;

  const segments = chemin_absolu.split('/');
  const pile_segments: string[] = [];

  for (const segment of segments) {
    if (!segment || segment === '.') continue;
    if (segment === '..') {
      pile_segments.pop();
    } else {
      pile_segments.push(segment);
    }
  }

  return `/${pile_segments.join('/')}`;
}

export function ExtraireNomBase(chemin_absolu: string): string {
  if (chemin_absolu === '/') return '/';
  const parties = chemin_absolu.split('/').filter(Boolean);
  return parties.at(-1) ?? '/';
}

export function ExtraireDossierParent(chemin_absolu: string): string {
  if (chemin_absolu === '/') return '/';
  const parties = chemin_absolu.split('/').filter(Boolean);
  parties.pop();
  return parties.length === 0 ? '/' : `/${parties.join('/')}`;
}
