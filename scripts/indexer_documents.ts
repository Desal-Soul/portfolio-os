import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'

// Dossier (relatif à public/) -> extension des fichiers qu'il contient
const DOSSIERS: Record<string, string> = {
  'documents/txt': '.txt',
  'documents/md': '.md',
}

const chemins: string[] = []

for (const [dossier, extension] of Object.entries(DOSSIERS)) {
  mkdirSync(`public/${dossier}`, { recursive: true })

  const fichiers = readdirSync(`public/${dossier}`)
    .filter((nom) => nom.toLowerCase().endsWith(extension))
    .sort()

  chemins.push(...fichiers.map((nom) => `${dossier}/${nom}`))
}

writeFileSync('public/documents/index.json', JSON.stringify(chemins, null, 2) + '\n')
console.log(`Index des documents : ${chemins.length} fichier(s)`)
