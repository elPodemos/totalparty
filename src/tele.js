import qrcode from 'qrcode-generator'
import { ouvreTele, adresse } from './net/index.js'
import { aGarder, ames, applique, attendus, choisisseur, etatPublic, joueur, JEUX, nouvellePartie, remplit, reprend, tempsEcoule, MAX_JOUEURS, TEMPS_VOTE, VERSION, votesSecrets } from './engine.js'
import { NIVEAUX, SURPRISES, THEMES } from './contenu.js'
import { avatar, couleur, dessin } from './avatars.js'
import { coupe, debloque, sonActif, sons } from './son.js'
import { confettis as lanceConfettis } from './confettis.js'
import { COCHE, COEUR, JEU } from './icones.js'
import { esc, garde, lis, resteAllume, typo } from './outils.js'

const LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const DUREE_SPIN = 4800
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches

let g
let canal
let url = ''
let enLigne = new Set()
const vus = new Set(lis('tp-vus') ?? [])
let app
let cleEcran = ''
let cleRoue = ''
let angle = 0
let minuterie = { cle: '', id: 0 }

const $ = (s) => document.querySelector(s)
const nomDe = (id) => esc(joueur(g, id)?.nom)
const deNom = (id) => esc(remplit('de {j}', joueur(g, id).nom)) // de Tom, d'Ana
const liste = (ids) => ids.map(nomDe).join(', ').replace(/, ([^,]*)$/, ' et $1')
// Au-delà de cinq noms, la liste ne tient plus à l'écran.
const groupe = (ids) => (ids.length > 5 ? `${ids.length} joueurs` : liste(ids))
const s = (n) => (n > 1 ? 's' : '')

export async function lanceTele(racine) {
  app = racine
  document.body.className = 'tele'
  app.innerHTML = `
    <div id="fond"><i></i></div>
    <div id="cadre">
      <div id="sol"></div>
      <div id="bandeau"></div>
      <div id="scene"><p class="attente">Connexion…</p></div>
      <div id="coin"></div>
      <button id="son">Active le son : clique ou appuie sur OK</button>
    </div>
    <div id="reactions"></div>
    <div id="rideau"><i></i><i></i><i></i></div>
    <canvas id="confettis"></canvas>`
  const taille = () => {
    document.documentElement.style.fontSize = Math.min(innerWidth / 100, innerHeight / 56.25) + 'px'
  }
  taille()
  addEventListener('resize', taille)
  document.fonts?.ready.then(() => ajuste(app)) // les mesures changent quand les polices arrivent
  resteAllume()
  const premier = async () => {
    await debloque()
    if (!sonActif()) return
    $('#son').hidden = true
    removeEventListener('click', premier)
    removeEventListener('keydown', premier)
    sons.pop()
    document.documentElement.requestFullscreen?.()?.catch(() => {})
  }
  addEventListener('click', premier)
  addEventListener('keydown', premier)
  app.addEventListener('click', (e) => {
    if (e.target.closest('[data-neuf]')) nouveauSalon()
  })
  $('#son').focus()
  const lent = setTimeout(() => {
    $('#scene').innerHTML = '<p class="attente">La connexion prend du temps. Vérifie Internet, puis recharge la page.</p>'
  }, 12000)
  try {
    url = await adresse()
    const vieux = lis('tp-partie')
    if (vieux?.g.v === VERSION && Date.now() - vieux.quand < 6 * 3600e3) {
      g = vieux.g
      if (g.phase === 'spin') g.phase = 'choix'
      await ouvre(false)
    } else await cree()
    clearTimeout(lent)
    publie()
  } catch (err) {
    console.error(err)
    clearTimeout(lent)
    $('#scene').innerHTML = '<p class="attente">Impossible de créer le salon. Vérifie Internet et les règles Firebase, puis recharge la page.</p>'
  }
  setInterval(bandeau, 5000)
}

async function ouvre(neuf) {
  canal = await ouvreTele(g.code, {
    neuf,
    surMessage: (m) => {
      if (m && typeof m.t === 'string' && m.t[0] !== '_') joue(m)
    },
    surPresence: (p) => {
      enLigne = p
      if (canal) publie()
    },
  })
}

async function cree() {
  for (let essai = 0; ; essai++) {
    g = nouvellePartie(Array.from({ length: 4 }, () => LETTRES[Math.floor(Math.random() * LETTRES.length)]).join(''), reprend(lis('tp-reglages')))
    try {
      return await ouvre(true)
    } catch (e) {
      if (e.message !== 'occupe' || essai > 5) throw e
    }
  }
}

async function nouveauSalon() {
  const ancien = canal
  canal = null
  await ancien?.ferme()
  enLigne = new Set()
  await cree()
  cleEcran = ''
  publie()
}

function joue(m) {
  const ev = applique(g, m, { now: Date.now(), rand: Math.random, vus, enLigne })
  if (m.t !== 'reaction') publie()
  if (['choisir', 'refuser', 'gage', 'peine', 'gagnant', 'designer', 'demarrer', 'suivante'].includes(m.t)) garde('tp-vus', [...vus])
  if (m.t === 'demarrer') garde('tp-reglages', aGarder(g)) // repris au prochain salon
  ev.forEach(anime)
}

function publie() {
  garde('tp-partie', { g, quand: Date.now() })
  canal?.etat(etatPublic(g, enLigne))
  affiche()
  programme()
}

// Les étapes qui avancent toutes seules.
function programme() {
  let delai = 0
  let t = ''
  if (g.phase === 'spin') [t, delai] = ['_arrete', DUREE_SPIN + 1700]
  if (g.phase === 'question' && g.pref.fin) [t, delai] = ['_tempsVote', Math.max(0, g.pref.fin - Date.now())]
  if (g.phase === 'surprise') [t, delai] = ['_revele', 5200]
  if (g.phase === 'verdict') [t, delai] = ['_suite', 4200]
  if (g.phase === 'carte' && g.carte.fin && !g.carte.sonne) [t, delai] = ['_sonne', Math.max(0, g.carte.fin - Date.now())]
  const cle = t && t + g.tour + (g.carte?.id ?? '')
  if (cle === minuterie.cle) return
  clearTimeout(minuterie.id)
  minuterie = { cle, id: t ? setTimeout(() => { minuterie.cle = ''; joue({ t }) }, delai) : 0 }
}

/* ---------- Affichage ---------- */

function pose(sel, html) {
  html = typo(html)
  const el = $(sel)
  if (el && el.dataset.h !== html) {
    el.innerHTML = html
    el.dataset.h = html
  }
}

function affiche() {
  document.body.dataset.niveau = g.niveau
  document.body.classList.toggle('fige', !g.animations)
  $('#cadre').classList.toggle('places12', g.joueurs.length >= 8)
  $('#cadre').classList.toggle('tablee', g.joueurs.length > 8)
  coupe(!g.sons)
  const e = ECRANS[g.phase]()
  if (e.cle !== cleEcran) {
    cleEcran = e.cle
    change(e)
  }
  for (const [sel, html] of Object.entries(e.parts ?? {})) pose(sel, html)
  e.apres?.()
  bandeau()
}

// Bandeau et QR code changent quand le rideau est fermé, jamais par-dessus l'ancien écran.
let rideauFerme = 0
function bandeau() {
  if (!g) return
  const reste = rideauFerme - Date.now()
  if (reste > 0) return void setTimeout(bandeau, reste + 5)
  pose('#coin', ['lobby', 'recap'].includes(g.phase) ? '' : `${qr()}<b>${g.code}</b>`)
  enTete()
}

// L'ancien écran s'efface, puis le nouveau entre en scène. Le rideau passe aux grands moments.
let phaseAvant = ''
function change({ classe, html }) {
  const scene = $('#scene')
  const vieux = scene.querySelector('.ecran:not(.sort)')
  const grand = vieux && phaseAvant !== g.phase && (['lobby', 'recap'].includes(g.phase) || phaseAvant === 'lobby')
  phaseAvant = g.phase
  scene.querySelectorAll('.sort, .attente').forEach((x) => x.remove())
  const neuf = document.createElement('section')
  neuf.className = `ecran ${classe}`
  neuf.innerHTML = typo(html)
  // Le neuf passe devant dans le document : les identifiants en double désignent toujours lui.
  scene.insertBefore(neuf, scene.firstChild)
  ajuste(neuf)
  if (!vieux || calme || !g.animations) {
    vieux?.remove()
    return compte(neuf, 0)
  }
  const pause = grand ? 430 : 150
  neuf.classList.add('coulisses')
  vieux.classList.add('sort', ...(grand ? ['reste'] : []))
  if (grand) {
    const r = $('#rideau')
    r.className = ''
    void r.offsetWidth // relance l'animation
    r.className = 'traverse'
    sons.rideau()
    rideauFerme = Date.now() + pause
    setTimeout(() => (r.className = ''), 1000)
  }
  setTimeout(() => {
    vieux.remove()
    neuf.classList.remove('coulisses')
  }, pause)
  compte(neuf, pause)
}

// data-max : taille de texte idéale, data-h : hauteur à ne pas dépasser, en rem.
function ajuste(zone) {
  const rem = parseFloat(document.documentElement.style.fontSize)
  zone.querySelectorAll('[data-max]').forEach((el) => {
    for (let t = +el.dataset.max; t >= 1.8; t -= 0.2) {
      el.style.fontSize = t.toFixed(1) + 'rem'
      if (el.offsetHeight <= el.dataset.h * rem && el.scrollWidth <= el.clientWidth + 1) break
    }
  })
}

// Les nombres data-n montent depuis zéro.
function compte(zone, pause) {
  if (calme) return
  zone.querySelectorAll('[data-n]').forEach((el) => {
    const n = +el.dataset.n
    el.textContent = 0
    const t0 = performance.now() + pause
    const pas = (t) => {
      const x = Math.min(1, Math.max(0, (t - t0) / 1000))
      el.textContent = Math.round(n * (1 - Math.pow(1 - x, 3)))
      if (x < 1 && el.isConnected) requestAnimationFrame(pas)
    }
    requestAnimationFrame(pas)
  })
}

function enTete() {
  let h = ''
  if (!['lobby', 'recap'].includes(g.phase)) {
    const reste = Math.ceil((g.duree * 60000 - (Date.now() - g.debut)) / 60000)
    h = `<span class="logo">TotalParty</span><span>${
      tempsEcoule(g, Date.now()) ? (g.jeu === 'av' ? 'Dernière manche !' : 'Dernière question !') : [g.jeu === 'av' && `Manche ${g.manche}`, g.duree && `encore ${reste} min`].filter(Boolean).join(', ').replace(/^e/, 'E') || 'TotalParty'
    }</span>`
  }
  pose('#bandeau', h)
}

function qr() {
  const q = qrcode(0, 'M')
  q.addData(`${url}?c=${g.code}`)
  q.make()
  const n = q.getModuleCount()
  let d = ''
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`
  return `<svg class="qr" viewBox="-3 -3 ${n + 6} ${n + 6}" shape-rendering="crispEdges" role="img" aria-label="QR code pour rejoindre"><path fill="#fff" d="M-3-3h${n + 6}v${n + 6}h-${n + 6}z"/><path fill="#2B1036" d="${d}"/></svg>`
}

const TYPE = { action: 'Action', verite: 'Vérité', duel: 'Duel' }
const SPECIAL = { tous: ' pour tout le monde', duo: ' en duo' }

function noms() {
  if (g.carte.special === 'tous') return 'Tout le monde'
  return g.carte.special ? `${nomDe(g.actif)} ${g.carte.special === 'duel' ? 'contre' : 'et'} ${nomDe(g.carte.cible)}` : nomDe(g.actif)
}

function note() {
  const c = g.carte
  const fuite = g.alcool ? 'prends un gage, ou bois' : 'prends un gage'
  if (c.special === 'duel') return 'Le groupe désigne qui gagne. Qui perd prend un gage.'
  if (c.double) return 'Mise doublée ! Réussi : tu donnes un gage. Raté : tu en prends deux.'
  if (c.refuse) return `Skip refusé ! Fais-le, ${fuite}.`
  return c.de ? `Cadeau ${joueur(g, c.de) ? deNom(c.de) : ''} !` : ''
}

// L'expression du personnage suit ce qui lui arrive.
function humeur() {
  const c = g.carte
  if (c.double || (c.fin && !c.sonne)) return 'stress'
  if (c.refuse) return 'pleure'
  if (c.de) return 'choc'
  if (c.theme === 'amour') return 'amour'
  return c.type === 'verite' ? 'stress' : ''
}

function bulle() {
  const c = g.carte
  const theme = THEMES.find((t) => t.id === c.theme)?.nom
  return `<div class="bulle ${c.type}">
    <h2 class="${c.special ?? ''}">${TYPE[c.type]}${SPECIAL[c.special] ?? ''}${theme && !c.cible ? `<small>${theme}</small>` : ''}</h2>
    <div class="texte"><p data-max="5" data-h="${c.sec || c.special === 'duel' ? 16 : 22}">${esc(c.texte)}</p></div>
    ${c.cible ? `<div class="cible">${avatar(joueur(g, c.cible).avatar, '', c.theme === 'amour' ? 'amour' : 'choc')}</div>` : ''}
    <div class="pied"><div id="chrono"></div><p id="note"></p></div>
  </div>`
}

const pasRecap = () => Math.min(0.35, 3 / g.joueurs.length)
const entrees = new Map()
const ECRANS = {
  lobby() {
    // Seuls les nouveaux venus font leur entrée, pas toute la salle à chaque arrivée.
    g.joueurs.forEach((j) => entrees.has(j.id) || entrees.set(j.id, Date.now()))
    const arrive = (j) => Date.now() - entrees.get(j.id) < 900
    const themes = g.themes.length === THEMES.length ? 'Tous les thèmes' : !g.themes.length ? 'Aucun thème choisi' : g.themes.length > 2 ? `${g.themes.length} thèmes` : THEMES.filter((t) => g.themes.includes(t.id)).map((t) => t.nom).join(', ')
    const av = g.jeu === 'av'
    const gage = { av: true, tp: g.minorite, qs: g.gageElu, jj: g.vies }[g.jeu]
    const regles = [NIVEAUX[g.niveau].nom, g.duree ? `${g.duree} min` : 'Sans fin', g.mode === 'un' ? 'Un seul téléphone' : 'Chacun son téléphone', !av && gage ? { tp: 'Gage pour la minorité', qs: 'Gage pour l’élu', jj: `${g.vies} vies` }[g.jeu] : '', av && g.surprises ? 'Surprises' : '', av && g.jokers && g.typesJoker.length ? `${g.jokers} joker${s(g.jokers)}` : '', g.alcool && (gage || g.jeu === 'jj') ? 'Gorgées' : '']
    return {
      cle: 'lobby' + g.code,
      classe: 'lobby',
      html: `
        <div class="entree">
          <h1 class="logo">Total<br>Party</h1>
          <div class="ticket">${qr()}<div><p>Scanne, ou va sur</p><p class="url">${esc(url.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</p><p>avec le code</p><b>${g.code}</b></div></div>
          <button class="discret" data-neuf>Nouveau salon</button>
        </div>
        <div class="salle"><div id="monde"></div><p id="consigne"></p><div id="programme"><div id="jeu"></div><p id="regles"></p></div></div>`,
      parts: {
        '#jeu': `${JEU[g.jeu]}<h2>${JEUX.find((j) => j.id === g.jeu).nom}</h2>`,
        '#monde': Array.from({ length: g.joueurs.length < 8 ? 8 : MAX_JOUEURS }, (_, i) => {
          const j = g.joueurs[i]
          return j
            ? `<div class="perso${arrive(j) ? ' arrive' : ''}">${avatar(j.avatar)}<b>${esc(j.nom)}</b></div>`
            : '<div class="perso vide"><i></i></div>'
        }).join(''),
        '#consigne': !g.joueurs.length
          ? 'La première personne qui scanne devient l’hôte.'
          : g.joueurs.length < 2
            ? 'Il faut être au moins deux.'
            : `${nomDe(g.hote)} lance la partie depuis son téléphone.`,
        '#regles': `${regles.filter(Boolean).map((r) => `<span>${r}</span>`).join('')}<span>${themes}</span>`,
      },
    }
  },
  roue() {
    cleRoue = 'roue' + g.debut + g.manche + g.passes.join() + g.joueurs.map((j) => j.id + j.avatar + j.nom).join()
    const dernier = joueur(g, g.dernier)
    return ecranRoue(`${dernier ? avatar(dernier.avatar, 'danse petit', 'rire') : ''}<p>${g.tour === 1 || !g.dernier ? 'Tout le monde est prêt ?' : 'Au suivant !'}</p><h1>À ${nomDe(g.lanceur)} de lancer la roue</h1>`)
  },
  spin() {
    const e = ecranRoue('<h1>Ça tourne…</h1>')
    e.apres = () => tourne()
    return e
  },
  surprise() {
    const { type, autre } = g.surprise
    const { nom, desc } = SURPRISES.find((x) => x.id === type)
    const qui = type === 'tous' ? g.joueurs : [joueur(g, g.actif), joueur(g, autre)].filter(Boolean)
    const phrase = { duel: `${nomDe(g.actif)} contre ${nomDe(autre)}. ${desc}`, duo: `${nomDe(g.actif)} et ${nomDe(autre)}, vous le faites à deux.`, inverse: `${nomDe(autre)} choisit à la place ${deNom(g.actif)}.`, cadeau: `Un joker de plus pour ${nomDe(g.actif)}.` }[type] ?? desc
    return {
      cle: 'surprise' + g.tour,
      classe: 'surprise',
      html: `<p class="annonce">Surprise !</p><div class="tampon">${nom}</div><h1 data-max="3.6" data-h="5">${phrase}</h1><div class="troupe t${qui.length}">${qui.map((j) => avatar(j.avatar, 'danse', type === 'cadeau' || type === 'tous' ? 'rire' : 'choc')).join(type === 'duel' ? '<b class="vs">VS</b>' : '')}</div>`,
    }
  },
  choix: () => ({
    cle: 'choix' + g.tour,
    classe: 'choix',
    html: `<div class="moitie action"><span>Action</span></div><div class="moitie verite"><span>Vérité</span></div>
      <div class="vedette">${avatar(joueur(g, g.actif).avatar)}<h1 data-max="3.8" data-h="9">${g.surprise?.type === 'inverse' ? `${nomDe(choisisseur(g))} choisit pour ${nomDe(g.actif)}` : `${nomDe(g.actif)}, à toi de choisir !`}</h1></div>`,
  }),
  carte() {
    const c = g.carte
    return {
      cle: 'carte' + g.tour + c.id + g.actif,
      classe: 'carte',
      html: `<div class="heros"><div id="heros"></div><b>${noms()}</b></div>${bulle()}`,
      parts: {
        '#heros': c.special === 'tous' ? `<div class="foule" style="--t:${calibre(g.joueurs.length, 27, 30)}rem">${g.joueurs.map((j) => avatar(j.avatar)).join('')}</div>` : avatar(joueur(g, g.actif).avatar, '', humeur()),
        '#note': note(),
      },
      apres: chrono,
    }
  },
  vote() {
    const { votants, voix, main } = g.vote
    return {
      cle: 'vote' + g.tour + g.actif,
      classe: 'vote',
      html: `<p class="rappel">${esc(g.carte.texte)}</p><h1 data-max="5.6" data-h="7">${nomDe(g.actif)} veut passer. On accepte ?</h1><div id="urne"></div><p id="note"></p>`,
      parts: {
        '#urne': main
          ? avatar(joueur(g, g.actif).avatar, 'geant', 'stress')
          : votants.map((v) => `<div class="perso ${voix[v] ? 'pret' : 'pense'}">${avatar(joueur(g, v).avatar)}${voix[v] ? COCHE : ''}<b>${nomDe(v)}</b></div>`).join(''),
        '#note': main ? 'Levez la main si vous êtes d’accord. Égalité : ça passe.' : 'Votez sur vos téléphones. Égalité : ça passe.',
      },
    }
  },
  verdict() {
    const v = g.verdict
    const camp = (val) => g.vote.votants.filter((id) => v.voix?.[id] === val).map((id) => avatar(joueur(g, id).avatar)).join('')
    return {
      cle: 'verdict' + g.tour + g.actif,
      classe: 'verdict',
      html: `<div class="tampon ${v.ok ? 'oui' : 'non'}">${v.ok ? 'Skip accepté' : 'Skip refusé'}</div>
        ${g.vote.main ? '' : `<div class="camps"><div><b>${v.oui} pour</b><span>${camp('oui')}</span></div><div><b>${v.non} contre</b><span>${camp('non')}</span></div></div>`}<div class="sort-de">${avatar(joueur(g, g.actif).avatar, v.ok ? 'danse' : 'tremble', v.ok ? 'rire' : 'pleure')}</div>`,
    }
  },
  designer: () => ({
    cle: 'designer' + g.tour,
    classe: 'vote',
    html: `<p class="rappel">Mise doublée, défi réussi !</p><h1 data-max="5.6" data-h="13">${nomDe(g.actif)}, à qui tu donnes un gage ?</h1><div id="urne">${g.joueurs
      .filter((j) => j.id !== g.actif)
      .map((j) => `<div class="perso">${avatar(j.avatar, 'tremble', 'stress')}<b>${esc(j.nom)}</b></div>`)
      .join('')}</div>`,
  }),
  peine: () => ({
    cle: 'peine' + g.tour,
    classe: 'vote',
    html: `<h1 data-max="5.6" data-h="13">${nomDe(g.peine.qui)}, à toi de choisir ta peine</h1><div class="peines"><b>${g.peine.fois > 1 ? 'Deux gages' : 'Un gage'}</b>${avatar(joueur(g, g.peine.qui).avatar, 'tremble', 'pleure')}<b>${(g.niveau + 2) * g.peine.fois} gorgées</b></div>`,
  }),
  gage() {
    const { type, qui, n, textes } = g.gage
    return {
      cle: 'gage' + g.tour + qui,
      classe: 'carte gage',
      html: `<div class="heros">${avatar(joueur(g, qui).avatar, 'tremble', type === 'gage' ? 'pleure' : 'choc')}<b>${nomDe(qui)}</b></div>
        <div class="bulle"><h2>${type === 'gage' ? (textes.length > 1 ? 'Double gage !' : 'Gage !') : 'Santé !'}</h2>${
          type === 'gage'
            ? `<div class="texte">${textes.map((t) => `<p class="${textes.length > 1 ? 'double' : ''}" data-max="5" data-h="${textes.length > 1 ? 10 : 22}">${esc(t)}</p>`).join('')}</div>`
            : `<div class="texte"><p class="gorgees"><span data-n="${n}">${n}</span> gorgées</p></div><p class="petit">Avec ou sans alcool, c'est toi qui vois.</p>`
        }</div>`,
    }
  },
  question() {
    if (g.jeu !== 'tp') return ecranQui()
    const { a, b, votes } = g.pref
    const la = attendus(g, enLigne)
    return {
      cle: 'question' + g.tour,
      classe: 'choix preferes',
      html: `<div class="moitie action"><p data-max="5.4" data-h="22">${esc(a)}</p></div><div class="moitie verite"><p data-max="5.4" data-h="22">${esc(b)}</p></div>
        <div class="titre-tp"><h1>Tu préfères…</h1></div><div class="ou">ou</div><div id="chrono"></div><div class="jury" id="jury"></div>`,
      parts: {
        '#jury': g.joueurs.map((j) => `<div class="${votes[j.id] ? 'pret' : la.includes(j.id) ? 'pense' : 'absent'}">${avatar(j.avatar)}${votes[j.id] ? COCHE : ''}</div>`).join(''),
      },
      apres: chronoVote,
    }
  },
  resultat() {
    if (g.jeu === 'qs') return ecranElus()
    if (g.jeu === 'jj') return ecranAveux()
    const { a, b, na, nb, votes, perdants } = g.pref
    const n = na + nb
    const cache = votesSecrets(g)
    const pc = n ? Math.round((na / n) * 100) : 50
    const large = Math.min(72, Math.max(28, pc))
    const cote = (val, texte, nb, part) => {
      const ids = g.joueurs.filter((j) => votes[j.id] === val)
      return `<div class="camp ${val}" style="width:${val === 'a' ? large : 100 - large}%"><strong><span data-n="${n ? part : 0}">${n ? part : 0}</span> %</strong><p data-max="3.4" data-h="10">${esc(texte)}</p><div class="supporters" style="--t:${calibre(ids.length, (val === 'a' ? large : 100 - large) - 5, 12)}rem">${
        cache ? '' : ids.map((j) => avatar(j.avatar, perdants.includes(j.id) ? 'tremble' : 'danse', perdants.includes(j.id) ? 'pleure' : 'rire')).join('')
      }</div></div>`
    }
    const mot = !n ? 'Personne n’a voté !' : perdants.length ? `Gage pour ${groupe(perdants)} !` : !na || !nb ? 'Unanimité !' : na === nb ? 'Égalité parfaite !' : 'La majorité a parlé.'
    return {
      cle: 'resultat' + g.tour + g.joueurs.length,
      classe: 'choix resultat',
      html: `${cote('a', a, na, pc)}${cote('b', b, nb, 100 - pc)}<div class="mot"><h1>${mot}</h1></div>`,
    }
  },
  sanction() {
    const { gage, perdants } = g.pref
    return {
      cle: 'sanction' + g.tour + perdants.length,
      classe: 'carte gage',
      html: `<div class="heros">${perdants.length > 1 ? `<div class="foule" style="--t:${calibre(perdants.length, 27, 26)}rem">${perdants.map((id) => avatar(joueur(g, id).avatar, 'tremble', 'pleure')).join('')}</div>` : avatar(joueur(g, perdants[0]).avatar, 'tremble', 'pleure')}<b>${groupe(perdants)}</b></div>
        <div class="bulle"><h2>${perdants.length > 1 ? 'Gage de groupe !' : 'Gage !'}</h2><div class="texte"><p data-max="5" data-h="${g.alcool ? 18 : 22}">${esc(gage)}</p></div>${g.alcool ? `<p class="petit ou-boire">Ou ${g.niveau + 2} gorgées.</p>` : ''}</div>`,
    }
  },
  recap() {
    const tot = (k) => g.joueurs.reduce((a, j) => a + j.stats[k], 0)
    const [a, v] = [tot('action'), tot('verite')]
    const duo = g.jeu === 'tp' && ames(g)
    const colonnes = g.joueurs.length < 5 ? g.joueurs.length : Math.ceil(g.joueurs.length / 2)
    const large = Math.min(24, 95 / colonnes - 1.2)
    const star = g.jeu === 'qs' && [...g.joueurs].sort((x, y) => y.stats.elu - x.stats.elu)[0]
    const bilan = duo
      ? `Les plus d'accord : ${nomDe(duo.duo[0])} et ${nomDe(duo.duo[1])}, ${duo.oui} fois sur ${duo.n}.`
      : g.jeu === 'jj' ? `${tot('coupable')} aveu${tot('coupable') > 1 ? 'x' : ''} ce soir. Personne n'oubliera.` : star && star.stats.elu ? `Le groupe a désigné ${esc(star.nom)} ${star.stats.elu} fois.` : g.jeu !== 'av' ? 'Voici vos titres.' : `${a} action${s(a)} et ${v} vérité${s(v)} plus tard, voici vos titres.`
    return {
      cle: 'recap' + g.debut,
      classe: 'recap',
      html: `<h1>Quelle soirée !</h1><p class="bilan">${bilan}</p>
        <div class="titres" style="font-size:${Math.max(0.84, large / 24).toFixed(2)}rem">${g.joueurs
          .map((j, i) => {
            const puni = j.stats.gage + j.stats.gorgees > j.stats.action + j.stats.verite
            return `<div class="titre" style="width:${large}rem;animation-delay:${(0.4 + i * pasRecap()).toFixed(2)}s"><div class="portrait" style="background:${couleur(j.avatar)}">${avatar(j.avatar, puni ? 'tremble' : 'danse', puni ? 'pleure' : 'rire')}</div><b>${esc(j.nom)}</b><strong>${g.titres?.[j.id]?.nom ?? 'Arrivée surprise'}</strong><em>${g.titres?.[j.id]?.detail ?? ''}</em></div>`
          })
          .join('')}</div>`,
    }
  },
}

// Le plus grand personnage, en rem, qui permet de tous les faire tenir dans la zone.
const calibre = (n, large, haut, legende = 0) =>
  [13, 12, 11, 10, 9, 8.2, 7.4, 6.8, 6.2, 5.6, 5, 4.4].find((t) => Math.ceil(n / Math.max(1, Math.floor(large / (t + 1.2)))) * (t + 0.8 + legende) <= haut) ?? 4

/* ---------- Qui est le plus susceptible ---------- */

function ecranQui() {
  const { texte, votes, voix } = g.pref
  const la = attendus(g, enLigne)
  const un = g.mode === 'un'
  const jj = g.jeu === 'jj'
  const consigne = jj
    ? un ? 'Lève la main si tu l’as déjà fait !' : 'Réponds en secret sur ton téléphone'
    : un ? 'À trois, tout le monde pointe quelqu’un du doigt !' : 'Votez sur vos téléphones'
  return {
    cle: 'qui' + g.tour,
    classe: 'qui',
    html: `<p class="annonce">${jj ? 'Je n’ai jamais…' : 'Qui est le plus susceptible de…'}</p><div class="affiche"><h1 data-max="7" data-h="19">${esc(texte)}${jj ? '' : '&nbsp;?'}</h1></div><div id="chrono"></div><div class="jury" id="jury"></div><p class="consigne">${consigne}</p>`,
    parts: {
      '#jury': g.joueurs.map((j) => `<div class="${un ? (voix[j.id] || votes[j.id] === 'oui' ? 'pret' : '') : votes[j.id] ? 'pret' : la.includes(j.id) ? 'pense' : 'absent'}">${avatar(j.avatar)}${votes[j.id] || (un && voix[j.id]) ? COCHE : ''}</div>`).join(''),
    },
    apres: chronoVote,
  }
}

function ecranAveux() {
  const { texte, votes, nb, perdants, conteur } = g.pref
  const n = g.joueurs.length
  const cache = votesSecrets(g)
  const large = Math.min(72, Math.max(28, Math.round((nb / n) * 100)))
  const cote = (coupable) => {
    const l = cache ? [] : g.joueurs.filter((j) => (votes[j.id] === 'oui') === coupable)
    return `<div class="camp ${coupable ? 'coupables' : 'innocents'}" style="width:${coupable ? large : 100 - large}%"><strong data-n="${coupable ? nb : n - nb}">${coupable ? nb : n - nb}</strong><p>${coupable ? 'Déjà fait' : 'Jamais'}</p><div class="supporters" style="--t:${calibre(l.length, (coupable ? large : 100 - large) - 4, 17, g.vies ? 4 : 2.2)}rem">${l
      .map((j) => `<div class="aveu">${avatar(j.avatar, perdants.includes(j.id) ? 'tremble' : coupable ? '' : 'danse', perdants.includes(j.id) ? 'pleure' : coupable ? 'stress' : 'rire')}<b>${esc(j.nom)}</b>${g.vies ? `<span class="vies">${COEUR}${j.vies}</span>` : ''}</div>`)
      .join('')}</div></div>`
  }
  const mot = perdants.length
    ? `${groupe(perdants)} : plus de vies, gage !`
    : conteur ? `${nomDe(conteur)}, raconte !` : !nb ? 'Que des anges ce soir !' : nb === n ? 'Tous coupables !' : `${nb} coupable${s(nb)} parmi vous…`
  const suite = [perdants.length && conteur && `${nomDe(conteur)}, raconte d’abord !`, g.alcool && nb && `Une gorgée pour ${nb > 1 ? 'les coupables' : 'le coupable'}.`].filter(Boolean).join(' ')
  return {
    cle: 'aveux' + g.tour + n,
    classe: 'choix resultat aveux',
    html: `${cote(true)}${cote(false)}<div class="phrase"><p data-max="3.2" data-h="9">Je n’ai jamais ${esc(texte)}</p></div><div class="mot"><h1>${mot}${suite ? `<small>${suite}</small>` : ''}</h1></div>`,
  }
}

const COURONNE = '<svg class="couronne" viewBox="0 0 60 40"><path d="M5 36L2 8l15 12L30 3l13 17L58 8l-3 28z" fill="#FFD23F" stroke="#2B1036" stroke-width="5" stroke-linejoin="round"/></svg>'

function ecranElus() {
  const { texte, votes, scores, elus, perdants } = g.pref
  const max = Math.max(1, ...Object.values(scores))
  const total = Object.values(scores).reduce((a, n) => a + n, 0)
  const cache = g.mode === 'un' || votesSecrets(g)
  const mot = !total ? 'Personne n’a voté !' : !elus.length ? 'Égalité générale, personne ne sort du lot !' : `${elus.length > 1 ? 'Ex æquo' : 'Sans surprise'} : ${groupe(elus)}${perdants.length ? ', gage !' : ' !'}`
  return {
    cle: 'elus' + g.tour + g.joueurs.length,
    classe: 'elus',
    html: `<p class="rappel">Le plus susceptible ${/^[aeiouyéèê]/i.test(texte) ? 'd’' : 'de '}${esc(texte)}</p><div class="podium">${g.joueurs
      .map((j) => {
        const n = scores[j.id] ?? 0
        const elu = elus.includes(j.id)
        const de = cache ? [] : g.joueurs.filter((x) => votes[x.id] === j.id)
        return `<div class="colonne ${elu ? 'elue' : ''}">${elu ? COURONNE : ''}${avatar(j.avatar, elu ? 'danse' : '', elu ? 'choc' : n ? '' : 'rire')}<div class="barre" style="height:${n ? 4.6 + (n / max) * 8 : 1.6}rem;background:${couleur(j.avatar)}">${n ? `<strong>${n}</strong>` : ''}</div><b>${esc(j.nom)}</b><div class="electeurs">${de.map((x) => avatar(x.avatar)).join('')}</div></div>`
      })
      .join('')}</div><div class="mot"><h1>${mot}</h1></div>`,
  }
}

/* ---------- Roue ---------- */

function parts() {
  const n = g.joueurs.length
  const rep = n < 4 ? Math.ceil(6 / n) : 1
  return Array.from({ length: n * rep }, (_, i) => g.joueurs[i % n])
}

function ecranRoue(cote) {
  const seg = parts()
  const pas = 360 / seg.length
  const p = (a, r) => [r * Math.sin((a * Math.PI) / 180), -r * Math.cos((a * Math.PI) / 180)].map((x) => x.toFixed(1)).join(' ')
  const serre = seg.length > 8 // noms écrits le long du rayon
  const ech = serre ? 1.1 : seg.length > 6 ? 1.25 : 1.55
  const place = 2 * 215 * Math.tan((pas * Math.PI) / 360) - 16
  const police = (nom) => serre ? Math.min(38, 215 / (nom.length * 0.66)).toFixed(1) : Math.min(seg.length > 6 ? 34 : 42, place / (nom.length * 0.66)).toFixed(1)
  return {
    cle: cleRoue,
    classe: 'roue',
    html: `<div class="disque"><svg viewBox="-560 -560 1120 1120">
        <circle r="550" fill="#2B1036"/><circle r="534" fill="#ff4d3d"/><circle r="492" fill="#2B1036"/>
        ${[0, 1].map((k) => `<g class="ampoules a${k}">${Array.from({ length: 14 }, (_, i) => { const [cx, cy] = p((i * 2 + k) * (360 / 28), 513).split(' '); return `<circle cx="${cx}" cy="${cy}" r="12"/>` }).join('')}</g>`).join('')}
        <g id="plateau">${seg
          .map((j, i) => {
            const a = i * pas
            return `<g class="part ${g.passes.includes(j.id) ? 'passe' : ''}"><path d="M0 0L${p(a - pas / 2, 480)}A480 480 0 0 1 ${p(a + pas / 2, 480)}z" fill="${couleur(j.avatar)}" stroke="#2B1036" stroke-width="8"/>
            <g transform="rotate(${a}) translate(0 ${serre ? -402 : -345}) scale(${ech}) translate(-60 -60)">${dessin(j.avatar)}</g>
            <text transform="rotate(${a}) ${serre ? 'translate(0 -326) rotate(90) translate(0 12)' : 'translate(0 -215)'}" text-anchor="${serre ? 'start' : 'middle'}" font-size="${police(j.nom)}">${esc(j.nom)}</text></g>`
          })
          .join('')}</g>
        <path d="M-440 -190A480 480 0 0 1 190 -440A520 520 0 0 0 -440 -190z" fill="#fff" opacity="0.28"/>
        <circle r="92" fill="#fff" stroke="#2B1036" stroke-width="12"/>
        <path d="M-34 -4a34 34 0 1 1 10 28M-34 -4l-14 -16M-34 -4l18 -12" fill="none" stroke="#2B1036" stroke-width="13" stroke-linecap="round"/>
      </svg><div class="fleche"></div></div><div class="cote" id="cote"></div>`,
    parts: { '#cote': cote },
    apres: () => $('#plateau').setAttribute('transform', `rotate(${angle})`),
  }
}

let spinDe = 0
function tourne() {
  if (spinDe === g.tour) return
  spinDe = g.tour
  const tour = g.tour
  const gagnant = g.actif
  const seg = parts()
  const pas = 360 / seg.length
  const cases = seg.map((j, i) => (j.id === gagnant ? i : -1)).filter((i) => i >= 0)
  const but = cases[Math.floor(Math.random() * cases.length)]
  const depart = angle % 360
  const fin = 360 * 7 - but * pas + (Math.random() - 0.5) * pas * 0.7
  $('.disque')?.classList.add('tourne')
  const t0 = performance.now()
  const duree = calme ? 600 : DUREE_SPIN
  let cran = 0
  const image = (t) => {
    if (g.tour !== tour || g.phase !== 'spin') return
    const x = Math.min(1, (t - t0) / duree)
    angle = depart + (fin - depart) * (1 - Math.pow(1 - x, 3.6))
    $('#plateau')?.setAttribute('transform', `rotate(${angle.toFixed(2)})`)
    const c = Math.floor((angle + pas / 2) / pas)
    if (c !== cran) {
      cran = c
      sons.tic()
      $('.fleche')?.animate?.([{ transform: 'rotate(-14deg)' }, { transform: 'none' }], 120)
    }
    if (x < 1) return requestAnimationFrame(image)
    sons.gagne()
    confettis(60)
    $('.disque')?.classList.replace('tourne', 'gagne')
    document.querySelectorAll('#plateau .part').forEach((x, i) => i !== but && x.classList.add('perdu'))
    pose('#cote', `<div class="elu">${avatar(joueur(g, gagnant).avatar, 'danse', 'choc')}<h1>${nomDe(gagnant)} !</h1></div>`)
  }
  requestAnimationFrame(image)
}

/* ---------- Chrono ---------- */

let tictac = 0
function chrono() {
  clearInterval(tictac)
  const { sec, fin, sonne } = g.carte
  if (!sec) return
  const id = g.carte.id
  let avant = -1
  const maj = () => {
    if (g.phase !== 'carte' || g.carte?.id !== id) return clearInterval(tictac)
    const reste = fin ? Math.max(0, (fin - Date.now()) / 1000) : sec
    const n = Math.ceil(reste)
    if (fin && n !== avant && n <= 5 && n > 0) sons.tic()
    avant = n
    const tourne = fin && !sonne
    $('#chrono')?.classList.toggle('urgent', !!tourne && n <= 5)
    pose('#chrono', `${cadran(reste, sec)}<span>${sonne ? 'Temps écoulé !' : tourne || note() ? '' : 'Chrono prêt'}</span>`)
  }
  maj()
  if (fin && !sonne) tictac = setInterval(maj, 100)
}

function chronoVote() {
  clearInterval(tictac)
  const { fin, id } = g.pref
  if (!fin) return
  let avant = -1
  const maj = () => {
    if (g.phase !== 'question' || g.pref.id !== id) return clearInterval(tictac)
    const n = Math.max(0, Math.ceil((fin - Date.now()) / 1000))
    if (n === avant) return
    avant = n
    if (n <= 5 && n > 0) sons.tic()
    $('#chrono')?.classList.toggle('urgent', n <= 5)
    pose('#chrono', cadran(n, TEMPS_VOTE))
  }
  maj()
  tictac = setInterval(maj, 200)
}

const cadran = (n, total) =>
  `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="#fff" stroke="#2B1036" stroke-width="12"/><circle cx="50" cy="50" r="42" fill="none" stroke="${n <= 5 ? '#FF4D3D' : '#FFD23F'}" stroke-width="7" stroke-dasharray="${((n / total) * 263.9).toFixed(1)} 264" transform="rotate(-90 50 50)"/><text x="50" y="62" text-anchor="middle" font-size="34">${Math.ceil(n)}</text></svg>`

/* ---------- Événements ---------- */

function anime(e) {
  if (e.t === 'reaction') return reaction(e)
  const son = { resultat: 'gagne', surprise: 'surprise', renvoi: 'renvoi', double: 'double', arrivee: 'arrivee', depart: 'depart', niveau: 'pop', debut: 'gagne', carte: 'carte', vote: 'vote', bulletin: 'pop', accepte: 'accepte', refuse: 'refuse', gage: 'gage', sonne: 'sonne', bravo: 'bravo', recap: 'recap' }[e.t]
  sons[son]?.()
  if (e.t === 'bravo') confettis(110, 'cotes')
  if (e.t === 'surprise') confettis(60)
  if (e.t === 'refuse' || e.t === 'gage') secoue()
  if (e.t === 'recap') {
    g.joueurs.forEach((_, i) => setTimeout(() => g.phase === 'recap' && sons.pop(), 830 + i * pasRecap() * 1000))
    setTimeout(() => confettis(260, 'ciel'), 600)
  }
}

function reaction({ val, id }) {
  const zone = $('#reactions')
  if (zone.childElementCount > 24) return
  const el = document.createElement('div')
  el.innerHTML = `<i>${val}</i>${avatar(joueur(g, id)?.avatar, 'danse', { '😂': 'rire', '😱': 'choc', '🔥': 'amour', '👏': 'rire', '🙈': 'stress', '🍅': 'choc' }[val])}`
  el.style.left = 1 + Math.random() * 24 + '%'
  zone.appendChild(el)
  sons.pop()
  setTimeout(() => el.remove(), 2600)
}

const confettis = (n, depuis) => g.animations && lanceConfettis($('#confettis'), n, depuis)

// Coup de poing sur la table.
function secoue() {
  if (calme || !g.animations) return
  $('#scene').animate?.([0, -0.9, 0.8, -0.5, 0.3, 0].map((x) => ({ transform: `translate(${x}rem, ${-x / 2}rem)` })), { duration: 380, delay: 320 })
}
