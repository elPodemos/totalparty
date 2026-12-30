import qrcode from 'qrcode-generator'
import { ouvreTele, adresse } from './net/index.js'
import { applique, etatPublic, joueur, nouvellePartie, tempsEcoule, MAX_JOUEURS } from './engine.js'
import { NIVEAUX, THEMES } from './contenu.js'
import { avatar, couleur, dessin } from './avatars.js'
import { debloque, sonActif, sons } from './son.js'
import { esc, garde, lis, resteAllume } from './outils.js'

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
const s = (n) => (n > 1 ? 's' : '')

export async function lanceTele(racine) {
  app = racine
  document.body.className = 'tele'
  app.innerHTML = `
    <div id="fond"></div>
    <div id="cadre">
      <div id="bandeau"></div>
      <div id="scene"><p class="attente">Connexion…</p></div>
      <div id="coin"></div>
      <button id="son">Active le son : clique ou appuie sur OK</button>
    </div>
    <div id="reactions"></div>
    <canvas id="confettis"></canvas>`
  const taille = () => {
    document.documentElement.style.fontSize = Math.min(innerWidth / 100, innerHeight / 56.25) + 'px'
  }
  taille()
  addEventListener('resize', taille)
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
    if (vieux && Date.now() - vieux.quand < 6 * 3600e3) {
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
    g = nouvellePartie(Array.from({ length: 4 }, () => LETTRES[Math.floor(Math.random() * LETTRES.length)]).join(''))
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
  if (['choisir', 'refuser', 'gage'].includes(m.t)) garde('tp-vus', [...vus])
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
  if (g.phase === 'verdict') [t, delai] = ['_suite', 4200]
  if (g.phase === 'carte' && g.carte.fin && !g.carte.sonne) [t, delai] = ['_sonne', Math.max(0, g.carte.fin - Date.now())]
  const cle = t && t + g.tour + (g.carte?.id ?? '')
  if (cle === minuterie.cle) return
  clearTimeout(minuterie.id)
  minuterie = { cle, id: t ? setTimeout(() => { minuterie.cle = ''; joue({ t }) }, delai) : 0 }
}

/* ---------- Affichage ---------- */

function pose(sel, html) {
  const el = $(sel)
  if (el && el.dataset.h !== html) {
    el.innerHTML = html
    el.dataset.h = html
  }
}

function affiche() {
  document.body.dataset.niveau = g.niveau
  const e = ECRANS[g.phase]()
  if (e.cle !== cleEcran) {
    cleEcran = e.cle
    $('#scene').innerHTML = `<section class="ecran ${e.classe}">${e.html}</section>`
  }
  for (const [sel, html] of Object.entries(e.parts ?? {})) pose(sel, html)
  e.apres?.()
  bandeau()
  pose('#coin', ['lobby', 'recap'].includes(g.phase) ? '' : `${qr()}<b>${g.code}</b>`)
}

function bandeau() {
  if (!g) return
  let h = ''
  if (!['lobby', 'recap'].includes(g.phase)) {
    const reste = Math.ceil((g.duree * 60000 - (Date.now() - g.debut)) / 60000)
    h = `<span class="logo">TotalParty</span><span>${
      tempsEcoule(g, Date.now()) ? 'Dernière manche !' : `Manche ${g.manche}${g.duree ? `, encore ${reste} min` : ''}`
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

const taille = (t) => (t.length < 60 ? 'grand' : t.length < 110 ? 'moyen' : 'petit')
const TYPE = { action: 'Action', verite: 'Vérité' }

function bulle() {
  const c = g.carte
  return `<div class="bulle ${c.type}">
    <h2>${TYPE[c.type]}</h2>
    <p class="${taille(c.texte)}">${esc(c.texte)}</p>
    ${c.cible ? `<div class="cible">${avatar(joueur(g, c.cible).avatar)}</div>` : ''}
    <div class="pied"><div id="chrono"></div><p id="note"></p></div>
  </div>`
}

const ECRANS = {
  lobby() {
    const themes = g.themes.length === THEMES.length ? 'Tous les thèmes' : THEMES.filter((t) => g.themes.includes(t.id)).map((t) => t.nom).join(', ') || 'Aucun thème choisi'
    const regles = [NIVEAUX[g.niveau].nom, g.duree ? `${g.duree} min` : 'Sans fin', g.mode === 'un' ? 'Un seul téléphone' : 'Chacun son téléphone', g.alcool ? 'Avec gorgées' : '']
    return {
      cle: 'lobby' + g.code,
      classe: 'lobby',
      html: `
        <div class="entree">
          <h1 class="logo">Total<br>Party</h1>
          <div class="ticket">${qr()}<div><p>Scanne, ou va sur</p><p class="url">${esc(url.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</p><p>avec le code</p><b>${g.code}</b></div></div>
          <button class="discret" data-neuf>Nouveau salon</button>
        </div>
        <div class="salle"><div id="monde"></div><p id="consigne"></p><p id="regles"></p></div>`,
      parts: {
        '#monde': Array.from({ length: MAX_JOUEURS }, (_, i) => {
          const j = g.joueurs[i]
          return j
            ? `<div class="perso">${avatar(j.avatar)}<b>${esc(j.nom)}</b></div>`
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
    return ecranRoue(`<p>${g.tour === 1 || !g.dernier ? 'Tout le monde est prêt ?' : 'Au suivant !'}</p><h1>À ${nomDe(g.lanceur)} de lancer la roue</h1>`)
  },
  spin() {
    const e = ecranRoue('<h1>Ça tourne…</h1>')
    e.apres = () => tourne()
    return e
  },
  choix: () => ({
    cle: 'choix' + g.tour,
    classe: 'choix',
    html: `<div class="moitie action"><span>Action</span></div><div class="moitie verite"><span>Vérité</span></div>
      <div class="vedette">${avatar(joueur(g, g.actif).avatar)}<h1>${nomDe(g.actif)}, tu choisis quoi ?</h1></div>`,
  }),
  carte() {
    const c = g.carte
    return {
      cle: 'carte' + g.tour + c.id,
      classe: 'carte',
      html: `<div class="heros">${avatar(joueur(g, g.actif).avatar)}<b>${nomDe(g.actif)}</b></div>${bulle()}`,
      parts: {
        '#note': c.sansSkip ? `Skip refusé ! ${g.alcool ? 'Tu le fais, tu prends un gage, ou tu bois.' : 'Tu le fais, ou tu prends un gage.'}` : '',
      },
      apres: chrono,
    }
  },
  vote() {
    const { votants, voix, main } = g.vote
    return {
      cle: 'vote' + g.tour,
      classe: 'vote',
      html: `<p class="rappel">${esc(g.carte.texte)}</p><h1>${nomDe(g.actif)} veut passer. On accepte ?</h1><div id="urne"></div><p id="note"></p>`,
      parts: {
        '#urne': main
          ? avatar(joueur(g, g.actif).avatar, 'geant')
          : votants.map((v) => `<div class="perso ${voix[v] ? 'pret' : 'pense'}">${avatar(joueur(g, v).avatar)}<b>${nomDe(v)}</b><em>${voix[v] ? 'A voté' : 'Réfléchit…'}</em></div>`).join(''),
        '#note': main ? 'Levez la main si vous êtes d’accord. Égalité : ça passe.' : 'Votez sur vos téléphones. Égalité : ça passe.',
      },
    }
  },
  verdict() {
    const v = g.verdict
    const camp = (val) => g.vote.votants.filter((id) => v.voix?.[id] === val).map((id) => avatar(joueur(g, id).avatar)).join('')
    return {
      cle: 'verdict' + g.tour,
      classe: 'verdict',
      html: `<div class="tampon ${v.ok ? 'oui' : 'non'}">${v.ok ? 'Skip accepté' : 'Skip refusé'}</div>
        ${g.vote.main ? '' : `<div class="camps"><div><b>${v.oui} pour</b><span>${camp('oui')}</span></div><div><b>${v.non} contre</b><span>${camp('non')}</span></div></div>`}`,
    }
  },
  gage() {
    const { type, n, texte } = g.gage
    return {
      cle: 'gage' + g.tour,
      classe: 'carte gage',
      html: `<div class="heros">${avatar(joueur(g, g.actif).avatar)}<b>${nomDe(g.actif)}</b></div>
        <div class="bulle"><h2>${type === 'gage' ? 'Gage !' : 'Santé !'}</h2>${
          type === 'gage'
            ? `<p class="${taille(texte)}">${esc(texte)}</p>`
            : `<p class="grand">${n} gorgées</p><p class="petit">Avec ou sans alcool, c'est toi qui vois.</p>`
        }</div>`,
    }
  },
  recap() {
    const tot = (k) => g.joueurs.reduce((a, j) => a + j.stats[k], 0)
    const [a, v] = [tot('action'), tot('verite')]
    return {
      cle: 'recap' + g.debut,
      classe: 'recap',
      html: `<h1>Quelle soirée !</h1><p class="bilan">${a} action${s(a)} et ${v} vérité${s(v)} plus tard, voici vos titres.</p>
        <div class="titres n${g.joueurs.length}">${g.joueurs.map((j, i) => `<div class="titre" style="animation-delay:${0.4 + i * 0.35}s">${avatar(j.avatar)}<b>${esc(j.nom)}</b><strong>${g.titres?.[j.id]?.nom ?? 'Arrivée surprise'}</strong><em>${g.titres?.[j.id]?.detail ?? ''}</em></div>`).join('')}</div>`,
    }
  },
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
  const ech = seg.length > 6 ? 1.25 : 1.55
  const place = 2 * 215 * Math.tan((pas * Math.PI) / 360) - 16
  const police = (nom) => Math.min(seg.length > 6 ? 34 : 42, place / (nom.length * 0.66)).toFixed(1)
  return {
    cle: cleRoue,
    classe: 'roue',
    html: `<div class="disque"><svg viewBox="-520 -520 1040 1040">
        <circle r="505" fill="#2B1036"/>
        <g id="plateau">${seg
          .map((j, i) => {
            const a = i * pas
            return `<g class="${g.passes.includes(j.id) ? 'passe' : ''}"><path d="M0 0L${p(a - pas / 2, 480)}A480 480 0 0 1 ${p(a + pas / 2, 480)}z" fill="${couleur(j.avatar)}" stroke="#2B1036" stroke-width="8"/>
            <g transform="rotate(${a}) translate(0 -345) scale(${ech}) translate(-60 -60)">${dessin(j.avatar)}</g>
            <text transform="rotate(${a}) translate(0 -215)" text-anchor="middle" font-size="${police(j.nom)}">${esc(j.nom)}</text></g>`
          })
          .join('')}</g>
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
    confettis(40)
    pose('#cote', `<div class="elu">${avatar(joueur(g, gagnant).avatar)}<h1>${nomDe(gagnant)} !</h1></div>`)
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
    pose('#chrono', `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="#fff" stroke="#2B1036" stroke-width="12"/><circle cx="50" cy="50" r="42" fill="none" stroke="${n <= 5 ? '#FF4D3D' : '#FFD23F'}" stroke-width="7" stroke-dasharray="${((reste / sec) * 263.9).toFixed(1)} 264" transform="rotate(-90 50 50)"/><text x="50" y="62" text-anchor="middle" font-size="34">${n}</text></svg><span>${sonne ? 'Temps écoulé !' : tourne || g.carte.sansSkip ? '' : 'Chrono prêt'}</span>`)
  }
  maj()
  if (fin && !sonne) tictac = setInterval(maj, 100)
}

/* ---------- Événements ---------- */

function anime(e) {
  if (e.t === 'reaction') return reaction(e)
  const son = { arrivee: 'arrivee', depart: 'depart', niveau: 'pop', debut: 'gagne', carte: 'carte', vote: 'vote', bulletin: 'pop', accepte: 'accepte', refuse: 'refuse', gage: 'gage', sonne: 'sonne', bravo: 'bravo', recap: 'recap' }[e.t]
  sons[son]?.()
  if (e.t === 'bravo') confettis(90)
  if (e.t === 'recap') confettis(220)
}

function reaction({ val, id }) {
  const zone = $('#reactions')
  if (zone.childElementCount > 24) return
  const el = document.createElement('div')
  el.innerHTML = `<i>${val}</i>${avatar(joueur(g, id)?.avatar)}`
  el.style.left = 1 + Math.random() * 24 + '%'
  zone.appendChild(el)
  sons.pop()
  setTimeout(() => el.remove(), 2600)
}

let papiers = []
function confettis(n) {
  if (calme) return
  const c = $('#confettis')
  const x = c.getContext('2d')
  if (!papiers.length) {
    c.width = innerWidth
    c.height = innerHeight
    requestAnimationFrame(boucle)
  }
  const teintes = ['#FFD23F', '#FF4D3D', '#2F6BFF', '#3DDC97', '#FF8CC6', '#fff']
  for (let i = 0; i < n; i++)
    papiers.push({
      x: c.width * (0.2 + Math.random() * 0.6), y: c.height * 0.55,
      vx: (Math.random() - 0.5) * c.width * 0.02, vy: -c.height * (0.012 + Math.random() * 0.02),
      a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4, t: c.height * (0.012 + Math.random() * 0.014), c: teintes[i % 6],
    })
  function boucle() {
    x.clearRect(0, 0, c.width, c.height)
    papiers = papiers.filter((p) => p.y < c.height + 40)
    for (const p of papiers) {
      p.vy += c.height * 0.0007
      p.vx *= 0.985
      p.x += p.vx
      p.y += p.vy
      p.a += p.va
      x.save()
      x.translate(p.x, p.y)
      x.rotate(p.a)
      x.fillStyle = p.c
      x.fillRect(-p.t / 2, -p.t / 4, p.t, p.t / 2)
      x.restore()
    }
    if (papiers.length) requestAnimationFrame(boucle)
  }
}
