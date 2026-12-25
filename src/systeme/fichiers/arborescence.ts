export interface Fichier {
  type: 'fichier'
  nom: string // 'notes.md'
  chemin: string // 'documents/md/notes.md'
  extension: string // 'md'
}

export interface Dossier {
  type: 'dossier'
  nom: string // 'documents' ('' pour le dossier personnel)
  chemin: string // 'documents' ('' pour le dossier personnel)
  enfants: Noeud[]
}

export type Noeud = Dossier | Fichier

// Dossiers toujours présents, même vides (ceux de l'ancien path.mjs)
export const DOSSIERS_STANDARD = ['bureau', 'documents', 'images', 'telechargements', 'videos']

const LIBELLES: Record<string, string> = {
  '': 'Dossier personnel',
  telechargements: 'Téléchargements',
  videos: 'Vidéos',
}

export function LibelleDossier(nom: string): string {
  return LIBELLES[nom] ?? nom.charAt(0).toUpperCase() + nom.slice(1)
}

export function LibelleNoeud(noeud: Noeud): string {
  return noeud.type === 'dossier' ? LibelleDossier(noeud.nom) : noeud.nom
}

function CreerDossier(nom: string, chemin: string): Dossier {
  return { type: 'dossier', nom, chemin, enfants: [] }
}

function ChercherDossier(parent: Dossier, nom: string): Dossier | undefined {
  return parent.enfants.find((n): n is Dossier => n.type === 'dossier' && n.nom === nom)
}

// Dossiers d'abord, puis fichiers, chacun par ordre alphabétique
function Trier(dossier: Dossier): void {
  dossier.enfants.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'dossier' ? -1 : 1
    return a.nom.localeCompare(b.nom, 'fr')
  })
  for (const enfant of dossier.enfants) {
    if (enfant.type === 'dossier') Trier(enfant)
  }
}

// Transforme la liste à plat des chemins en arbre de dossiers et de fichiers
export function ConstruireArborescence(chemins: string[]): Dossier {
  const racine = CreerDossier('', '')

  // Retourne le dossier désigné par les segments, en créant ceux qui manquent
  const assurer_dossier = (segments: string[]): Dossier => {
    let courant = racine
    segments.forEach((nom, i) => {
      let suivant = ChercherDossier(courant, nom)
      if (!suivant) {
        suivant = CreerDossier(nom, segments.slice(0, i + 1).join('/'))
        courant.enfants.push(suivant)
      }
      courant = suivant
    })
    return courant
  }

  for (const nom of DOSSIERS_STANDARD) assurer_dossier([nom])

  for (const chemin of chemins) {
    const segments = chemin.split('/')
    const nom = segments.pop() as string
    const extension = nom.includes('.') ? (nom.split('.').pop() as string).toLowerCase() : ''
    assurer_dossier(segments).enfants.push({ type: 'fichier', nom, chemin, extension })
  }

  Trier(racine)
  return racine
}

// Retrouve un dossier à partir de son chemin relatif ('' = dossier personnel)
export function TrouverDossier(racine: Dossier, chemin: string): Dossier | null {
  if (chemin === '') return racine

  let courant = racine
  for (const nom of chemin.split('/')) {
    const suivant = ChercherDossier(courant, nom)
    if (!suivant) return null
    courant = suivant
  }
  return courant
}
