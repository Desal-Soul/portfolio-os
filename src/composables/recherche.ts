import { computed, ref } from 'vue'

// Minuscules et sans accents : « Éducation » est trouvé par « education »
export function Normaliser(texte: string): string {
  return texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

export interface ChampRecherche<T> {
  valeur: (element: T) => string // texte à inspecter dans l'élément
  poids: number // importance d'une correspondance dans ce champ
}

// Recherche générique : fonctionne sur n'importe quelle collection d'objets
export function UtiliserRecherche<T>(collection: () => T[], champs: ChampRecherche<T>[]) {
  const requete = ref('')

  const resultats = computed<T[]>(() => {
    const elements = collection()
    const termes = Normaliser(requete.value).split(/\s+/).filter(Boolean)
    if (termes.length === 0) return elements

    return elements
      .map((element) => {
        const textes = champs.map((champ) => ({
          texte: Normaliser(champ.valeur(element)),
          poids: champ.poids,
        }))

        let score = 0
        for (const terme of termes) {
          const gain = textes.reduce(
            (somme, t) => (t.texte.includes(terme) ? somme + t.poids : somme),
            0
          )
          if (gain === 0) return { element, score: 0 } // chaque terme doit être trouvé quelque part
          score += gain
        }
        return { element, score }
      })
      .filter((resultat) => resultat.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((resultat) => resultat.element)
  })

  return { requete, resultats }
}
