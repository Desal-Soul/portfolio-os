import type {
  NoeudDossierVfs,
  NoeudFichierVfs,
  NoeudLienSymboliqueVfs,
  NoeudVfs,
  PermissionsVfs,
} from './types';
import { ExtraireDossierParent, ExtraireNomBase, ResoudreChemin } from './chemin';
import { CreerNoeudsInitiaux } from './donnees_initiales';

export interface ResultatOperationVfs<T = void> {
  ok: boolean;
  erreur?: string;
  donnees?: T;
}

export class SystemeFichiersVirtuel {
  private noeuds: Record<string, NoeudVfs>;
  private dossier_maison: string;
  private proprietaire_defaut: string;
  private groupe_defaut: string;

  constructor(options?: {
    noeuds_initiaux?: Record<string, NoeudVfs>;
    dossier_maison?: string;
    proprietaire_defaut?: string;
    groupe_defaut?: string;
  }) {
    this.dossier_maison = options?.dossier_maison ?? '/home/desal';
    this.proprietaire_defaut = options?.proprietaire_defaut ?? 'desal';
    this.groupe_defaut = options?.groupe_defaut ?? 'utilisateurs';
    this.noeuds = options?.noeuds_initiaux ?? CreerNoeudsInitiaux();
  }

  public Resoudre(chemin_entree: string, dossier_courant: string): string {
    return ResoudreChemin(chemin_entree, dossier_courant, this.dossier_maison);
  }

  public ObtenirNoeudBrut(chemin_canonique: string): NoeudVfs | undefined {
    return this.noeuds[chemin_canonique];
  }

  public ObtenirNoeud(
    chemin_canonique: string,
    suivre_liens = true,
    profondeur_max = 16
  ): NoeudVfs | undefined {
    let chemin_actuel = chemin_canonique;
    let profondeur = 0;

    while (profondeur < profondeur_max) {
      const noeud = this.noeuds[chemin_actuel];
      if (!noeud) return undefined;

      if (noeud.type !== 'lien_symbolique' || !suivre_liens) {
        return noeud;
      }

      const dossier_parent = ExtraireDossierParent(chemin_actuel);
      chemin_actuel = ResoudreChemin(noeud.cible, dossier_parent, this.dossier_maison);
      profondeur += 1;
    }

    return undefined;
  }

  public Existe(chemin_canonique: string, suivre_liens = true): boolean {
    return this.ObtenirNoeud(chemin_canonique, suivre_liens) !== undefined;
  }

  public EstDossier(chemin_canonique: string, suivre_liens = true): boolean {
    return this.ObtenirNoeud(chemin_canonique, suivre_liens)?.type === 'dossier';
  }

  public EstFichier(chemin_canonique: string, suivre_liens = true): boolean {
    return this.ObtenirNoeud(chemin_canonique, suivre_liens)?.type === 'fichier';
  }

  public ListerDossier(chemin_canonique: string): ResultatOperationVfs<NoeudVfs[]> {
    const noeud = this.ObtenirNoeud(chemin_canonique, true);
    if (!noeud) {
      return { ok: false, erreur: `impossible d'accéder à '${chemin_canonique}': Aucun fichier ou dossier de ce nom` };
    }
    if (noeud.type !== 'dossier') {
      return { ok: false, erreur: `impossible de lister '${chemin_canonique}': N'est pas un dossier` };
    }

    const enfants: NoeudVfs[] = [];
    for (const chemin_enfant of noeud.enfants) {
      const enfant = this.noeuds[chemin_enfant];
      if (enfant) enfants.push(enfant);
    }

    enfants.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    return { ok: true, donnees: enfants };
  }

  public LireFichier(chemin_canonique: string): ResultatOperationVfs<string> {
    const noeud = this.ObtenirNoeud(chemin_canonique, true);
    if (!noeud) {
      return { ok: false, erreur: `${chemin_canonique}: Aucun fichier ou dossier de ce nom` };
    }
    if (noeud.type !== 'fichier') {
      return { ok: false, erreur: `${chemin_canonique}: Est un dossier` };
    }
    return { ok: true, donnees: noeud.contenu };
  }

  public EcrireFichier(
    chemin_canonique: string,
    contenu: string,
    mode_ajout = false,
    permissions?: PermissionsVfs
  ): ResultatOperationVfs<NoeudFichierVfs> {
    if (chemin_canonique === '/') {
      return { ok: false, erreur: `/: Est un dossier` };
    }

    const dossier_parent = ExtraireDossierParent(chemin_canonique);
    const parent = this.ObtenirNoeud(dossier_parent, true);
    if (!parent || parent.type !== 'dossier') {
      return { ok: false, erreur: `${chemin_canonique}: Aucun fichier ou dossier de ce nom` };
    }

    const existant_brut = this.ObtenirNoeudBrut(chemin_canonique);
    if (existant_brut && existant_brut.type === 'dossier') {
      return { ok: false, erreur: `${chemin_canonique}: Est un dossier` };
    }

    const horodatage = Date.now();
    const contenu_final =
      mode_ajout && existant_brut?.type === 'fichier'
        ? `${existant_brut.contenu}${contenu}`
        : contenu;

    const taille_octets = new TextEncoder().encode(contenu_final).length;
    const nom = ExtraireNomBase(chemin_canonique);

    const fichier: NoeudFichierVfs = {
      nom,
      chemin: chemin_canonique,
      type: 'fichier',
      permissions: permissions ??
        existant_brut?.permissions ?? {
          proprietaire: this.proprietaire_defaut,
          groupe: this.groupe_defaut,
          mode: 'rw-r--r--',
        },
      taille: taille_octets,
      date_creation: existant_brut?.date_creation ?? horodatage,
      date_modification: horodatage,
      contenu: contenu_final,
      metadonnees: existant_brut?.metadonnees,
    };

    this.noeuds[chemin_canonique] = fichier;
    this.AttacherEnfantAuParent(dossier_parent, chemin_canonique, horodatage);

    return { ok: true, donnees: fichier };
  }

  public CreerDossier(
    chemin_canonique: string,
    creer_parents = false,
    permissions?: PermissionsVfs
  ): ResultatOperationVfs<NoeudDossierVfs> {
    if (chemin_canonique === '/') {
      return { ok: false, erreur: `impossible de créer le dossier « / » : Le fichier existe` };
    }

    const existant = this.ObtenirNoeudBrut(chemin_canonique);
    if (existant) {
      if (creer_parents && existant.type === 'dossier') {
        return { ok: true, donnees: existant };
      }
      return { ok: false, erreur: `impossible de créer le dossier « ${chemin_canonique} » : Le fichier existe` };
    }

    const dossier_parent = ExtraireDossierParent(chemin_canonique);
    let parent = this.ObtenirNoeud(dossier_parent, true);

    if (!parent) {
      if (!creer_parents) {
        return {
          ok: false,
          erreur: `impossible de créer le dossier « ${chemin_canonique} » : Aucun fichier ou dossier de ce nom`,
        };
      }
      const resultat_parent = this.CreerDossier(dossier_parent, true, permissions);
      if (!resultat_parent.ok || !resultat_parent.donnees) {
        return { ok: false, erreur: resultat_parent.erreur };
      }
      parent = resultat_parent.donnees;
    }

    if (parent.type !== 'dossier') {
      return { ok: false, erreur: `impossible de créer le dossier « ${chemin_canonique} » : N'est pas un dossier` };
    }

    const horodatage = Date.now();
    const nouveau_dossier: NoeudDossierVfs = {
      nom: ExtraireNomBase(chemin_canonique),
      chemin: chemin_canonique,
      type: 'dossier',
      permissions: permissions ?? {
        proprietaire: this.proprietaire_defaut,
        groupe: this.groupe_defaut,
        mode: 'rwxr-xr-x',
      },
      taille: 4096,
      date_creation: horodatage,
      date_modification: horodatage,
      enfants: [],
    };

    this.noeuds[chemin_canonique] = nouveau_dossier;
    this.AttacherEnfantAuParent(dossier_parent, chemin_canonique, horodatage);

    return { ok: true, donnees: nouveau_dossier };
  }

  public CreerLienSymbolique(
    cible: string,
    chemin_lien: string
  ): ResultatOperationVfs<NoeudLienSymboliqueVfs> {
    if (chemin_lien === '/') {
      return { ok: false, erreur: `impossible de créer le lien symbolique '/': Le fichier existe` };
    }
    if (this.ObtenirNoeudBrut(chemin_lien)) {
      return { ok: false, erreur: `impossible de créer le lien symbolique '${chemin_lien}': Le fichier existe` };
    }

    const dossier_parent = ExtraireDossierParent(chemin_lien);
    const parent = this.ObtenirNoeud(dossier_parent, true);
    if (!parent || parent.type !== 'dossier') {
      return {
        ok: false,
        erreur: `impossible de créer le lien symbolique '${chemin_lien}': Aucun fichier ou dossier de ce nom`,
      };
    }

    const horodatage = Date.now();
    const lien: NoeudLienSymboliqueVfs = {
      nom: ExtraireNomBase(chemin_lien),
      chemin: chemin_lien,
      type: 'lien_symbolique',
      permissions: {
        proprietaire: this.proprietaire_defaut,
        groupe: this.groupe_defaut,
        mode: 'rwxrwxrwx',
      },
      taille: cible.length,
      date_creation: horodatage,
      date_modification: horodatage,
      cible,
    };

    this.noeuds[chemin_lien] = lien;
    this.AttacherEnfantAuParent(dossier_parent, chemin_lien, horodatage);
    return { ok: true, donnees: lien };
  }

  public SupprimerNoeud(
    chemin_canonique: string,
    recursif = false,
    forcer = false
  ): ResultatOperationVfs<string[]> {
    if (chemin_canonique === '/') {
      return { ok: false, erreur: `impossible de supprimer '/': Opération non permise` };
    }

    const noeud = this.ObtenirNoeudBrut(chemin_canonique);
    if (!noeud) {
      if (forcer) return { ok: true, donnees: [] };
      return { ok: false, erreur: `impossible de supprimer '${chemin_canonique}': Aucun fichier ou dossier de ce nom` };
    }

    const chemins_supprimes: string[] = [];

    if (noeud.type === 'dossier') {
      if (noeud.enfants.length > 0 && !recursif) {
        return { ok: false, erreur: `impossible de supprimer '${chemin_canonique}': Le dossier n'est pas vide` };
      }

      for (const chemin_enfant of [...noeud.enfants]) {
        const res_enfant = this.SupprimerNoeud(chemin_enfant, recursif, forcer);
        if (!res_enfant.ok) return res_enfant;
        if (res_enfant.donnees) chemins_supprimes.push(...res_enfant.donnees);
      }
    }

    const dossier_parent = ExtraireDossierParent(chemin_canonique);
    this.DetacherEnfantDuParent(dossier_parent, chemin_canonique);
    delete this.noeuds[chemin_canonique];
    chemins_supprimes.push(chemin_canonique);

    return { ok: true, donnees: chemins_supprimes };
  }

  public CopierNoeud(
    chemin_source: string,
    chemin_destination: string,
    recursif = false
  ): ResultatOperationVfs<string[]> {
    const source = this.ObtenirNoeudBrut(chemin_source);
    if (!source) {
      return { ok: false, erreur: `impossible d'évaluer '${chemin_source}': Aucun fichier ou dossier de ce nom` };
    }

    let cible_finale = chemin_destination;
    const dest_existant = this.ObtenirNoeud(chemin_destination, true);
    if (dest_existant && dest_existant.type === 'dossier') {
      cible_finale =
        chemin_destination === '/' ? `/${source.nom}` : `${chemin_destination}/${source.nom}`;
    }

    if (cible_finale === source.chemin || cible_finale.startsWith(`${source.chemin}/`)) {
      return {
        ok: false,
        erreur: `impossible de copier '${source.chemin}' vers '${cible_finale}': Copie circulaire`,
      };
    }

    const chemins_modifies: string[] = [];

    if (source.type === 'fichier') {
      const res = this.EcrireFichier(cible_finale, source.contenu, false, { ...source.permissions });
      if (!res.ok) return { ok: false, erreur: res.erreur };
      chemins_modifies.push(cible_finale);
      return { ok: true, donnees: chemins_modifies };
    }

    if (source.type === 'lien_symbolique') {
      const res = this.CreerLienSymbolique(source.cible, cible_finale);
      if (!res.ok) return { ok: false, erreur: res.erreur };
      chemins_modifies.push(cible_finale);
      return { ok: true, donnees: chemins_modifies };
    }

    if (source.type === 'dossier') {
      if (!recursif) {
        return { ok: false, erreur: `-r non spécifié ; omission du dossier '${source.chemin}'` };
      }

      const res_dossier = this.CreerDossier(cible_finale, true, { ...source.permissions });
      if (!res_dossier.ok) return { ok: false, erreur: res_dossier.erreur };
      chemins_modifies.push(cible_finale);

      for (const chemin_enfant of source.enfants) {
        const nom_enfant = ExtraireNomBase(chemin_enfant);
        const dest_enfant = cible_finale === '/' ? `/${nom_enfant}` : `${cible_finale}/${nom_enfant}`;
        const res_enfant = this.CopierNoeud(chemin_enfant, dest_enfant, true);
        if (!res_enfant.ok) return res_enfant;
        if (res_enfant.donnees) chemins_modifies.push(...res_enfant.donnees);
      }

      return { ok: true, donnees: chemins_modifies };
    }

    return { ok: false, erreur: `Type de nœud non pris en charge` };
  }

  public DeplacerNoeud(
    chemin_source: string,
    chemin_destination: string
  ): ResultatOperationVfs<string[]> {
    if (chemin_source === '/') {
      return { ok: false, erreur: `impossible de déplacer '/': Opération non permise` };
    }
    const source = this.ObtenirNoeudBrut(chemin_source);
    if (!source) {
      return { ok: false, erreur: `impossible d'évaluer '${chemin_source}': Aucun fichier ou dossier de ce nom` };
    }

    let cible_finale = chemin_destination;
    const dest_existant = this.ObtenirNoeud(chemin_destination, true);
    if (dest_existant && dest_existant.type === 'dossier') {
      cible_finale =
        chemin_destination === '/' ? `/${source.nom}` : `${chemin_destination}/${source.nom}`;
    }

    if (cible_finale === source.chemin) {
      return { ok: true, donnees: [cible_finale] };
    }

    const res_copie = this.CopierNoeud(chemin_source, cible_finale, true);
    if (!res_copie.ok) return res_copie;

    const res_suppression = this.SupprimerNoeud(chemin_source, true, false);
    if (!res_suppression.ok) return res_suppression;

    return {
      ok: true,
      donnees: [...(res_copie.donnees ?? []), ...(res_suppression.donnees ?? [])],
    };
  }

  public ExporterEtat(): Record<string, NoeudVfs> {
    return structuredClone(this.noeuds);
  }

  public ImporterEtat(noeuds: Record<string, NoeudVfs>): void {
    this.noeuds = structuredClone(noeuds);
  }

  private AttacherEnfantAuParent(
    chemin_parent: string,
    chemin_enfant: string,
    horodatage: number
  ): void {
    const parent = this.noeuds[chemin_parent];
    if (!parent || parent.type !== 'dossier') return;
    if (!parent.enfants.includes(chemin_enfant)) {
      parent.enfants.push(chemin_enfant);
    }
    parent.date_modification = horodatage;
  }

  private DetacherEnfantDuParent(chemin_parent: string, chemin_enfant: string): void {
    const parent = this.noeuds[chemin_parent];
    if (!parent || parent.type !== 'dossier') return;
    parent.enfants = parent.enfants.filter((c) => c !== chemin_enfant);
    parent.date_modification = Date.now();
  }
}
