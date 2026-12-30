// Règles du jeu, sans affichage ni réseau. La télé est la seule à faire tourner ce fichier.
import { CONTENU, GAGES, THEMES } from './contenu.js'
import { AVATARS } from './avatars.js'

export const MAX_JOUEURS = 8
export const MIN_JOUEURS = 2
export const DUREES = [10, 20, 0]
export const EMOJIS = ['😂', '😱', '🔥', '👏', '🙈', '🍅']

export function nouvellePartie(code) {
  return {
    code,
    phase: 'lobby', // lobby | roue | spin | choix | carte | vote | verdict | gage | recap
    mode: 'tous', // 'un' : seul le téléphone de l'hôte, 'tous' : chacun le sien
    niveau: 0,
    themes: THEMES.map((t) => t.id),
    alcool: false,
    anonyme: false,
    duree: 10,
    hote: null,
    joueurs: [],
    tour: 0, // augmente à chaque passage de joueur
    manche: 1, // une manche = tout le monde est passé une fois
    passes: [],
    actif: null,
    lanceur: null,
    dernier: null,
    carte: null,
    vote: null,
    verdict: null,
    gage: null,
    debut: 0,
    titres: null,
  }
}

export const joueur = (g, id) => g.joueurs.find((j) => j.id === id)
export const joueurDuTel = (g, tel) => g.joueurs.find((j) => j.tel && j.tel === tel)
export const estHote = (g, tel) => !!g.hote && joueurDuTel(g, tel)?.id === g.hote
export const nettoieNom = (n) => String(n ?? '').replace(/\s+/g, ' ').trim().slice(0, 14)
const memeNom = (a, b) => a.toLocaleLowerCase('fr') === b.toLocaleLowerCase('fr')

// Peut agir pour le joueur `id` : lui-même (si chacun a son tél), ou l'hôte.
export const peutAgir = (g, tel, id) =>
  estHote(g, tel) || (g.mode === 'tous' && !!id && joueurDuTel(g, tel)?.id === id)

const stats0 = () => ({ action: 0, verite: 0, skip: 0, gage: 0, gorgees: 0, cible: 0 })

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

function pioche(g, type, ctx) {
  const c = tire(cartes(g.niveau, g.themes, type), ctx)
  let cible = null
  let texte = c.texte
  if (texte.includes('{j}')) {
    // On vise d'abord ceux qui ont été le moins visés.
    const autres = g.joueurs.filter((j) => j.id !== g.actif)
    const min = Math.min(...autres.map((j) => j.stats.cible))
    const j = parmi(autres.filter((x) => x.stats.cible === min), ctx.rand)
    cible = j.id
    texte = remplit(texte, j.nom)
  }
  g.carte = { ...c, texte, cible, sansSkip: false, fin: 0, sonne: false }
  g.phase = 'carte'
}

function finPartie(g) {
  g.phase = 'recap'
  g.actif = null
  g.carte = g.vote = g.verdict = g.gage = null
  g.titres = titres(g)
}

export const tempsEcoule = (g, now) => g.duree > 0 && now - g.debut >= g.duree * 60000

function versRoue(g) {
  g.phase = 'roue'
  g.actif = null
  g.carte = g.vote = g.verdict = g.gage = null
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
  g.passes.push(g.actif)
  g.dernier = g.lanceur = g.actif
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
  if (g.actif === id) {
    if (!mancheFinie(g, ctx.now)) versRoue(g)
    return
  }
  if (!joueur(g, g.lanceur)) g.lanceur = g.hote
  if (g.carte?.cible === id && g.phase !== 'gage') {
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
      if (cle === 'mode' && ['un', 'tous'].includes(val)) g.mode = val
      if (cle === 'niveau' && [0, 1, 2].includes(val)) {
        if (g.niveau !== val) ev.push({ t: 'niveau' })
        g.niveau = val
      }
      if (cle === 'duree' && DUREES.includes(val)) g.duree = val
      if (cle === 'alcool') g.alcool = !!val
      if (cle === 'anonyme') g.anonyme = !!val
      if (cle === 'theme' && THEMES.some((t) => t.id === val))
        g.themes = THEMES.map((t) => t.id).filter((t) => (t === val ? !g.themes.includes(t) : g.themes.includes(t)))
      break
    }
    case 'demarrer':
      if (!hote || g.phase !== 'lobby' || g.joueurs.length < MIN_JOUEURS || !g.themes.length) break
      g.joueurs.forEach((j) => (j.stats = stats0()))
      Object.assign(g, { manche: 1, passes: [], dernier: null, lanceur: g.hote, debut: ctx.now, titres: null })
      g.tour++
      versRoue(g)
      ev.push({ t: 'debut' })
      break
    case 'lancer':
      if (g.phase !== 'roue' || !peutAgir(g, m.tel, g.lanceur)) break
      g.actif = tireJoueur(g, ctx.rand)
      g.tour++
      g.phase = 'spin'
      break
    case '_arrete':
      if (g.phase === 'spin') g.phase = 'choix'
      break
    case 'choisir':
      if (g.phase !== 'choix' || !peutAgir(g, m.tel, g.actif) || !['action', 'verite'].includes(m.val)) break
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
      if (g.phase === 'carte') {
        joueur(g, g.actif).stats[g.carte.type]++
        if (g.carte.cible) joueur(g, g.carte.cible).stats.cible++
      } else if (g.phase !== 'gage') break
      ev.push({ t: 'bravo', id: g.actif })
      finTour(g, ctx)
      break
    }
    case 'skip': {
      if (g.phase !== 'carte' || g.carte.sansSkip || !peutAgir(g, m.tel, g.actif)) break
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
        g.carte.sansSkip = true
        g.vote = g.verdict = null
      }
      break
    case 'gage': {
      if (g.phase !== 'carte' || !g.carte.sansSkip || !peutAgir(g, m.tel, g.actif)) break
      const s = joueur(g, g.actif).stats
      if (m.val === 'gorgees' && g.alcool) {
        const n = g.niveau + 2
        s.gorgees += n
        g.gage = { type: 'gorgees', n }
      } else {
        s.gage++
        const c = tire(GAGES.map((texte, i) => ({ id: 'g' + i, texte })), ctx)
        g.gage = { type: 'gage', texte: c.texte }
      }
      g.phase = 'gage'
      ev.push({ t: 'gage' })
      break
    }
    case 'absent': // l'hôte passe le tour de quelqu'un
      if (!hote || !g.actif || !['choix', 'carte', 'vote', 'gage'].includes(g.phase)) break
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
      if (moi && EMOJIS.includes(m.val)) ev.push({ t: 'reaction', val: m.val, id: moi.id })
      break
  }
  if (avant !== 'recap' && g.phase === 'recap') ev.push({ t: 'recap' })
  return ev
}

const TITRES = [
  { cle: 'gage', nom: 'Aimant à gages', d: (n) => `${n} gage${n > 1 ? 's' : ''} au compteur` },
  { cle: 'skip', nom: "As de l'esquive", d: (n) => `${n} skip${n > 1 ? 's' : ''} accordé${n > 1 ? 's' : ''}` },
  { cle: 'gorgees', nom: 'Grande soif', d: (n) => `${n} gorgées` },
  { cle: 'action', nom: 'Tête brûlée', d: (n) => `${n} action${n > 1 ? 's' : ''} sans trembler` },
  { cle: 'verite', nom: 'Livre ouvert', d: (n) => `${n} vérité${n > 1 ? 's' : ''} balancée${n > 1 ? 's' : ''}` },
  { cle: 'cible', nom: 'Cible préférée', d: (n) => `dans ${n} défi${n > 1 ? 's' : ''} des autres` },
]
const LOTS = ['Force tranquille', 'Agent infiltré', 'Mystère de la soirée', 'Survie assurée', 'Sagesse incarnée', 'Regard qui juge', 'Calme suspect', 'Joker humain']

export function titres(g) {
  const res = {}
  for (const t of TITRES) {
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
      res[j.id] = { nom: LOTS[i++], detail: n ? `${n} défi${n > 1 ? 's' : ''} relevé${n > 1 ? 's' : ''}` : 'a surtout regardé' }
    }
  return res
}

// Ce que les téléphones reçoivent : le contenu des votes reste sur la télé.
export function etatPublic(g, enLigne) {
  return {
    ...g,
    vote: g.vote && { votants: g.vote.votants, main: g.vote.main, ont: Object.keys(g.vote.voix) },
    enLigne: g.joueurs.filter((j) => j.tel && enLigne.has(j.tel)).map((j) => j.id),
  }
}
