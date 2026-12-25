import { defineAsyncComponent } from 'vue'
import type { Component } from 'vue'
import type { InfoApp, Application } from "./interfaces";

const info_apps  = import.meta.glob<InfoApp>('./*/app.ts', { eager: true, import: 'default' });
const composents = import.meta.glob<Component>('./*/App.vue', { import: 'default' });
const icons      = import.meta.glob<string>('./*/icon.png', { eager: true, query: '?url', import: 'default' })

export const applications: Application[] = Object.entries(info_apps).map(([chemin, info_app]) => {
  const dossier = chemin.replace('/app.ts', '')
  return {
    ...info_app,
    component: defineAsyncComponent(composents[`${dossier}/App.vue`]),
    icon: icons[`${dossier}/icon.png`] ?? null,
  }
})

export const applications_par_id: Record<string, Application> = Object.fromEntries(applications.map((a) => [a.id, a]))
