import { defineStore } from 'pinia'

export const fenetres_store = defineStore('fenetres', {
  state: () => ({
    pile: [] as string[],
    reduites: [] as string[],
    fichiers_en_attente: {} as Record<string, string[]>, // id d'application -> chemins à ouvrir
  }),

  getters: {
    est_ouverte:      (e) => (id: string) => e.pile.includes(id),
    est_reduite:      (e) => (id: string) => e.reduites.includes(id),
    z_index:          (e) => (id: string) => e.pile.indexOf(id),
    au_premier_plan:  (e): string | null  => e.pile.filter((id) => !e.reduites.includes(id)).at(-1) ?? null,
    ordre_rendu:      (e): string[]       => [...e.pile].sort(),
  },

  actions: {
    ouvrir(id: string) {
      if (this.au_premier_plan === id) return;
      this.reduites = this.reduites.filter((i) => i !== id);
      this.pile = [...this.pile.filter((i) => i !== id), id];
    },
    fermer(id: string) {
      this.pile = this.pile.filter((i) => i !== id);
      this.reduites = this.reduites.filter((i) => i !== id);
      delete this.fichiers_en_attente[id];
    },
    reduire(id: string) {
      if (!this.reduites.includes(id)) this.reduites.push(id);
    },
    basculer_depuis_barre(id: string) {
      if (this.au_premier_plan === id) this.reduire(id);
      else this.ouvrir(id);
    },

    // Ouvre une application en lui demandant d'ouvrir un fichier
    ouvrir_avec(id: string, chemin: string) {
      this.fichiers_en_attente[id] = [...(this.fichiers_en_attente[id] ?? []), chemin];
      this.ouvrir(id);
    },
    // Appelée par l'application elle-même : renvoie les fichiers demandés et vide la file
    consommer_attente(id: string): string[] {
      const chemins = this.fichiers_en_attente[id] ?? [];
      delete this.fichiers_en_attente[id];
      return chemins;
    },
  },
})
