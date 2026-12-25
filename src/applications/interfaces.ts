import type { Component } from "vue";

export interface InfoApp {
  id: string;
  titre: string;
  descrition: string;
  est_epingler: boolean;
  lancer_au_demarrage?: boolean;
  categorie?: string;
  est_panneau?: boolean;
}

export interface Application extends InfoApp {
  component: Component;
  icon: string | null;
}
