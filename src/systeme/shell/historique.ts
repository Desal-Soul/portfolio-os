export interface OptionsHistorique {
  taille_max?: number;
  ignorer_doublons_consecutifs?: boolean;
  entrees_initiales?: string[];
}

export class HistoriqueShell {
  private entrees: string[];
  private index_navigation: number;
  private brouillon_saisie: string;
  private taille_max: number;
  private ignorer_doublons_consecutifs: boolean;

  constructor(options?: OptionsHistorique) {
    this.taille_max = options?.taille_max ?? 500;
    this.ignorer_doublons_consecutifs = options?.ignorer_doublons_consecutifs ?? true;
    this.entrees = [...(options?.entrees_initiales ?? [])].slice(-this.taille_max);
    this.index_navigation = this.entrees.length;
    this.brouillon_saisie = '';
  }

  public AjouterCommande(ligne_commande: string): void {
    const commande_propre = ligne_commande.trim();
    if (!commande_propre) {
      this.ReinitialiserNavigation();
      return;
    }

    if (
      this.ignorer_doublons_consecutifs &&
      this.entrees.at(-1) === commande_propre
    ) {
      this.ReinitialiserNavigation();
      return;
    }

    this.entrees.push(commande_propre);
    if (this.entrees.length > this.taille_max) {
      this.entrees.shift();
    }

    this.ReinitialiserNavigation();
  }

  public Precedente(saisie_actuelle = ''): string | null {
    if (this.entrees.length === 0) return null;

    if (this.index_navigation === this.entrees.length) {
      this.brouillon_saisie = saisie_actuelle;
    }

    if (this.index_navigation > 0) {
      this.index_navigation -= 1;
      return this.entrees[this.index_navigation] ?? null;
    }

    return this.entrees[0] ?? null;
  }

  public Suivante(): string | null {
    if (this.entrees.length === 0) return null;

    if (this.index_navigation < this.entrees.length - 1) {
      this.index_navigation += 1;
      return this.entrees[this.index_navigation] ?? '';
    }

    this.index_navigation = this.entrees.length;
    return this.brouillon_saisie;
  }

  public ReinitialiserNavigation(): void {
    this.index_navigation = this.entrees.length;
    this.brouillon_saisie = '';
  }

  public ObtenirEntrees(): string[] {
    return [...this.entrees];
  }

  public Effacer(): void {
    this.entrees = [];
    this.ReinitialiserNavigation();
  }

  public Exporter(): string[] {
    return [...this.entrees];
  }

  public Importer(entrees: string[]): void {
    this.entrees = [...entrees].slice(-this.taille_max);
    this.ReinitialiserNavigation();
  }
}
