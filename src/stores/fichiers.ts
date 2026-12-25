import { defineStore } from 'pinia'

export type ExtensionTexte = 'txt' | 'md'

// Dossier de chaque type de fichier : relatif à la racine de Dolphin ET à public/
export const DOSSIER_PAR_EXTENSION: Record<ExtensionTexte, string> = {
  txt: 'documents/txt',
  md: 'documents/md',
}

const CLE_STOCKAGE = 'portfolio:documents'

function lire_modifications(): Record<string, string> {
  try {
    const brut = localStorage.getItem(CLE_STOCKAGE)
    return brut ? (JSON.parse(brut) as Record<string, string>) : {}
  } catch {
    return {}
  }
}

function ecrire_modifications(modifications: Record<string, string>): void {
  try {
    localStorage.setItem(CLE_STOCKAGE, JSON.stringify(modifications))
  } catch {
    // Stockage plein ou indisponible : les modifications restent en mémoire pour la session
  }
}

export const fichiers_store = defineStore('fichiers', {
  state: () => ({
    chemins_statiques: [] as string[],            // fichiers présents dans public/documents
    modifications: lire_modifications(),          // chemin -> contenu (fichiers modifiés ou créés)
    index_charge: false,
  }),

  getters: {
    chemins: (e): string[] =>
      [...new Set([...e.chemins_statiques, ...Object.keys(e.modifications)])].sort(),
    existe: (e) => (chemin: string) =>
      e.chemins_statiques.includes(chemin) || chemin in e.modifications,
    est_local: (e) => (chemin: string) => chemin in e.modifications,
  },

  actions: {
    async charger_index() {
      if (this.index_charge) return
      try {
        const reponse = await fetch(`${import.meta.env.BASE_URL}documents/index.json`, {
          cache: 'no-cache',
        })
        if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`)
        this.chemins_statiques = (await reponse.json()) as string[]
      } catch {
        this.chemins_statiques = []
      }
      this.index_charge = true
    },

    async lire(chemin: string): Promise<string> {
      if (chemin in this.modifications) return this.modifications[chemin]

      const reponse = await fetch(`${import.meta.env.BASE_URL}${chemin}`, { cache: 'no-cache' })
      if (!reponse.ok) throw new Error(`Lecture impossible : ${chemin} (HTTP ${reponse.status})`)
      return reponse.text()
    },

    ecrire(chemin: string, contenu: string) {
      this.modifications[chemin] = contenu
      ecrire_modifications(this.modifications)
    },

    creer(nom: string, extension: ExtensionTexte): string {
      // Une extension saisie par l'utilisateur est retirée : c'est la liste déroulante qui décide
      const propre = nom.trim().replace(/\.(txt|md)$/i, '').replace(/\s+/g, '_')
      if (!/^[\p{L}\p{N}_-]+$/u.test(propre)) {
        throw new Error('Nom invalide : lettres, chiffres, « _ » et « - » uniquement.')
      }

      const chemin = `${DOSSIER_PAR_EXTENSION[extension]}/${propre}.${extension}`
      if (this.existe(chemin)) {
        throw new Error(`Ce fichier existe déjà : ${chemin}`)
      }

      this.ecrire(chemin, '')
      return chemin
    },
  },
})
