// Règles du jeu, sans affichage ni réseau. La télé est la seule à faire tourner ce fichier.
import { CONTENU, DUELS, GAGES, GAGES_TP, JOKERS, SURPRISES, THEMES } from './contenu.js'
import { PREFERES } from './preferes.js'
import { SUSCEPTIBLES } from './susceptible.js'
import { JAMAIS } from './jamais.js'
import { AVATARS } from './avatars.js'

export const MAX_JOUEURS = 12
export const MIN_JOUEURS = 2
export const DUREES = [10, 20, 0]
export const VERSION = 5
export const JEUX = [
  { id: 'av', nom: 'Action ou vérité', desc: 'La roue désigne, tu assumes' },
  { id: 'tp', nom: 'Tu préfères', desc: 'Deux choix, chacun son camp' },
  { id: 'qs', nom: 'Qui est le plus susceptible', desc: 'Votez pour quelqu’un' },
  { id: 'jj', nom: 'Je n’ai jamais', desc: 'Avoue en secret' },
]
export const TEMPS_VOTE = 30 // secondes

// Tout ce que l'hôte peut régler, avec la valeur de départ.
export const REGLAGES = {
  jeu: 'av',
  mode: 'tous', // 'un' : seul le téléphone de l'hôte, 'tous' : chacun le sien
  niveau: 0,
  themes: THEMES.map((t) => t.id),
  duree: 10,
  surprises: 1, // 0 jamais, 1 parfois, 2 souvent
  typesSurprise: SURPRISES.map((s) => s.id),
  jokers: 1, // par joueur, 0 à 3
  typesJoker: JOKERS.map((j) => j.id),
  minorite: true, // tu préfères : la minorité prend un gage
  gageElu: true, // plus susceptible : l'élu prend un gage
  vies: 5, // je n'ai jamais : à zéro vie, un gage (0 = sans vies)
  anecdote: true, // je n'ai jamais : un coupable au hasard raconte
  autoVote: true, // plus susceptible : on peut voter pour soi
  alcool: false,
  skip: true, // sinon on fait le défi ou on prend un gage
  chronos: true,
  anonyme: false,
  reactions: true,
  sons: true,
  animations: true,
}
const VALEURS = { jeu: JEUX.map((j) => j.id), mode: ['un', 'tous'], niveau: [0, 1, 2], duree: DUREES, surprises: [0, 1, 2], jokers: [0, 1, 2, 3], vies: [0, 3, 5, 10] }
const LISTES = { themes: THEMES, typesSurprise: SURPRISES, typesJoker: JOKERS }
export const reglagesDe = (g) => Object.fromEntries(Object.keys(REGLAGES).map((k) => [k, g[k]]))

// Réglages gardés d'une soirée à l'autre. Un thème ajouté au jeu depuis arrive coché.
const ANCIENS = ['amour', 'honte', 'potes', 'tel', 'talents', 'absurde', 'secrets'] // avant que « connus » soit noté
export const aGarder = (g) => ({ ...reglagesDe(g), connus: THEMES.map((t) => t.id) })
export function reprend(gardes) {
  if (!gardes) return {}
  const { connus = ANCIENS, ...r } = gardes
  if (r.themes) r.themes = THEMES.map((t) => t.id).filter((id) => r.themes.includes(id) || !connus.includes(id))
  return r
}
const CHANCE = [0, 0.2, 0.45]
export const EMOJIS = ['😂', '😱', '🔥', '👏', '🙈', '🍅']

export function nouvellePartie(code, reglages) {
  return {
    ...structuredCloneSimple(REGLAGES),
    ...reglages,
    v: VERSION,
    code,
    // lobby | roue | spin | surprise | choix | carte | vote | verdict | designer | peine | gage | recap
    // tu préfères : question | resultat | sanction | recap
    phase: 'lobby',
    hote: null,
    joueurs: [],
    tour: 0, // augmente à chaque passage de joueur
    manche: 1, // une manche = tout le monde est passé une fois
    passes: [],
    actif: null, // qui fait le défi
    tourDe: null, // à qui était le tour (différent après un renvoi)
    surprise: null, // { type, autre }
    peine: null, // { qui, fois } : gage ou gorgées à choisir
    lanceur: null,
    pref: null, // { a, b, votes, fin } : question de « tu préfères »
    accords: {}, // paires de joueurs : [fois d'accord, fois comparées]
    dernier: null,
    carte: null,
    vote: null,
    verdict: null,
    gage: null,
    debut: 0,
    titres: null,
  }
}

const structuredCloneSimple = (o) => JSON.parse(JSON.stringify(o)) // vieux navigateurs de télé

export const joueur = (g, id) => g.joueurs.find((j) => j.id === id)
export const joueurDuTel = (g, tel) => g.joueurs.find((j) => j.tel && j.tel === tel)
export const estHote = (g, tel) => !!g.hote && joueurDuTel(g, tel)?.id === g.hote
export const nettoieNom = (n) => String(n ?? '').replace(/\s+/g, ' ').trim().slice(0, 14)
const memeNom = (a, b) => a.toLocaleLowerCase('fr') === b.toLocaleLowerCase('fr')

// Peut agir pour le joueur `id` : lui-même (si chacun a son tél), ou l'hôte.
export const peutAgir = (g, tel, id) =>
  estHote(g, tel) || (g.mode === 'tous' && !!id && joueurDuTel(g, tel)?.id === id)

const stats0 = () => ({ action: 0, verite: 0, skip: 0, gage: 0, gorgees: 0, cible: 0, duel: 0, rebelle: 0, mouton: 0, elu: 0, narcisse: 0, coupable: 0, sage: 0 })
const jokersDepart = (g) => (g.typesJoker.length ? g.jokers : 0)

function avatarLibre(g, voulu, sauf) {
  const pris = new Set(g.joueurs.filter((j) => j.id !== sauf).map((j) => j.avatar))
  const ids = AVATARS.map((a) => a.id)
  if (ids.includes(voulu) && !pris.has(voulu)) return voulu
  return ids.find((i) => !pris.has(i))
}

function ajoute(g, nom, avatar, tel, ctx) {
  nom = nettoieNom(nom)
  if (!nom || g.joueurs.length >= MAX_JOUEURS) return null
  let libre = nom
  for (let i = 2; g.joueurs.some((j) => memeNom(j.nom, libre)); i++) libre = nom.slice(0, 12) + ' ' + i
  const j = {
    id: 'j' + Math.floor(ctx.rand() * 1e9).toString(36) + g.joueurs.length,
    nom: libre,
    avatar: avatarLibre(g, avatar),
    tel: tel || null,
    stats: stats0(),
    jokers: jokersDepart(g),
    vies: g.vies,
  }
  g.joueurs.push(j)
  return j
}

const parmi = (liste, rand) => liste[Math.floor(rand() * liste.length)]

// Tire un élément jamais vu ; quand tout est vu, on oublie et on recommence.
function tire(pool, ctx) {
  let frais = pool.filter((c) => !ctx.vus.has(c.id))
  if (!frais.length) {
    pool.forEach((c) => ctx.vus.delete(c.id))
    frais = pool
  }
  const c = parmi(frais, ctx.rand)
  ctx.vus.add(c.id)
  return c
}

export function cartes(niveau, themes, type) {
  return themes.flatMap((t) =>
    CONTENU[t][niveau][type === 'action' ? 'a' : 'v'].map((brut, i) => {
      const [texte, sec] = brut.split('|')
      return { id: `${t}-${niveau}-${type[0]}${i}`, theme: t, type, texte, sec: sec ? +sec : 0 }
    }),
  )
}

const VOYELLE = /^[aeiouyàâäéèêëîïôöùûüh]/i
export function remplit(texte, nom) {
  const e = VOYELLE.test(nom)
  return texte
    .replace(/\b([Dd])e \{j\}/g, (_, d) => (e ? `${d}'${nom}` : `${d}e ${nom}`))
    .replace(/\b([Qq])ue \{j\}/g, (_, q) => (e ? `${q}u'${nom}` : `${q}ue ${nom}`))
    .replaceAll('{j}', nom)
}

const duels = (niveau) =>
  DUELS[niveau].map((brut, i) => {
    const [texte, sec] = brut.split('|')
    return { id: `duel-${niveau}-${i}`, theme: 'duel', type: 'duel', texte, sec: sec ? +sec : 0 }
  })

// Qui peut décider pour ce tour : la surprise « choix volé » change de main.
export const choisisseur = (g) => (g.surprise?.type === 'inverse' ? g.surprise.autre : g.actif)
const auHasard = (g, rand, sauf) => parmi(g.joueurs.filter((j) => j.id !== sauf), rand).id

function pioche(g, type, ctx) {
  const special = ['tous', 'duo', 'duel'].includes(g.surprise?.type) ? g.surprise.type : null
  let pool = type === 'duel' ? duels(g.niveau) : cartes(g.niveau, g.themes, type)
  if (special && type !== 'duel') {
    // À plusieurs, il faut une carte sans cible ; à défaut dans ces thèmes, on prend dans les autres.
    const libre = (c) => !c.texte.includes('{j}')
    pool = pool.filter(libre)
    if (!pool.length) pool = cartes(g.niveau, THEMES.map((t) => t.id), type).filter(libre)
  }
  const c = tire(pool, ctx)
  let cible = null
  if (special === 'duo' || special === 'duel') cible = g.surprise.autre
  else if (c.texte.includes('{j}')) {
    // On vise d'abord ceux qui ont été le moins visés.
    const autres = g.joueurs.filter((j) => j.id !== g.actif)
    const min = Math.min(...autres.map((j) => j.stats.cible))
    cible = parmi(autres.filter((x) => x.stats.cible === min), ctx.rand).id
  }
  g.carte = {
    ...c,
    brut: c.texte,
    texte: cible ? remplit(c.texte, joueur(g, cible).nom) : c.texte,
    sec: g.chronos ? c.sec : 0,
    cible,
    special,
    ...carteNeuve(g),
  }
  g.phase = 'carte'
}
// sansSkip : plus de vote possible. refuse : le vote a dit non. double : mise doublée.
const carteNeuve = (g) => ({ sansSkip: !g.skip, refuse: false, double: false, fin: 0, sonne: false })

const jokerPossible = (g, type) =>
  g.phase === 'carte' && !g.carte.special && !g.carte.double && g.typesJoker.includes(type) && joueur(g, g.actif).jokers > 0
export const peutRenvoyer = (g) => jokerPossible(g, 'renvoi')
export const peutDoubler = (g) => jokerPossible(g, 'double') && !g.carte.refuse

function vide(g) {
  g.actif = g.tourDe = null
  g.carte = g.vote = g.verdict = g.gage = g.surprise = g.peine = g.pref = null
}

/* ---------- Tu préfères ---------- */

export const questions = (niveau, themes) =>
  themes.flatMap((t) =>
    PREFERES[t][niveau].map((brut, i) => {
      const [a, b] = brut.split(' | ')
      return { id: `tp-${t}-${niveau}-${i}`, a, b }
    }),
  )

export const suppositions = (niveau, themes) =>
  themes.flatMap((t) => SUSCEPTIBLES[t][niveau].map((texte, i) => ({ id: `qs-${t}-${niveau}-${i}`, texte })))

export const aveux = (niveau, themes) =>
  themes.flatMap((t) => JAMAIS[t][niveau].map((texte, i) => ({ id: `jj-${t}-${niveau}-${i}`, texte })))

// Votes que la télé et les téléphones ne doivent pas détailler. Dans « tu préfères », le gage trahit le camp.
export const votesSecrets = (g) => g.anonyme && !(g.jeu === 'tp' && g.minorite) && !(g.jeu === 'jj' && g.vies)

// Ceux dont on attend la réponse : pas les téléphones déconnectés.
export const attendus = (g, enLigne) => g.joueurs.filter((j) => g.mode === 'un' || !j.tel || enLigne.has(j.tel)).map((j) => j.id)

function versQuestion(g, ctx) {
  vide(g)
  g.tour++
  g.phase = 'question'
  g.pref = {
    ...tire({ tp: questions, qs: suppositions, jj: aveux }[g.jeu](g.niveau, g.themes), ctx),
    votes: {}, // tp : joueur > 'a' ou 'b'. qs : joueur > joueur
    voix: {}, // qs avec un seul téléphone : nombre de voix notées par l'hôte
    fin: g.chronos && g.mode === 'tous' ? ctx.now + TEMPS_VOTE * 1000 : 0,
  }
}

const camp = (g, val) => g.joueurs.filter((j) => g.pref.votes[j.id] === val).map((j) => j.id)

function reveleElus(g, ev) {
  const { votes, voix } = g.pref
  const scores = Object.fromEntries(g.joueurs.map((j) => [j.id, g.mode === 'un' ? voix[j.id] ?? 0 : 0]))
  if (g.mode !== 'un') Object.values(votes).forEach((id) => scores[id]++)
  const max = Math.max(...Object.values(scores))
  let elus = g.joueurs.filter((j) => max && scores[j.id] === max).map((j) => j.id)
  if (elus.length === g.joueurs.length) elus = [] // tout le monde à égalité : personne ne sort du lot
  elus.forEach((id) => joueur(g, id).stats.elu++)
  Object.entries(votes).forEach(([de, vers]) => {
    const st = joueur(g, de).stats
    if (de === vers) st.narcisse++
    if (elus.includes(vers)) st.mouton++
  })
  g.phase = 'resultat'
  Object.assign(g.pref, { fin: 0, scores, elus, perdants: g.gageElu ? [...elus] : [] })
  ev.push({ t: 'resultat' })
}

function reveleAveux(g, ctx, ev) {
  // Sans réponse (ou main baissée) : innocent.
  const coupables = g.joueurs.filter((j) => g.pref.votes[j.id] === 'oui')
  g.joueurs.forEach((j) => j.stats[coupables.includes(j) ? 'coupable' : 'sage']++)
  if (g.vies) coupables.forEach((j) => (j.vies = Math.max(0, j.vies - 1)))
  g.phase = 'resultat'
  Object.assign(g.pref, {
    fin: 0,
    nb: coupables.length,
    perdants: g.vies ? coupables.filter((j) => !j.vies).map((j) => j.id) : [],
    conteur: g.anecdote && !votesSecrets(g) && coupables.length ? parmi(coupables, ctx.rand).id : null,
  })
  ev.push({ t: 'resultat' })
}

function revele(g, ctx, ev) {
  if (g.jeu === 'jj') return reveleAveux(g, ctx, ev)
  if (g.jeu === 'qs') return reveleElus(g, ev)
  const [a, b] = [camp(g, 'a'), camp(g, 'b')]
  const petit = a.length < b.length ? a : b
  const grand = petit === a ? b : a
  // Égalité ou unanimité : pas de minorité.
  const perdants = a.length !== b.length ? petit : []
  g.phase = 'resultat'
  Object.assign(g.pref, { fin: 0, na: a.length, nb: b.length, perdants: g.minorite ? perdants : [] })
  if (perdants.length) {
    perdants.forEach((id) => joueur(g, id).stats.rebelle++)
    grand.forEach((id) => joueur(g, id).stats.mouton++)
  }
  const tous = [...a, ...b].sort()
  tous.forEach((x, i) =>
    tous.slice(i + 1).forEach((y) => {
      const p = (g.accords[x + ' ' + y] ??= [0, 0])
      if (g.pref.votes[x] === g.pref.votes[y]) p[0]++
      p[1]++
    }),
  )
  ev.push({ t: 'resultat' })
}

const toutVote = (g, ctx) => attendus(g, ctx.enLigne).every((id) => g.pref.votes[id])

function suitePref(g, ctx, ev) {
  if (tempsEcoule(g, ctx.now)) finPartie(g)
  else {
    versQuestion(g, ctx)
    ev.push({ t: 'carte' })
  }
}

// Les deux joueurs qui pensent le plus pareil, s'il y a assez de questions pour en juger.
export function ames(g) {
  const l = Object.entries(g.accords)
    .map(([k, [oui, n]]) => ({ duo: k.split(' '), oui, n }))
    .filter((p) => p.n >= 3 && p.oui > 0 && p.duo.every((id) => joueur(g, id)))
    .sort((x, y) => y.oui / y.n - x.oui / x.n || y.n - x.n)
  return l[0] ?? null
}

function finPartie(g) {
  g.phase = 'recap'
  vide(g)
  g.titres = titres(g)
}

// Donne un gage (ou deux), ou laisse choisir si les gorgées sont permises.
function punit(g, qui, fois, ctx, ev) {
  if (g.alcool) {
    g.peine = { qui, fois }
    g.phase = 'peine'
  } else donneGage(g, qui, fois, 'gage', ctx, ev)
}

function donneGage(g, qui, fois, val, ctx, ev) {
  const st = joueur(g, qui).stats
  if (val === 'gorgees' && g.alcool) {
    const n = (g.niveau + 2) * fois
    st.gorgees += n
    g.gage = { type: 'gorgees', qui, n }
  } else {
    st.gage += fois
    const pool = GAGES.map((texte, i) => ({ id: 'g' + i, texte }))
    const textes = [tire(pool, ctx).texte]
    if (fois > 1) textes.push(tire(pool.filter((c) => c.texte !== textes[0]), ctx).texte)
    g.gage = { type: 'gage', qui, textes }
  }
  g.peine = null
  g.phase = 'gage'
  ev.push({ t: 'gage' })
}

export const tempsEcoule = (g, now) => g.duree > 0 && now - g.debut >= g.duree * 60000

function versRoue(g) {
  g.phase = 'roue'
  vide(g)
  if (!joueur(g, g.lanceur)) g.lanceur = g.hote
}

function mancheFinie(g, now) {
  if (!g.joueurs.every((j) => g.passes.includes(j.id))) return false
  g.passes = []
  g.manche++
  if (!tempsEcoule(g, now)) return false
  finPartie(g)
  return true
}

function finTour(g, ctx) {
  const id = g.tourDe ?? g.actif
  g.passes.push(id)
  g.dernier = g.lanceur = id
  if (!mancheFinie(g, ctx.now)) versRoue(g)
}

function tireJoueur(g, rand) {
  let c = g.joueurs.filter((j) => !g.passes.includes(j.id))
  // Pas deux fois de suite, sauf à deux où ça deviendrait prévisible.
  if (g.joueurs.length > 2 && c.length > 1) c = c.filter((j) => j.id !== g.dernier)
  return parmi(c, rand).id
}

function retire(g, id, ctx, ev) {
  if (id === g.hote) return
  const i = g.joueurs.findIndex((j) => j.id === id)
  if (i < 0) return
  g.joueurs.splice(i, 1)
  g.passes = g.passes.filter((p) => p !== id)
  ev.push({ t: 'depart' })
  if (g.phase === 'lobby' || g.phase === 'recap') return
  if (g.joueurs.length < MIN_JOUEURS) return finPartie(g)
  if (g.pref) {
    delete g.pref.votes[id]
    delete g.pref.voix[id]
    if (g.jeu === 'qs') {
      // Ceux qui avaient voté pour cette personne doivent revoter.
      for (const k in g.pref.votes) if (g.pref.votes[k] === id) delete g.pref.votes[k]
      if (g.pref.elus) g.pref.elus = g.pref.elus.filter((p) => p !== id)
    }
    if (g.pref.conteur === id) g.pref.conteur = null
    if (g.phase === 'question') {
      if (g.mode === 'tous' && toutVote(g, ctx)) revele(g, ctx, ev)
    } else {
      g.pref.perdants = g.pref.perdants.filter((p) => p !== id)
      if (g.phase === 'sanction' && !g.pref.perdants.length) suitePref(g, ctx, ev)
    }
    return
  }
  if (g.actif === id) {
    if (g.tourDe && g.tourDe !== id && joueur(g, g.tourDe)) return finTour(g, ctx)
    if (!mancheFinie(g, ctx.now)) versRoue(g)
    return
  }
  if (!joueur(g, g.lanceur)) g.lanceur = g.hote
  if (g.gage?.qui === id || g.peine?.qui === id) return finTour(g, ctx)
  if (g.surprise?.autre === id) {
    // L'adversaire ou le partenaire est parti : le tour redevient normal.
    g.surprise = g.carte = g.vote = g.verdict = null
    if (g.phase !== 'gage' && g.phase !== 'peine') g.phase = 'choix'
  } else if (g.carte?.cible === id && ['carte', 'vote', 'verdict'].includes(g.phase)) {
    g.vote = g.verdict = null
    pioche(g, g.carte.type, ctx)
  } else if (g.phase === 'vote') {
    g.vote.votants = g.vote.votants.filter((v) => v !== id)
    delete g.vote.voix[id]
    if (!g.vote.votants.length) g.vote.main = true
    else depouille(g, ev, false)
  } else if (g.phase === 'roue' && mancheFinie(g, ctx.now)) return
}

function tranche(g, oui, non, ok, ev) {
  g.verdict = { ok, oui, non, voix: g.vote.main || g.anonyme ? null : { ...g.vote.voix } }
  g.phase = 'verdict'
  if (ok) joueur(g, g.actif).stats.skip++
  ev.push({ t: ok ? 'accepte' : 'refuse' })
}

function depouille(g, ev, force) {
  const { votants, voix } = g.vote
  if (!force && votants.some((v) => !voix[v])) return
  const oui = votants.filter((v) => voix[v] === 'oui').length
  const non = votants.filter((v) => voix[v] === 'non').length
  tranche(g, oui, non, oui >= non, ev) // égalité = on passe
}

/**
 * Applique un message. ctx = { now, rand, vus:Set, enLigne:Set<tel> }.
 * Retourne les événements à animer sur la télé.
 */
export function applique(g, m, ctx) {
  const ev = []
  const avant = g.phase
  const hote = estHote(g, m.tel)
  const moi = joueurDuTel(g, m.tel)
  // Un double appui, ou un message arrivé trop tard, ne doit rien déclencher.
  if (m.tour !== undefined && (m.tour !== g.tour || m.phase !== g.phase)) return ev

  switch (m.t) {
    case 'rejoindre': {
      if (moi) break
      const nom = nettoieNom(m.nom)
      const meme = g.joueurs.find((j) => memeNom(j.nom, nom))
      let j
      // Reprendre sa place : ajouté par l'hôte, ou téléphone déconnecté.
      if (meme && (!meme.tel || !ctx.enLigne.has(meme.tel))) {
        j = meme
        j.tel = m.tel
      } else j = ajoute(g, nom, m.avatar, m.tel, ctx)
      if (!j) break
      if (!g.hote || !joueur(g, g.hote)) g.hote = j.id
      ev.push({ t: 'arrivee', id: j.id })
      break
    }
    case 'profil': {
      if (!moi || g.phase !== 'lobby') break
      const nom = nettoieNom(m.nom)
      if (nom && !g.joueurs.some((j) => j !== moi && memeNom(j.nom, nom))) moi.nom = nom
      moi.avatar = avatarLibre(g, m.avatar, moi.id)
      break
    }
    case 'ajouter': {
      if (!hote) break
      const j = ajoute(g, m.nom, m.avatar, null, ctx)
      if (j) ev.push({ t: 'arrivee', id: j.id })
      break
    }
    case 'retirer':
      if (hote) retire(g, m.id, ctx, ev)
      break
    case 'donnerHote':
      if (hote && joueur(g, m.id)?.tel) g.hote = m.id
      break
    case 'prendreHote': {
      // Secours : l'hôte n'a plus de batterie.
      const h = joueur(g, g.hote)
      if (moi && (!h || !ctx.enLigne.has(h.tel))) g.hote = moi.id
      break
    }
    case 'regler': {
      if (!hote || g.phase !== 'lobby') break
      const { cle, val } = m
      if (LISTES[cle]) {
        if (LISTES[cle].some((x) => x.id === val))
          g[cle] = LISTES[cle].map((x) => x.id).filter((x) => (x === val) !== g[cle].includes(x))
      } else if (VALEURS[cle]) {
        if (!VALEURS[cle].includes(val)) break
        if (cle === 'niveau' && g.niveau !== val) ev.push({ t: 'niveau' })
        g[cle] = val
      } else if (typeof REGLAGES[cle] === 'boolean') g[cle] = !!val
      break
    }
    case 'demarrer':
      if (!hote || g.phase !== 'lobby' || g.joueurs.length < MIN_JOUEURS || !g.themes.length) break
      g.joueurs.forEach((j) => Object.assign(j, { stats: stats0(), jokers: jokersDepart(g), vies: g.vies }))
      Object.assign(g, { manche: 1, passes: [], dernier: null, lanceur: g.hote, debut: ctx.now, titres: null, accords: {}, surpriseAvant: false })
      if (g.jeu !== 'av') versQuestion(g, ctx)
      else {
        g.tour++
        versRoue(g)
      }
      ev.push({ t: 'debut' })
      break
    case 'preferer':
      if (g.phase !== 'question' || !joueur(g, m.id) || !peutAgir(g, m.tel, m.id)) break
      if (g.jeu === 'jj' ? !['oui', 'non'].includes(m.val) : g.jeu === 'tp' ? !['a', 'b'].includes(m.val) : g.mode === 'un' || !joueur(g, m.val) || (!g.autoVote && m.val === m.id)) break
      g.pref.votes[m.id] = m.val
      ev.push({ t: 'bulletin' })
      // Avec un seul téléphone, l'hôte peut corriger avant de révéler.
      if (g.mode === 'tous' && toutVote(g, ctx)) revele(g, ctx, ev)
      break
    case 'compter': {
      // Un seul téléphone : l'hôte note combien de doigts pointent chacun.
      if (g.phase !== 'question' || g.jeu !== 'qs' || g.mode !== 'un' || !hote || !joueur(g, m.id)) break
      const total = Object.values(g.pref.voix).reduce((a, n) => a + n, 0)
      const n = (g.pref.voix[m.id] ?? 0) + (m.val > 0 ? 1 : -1)
      if (n < 0 || (m.val > 0 && total >= g.joueurs.length)) break
      g.pref.voix[m.id] = n
      ev.push({ t: 'bulletin' })
      break
    }
    case 'reveler':
      if (g.phase === 'question' && hote) revele(g, ctx, ev)
      break
    case '_tempsVote':
      if (g.phase === 'question' && g.pref.fin) revele(g, ctx, ev)
      break
    case 'suivante':
      if (!hote || !['resultat', 'sanction'].includes(g.phase)) break
      if (g.phase === 'resultat' && g.pref.perdants.length) {
        g.pref.gage = tire(GAGES_TP.map((texte, i) => ({ id: 'g' + i, texte })), ctx).texte
        g.pref.perdants.forEach((id) => {
          joueur(g, id).stats.gage++
          joueur(g, id).vies = g.vies // on repart avec toutes ses vies
        })
        g.phase = 'sanction'
        ev.push({ t: 'gage' })
      } else suitePref(g, ctx, ev)
      break
    case 'lancer':
      if (g.phase !== 'roue' || !peutAgir(g, m.tel, g.lanceur)) break
      g.actif = tireJoueur(g, ctx.rand)
      g.tour++
      g.phase = 'spin'
      break
    case '_arrete':
      if (g.phase !== 'spin') break
      g.phase = 'choix'
      if (!g.surpriseAvant && ctx.rand() < CHANCE[g.surprises]) {
        const types = g.typesSurprise.filter(
          (t) => (t !== 'tous' || g.joueurs.length > 2) && (t !== 'cadeau' || jokersDepart(g) > 0),
        )
        if (types.length) {
          const type = parmi(types, ctx.rand)
          g.surprise = { type, autre: ['tous', 'cadeau'].includes(type) ? null : auHasard(g, ctx.rand, g.actif) }
          g.phase = 'surprise'
          if (type === 'cadeau') joueur(g, g.actif).jokers++
          ev.push({ t: 'surprise' })
        }
      }
      g.surpriseAvant = g.phase === 'surprise' // jamais deux tours de suite
      break
    case '_revele':
      if (g.phase !== 'surprise') break
      g.phase = 'choix'
      if (g.surprise.type !== 'duel') break
      pioche(g, 'duel', ctx)
      ev.push({ t: 'carte' })
      break
    case 'choisir':
      if (g.phase !== 'choix' || !peutAgir(g, m.tel, choisisseur(g)) || !['action', 'verite'].includes(m.val)) break
      pioche(g, m.val, ctx)
      ev.push({ t: 'carte' })
      break
    case 'chrono':
      if (g.phase !== 'carte' || !g.carte.sec || g.carte.fin || !peutAgir(g, m.tel, g.actif)) break
      g.carte.fin = ctx.now + g.carte.sec * 1000
      break
    case '_sonne':
      if (g.phase !== 'carte' || !g.carte.fin || g.carte.sonne) break
      g.carte.sonne = true
      ev.push({ t: 'sonne' })
      break
    case 'refuser':
      // La personne visée dit non : ni vote, ni gage, on change de carte.
      if (g.phase !== 'carte' || !g.carte.cible) break
      if (!peutAgir(g, m.tel, g.carte.cible)) break
      pioche(g, g.carte.type, ctx)
      ev.push({ t: 'carte' })
      break
    case 'fait': {
      if (!peutAgir(g, m.tel, g.actif)) break
      if (g.phase !== 'carte' || g.carte.special === 'duel') break
      const { type, cible, special, double } = g.carte
      if (special === 'tous') g.joueurs.forEach((j) => j.stats[type]++)
      else joueur(g, g.actif).stats[type]++
      if (special === 'duo') joueur(g, cible).stats[type]++
      else if (cible) joueur(g, cible).stats.cible++
      ev.push({ t: 'bravo', id: g.actif })
      if (double) g.phase = 'designer'
      else finTour(g, ctx)
      break
    }
    case 'fini': // gage terminé
      if (g.phase !== 'gage' || !peutAgir(g, m.tel, g.gage.qui)) break
      ev.push({ t: 'bravo', id: g.gage.qui })
      finTour(g, ctx)
      break
    case 'gagnant': {
      if (g.phase !== 'carte' || g.carte.special !== 'duel') break
      if (!peutAgir(g, m.tel, g.actif) && !peutAgir(g, m.tel, g.carte.cible)) break
      const duo = [g.actif, g.carte.cible]
      if (!duo.includes(m.val)) break
      duo.forEach((id) => joueur(g, id).stats.action++)
      joueur(g, m.val).stats.duel++
      ev.push({ t: 'bravo', id: m.val })
      punit(g, duo.find((id) => id !== m.val), 1, ctx, ev)
      break
    }
    case 'renvoyer': {
      if (!peutRenvoyer(g) || !peutAgir(g, m.tel, g.actif) || m.val === g.actif || !joueur(g, m.val)) break
      const de = g.actif
      joueur(g, de).jokers--
      g.tourDe ??= de
      g.actif = m.val
      Object.assign(g.carte, carteNeuve(g))
      if (g.carte.cible === g.actif) {
        // Le défi visait justement cette personne : on échange les rôles.
        g.carte.cible = de
        g.carte.texte = remplit(g.carte.brut, joueur(g, de).nom)
      }
      g.carte.de = de
      ev.push({ t: 'renvoi' })
      break
    }
    case 'doubler':
      if (!peutDoubler(g) || !peutAgir(g, m.tel, g.actif)) break
      joueur(g, g.actif).jokers--
      Object.assign(g.carte, { double: true, sansSkip: true })
      ev.push({ t: 'double' })
      break
    case 'designer':
      if (g.phase !== 'designer' || !peutAgir(g, m.tel, g.actif) || m.val === g.actif || !joueur(g, m.val)) break
      punit(g, m.val, 1, ctx, ev)
      break
    case 'peine':
      if (g.phase !== 'peine' || !peutAgir(g, m.tel, g.peine.qui)) break
      donneGage(g, g.peine.qui, g.peine.fois, m.val, ctx, ev)
      break
    case 'skip': {
      if (g.phase !== 'carte' || g.carte.sansSkip || g.carte.special === 'duel' || !peutAgir(g, m.tel, g.actif)) break
      const votants =
        g.mode === 'tous'
          ? g.joueurs.filter((j) => j.id !== g.actif && j.tel && ctx.enLigne.has(j.tel)).map((j) => j.id)
          : []
      g.vote = { votants, voix: {}, main: !votants.length }
      g.phase = 'vote'
      ev.push({ t: 'vote' })
      break
    }
    case 'voter':
      if (g.phase !== 'vote' || !moi || !g.vote.votants.includes(moi.id) || !['oui', 'non'].includes(m.val)) break
      g.vote.voix[moi.id] = m.val
      ev.push({ t: 'bulletin' })
      depouille(g, ev, false)
      break
    case 'clore': // l'hôte ferme le vote, ou donne le résultat à main levée
      if (g.phase !== 'vote' || !hote) break
      if (g.vote.main) tranche(g, 0, 0, m.val === 'oui', ev)
      else depouille(g, ev, true)
      break
    case '_suite':
      if (g.phase !== 'verdict') break
      if (g.verdict.ok) finTour(g, ctx)
      else {
        g.phase = 'carte'
        g.carte.sansSkip = g.carte.refuse = true
        g.vote = g.verdict = null
      }
      break
    case 'gage':
      if (g.phase !== 'carte' || !g.carte.sansSkip || g.carte.special === 'duel' || !peutAgir(g, m.tel, g.actif)) break
      donneGage(g, g.actif, g.carte.double ? 2 : 1, m.val, ctx, ev)
      break
    case 'absent': // l'hôte passe le tour de quelqu'un
      if (!hote || !g.actif || !['choix', 'carte', 'vote', 'designer', 'peine', 'gage'].includes(g.phase)) break
      finTour(g, ctx)
      break
    case 'terminer':
      if (hote && !['lobby', 'recap'].includes(g.phase)) finPartie(g)
      break
    case 'rejouer':
      if (!hote || g.phase !== 'recap') break
      g.phase = 'lobby'
      g.titres = null
      break
    case 'reaction':
      if (g.reactions && moi && EMOJIS.includes(m.val)) ev.push({ t: 'reaction', val: m.val, id: moi.id })
      break
  }
  if (avant !== 'recap' && g.phase === 'recap') ev.push({ t: 'recap' })
  return ev
}

const TITRES = [
  { cle: 'duel', nom: 'Gladiateur', d: (n) => `${n} duel${n > 1 ? 's' : ''} gagné${n > 1 ? 's' : ''}` },
  { cle: 'gage', nom: 'Aimant à gages', d: (n) => `${n} gage${n > 1 ? 's' : ''} au compteur` },
  { cle: 'skip', nom: "As de l'esquive", d: (n) => `${n} skip${n > 1 ? 's' : ''} accordé${n > 1 ? 's' : ''}` },
  { cle: 'gorgees', nom: 'Grande soif', d: (n) => `${n} gorgées` },
  { cle: 'action', nom: 'Tête brûlée', d: (n) => `${n} action${n > 1 ? 's' : ''} sans trembler` },
  { cle: 'verite', nom: 'Livre ouvert', d: (n) => `${n} vérité${n > 1 ? 's' : ''} balancée${n > 1 ? 's' : ''}` },
  { cle: 'cible', nom: 'Cible préférée', d: (n) => `dans ${n} défi${n > 1 ? 's' : ''} des autres` },
]
const TITRES_TP = [
  { cle: 'rebelle', nom: 'Esprit rebelle', d: (n) => `${n} fois à contre-courant` },
  { cle: 'mouton', nom: 'Voix du peuple', d: (n) => `${n} fois avec la majorité` },
  { cle: 'gage', nom: 'Aimant à gages', d: (n) => `${n} gage${n > 1 ? 's' : ''} au compteur` },
]
const TITRES_QS = [
  { cle: 'elu', nom: 'Star de la soirée', d: (n) => `en tête ${n} fois` },
  { cle: 'narcisse', nom: 'Assume totalement', d: (n) => `${n} vote${n > 1 ? 's' : ''} pour sa propre pomme` },
  { cle: 'mouton', nom: 'Fin limier', d: (n) => `${n} fois du même avis que le groupe` },
  { cle: 'gage', nom: 'Aimant à gages', d: (n) => `${n} gage${n > 1 ? 's' : ''} au compteur` },
]
const TITRES_JJ = [
  { cle: 'coupable', nom: 'A tout vécu', d: (n) => `${n} aveu${n > 1 ? 'x' : ''}` },
  { cle: 'sage', nom: 'Petit ange', d: (n) => `${n} fois innocent, paraît-il` },
  { cle: 'gage', nom: 'Aimant à gages', d: (n) => `${n} gage${n > 1 ? 's' : ''} au compteur` },
]
const LOTS = ['Force tranquille', 'Agent infiltré', 'Mystère de la soirée', 'Survie assurée', 'Sagesse incarnée', 'Regard qui juge', 'Calme suspect', 'Joker humain', 'Pilier de canapé', 'Légende discrète', 'Rire communicatif', 'Alibi en béton']

export function titres(g) {
  const res = {}
  const vote = g.jeu !== 'av'
  // En anonyme, le récap ne doit pas trahir les votes ni les aveux.
  const secret = vote && votesSecrets(g)
  const trahit = ['rebelle', 'mouton', 'narcisse', 'coupable', 'sage']
  for (const t of { av: TITRES, tp: TITRES_TP, qs: TITRES_QS, jj: TITRES_JJ }[g.jeu]) {
    if (secret && trahit.includes(t.cle)) continue
    const c = g.joueurs.filter((j) => !res[j.id] && j.stats[t.cle] > 0).sort((a, b) => b.stats[t.cle] - a.stats[t.cle])[0]
    if (!c) continue
    // Un titre se mérite : personne ne doit avoir fait mieux.
    if (g.joueurs.some((j) => j.stats[t.cle] > c.stats[t.cle])) continue
    res[c.id] = { nom: t.nom, detail: t.d(c.stats[t.cle]) }
  }
  let i = 0
  for (const j of g.joueurs)
    if (!res[j.id]) {
      const n = j.stats.action + j.stats.verite
      res[j.id] = { nom: LOTS[i++], detail: secret ? 'a gardé ses secrets' : g.jeu === 'jj' ? `${j.stats.coupable} aveu${j.stats.coupable > 1 ? 'x' : ''}` : vote ? 'a voté avec le cœur' : n ? `${n} défi${n > 1 ? 's' : ''} relevé${n > 1 ? 's' : ''}` : 'a surtout regardé' }
    }
  return res
}

// Ce que les téléphones reçoivent : le contenu des votes reste sur la télé.
export function etatPublic(g, enLigne) {
  return {
    ...g,
    vote: g.vote && { votants: g.vote.votants, main: g.vote.main, ont: Object.keys(g.vote.voix) },
    pref: g.pref && {
      ...g.pref,
      votes: g.phase === 'question' || votesSecrets(g) ? null : g.pref.votes,
      ont: Object.keys(g.pref.votes),
    },
    accords: null,
    joueurs: g.joueurs.map(({ stats, ...j }) => j), // les compteurs restent sur la télé
    enLigne: g.joueurs.filter((j) => j.tel && enLigne.has(j.tel)).map((j) => j.id),
  }
}
