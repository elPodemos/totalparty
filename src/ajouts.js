import { SUPPLEMENT } from './supplement.js'
import { THEMES_PLUS } from './themes-plus.js'

const AJOUTS = { ...SUPPLEMENT, ...THEMES_PLUS }

// Ajoute les cartes de supplement.js et themes-plus.js à la suite de celles d'un jeu.
// base : thème > niveau > liste. cle : 'v', 'a', 'tp', 'qs' ou 'jj'.
export const complete = (base, cle) =>
  Object.fromEntries(Object.entries(AJOUTS).map(([t, niveaux]) => [t, niveaux.map((n, i) => [...(base[t]?.[i] ?? []), ...n[cle]])]))
