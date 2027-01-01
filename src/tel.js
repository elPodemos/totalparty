import { ouvreTel } from './net/index.js'
import { DUREES, EMOJIS, JEUX, MAX_JOUEURS, MIN_JOUEURS, choisisseur, joueur, joueurDuTel, nettoieNom, peutDoubler, peutRenvoyer, remplit } from './engine.js'
import { JOKERS, NIVEAUX, SURPRISES, THEMES } from './contenu.js'
import { AVATARS, avatar, couleur } from './avatars.js'
import { confettis } from './confettis.js'
import { COEUR, JEU, JOKER, TELE } from './icones.js'
import { esc, garde, lis, resteAllume, typo } from './outils.js'

let app
let code
let canal
let g = null
let tele = null
let charge = false
let menu = false
let secours = false // l'hôte joue à la place de quelqu'un
let ajout = false // fenêtre d'ajout d'un joueur
let ouvert = '' // joueur dont l'hôte a déplié les options
let cleVue = ''
let geste = false // dernier rendu causé par mon doigt, pas par les autres
let sur = '' // action en attente de confirmation
let edite = false
let plus = false // réglages avancés ouverts
const choisis = {} // mes réponses à « tu préfères » : elles ne reviennent pas de la télé
let choisisTour = ''
let votePour = '' // l'hôte vote aussi pour ceux qui n'ont pas de téléphone
let vise = false // choix de la personne à qui renvoyer le défi
let erreur = ''
let dernierTour = ''
let dernierEmoji = 0
const profil = lis('tp-profil') ?? { nom: '', avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)].id }
const nouveau = { nom: '', avatar: '' }

let tel = lis('tp-tel')
if (!tel) {
  tel = 't' + Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(36)).join('')
  garde('tp-tel', tel)
}

export function lanceTel(racine, c) {
  app = racine
  document.body.className = 'tel'
  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]')
    if (!b || b.disabled) return
    if (b.dataset.a === 'emoji') envole(b)
    agit(b.dataset.a, b.dataset.v)
  })
  app.addEventListener('submit', (e) => {
    e.preventDefault()
    agit(e.target.dataset.f)
  })
  app.addEventListener('input', (e) => {
    if (e.target.name === 'nom') profil.nom = e.target.value
    if (e.target.name === 'nouveau') nouveau.nom = e.target.value
    if (e.target.name === 'code') e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '')
  })
  if (c) entre(c)
  else affiche()
}

function entre(c) {
  code = c
  history.replaceState(null, '', location.pathname + '?c=' + c + (location.hash === '#tel' ? '#tel' : ''))
  resteAllume()
  canal = ouvreTel(code, tel, {
    surEtat: (e) => {
      const avant = g
      g = e
      charge = true
      if (g) vibre(avant)
      affiche()
    },
    surTele: (t) => {
      tele = t
      affiche()
    },
  })
  affiche()
}

function vibre(avant) {
  if (choisisTour !== g.code + g.tour) {
    choisisTour = g.code + g.tour
    for (const k in choisis) delete choisis[k]
    votePour = ''
  }
  const cle = g.tour + g.phase
  if (cle === dernierTour) return
  dernierTour = cle
  if (avant?.tour !== g.tour || avant?.phase !== g.phase) secours = vise = false
  const moi = joueurDuTel(g, tel)
  if (!moi || !avant) return
  const pourMoi = g.phase === 'question' || (g.phase === 'choix' && choisisseur(g) === moi.id) || (g.phase === 'peine' && g.peine.qui === moi.id) || (g.phase === 'vote' && g.vote.votants.includes(moi.id))
  if (pourMoi) navigator.vibrate?.([80, 60, 120])
  if (g.phase === 'recap') confettis(toile(), 90, 'ciel')
}

const envoie = (m) => canal.envoie(m)
const enJeu = (m) => envoie({ ...m, tour: g.tour, phase: g.phase })

function agit(a, v) {
  erreur = ''
  if (a + (v ?? '') !== sur) sur = ''
  switch (a) {
    case 'code': {
      const c = app.querySelector('[name=code]').value
      if (c.length !== 4) erreur = 'Le code fait quatre lettres.'
      else return entre(c)
      break
    }
    case 'autreCode':
      canal?.ferme()
      canal = null
      code = null
      g = null
      charge = false
      history.replaceState(null, '', location.pathname + '#tel')
      break
    case 'avatar':
      profil.avatar = v
      break
    case 'entrer': {
      const nom = nettoieNom(profil.nom)
      if (!nom) {
        erreur = 'Choisis un pseudo pour entrer.'
        break
      }
      const pris = g.joueurs.find((j) => j.nom.toLowerCase() === nom.toLowerCase() && j.tel !== tel)
      if (pris?.tel && (g.enLigne.includes(pris.id) || edite)) {
        erreur = `${nom} est déjà pris.`
        break
      }
      garde('tp-profil', { nom, avatar: avatarOk() })
      envoie({ t: edite ? 'profil' : 'rejoindre', nom, avatar: avatarOk() })
      edite = false
      break
    }
    case 'editer': {
      const moi = joueurDuTel(g, tel)
      Object.assign(profil, { nom: moi.nom, avatar: moi.avatar })
      edite = true
      break
    }
    case 'annuler':
      edite = false
      break
    case 'regler': {
      const [cle, val] = v.split(':')
      envoie({ t: 'regler', cle, val: ['niveau', 'duree', 'surprises', 'jokers', 'vies'].includes(cle) ? +val : typeof g[cle] === 'boolean' ? val === '1' : val })
      return
    }
    case 'ouvreAjout':
      ajout = true
      nouveau.nom = ''
      nouveau.avatar = ''
      break
    case 'fermeAjout':
      ajout = false
      break
    case 'avatarNouveau':
      nouveau.avatar = v
      break
    case 'ajouter': {
      const nom = nettoieNom(nouveau.nom)
      if (!nom) erreur = 'Écris un prénom.'
      else if (g.joueurs.some((j) => j.nom.toLowerCase() === nom.toLowerCase())) erreur = `${nom} est déjà pris.`
      else {
        envoie({ t: 'ajouter', nom, avatar: nouveau.avatar || libres()[0].id })
        ajout = false
      }
      break
    }
    case 'ouvrir':
      ouvert = ouvert === v ? '' : v
      setTimeout(() => document.querySelector('.options')?.scrollIntoView({ block: 'center' }), 50)
      break
    case 'menu':
      menu = !menu
      ouvert = ''
      break
    case 'preferer': {
      const [id, val] = v.split(':')
      choisis[id] = val
      if (g.jeu === 'qs') {
        // Au suivant parmi les joueurs sans téléphone qui n'ont pas encore voté.
        const file = g.hote === joueurDuTel(g, tel)?.id ? g.joueurs.filter((j) => !j.tel && !choisis[j.id]) : []
        if (file[0]) votePour = file[0].id
      }
      enJeu({ t: 'preferer', id, val })
      break
    }
    case 'compter': {
      const [id, val] = v.split(':')
      enJeu({ t: 'compter', id, val: +val })
      return
    }
    case 'votePour':
      votePour = v
      break
    case 'plus':
      plus = !plus
      break
    case 'viser':
      vise = !vise
      break
    case 'secours':
      secours = !secours
      break
    // Ces boutons demandent un second appui.
    case 'retirer':
    case 'donnerHote':
    case 'terminer':
    case 'absent':
      if (sur !== a + (v ?? '')) {
        sur = a + (v ?? '')
        break
      }
      sur = ''
      if (a === 'terminer' || a === 'absent') menu = false
      if (a === 'absent') enJeu({ t: a })
      else envoie({ t: a, id: v })
      break
    case 'prendreHote':
    case 'demarrer':
    case 'rejouer':
      envoie({ t: a })
      return
    case 'emoji':
      if (Date.now() - dernierEmoji < 350) return
      dernierEmoji = Date.now()
      navigator.vibrate?.(15)
      envoie({ t: 'reaction', val: v })
      return
    default:
      enJeu({ t: a, ...(v !== undefined && { val: v }) })
      return
  }
  geste = true
  affiche()
  geste = false
}

const libres = () => AVATARS.filter((a) => !g?.joueurs.some((j) => j.avatar === a.id && j.tel !== tel))
const avatarOk = () => (libres().some((a) => a.id === profil.avatar) ? profil.avatar : libres()[0].id)

/* ---------- Affichage ---------- */

let dernierHtml = ''
function affiche() {
  document.body.dataset.niveau = g?.niveau ?? 0
  const html = typo(ecran())
  if (html === dernierHtml) return
  // Les animations d'entrée ne se jouent qu'en changeant d'écran, pas à chaque vote reçu.
  const cle = [code, charge, !!g, !!tele, edite, menu, ajout, vise, g?.jeu !== 'av' || g?.phase, g?.phase, g?.phase === 'lobby' ? joueurDuTel(g, tel)?.id : g?.tour, g?.carte?.id].join()
  app.className = `${cle !== cleVue ? 'entre' : ''} ${geste ? 'touche' : ''}`
  const memeEcran = cle === cleVue
  cleVue = cle
  dernierHtml = html
  const f = document.activeElement
  const champ = f?.name && { n: f.name, d: f.selectionStart }
  const y = scrollY
  const yf = app.querySelector('.feuille')?.scrollTop
  app.innerHTML = html
  scrollTo(0, memeEcran || menu || ajout ? y : 0)
  if (yf) app.querySelector('.feuille')?.scrollTo(0, yf)
  if (champ) {
    const n = app.querySelector(`[name=${champ.n}]`)
    n?.focus()
    n?.setSelectionRange(champ.d, champ.d)
  }
}

// Les emojis s'envolent du doigt, et le récap fait pleuvoir des confettis.
function toile() {
  let c = document.getElementById('confettis')
  if (!c) {
    c = document.createElement('canvas')
    c.id = 'confettis'
    document.body.appendChild(c)
  }
  return c
}
function envole(b) {
  if (!b.animate || matchMedia('(prefers-reduced-motion: reduce)').matches || Date.now() - dernierEmoji < 350) return
  const { left, top, width } = b.getBoundingClientRect()
  const e = document.createElement('div')
  e.className = 'envol'
  e.textContent = b.dataset.v
  e.style.cssText = `left:${left}px;top:${top}px;width:${width}px`
  document.body.appendChild(e)
  const x = (Math.random() - 0.5) * 90
  e.animate([{ transform: 'scale(1)' }, { transform: `translate(${x / 2}px, -18vh) scale(2.1) rotate(${-x / 4}deg)`, opacity: 1, offset: 0.5 }, { transform: `translate(${x}px, -46vh) scale(1.3) rotate(${x / 3}deg)`, opacity: 0 }], { duration: 900, easing: 'ease-out' }).onfinish = () => e.remove()
}

const page = (html, classe = '') => `<main class="page ${classe}">${html}</main>`
const bouton = (a, texte, classe = '', v) => `<button class="btn ${classe}" data-a="${a}"${v !== undefined ? ` data-v="${v}"` : ''}>${texte}</button>`
const faute = () => (erreur ? `<p class="erreur" role="alert">${esc(erreur)}</p>` : '')
const nomDe = (id) => esc(joueur(g, id)?.nom)

function ecran() {
  if (!code)
    return page(
      `<h1 class="logo">Total<br>Party</h1><form data-f="code"><label for="code">Le code affiché sur la télé</label><input id="code" name="code" class="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false">${faute()}<button class="btn jaune">Rejoindre</button></form><a href="#tele">Cet écran est la télé</a>`,
      'centre',
    )
  if (!charge) return page(`<div class="moi">${avatar(profil.avatar, 'danse')}</div><p class="info">Connexion…</p>`, 'centre')
  if (!g) return page(`<div class="poste">${TELE}</div><h1>Aucun salon ${code}</h1><p>Vérifie le code affiché sur la télé.</p>${bouton('autreCode', 'Entrer un autre code', 'jaune')}`, 'centre')
  if (!tele) return page(`<div class="poste">${TELE}</div><h1>La télé est déconnectée</h1><p>Rouvre TotalParty dessus : la partie reprendra où elle en était.</p>${bouton('autreCode', 'Entrer un autre code')}`, 'centre')
  const moi = joueurDuTel(g, tel)
  if (!moi) return ecranProfil()
  if (g.phase === 'lobby') {
    if (edite) return ecranProfil()
    return (g.hote === moi.id ? salonHote(moi) : salonInvite(moi)) + (ajout ? feuilleAjout() : '')
  }
  return ecranJeu(moi) + (ajout ? feuilleAjout() : menu && g.hote === moi.id ? feuilleMenu() : '')
}

const grille = (action, choisi, liste) =>
  `<div class="grille">${AVATARS.map((a) => {
    const pris = !liste.includes(a)
    return `<button type="button" data-a="${action}" data-v="${a.id}" aria-label="${a.nom}" aria-pressed="${choisi === a.id}" ${pris ? 'disabled' : ''}>${avatar(a.id)}</button>`
  }).join('')}</div>`

function ecranProfil() {
  if (!edite && g.joueurs.length >= MAX_JOUEURS && !g.joueurs.some((j) => !g.enLigne.includes(j.id)))
    return page(`<h1>C'est complet</h1><p>Il y a déjà ${MAX_JOUEURS} joueurs. L'hôte peut en retirer un depuis son téléphone.</p>`, 'centre')
  const a = avatarOk()
  return page(`<form data-f="entrer"><div class="moi">${avatar(a, 'respire')}</div>
    <label for="nom">Ton pseudo</label><input id="nom" name="nom" maxlength="14" autocomplete="off" value="${esc(profil.nom)}">
    ${faute()}<h2>Ton personnage</h2>${grille('avatar', a, libres())}
    <div class="bas"><button class="btn jaune">${edite ? 'Enregistrer' : 'Entrer dans la partie'}</button>${edite ? '<button type="button" class="btn" data-a="annuler">Annuler</button>' : ''}</div></form>`)
}

const choix = (cle, val, actuel, titre, desc = '', dessin = '') =>
  `<button class="choix" data-a="regler" data-v="${cle}:${val}" aria-pressed="${actuel}">${dessin}<b>${titre}</b>${desc ? `<span>${desc}</span>` : ''}</button>`
const bascule = (cle, actif, titre, desc) =>
  `<button class="bascule" data-a="regler" data-v="${cle}:${actif ? 0 : 1}" role="switch" aria-checked="${actif}"><span><b>${titre}</b>${desc}</span><i></i></button>`

// Une vignette par joueur. L'hôte touche quelqu'un pour voir ce qu'il peut faire.
function listeJoueurs() {
  const moi = joueurDuTel(g, tel)
  const vignettes = g.joueurs.map((j) => {
    const info = j.id === g.hote ? 'Hôte' : !j.tel ? 'Sans téléphone' : g.enLigne.includes(j.id) ? '' : 'Déconnecté'
    return `<button type="button" class="membre" data-a="ouvrir" data-v="${j.id}" aria-expanded="${ouvert === j.id}">${avatar(j.avatar)}<b>${esc(j.nom)}</b>${info ? `<span>${info}</span>` : ''}</button>`
  })
  const j = joueur(g, ouvert)
  const actions = !j
    ? ''
    : j.id === moi.id
      ? g.phase === 'lobby' ? bouton('editer', 'Changer mon pseudo ou mon personnage') : '<p>C’est toi, l’hôte.</p>'
      : `${j.tel ? bouton('donnerHote', sur === 'donnerHote' + j.id ? 'Sûr ? Appuie encore' : `Nommer ${esc(j.nom)} hôte`, '', j.id) : ''}${bouton('retirer', sur === 'retirer' + j.id ? 'Sûr ? Appuie encore' : `Retirer ${esc(j.nom)}`, 'rouge', j.id)}`
  return `<div class="equipe">${vignettes.join('')}${g.joueurs.length < MAX_JOUEURS ? '<button type="button" class="membre ajout" data-a="ouvreAjout"><i>+</i><b>Ajouter</b><span>sans téléphone</span></button>' : ''}</div>${actions ? `<div class="options">${actions}</div>` : ''}`
}

function salonHote() {
  const av = g.jeu === 'av'
  const tp = g.jeu === 'tp'
  const qs = g.jeu === 'qs'
  const jj = g.jeu === 'jj'
  const cache = g.anonyme && g.mode === 'tous' && !g.vies
  const gage = av || { tp: g.minorite, qs: g.gageElu, jj: g.vies }[g.jeu]
  const manque = g.joueurs.length < MIN_JOUEURS ? 'Il faut au moins deux joueurs' : !g.themes.length ? 'Coche au moins un thème' : ''
  return page(`
    <h1>Prépare la partie</h1>
    <h2>Jeu</h2><div class="rang deux jeux">${JEUX.map((j) => choix('jeu', j.id, g.jeu === j.id, j.nom, j.desc, JEU[j.id])).join('')}</div>
    <h2>Joueurs</h2>${listeJoueurs()}
    <h2>Téléphones</h2><div class="rang deux">${choix('mode', 'un', g.mode === 'un', 'Seulement le mien', 'Je gère tout')}${choix('mode', 'tous', g.mode === 'tous', 'Chacun le sien', !av ? 'Votes secrets' : 'Votes et réactions')}</div>
    <h2>Niveau</h2><div class="rang trois">${NIVEAUX.map((n, i) => choix('niveau', i, g.niveau === i, n.nom, (!av && n.tp) || n.desc)).join('')}</div>
    <h2>Thèmes</h2><div class="themes">${THEMES.map((t) => choix('themes', t.id, g.themes.includes(t.id), t.nom)).join('')}</div>
    <h2>Durée</h2><div class="rang trois">${DUREES.map((d) => choix('duree', d, g.duree === d, d ? d + ' min' : 'Sans fin')).join('')}</div>
    ${!av ? '' : `<h2>Surprises</h2><div class="rang trois">${['Jamais', 'Parfois', 'Souvent'].map((n, i) => choix('surprises', i, g.surprises === i, n)).join('')}</div>
    ${g.surprises ? `<p class="legende">Celles qui peuvent tomber sur la roue :</p><div class="themes">${SURPRISES.filter((x) => x.id !== 'cadeau' || (g.jokers && g.typesJoker.length)).map((x) => choix('typesSurprise', x.id, g.typesSurprise.includes(x.id), x.nom)).join('')}</div>` : ''}
    <h2>Jokers par joueur</h2><div class="rang quatre">${[0, 1, 2, 3].map((n) => choix('jokers', n, g.jokers === n, n || 'Aucun')).join('')}</div>
    ${g.jokers ? `<div class="rang deux plus">${JOKERS.map((x) => choix('typesJoker', x.id, g.typesJoker.includes(x.id), x.nom, x.desc)).join('')}</div>` : ''}`}
    <h2>${{ av: 'Règles d’Action ou vérité', tp: 'Règles de Tu préfères', qs: 'Règles du vote', jj: 'Règles de Je n’ai jamais' }[g.jeu]}</h2>${jj ? `<p class="legende">Vies : un aveu en coûte une, à zéro c’est un gage.</p><div class="rang quatre">${[0, 3, 5, 10].map((n) => choix('vies', n, g.vies === n, n || 'Sans')).join('')}</div>${cache ? '' : bascule('anecdote', g.anecdote, 'Raconte !', 'Un coupable au hasard raconte son histoire')}` : ''}${tp ? bascule('minorite', g.minorite, 'Gage pour la minorité', 'À partir de 3 joueurs. Égalité : personne') : ''}${qs ? bascule('gageElu', g.gageElu, 'Gage pour l’élu', 'En cas d’ex æquo, tous les élus y passent') : ''}${qs && g.mode === 'tous' ? bascule('autoVote', g.autoVote, 'Voter pour soi', 'On a le droit de s’assumer') : ''}${!gage && !jj ? '' : bascule('alcool', g.alcool, 'Gorgées', jj ? 'Une gorgée à chaque aveu' : 'On peut boire à la place du gage')}
    ${plus ? `${!av ? '' : bascule('skip', g.skip, 'Vote pour passer', 'Sinon : le défi ou un gage')}${!av && g.mode === 'un' ? '' : bascule('chronos', g.chronos, 'Chronos', !av ? '30 secondes pour répondre' : 'Certains défis sont minutés')}${g.mode === 'tous' && (tp ? !g.minorite : jj ? !g.vies : qs || g.skip) ? bascule('anonyme', g.anonyme, 'Votes anonymes', 'La télé ne montre que le total') : ''}${bascule('reactions', g.reactions, 'Réactions emoji', 'Depuis les téléphones')}${bascule('sons', g.sons, 'Sons', 'Effets sonores de la télé')}${bascule('animations', g.animations, 'Personnages animés', 'À couper si la télé rame')}` : ''}
    <button class="lien" data-a="plus">${plus ? 'Moins de réglages' : 'Plus de réglages'}</button>
    <div class="bas"><button class="btn jaune" data-a="demarrer" ${manque ? 'disabled' : ''}>${manque || 'Lancer la partie'}</button></div>`)
}

const hotePerdu = () =>
  g.enLigne.includes(g.hote) ? '' : `<div class="alerte"><p>${nomDe(g.hote)} n'est plus connecté.</p>${bouton('prendreHote', 'Devenir l’hôte')}</div>`

function salonInvite(moi) {
  return page(`<div class="moi">${avatar(moi.avatar, 'danse', 'rire')}</div><h1>${esc(moi.nom)}, c'est bon !</h1><p>${nomDe(g.hote)} prépare la partie. Regarde la télé.</p>${hotePerdu()}${bouton('editer', 'Changer de personnage')}`, 'centre')
}

function feuilleAjout() {
  const l = AVATARS.filter((a) => !g.joueurs.some((j) => j.avatar === a.id))
  return `<div class="voile"><form class="feuille" data-f="ajouter"><h2>Ajouter un joueur</h2><label for="nouveau">Prénom</label><input id="nouveau" name="nouveau" maxlength="14" autocomplete="off" value="${esc(nouveau.nom)}">${faute()}${grille('avatarNouveau', nouveau.avatar || l[0].id, l)}<div class="bas"><button class="btn jaune">Ajouter</button><button type="button" class="btn" data-a="fermeAjout">Annuler</button></div></form></div>`
}

function feuilleMenu() {
  const tourEnCours = g.actif && ['choix', 'carte', 'vote', 'designer', 'peine', 'gage'].includes(g.phase)
  return `<div class="voile"><div class="feuille"><h2>Gérer la partie</h2>${listeJoueurs()}
    ${tourEnCours ? bouton('absent', sur === 'absent' ? 'Sûr ? Appuie encore' : `Sauter le tour ${esc(remplit('de {j}', joueur(g, g.actif).nom))}`) : ''}
    ${g.phase !== 'recap' ? bouton('terminer', sur === 'terminer' ? 'Sûr ? Appuie encore' : 'Terminer et voir le récap', 'rouge') : ''}
    <div class="bas">${bouton('menu', 'Fermer', 'jaune')}</div></div></div>`
}

// Qui tient les commandes de ce joueur ? 'direct', 'secours' (l'hôte peut dépanner) ou rien.
function commande(id, moi) {
  const h = g.hote === moi.id
  if (g.mode === 'un') return h ? 'direct' : ''
  if (id === moi.id) return 'direct'
  if (!h) return ''
  return g.enLigne.includes(id) ? 'secours' : 'direct'
}

function ecranJeu(moi) {
  const h = g.hote === moi.id
  return page(
    `<header style="--moi:${couleur(moi.avatar)}"><i>${avatar(moi.avatar)}</i><b>${esc(moi.nom)}</b>${moi.jokers && g.jeu === 'av' && g.phase !== 'recap' ? `<span class="sac" role="img" aria-label="${moi.jokers} joker${moi.jokers > 1 ? 's' : ''}">${JOKER.repeat(Math.min(4, moi.jokers))}</span>` : ''}${g.jeu === 'jj' && g.vies && g.phase !== 'recap' ? `<span class="sac" role="img" aria-label="${moi.vies} vie${moi.vies > 1 ? 's' : ''}">${moi.vies > 5 ? `${COEUR}<b>${moi.vies}</b>` : COEUR.repeat(moi.vies)}</span>` : ''}${h ? bouton('menu', 'Gérer', 'mini') : ''}</header>
    <div class="corps">${h ? '' : hotePerdu()}${PHASES[g.phase](moi, h)}</div>
    ${!g.reactions ? '' : `<footer>${EMOJIS.map((e) => `<button data-a="emoji" data-v="${e}" aria-label="Réagir ${e}">${e}</button>`).join('')}</footer>`}`,
    'jeu',
  )
}

// Boutons d'un joueur, cachés derrière « jouer à sa place » si l'hôte dépanne.
function pour(id, moi, html, sinon) {
  const c = commande(id, moi)
  if (c === 'direct') return html
  if (c !== 'secours') return sinon
  return `${sinon}<button class="lien" data-a="secours">${secours ? `Laisser ${nomDe(id)} jouer` : `Jouer à la place ${esc(remplit('de {j}', joueur(g, id).nom))}`}</button>${secours ? html : ''}`
}

const cibles = (action) =>
  `<div class="cibles">${g.joueurs.filter((j) => j.id !== g.actif).map((j) => bouton(action, `${avatar(j.avatar)}${esc(j.nom)}`, '', j.id)).join('')}</div>`
const regarde = (texte) => `<p class="info">${texte}</p>`
// Écran d'attente : tout se passe sur la télé.
const attends = (texte, id, geste = 'respire', humeur = '') => `<div class="attends"><div class="poste">${TELE}</div><div class="moi">${avatar(joueur(g, id)?.avatar, geste, humeur)}</div><p class="info">${texte}</p></div>`
const tonTour = (id, moi) => (id === moi.id ? 'À toi' : `À ${nomDe(id)}`)

// Une ligne par joueur que l'hôte fait voter.
const ligneVote = (j) =>
  `<div class="ligne">${avatar(j.avatar)}<span>${esc(j.nom)}</span>${['a', 'b'].map((x) => `<button class="btn ${x === 'a' ? 'rouge' : 'bleu'}" data-a="preferer" data-v="${j.id}:${x}" aria-pressed="${choisis[j.id] === x}">${x.toUpperCase()}</button>`).join('')}</div>`
const aEtB = () => `<div class="aetb"><p><b>A</b> ${esc(g.pref.a)}</p><p><b>B</b> ${esc(g.pref.b)}</p></div>`

function avoue(moi, h) {
  const rappel = `<div class="rappel votation"><b>Je n’ai jamais…</b><p>${esc(g.pref.texte)}</p></div>`
  const b2 = (j, val, texte, c) => `<button class="btn ${c}" data-a="preferer" data-v="${j.id}:${val}" aria-pressed="${choisis[j.id] === val}">${texte}</button>`
  if (g.mode === 'un') {
    if (!h) return rappel + regarde('Lève la main si tu l’as déjà fait !')
    // Un seul bouton par joueur : on touche ceux qui lèvent la main.
    const lignes = g.joueurs.map((j) => {
      const oui = choisis[j.id] === 'oui'
      return `<div class="ligne aveu-tel seul">${avatar(j.avatar)}<span>${esc(j.nom)}</span><button class="btn violet" data-a="preferer" data-v="${j.id}:${oui ? 'non' : 'oui'}" aria-pressed="${oui}">Déjà fait</button></div>`
    })
    return `${rappel}<p>Touche ceux qui lèvent la main.</p><div class="lignes">${lignes.join('')}</div>${bouton('reveler', 'Révéler', 'jaune')}`
  }
  const sans = h ? g.joueurs.filter((j) => !j.tel) : []
  return `${rappel}<div class="pref">${b2(moi, 'oui', 'Je l’ai déjà fait', 'violet')}${b2(moi, 'non', 'Jamais !', 'vert')}</div>${
    sans.length ? `<p class="legende">Sans téléphone :</p><div class="lignes">${sans.map((j) => `<div class="ligne aveu-tel">${avatar(j.avatar)}<span>${esc(j.nom)}</span>${b2(j, 'oui', 'Déjà', 'violet')}${b2(j, 'non', 'Jamais', 'vert')}</div>`).join('')}</div>` : ''
  }${h ? '<button class="lien" data-a="reveler">Révéler sans attendre</button>' : ''}`
}

function voteQui(moi, h) {
  const { texte, voix } = g.pref
  const rappel = `<div class="rappel votation"><b>Qui est le plus susceptible de…</b><p>${esc(texte)} ?</p></div>`
  if (g.mode === 'un') {
    if (!h) return rappel + regarde('À trois, pointe quelqu’un du doigt !')
    const total = Object.values(voix).reduce((a, n) => a + n, 0)
    const plein = total >= g.joueurs.length
    const lignes = g.joueurs.map((j) => `<div class="ligne trois-col">${avatar(j.avatar)}<span>${esc(j.nom)}</span><button class="btn" data-a="compter" data-v="${j.id}:-1" aria-label="Moins une voix pour ${esc(j.nom)}" ${voix[j.id] ? '' : 'disabled'}>−</button><span class="compte">${voix[j.id] ?? 0}</span><button class="btn" data-a="compter" data-v="${j.id}:1" aria-label="Une voix pour ${esc(j.nom)}" ${plein ? 'disabled' : ''}>+</button></div>`)
    return `${rappel}<p>Comptez jusqu’à trois, pointez, puis note les voix.</p><div class="lignes">${lignes.join('')}</div>${bouton('reveler', `Révéler (${total} voix sur ${g.joueurs.length})`, plein ? 'jaune' : '')}`
  }
  const votants = [moi, ...(h ? g.joueurs.filter((j) => !j.tel) : [])]
  const qui = votants.find((j) => j.id === votePour) ?? moi
  const onglets = votants.length > 1 ? `<div class="votants">${votants.map((j) => `<button class="btn mini ${j === qui ? 'joker' : ''}" data-a="votePour" data-v="${j.id}">${j === moi ? 'Mon vote' : `Vote ${esc(remplit('de {j}', j.nom))}`}${choisis[j.id] ? ' ✓' : ''}</button>`).join('')}</div>` : ''
  const cases = g.joueurs
    .filter((j) => g.autoVote || j.id !== qui.id)
    .map((j) => `<button class="btn" data-a="preferer" data-v="${qui.id}:${j.id}" aria-pressed="${choisis[qui.id] === j.id}">${avatar(j.avatar)}${j.id === moi.id && qui === moi ? 'Moi !' : esc(j.nom)}</button>`)
  return `${rappel}${onglets}<div class="cibles">${cases.join('')}</div>${h ? '<button class="lien" data-a="reveler">Révéler sans attendre</button>' : ''}`
}

const portrait = (j, humeur) => `<div class="moi">${avatar(j.avatar, humeur === 'rire' ? 'danse' : 'tremble', humeur)}</div>`

const PHASES = {
  question(moi, h) {
    if (g.jeu === 'qs') return voteQui(moi, h)
    if (g.jeu === 'jj') return avoue(moi, h)
    const { a, b, ont } = g.pref
    if (g.mode === 'un') {
      if (!h) return regarde('Dis ton choix à voix haute, l’hôte le note.')
      const reste = g.joueurs.length - ont.length
      return `${aEtB()}<div class="lignes">${g.joueurs.map(ligneVote).join('')}</div>${bouton('reveler', reste ? `Révéler (il manque ${reste} réponse${reste > 1 ? 's' : ''})` : 'Révéler', reste ? '' : 'jaune')}`
    }
    const b2 = (x, texte, c) => `<button class="btn ${c}" data-a="preferer" data-v="${moi.id}:${x}" aria-pressed="${choisis[moi.id] === x}">${esc(texte)}</button>`
    const sans = h ? g.joueurs.filter((j) => !j.tel) : []
    return `<h1>Tu préfères…</h1><div class="pref">${b2('a', a, 'rouge')}${b2('b', b, 'bleu')}</div>${sans.length ? `<p class="legende">Sans téléphone (A en haut, B en bas) :</p><div class="lignes">${sans.map(ligneVote).join('')}</div>` : ''}${h ? '<button class="lien" data-a="reveler">Révéler sans attendre</button>' : ont.includes(moi.id) ? '<p>Tu peux encore changer d’avis.</p>' : ''}`
  },
  resultat(moi, h) {
    if (g.jeu === 'jj') {
      const { perdants: p, conteur } = g.pref
      const oui = g.mode === 'un' ? g.pref.votes?.[moi.id] === 'oui' : choisis[moi.id] === 'oui'
      const mot = p.includes(moi.id) ? 'Plus de vies : gage !' : conteur === moi.id ? 'À toi de raconter !' : oui ? 'Coupable !' : 'Innocent, paraît-il.'
      return `${portrait(moi, p.includes(moi.id) ? 'pleure' : oui ? 'stress' : 'rire')}<h1>${mot}</h1>${g.vies && !p.includes(moi.id) ? `<p>Il te reste ${moi.vies} vie${moi.vies > 1 ? 's' : ''}.</p>` : ''}${h ? bouton('suivante', p.length ? 'Voir le gage' : 'Phrase suivante', 'jaune') : ''}`
    }
    if (g.jeu === 'qs') {
      const { elus, perdants: p, scores } = g.pref
      const n = scores[moi.id] ?? 0
      const mot = elus.includes(moi.id) ? (p.length ? 'C’est toi ! Gage !' : 'C’est toi !') : n ? `${n} voix pour toi, ça passe.` : 'Aucune voix pour toi.'
      return `${portrait(moi, elus.includes(moi.id) ? 'choc' : 'rire')}<h1>${mot}</h1>${h ? bouton('suivante', p.length ? 'Voir le gage' : 'Question suivante', 'jaune') : ''}`
    }
    const { perdants, votes, na, nb } = g.pref
    const mien = votes?.[moi.id]
    const mot = perdants.includes(moi.id) ? 'Tu es dans la minorité : gage !' : !mien ? 'Regarde la télé.' : na === nb ? 'Égalité, personne ne prend.' : !na || !nb ? 'Tout le monde est d’accord !' : (mien === 'a') === na > nb ? 'Tu es avec la majorité.' : 'Tu es à contre-courant.'
    return `${portrait(moi, perdants.includes(moi.id) ? 'pleure' : 'rire')}<h1>${mot}</h1>${h ? bouton('suivante', perdants.length ? 'Voir le gage' : 'Question suivante', 'jaune') : ''}`
  },
  sanction(moi, h) {
    const p = g.pref.perdants
    return `<div class="rappel gage"><b>Gage pour ${p.map(nomDe).join(', ')}</b><p>${esc(g.pref.gage)}</p>${g.alcool ? `<p>Ou ${g.niveau + 2} gorgées.</p>` : ''}</div>${h ? bouton('suivante', "C'est fait, on continue", 'jaune') : p.includes(moi.id) ? regarde('À toi de jouer !') : ''}`
  },
  roue: (moi) => pour(g.lanceur, moi, `<button class="lanceur" data-a="lancer"><span>Lancer<br>la roue</span></button>`, attends(`${nomDe(g.lanceur)} va lancer la roue.`, g.lanceur)),
  surprise: (moi) => attends('Surprise ! Regarde la télé.', moi.id, 'danse', 'choc'),
  spin: (moi) => attends('Regarde la télé, ça tourne…', moi.id, 'tremble', 'stress'),
  choix: (moi) =>
    pour(
      choisisseur(g), moi,
      `<h1>${choisisseur(g) !== g.actif ? `Choisis pour ${nomDe(g.actif)}` : `${tonTour(g.actif, moi)} de choisir`}</h1><div class="duel">${bouton('choisir', 'Action', 'action', 'action')}${bouton('choisir', 'Vérité', 'verite', 'verite')}</div>`,
      attends(`${nomDe(choisisseur(g))} choisit entre action et vérité.`, choisisseur(g)),
    ),
  carte(moi) {
    const c = g.carte
    const qui = c.special === 'tous' ? 'tout le monde' : c.special === 'duel' ? '' : nomDe(g.actif) + (c.special === 'duo' ? ` et ${nomDe(c.cible)}` : '')
    const titre = c.special === 'duel' ? `Duel : ${nomDe(g.actif)} contre ${nomDe(c.cible)}` : `${c.type === 'action' ? 'Action' : 'Vérité'} pour ${qui}`
    const rappel = `<div class="rappel ${c.type}"><b>${titre}</b><p>${esc(c.texte)}</p></div>`
    const chrono = c.sec && !c.fin ? bouton('chrono', `Lancer le chrono (${c.sec} s)`, 'bleu') : ''
    const adverse = c.cible && commande(c.cible, moi) === 'direct'
    const refus = adverse
      ? bouton('refuser', c.cible === moi.id && g.mode === 'tous' ? 'Je refuse, changez de défi' : `${nomDe(c.cible)} refuse, changer de défi`, 'refus')
      : ''
    if (c.special === 'duel') {
      const gagne = [g.actif, c.cible].map((id) => bouton('gagnant', `${nomDe(id)} gagne`, 'jaune', id)).join('')
      return rappel + (adverse && c.cible === moi.id ? gagne : pour(g.actif, moi, chrono + gagne, regarde('Aide le groupe à désigner qui gagne.'))) + refus
    }
    if (vise && peutRenvoyer(g))
      return rappel + pour(g.actif, moi, `<h1>Tu l'envoies à qui ?</h1>${cibles('renvoyer')}${bouton('viser', 'Annuler')}`, '')
    const boire = `Boire ${(g.niveau + 2) * (c.double ? 2 : 1)} gorgées`
    const fuite = c.sansSkip
      ? `${bouton('gage', c.double ? 'Prendre deux gages' : 'Prendre un gage', '', 'gage')}${g.alcool ? bouton('gage', boire, '', 'gorgees') : ''}`
      : bouton('skip', 'Demander un skip')
    const jokers = `${peutRenvoyer(g) ? bouton('viser', 'Joker : renvoyer le défi', 'joker') : ''}${peutDoubler(g) ? bouton('doubler', 'Joker : doubler la mise', 'joker') + '<p class="aide">Réussi, tu donnes un gage. Raté, tu en prends deux.</p>' : ''}`
    // Le refus n'apparaît que chez la personne visée, ou chez l'hôte si elle n'a pas de téléphone.
    return rappel + pour(g.actif, moi, chrono + bouton('fait', "C'est fait", 'jaune') + fuite + jokers, c.cible === moi.id ? regarde('Ce défi te concerne.') : '') + refus
  },
  designer: (moi) =>
    pour(g.actif, moi, `<h1>Défi réussi ! Tu donnes un gage à qui ?</h1>${cibles('designer')}`, attends(`${nomDe(g.actif)} choisit qui prend un gage…`, g.actif)),
  peine: (moi) =>
    pour(
      g.peine.qui, moi,
      `<h1>${g.peine.qui === moi.id ? 'Ton gage' : `Gage pour ${nomDe(g.peine.qui)}`}</h1>${bouton('peine', 'Prendre un gage', 'jaune', 'gage')}${bouton('peine', `Boire ${(g.niveau + 2) * g.peine.fois} gorgées`, '', 'gorgees')}`,
      attends(`${nomDe(g.peine.qui)} choisit : gage ou gorgées.`, g.peine.qui, 'tremble', 'pleure'),
    ),
  vote(moi, h) {
    const { votants, ont, main } = g.vote
    if (main)
      return h
        ? `<h1>${nomDe(g.actif)} veut passer</h1><p>Vote à main levée. Égalité : ça passe.</p>${bouton('clore', 'Skip accepté', 'vert', 'oui')}${bouton('clore', 'Skip refusé', 'rouge', 'non')}`
        : regarde('Vote à main levée, regarde la télé.')
    const clore = h ? `<button class="lien" data-a="clore">Clore le vote (${ont.length} sur ${votants.length})</button>` : ''
    if (g.actif === moi.id) return attends('Le groupe décide de ton sort…', moi.id, 'tremble', 'stress') + clore
    if (ont.includes(moi.id)) return attends('A voté ! On attend les autres.', moi.id) + clore
    if (!votants.includes(moi.id)) return regarde('Le vote est en cours.') + clore
    return `<h1>${nomDe(g.actif)} veut passer. Tu acceptes ?</h1><div class="duel">${bouton('voter', 'Oui, ça passe', 'vert', 'oui')}${bouton('voter', 'Non, assume', 'rouge', 'non')}</div>${clore}`
  },
  verdict: () => attends(g.verdict.ok ? 'Skip accepté.' : 'Skip refusé !', g.actif, g.verdict.ok ? 'danse' : 'tremble', g.verdict.ok ? 'rire' : 'pleure'),
  gage(moi) {
    const t = g.gage.type === 'gage' ? g.gage.textes.map((x) => `<p>${esc(x)}</p>`).join('') : `<p>${g.gage.n} gorgées</p>`
    return `<div class="rappel gage"><b>Gage pour ${nomDe(g.gage.qui)}</b>${t}</div>` + pour(g.gage.qui, moi, bouton('fini', "C'est fait", 'jaune'), '')
  },
  recap(moi, h) {
    const t = g.titres?.[moi.id]
    return `${portrait(moi, 'rire')}${t ? `<h1>${t.nom}</h1><p>${t.detail}</p>` : '<h1>Fin de la partie</h1>'}${h ? bouton('rejouer', 'Refaire une partie', 'jaune') : regarde(`${nomDe(g.hote)} peut relancer une partie.`)}`
  },
}
