import test from 'node:test'
import assert from 'node:assert/strict'
import { nouvellePartie, applique, etatPublic, remplit, cartes, joueur, tempsEcoule, aGarder, reprend } from '../src/engine.js'
import { CONTENU, DUELS, THEMES, GAGES } from '../src/contenu.js'
import { AVATARS } from '../src/avatars.js'

function alea(graine) {
  return () => ((graine = (graine * 16807) % 2147483647) - 1) / 2147483646
}
function partie(n, { mode = 'tous', graine = 7, reglages = {} } = {}) {
  const g = nouvellePartie('TEST', { surprises: 0 })
  const ctx = { now: 0, rand: alea(graine), vus: new Set(), enLigne: new Set() }
  const fais = (m) => applique(g, m, ctx)
  for (let i = 0; i < n; i++) {
    if (mode === 'tous' || i === 0) {
      ctx.enLigne.add('t' + i)
      fais({ t: 'rejoindre', tel: 't' + i, nom: 'P' + i })
    } else fais({ t: 'ajouter', tel: 't0', nom: 'P' + i })
  }
  fais({ t: 'regler', tel: 't0', cle: 'mode', val: mode })
  for (const [cle, val] of Object.entries(reglages)) fais({ t: 'regler', tel: 't0', cle, val })
  fais({ t: 'demarrer', tel: 't0' })
  const jusquaCarte = (val = 'action') => {
    fais({ t: 'lancer', tel: 't0' })
    fais({ t: '_arrete' })
    fais({ t: 'choisir', tel: 't0', val })
  }
  return { g, ctx, fais, jusquaCarte }
}

test('contenu : assez de cartes partout, aucun doublon, balises valides', () => {
  const tout = []
  for (const t of THEMES)
    for (const n of [0, 1, 2])
      for (const k of ['v', 'a']) {
        assert.ok(CONTENU[t.id][n][k].length >= 12, `${t.id} ${n} ${k}`)
        tout.push(...CONTENU[t.id][n][k])
      }
  assert.equal(new Set(tout).size, tout.length)
  for (const c of tout) {
    assert.match(c, /^[^|]+(\|\d+)?$/)
    assert.ok(!/[{}]/.test(c.replaceAll('{j}', '')), c)
  }
  for (const n of DUELS) assert.equal(n.length, 12) || n.forEach((d) => assert.ok(d.includes('{j}'), d))
  assert.equal(new Set(GAGES).size, 42)
  assert.equal(new Set(AVATARS.map((a) => a.id)).size, 20)
})

test('élision des prénoms', () => {
  assert.equal(remplit('La main de {j}', 'Alice'), "La main d'Alice")
  assert.equal(remplit('La main de {j}', 'Tom'), 'La main de Tom')
  assert.equal(remplit('Pendant que {j} rit', 'Élise'), "Pendant qu'Élise rit")
})

for (const n of [2, 3, 5, 8, 12])
  test(`équité : à ${n}, chacun passe une fois par manche`, () => {
    const { g, fais, jusquaCarte } = partie(n)
    for (let m = 0; m < 6; m++) {
      const vus = []
      for (let i = 0; i < n; i++) {
        jusquaCarte()
        vus.push(g.actif)
        fais({ t: 'fait', tel: 't0' })
      }
      assert.equal(new Set(vus).size, n)
    }
  })

test('aucune répétition avant épuisement du paquet', () => {
  const { fais, g, jusquaCarte } = partie(4, { reglages: { duree: 0 } })
  const ids = []
  for (let i = 0; i < 112; i++) {
    jusquaCarte('verite')
    ids.push(g.carte.id)
    fais({ t: 'fait', tel: 't0' })
  }
  assert.equal(new Set(ids).size, 112)
  jusquaCarte('verite') // le paquet se remélange sans planter
  assert.ok(g.carte.texte)
})

test('niveau et thèmes respectés', () => {
  assert.ok(cartes(2, ['amour'], 'action').every((c) => c.theme === 'amour' && c.id.startsWith('amour-2')))
  const { g, fais } = partie(2)
  assert.equal(fais({ t: 'regler', tel: 't0', cle: 'niveau', val: 2 }).length, 0)
  assert.equal(g.niveau, 0, 'niveau figé pendant la partie')
})

test('vote : égalité = skip accepté, majorité contre = refusé puis gage', () => {
  const { g, fais, jusquaCarte } = partie(3)
  const vote = (a, b) => {
    fais({ t: 'skip', tel: 't0' })
    const tels = g.vote.votants.map((v) => joueur(g, v).tel)
    assert.equal(tels.length, 2)
    fais({ t: 'voter', tel: joueur(g, g.actif).tel, val: 'oui' }) // le joueur visé ne vote pas
    assert.equal(Object.keys(g.vote.voix).length, 0)
    fais({ t: 'voter', tel: tels[0], val: a })
    fais({ t: 'voter', tel: tels[1], val: b })
  }
  jusquaCarte()
  vote('oui', 'non')
  assert.equal(g.verdict.ok, true)
  fais({ t: '_suite' })
  assert.equal(g.phase, 'roue')
  jusquaCarte()
  vote('non', 'non')
  assert.equal(g.verdict.ok, false)
  fais({ t: '_suite' })
  assert.equal(g.phase, 'carte')
  fais({ t: 'skip', tel: 't0' })
  assert.equal(g.phase, 'carte', 'pas de second skip')
  fais({ t: 'gage', tel: 't0', val: 'gorgees' })
  assert.equal(g.gage.type, 'gage', 'gorgées impossibles sans option alcool')
  fais({ t: 'fini', tel: 't0' })
  assert.equal(g.phase, 'roue')
})

test('un seul téléphone : vote à main levée', () => {
  const { g, fais, jusquaCarte } = partie(4, { mode: 'un', reglages: { alcool: true } })
  jusquaCarte()
  fais({ t: 'skip', tel: 't0' })
  assert.equal(g.vote.main, true)
  fais({ t: 'clore', tel: 't0', val: 'non' })
  fais({ t: '_suite' })
  fais({ t: 'gage', tel: 't0', val: 'gorgees' })
  assert.deepEqual(g.gage, { type: 'gorgees', qui: g.actif, n: 2 })
})

test('droits : un invité ne joue pas à la place des autres', () => {
  const { g, fais, jusquaCarte } = partie(3)
  jusquaCarte()
  const intrus = g.joueurs.find((j) => j.id !== g.actif && j.id !== g.hote).tel
  fais({ t: 'fait', tel: intrus })
  assert.equal(g.phase, 'carte')
  fais({ t: 'terminer', tel: intrus })
  fais({ t: 'retirer', tel: intrus, id: g.actif })
  assert.equal(g.joueurs.length, 3)
})

test('un défi visant quelqu’un se refuse sans vote ni gage', () => {
  const { g, fais, jusquaCarte } = partie(3)
  for (let i = 0; i < 40; i++) {
    jusquaCarte()
    if (g.carte.cible) break
    fais({ t: 'fait', tel: 't0' })
  }
  const avant = g.carte.id
  fais({ t: 'refuser', tel: joueur(g, g.carte.cible).tel })
  assert.equal(g.phase, 'carte')
  assert.notEqual(g.carte.id, avant)
  assert.ok(g.joueurs.every((j) => j.stats.gage === 0 && j.stats.skip === 0))
})

test('fin : on termine la manche en cours', () => {
  const { g, ctx, fais, jusquaCarte } = partie(3)
  jusquaCarte()
  ctx.now = 11 * 60000
  assert.ok(tempsEcoule(g, ctx.now))
  fais({ t: 'fait', tel: 't0' })
  assert.equal(g.phase, 'roue')
  jusquaCarte(); fais({ t: 'fait', tel: 't0' })
  jusquaCarte(); fais({ t: 'fait', tel: 't0' })
  assert.equal(g.phase, 'recap')
  assert.equal(Object.keys(g.titres).length, 3)
})

test('départs en cours de partie, dans chaque phase', () => {
  for (let graine = 1; graine < 60; graine++) {
    const { g, fais, jusquaCarte } = partie(4, { graine })
    jusquaCarte()
    if (graine % 2) fais({ t: 'skip', tel: 't0' })
    while (g.joueurs.length > 1) {
      const c = g.joueurs.filter((j) => j.id !== g.hote)
      fais({ t: 'retirer', tel: 't0', id: c[graine % c.length].id })
      if (g.actif) assert.ok(joueur(g, g.actif))
      if (g.carte?.cible) assert.ok(joueur(g, g.carte.cible))
      if (g.phase === 'roue') assert.ok(joueur(g, g.lanceur))
      if (g.vote) assert.ok(g.vote.votants.every((v) => joueur(g, v) && v !== g.actif))
    }
    assert.equal(g.phase, 'recap')
  }
})

test('arrivée en cours, reprise de place, hôte de secours', () => {
  const { g, ctx, fais } = partie(2)
  ctx.enLigne.add('t9')
  fais({ t: 'rejoindre', tel: 't9', nom: 'p1' })
  assert.equal(g.joueurs.length, 3, 'P1 est en ligne : pas de vol de place')
  ctx.enLigne.delete('t1')
  ctx.enLigne.add('t8')
  fais({ t: 'rejoindre', tel: 't8', nom: 'p1' })
  assert.equal(g.joueurs.length, 3)
  assert.equal(g.joueurs[1].tel, 't8')
  fais({ t: 'prendreHote', tel: 't8' })
  assert.equal(g.hote, g.joueurs[0].id)
  ctx.enLigne.delete('t0')
  fais({ t: 'prendreHote', tel: 't8' })
  assert.equal(g.hote, g.joueurs[1].id)
})

test('double appui ignoré, votes cachés aux téléphones', () => {
  const { g, ctx, fais, jusquaCarte } = partie(3)
  jusquaCarte()
  const m = { t: 'fait', tel: 't0', tour: g.tour, phase: 'carte' }
  fais(m)
  jusquaCarte()
  fais(m)
  assert.equal(g.phase, 'carte')
  fais({ t: 'skip', tel: 't0' })
  fais({ t: 'voter', tel: joueur(g, g.vote.votants[0]).tel, val: 'non' })
  assert.equal(JSON.stringify(etatPublic(g, ctx.enLigne)).includes('"non"'), false)
})

test('douze joueurs au maximum, avatars uniques', () => {
  const { g } = partie(15)
  assert.equal(g.joueurs.length, 12)
  assert.equal(new Set(g.joueurs.map((j) => j.avatar)).size, 12)
})

function force(p, type) {
  Object.assign(p.g, { surprises: 2, typesSurprise: [type] })
  for (let i = 0; i < 200; i++) {
    p.fais({ t: 'lancer', tel: 't0' })
    p.fais({ t: '_arrete' })
    if (p.g.phase === 'surprise') return p.g.surprise
    p.fais({ t: 'choisir', tel: 't0', val: 'verite' })
    p.fais({ t: 'fait', tel: 't0' })
  }
  assert.fail('pas de surprise')
}

test('surprise duel : le perdant prend le gage', () => {
  const p = partie(4)
  const { autre } = force(p, 'duel')
  p.fais({ t: '_revele' })
  assert.equal(p.g.carte.type, 'duel')
  assert.equal(p.g.carte.cible, autre)
  p.fais({ t: 'fait', tel: 't0' })
  p.fais({ t: 'skip', tel: 't0' })
  assert.equal(p.g.phase, 'carte')
  const a = p.g.actif
  p.fais({ t: 'gagnant', tel: 't0', val: a })
  assert.equal(p.g.gage.qui, autre)
  p.fais({ t: 'fini', tel: joueur(p.g, autre).tel })
  assert.equal(p.g.phase, 'roue')
  assert.equal(p.g.dernier, a)
})

test('surprises : tous, duo, choix volé, joker offert', () => {
  let p = partie(4)
  force(p, 'tous'); p.fais({ t: '_revele' })
  const avant = p.g.joueurs.map((j) => j.stats.action)
  p.fais({ t: 'choisir', tel: 't0', val: 'action' })
  assert.equal(p.g.carte.cible, null)
  p.fais({ t: 'fait', tel: 't0' })
  assert.deepEqual(p.g.joueurs.map((j) => j.stats.action), avant.map((n) => n + 1))
  p = partie(4)
  const duo = force(p, 'duo'); p.fais({ t: '_revele' }); p.fais({ t: 'choisir', tel: 't0', val: 'action' })
  assert.equal(p.g.carte.cible, duo.autre)
  assert.ok(!p.g.carte.brut.includes('{j}'))
  p = partie(4)
  let inv
  do { p = partie(4, { graine: Math.floor(Math.random() * 1e6) + 1 }); inv = force(p, 'inverse') } while (p.g.actif === p.g.hote || inv.autre === p.g.hote)
  p.fais({ t: '_revele' })
  p.fais({ t: 'choisir', tel: joueur(p.g, p.g.actif).tel, val: 'action' })
  assert.equal(p.g.phase, 'choix', 'le joueur ne choisit pas lui-même')
  p.fais({ t: 'choisir', tel: joueur(p.g, inv.autre).tel, val: 'action' })
  assert.equal(p.g.phase, 'carte')
  p = partie(3)
  force(p, 'cadeau')
  assert.equal(joueur(p.g, p.g.actif).jokers, 2)
})

test('surprise à plusieurs avec un seul thème sans carte adaptée', () => {
  for (const t of THEMES) {
    const p = partie(3, { reglages: { niveau: 2 } })
    p.g.themes = [t.id]
    force(p, 'tous'); p.fais({ t: '_revele' }); p.fais({ t: 'choisir', tel: 't0', val: 'action' })
    assert.ok(!p.g.carte.brut.includes('{j}'))
  }
})

test('joker renvoi : le défi change de mains, le tour reste au premier', () => {
  for (let graine = 1; graine < 80; graine++) {
    const { g, fais, jusquaCarte } = partie(3, { graine })
    jusquaCarte()
    const a = g.actif
    const b = g.carte.cible ?? g.joueurs.find((j) => j.id !== a).id
    fais({ t: 'renvoyer', tel: 't0', val: b })
    assert.equal(g.actif, b)
    assert.notEqual(g.carte.cible, b)
    assert.ok(!g.carte.texte.includes('{j}'))
    assert.equal(joueur(g, a).jokers, 0)
    if (graine % 2) fais({ t: 'renvoyer', tel: 't0', val: a }) // renvoi à l'envoyeur
    fais({ t: 'fait', tel: 't0' })
    assert.deepEqual(g.passes, [a])
    assert.equal(joueur(g, graine % 2 ? a : b).stats.action, 1)
  }
})

test('joker double : réussi on désigne, raté deux gages', () => {
  let p = partie(3)
  p.jusquaCarte()
  p.fais({ t: 'doubler', tel: 't0' })
  p.fais({ t: 'skip', tel: 't0' })
  assert.equal(p.g.phase, 'carte')
  p.fais({ t: 'fait', tel: 't0' })
  assert.equal(p.g.phase, 'designer')
  const v = p.g.joueurs.find((j) => j.id !== p.g.actif).id
  p.fais({ t: 'designer', tel: 't0', val: v })
  assert.equal(p.g.gage.qui, v)
  p = partie(3)
  p.jusquaCarte()
  p.fais({ t: 'doubler', tel: 't0' })
  p.fais({ t: 'gage', tel: 't0', val: 'gage' })
  assert.equal(new Set(p.g.gage.textes).size, 2)
})

test('réglages : tout se coupe', () => {
  const { g, fais, jusquaCarte } = partie(3, { reglages: { jokers: 0, skip: false, chronos: false, reactions: false } })
  for (let i = 0; i < 30; i++) {
    jusquaCarte()
    assert.equal(g.carte.sec, 0)
    fais({ t: 'doubler', tel: 't0' })
    fais({ t: 'renvoyer', tel: 't0', val: g.joueurs.find((j) => j.id !== g.actif).id })
    fais({ t: 'skip', tel: 't0' })
    assert.equal(g.phase, 'carte')
    assert.equal(g.carte.double, false)
    fais({ t: 'fait', tel: 't0' })
  }
  assert.equal(fais({ t: 'reaction', tel: 't0', val: '😂' }).length, 0)
})

test('parties au hasard : jamais bloqué, toujours cohérent', () => {
  for (let graine = 1; graine <= 400; graine++) {
    const rnd = alea(graine * 31)
    const p = partie(2 + (graine % 11), { graine, mode: graine % 3 ? 'tous' : 'un', reglages: { alcool: graine % 2 === 0, surprises: 2, jokers: graine % 4, niveau: graine % 3 } })
    const { g, ctx, fais } = p
    const auPif = (l) => l[Math.floor(rnd() * l.length)]
    let fige = 0
    for (let k = 0; k < 150 && g.phase !== 'recap'; k++) {
      ctx.now += 5000
      const id = auPif(g.joueurs).id
      const avant = JSON.stringify(g)
      if (rnd() < 0.02) fais({ t: 'retirer', tel: 't0', id })
      const coups = {
        roue: ['lancer'], spin: ['_arrete'], surprise: ['_revele'], choix: ['choisir'], verdict: ['_suite'], designer: ['designer'],
        carte: ['fait', 'fait', 'skip', 'gage', 'renvoyer', 'doubler', 'gagnant', 'refuser', 'chrono'],
        vote: ['voter', 'voter', 'clore'], peine: ['peine'], gage: ['fini'],
      }[g.phase]
      if (coups) {
        const t = auPif(coups)
        const val = t === 'choisir' ? auPif(['action', 'verite']) : ['voter', 'clore'].includes(t) ? auPif(['oui', 'non']) : ['gage', 'peine'].includes(t) ? auPif(['gage', 'gorgees']) : id
        fais({ t, tel: t === 'voter' ? joueur(g, id)?.tel ?? 't0' : 't0', val })
      }
      fige = JSON.stringify(g) === avant ? fige + 1 : 0
      assert.ok(fige < 60, `bloqué en ${g.phase}, graine ${graine}`)
      for (const x of [g.actif, g.carte?.cible, g.gage?.qui, g.peine?.qui, g.surprise?.autre])
        if (x) assert.ok(joueur(g, x), `fantôme en ${g.phase}, graine ${graine}`)
      if (['choix', 'carte', 'vote', 'verdict', 'designer'].includes(g.phase)) assert.ok(g.actif)
      if (g.carte && ['carte', 'vote'].includes(g.phase)) assert.notEqual(g.carte.cible, g.actif)
      assert.ok(JSON.stringify(etatPublic(g, ctx.enLigne)).length < 20000)
    }
  }
})

/* ---------- Tu préfères ---------- */
import { GAGES_TP } from '../src/contenu.js'
import { PREFERES } from '../src/preferes.js'
import { ames } from '../src/engine.js'

test('tu préfères : contenu complet', () => {
  const tout = THEMES.flatMap((t) => [0, 1, 2].flatMap((n) => { assert.ok(PREFERES[t.id][n].length >= 16); return PREFERES[t.id][n] }))
  assert.equal(new Set(tout).size, tout.length)
  for (const q of tout) assert.equal(q.split(' | ').length, 2, q)
  for (const x of GAGES_TP) assert.ok(!/\btours?\b(?! de la pièce)|roue|ce défi/.test(x), x)
})
const tp = (n, o = {}) => partie(n, { ...o, reglages: { jeu: 'tp', ...o.reglages } })
const votes = (p, s) => p.g.joueurs.slice(0, s.length).forEach((j, i) => s[i] !== '-' && p.fais({ t: 'preferer', tel: j.tel ?? 't0', id: j.id, val: s[i] }))

test('tu préfères : la minorité prend un gage, sauf égalité et unanimité', () => {
  const p = tp(4)
  votes(p, 'aab')
  assert.equal(p.g.phase, 'question')
  assert.equal(etatPublic(p.g, p.ctx.enLigne).pref.votes, null, 'votes secrets avant la fin')
  p.fais({ t: 'preferer', tel: 't3', id: p.g.joueurs[0].id, val: 'b' })
  assert.equal(p.g.pref.votes[p.g.joueurs[0].id], 'a', 'on ne vote pas pour un autre')
  votes(p, '---a')
  assert.equal(p.g.phase, 'resultat')
  assert.deepEqual(p.g.pref.perdants, [p.g.joueurs[2].id])
  p.fais({ t: 'suivante', tel: 't1' })
  assert.equal(p.g.phase, 'resultat', "seul l'hôte avance")
  p.fais({ t: 'suivante', tel: 't0' })
  assert.equal(p.g.phase, 'sanction')
  p.fais({ t: 'suivante', tel: 't0' })
  for (const s of ['aabb', 'aaaa']) {
    votes(p, s)
    assert.equal(p.g.phase, 'resultat')
    assert.equal(p.g.pref.perdants.length, 0)
    p.fais({ t: 'suivante', tel: 't0' })
    assert.equal(p.g.phase, 'question')
  }
})

test('tu préfères : option minorité coupée, votes anonymes, un seul téléphone, chrono, fin', () => {
  let p = tp(3, { reglages: { minorite: false, anonyme: true } })
  votes(p, 'aab')
  assert.equal(p.g.pref.perdants.length, 0)
  assert.equal(etatPublic(p.g, p.ctx.enLigne).pref.votes, null)
  p = tp(3, { mode: 'un' })
  votes(p, 'aab')
  assert.equal(p.g.phase, 'question', "l'hôte peut corriger")
  p.fais({ t: 'reveler', tel: 't0' })
  assert.equal(p.g.pref.na, 2)
  p = tp(3)
  votes(p, 'a')
  p.fais({ t: '_tempsVote' })
  assert.equal(p.g.phase, 'resultat')
  p.ctx.now = 11 * 60000
  p.fais({ t: 'suivante', tel: 't0' })
  assert.equal(p.g.phase, 'recap')
  assert.equal(Object.keys(p.g.titres).length, 3)
})

test('tu préfères : téléphone éteint non attendu, départs, affinités', () => {
  const p = tp(4)
  p.ctx.enLigne.delete('t3')
  for (let i = 0; i < 4; i++) {
    votes(p, 'aab')
    assert.equal(p.g.phase, 'resultat')
    p.fais({ t: 'suivante', tel: 't0' })
    p.fais({ t: 'suivante', tel: 't0' })
  }
  assert.deepEqual(ames(p.g).duo, [p.g.joueurs[0].id, p.g.joueurs[1].id].sort())
  votes(p, 'ab')
  p.fais({ t: 'retirer', tel: 't0', id: p.g.joueurs[2].id })
  assert.equal(p.g.phase, 'resultat')
  p.fais({ t: 'retirer', tel: 't0', id: p.g.joueurs[2].id })
  p.fais({ t: 'retirer', tel: 't0', id: p.g.joueurs[1].id })
  assert.equal(p.g.phase, 'recap')
})

/* ---------- Qui est le plus susceptible ---------- */
import { SUSCEPTIBLES } from '../src/susceptible.js'
const qs = (n, o = {}) => partie(n, { ...o, reglages: { jeu: 'qs', ...o.reglages } })
const designe = (p, s) => [...s].forEach((c, i) => p.fais({ t: 'preferer', tel: 't' + i, id: p.g.joueurs[i].id, val: p.g.joueurs[+c]?.id }))

test('susceptible : contenu complet', () => {
  const tout = THEMES.flatMap((t) => [0, 1, 2].flatMap((n) => { assert.ok(SUSCEPTIBLES[t.id][n].length >= 20, t.id + n); return SUSCEPTIBLES[t.id][n] }))
  assert.equal(new Set(tout).size, tout.length)
  for (const x of tout) assert.ok(!/[|{]|\?$/.test(x) && x.length < 75, x)
})

test('susceptible : élu, ex æquo, égalité générale', () => {
  const p = qs(4)
  const id = (i) => p.g.joueurs[i].id
  designe(p, '1112')
  assert.equal(p.g.phase, 'resultat')
  assert.deepEqual(p.g.pref.perdants, [id(1)])
  p.fais({ t: 'suivante', tel: 't0' })
  assert.equal(p.g.phase, 'sanction')
  p.fais({ t: 'suivante', tel: 't0' })
  designe(p, '1100')
  assert.deepEqual(p.g.pref.perdants, [id(0), id(1)])
  p.fais({ t: 'suivante', tel: 't0' }); p.fais({ t: 'suivante', tel: 't0' })
  designe(p, '0123')
  assert.deepEqual(p.g.pref.elus, [])
  assert.equal(p.g.joueurs[0].stats.narcisse, 1)
  p.fais({ t: 'suivante', tel: 't0' })
  assert.equal(p.g.phase, 'question')
})

test('susceptible : réglages, votes secrets, départ d’un joueur désigné', () => {
  let p = qs(3, { reglages: { autoVote: false, gageElu: false, anonyme: true } })
  designe(p, '0')
  assert.equal(Object.keys(p.g.pref.votes).length, 0, 'vote pour soi interdit')
  designe(p, '100')
  assert.equal(p.g.phase, 'resultat')
  assert.equal(p.g.pref.perdants.length, 0)
  assert.equal(etatPublic(p.g, p.ctx.enLigne).pref.votes, null)
  p = qs(4)
  designe(p, '32')
  p.fais({ t: 'retirer', tel: 't0', id: p.g.joueurs[3].id })
  assert.deepEqual(Object.keys(p.g.pref.votes), [p.g.joueurs[1].id], 'le premier doit revoter')
  designe(p, '222')
  assert.equal(p.g.phase, 'resultat')
  p.fais({ t: 'suivante', tel: 't0' })
  p.fais({ t: 'retirer', tel: 't0', id: p.g.joueurs[2].id })
  assert.equal(p.g.phase, 'question', 'plus personne à punir : question suivante')
})

test('susceptible : un seul téléphone, voix comptées', () => {
  const p = qs(3, { mode: 'un' })
  const c = (i, val) => p.fais({ t: 'compter', tel: 't0', id: p.g.joueurs[i].id, val })
  c(0, -1); c(1, 1); c(1, 1); c(2, 1); c(2, 1)
  assert.deepEqual(Object.values(p.g.pref.voix), [2, 1], 'jamais plus de voix que de joueurs')
  p.fais({ t: 'reveler', tel: 't0' })
  assert.deepEqual(p.g.pref.elus, [p.g.joueurs[1].id])
  p.fais({ t: 'terminer', tel: 't0' })
  assert.equal(p.g.titres[p.g.joueurs[1].id].nom, 'Star de la soirée')
})

/* ---------- Je n'ai jamais ---------- */
import { JAMAIS } from '../src/jamais.js'
const jj = (n, o = {}) => partie(n, { ...o, reglages: { jeu: 'jj', ...o.reglages } })
const avoue = (p, s) => [...s].forEach((c, i) => p.fais({ t: 'preferer', tel: 't' + i, id: p.g.joueurs[i].id, val: c === 'o' ? 'oui' : 'non' }))

test('je n’ai jamais : contenu complet', () => {
  const tout = THEMES.flatMap((t) => [0, 1, 2].flatMap((n) => { assert.ok(JAMAIS[t.id][n].length >= 20); return JAMAIS[t.id][n] }))
  assert.equal(new Set(tout).size, tout.length)
})

test('je n’ai jamais : vies, gage à zéro puis vies rendues, conteur', () => {
  const p = jj(3, { reglages: { vies: 3 } })
  for (let i = 0; i < 3; i++) {
    assert.equal(etatPublic(p.g, p.ctx.enLigne).pref.votes, null)
    avoue(p, 'onn')
    assert.equal(p.g.phase, 'resultat')
    assert.equal(p.g.pref.conteur, p.g.joueurs[0].id)
    assert.equal(p.g.joueurs[0].vies, 2 - i)
    p.fais({ t: 'suivante', tel: 't0' })
  }
  assert.equal(p.g.phase, 'sanction')
  assert.equal(p.g.joueurs[0].vies, 3)
  assert.equal(p.g.joueurs[1].vies, 3)
  p.fais({ t: 'suivante', tel: 't0' })
  assert.equal(p.g.phase, 'question')
})

test('je n’ai jamais : sans vies et anonyme, un seul téléphone', () => {
  let p = jj(3, { reglages: { vies: 0, anonyme: true } })
  avoue(p, 'ooo')
  assert.equal(p.g.pref.nb, 3)
  assert.equal(p.g.pref.conteur, null)
  assert.equal(p.g.pref.perdants.length, 0)
  const pub = etatPublic(p.g, p.ctx.enLigne)
  assert.equal(pub.pref.votes, null)
  assert.ok(!JSON.stringify(pub).includes('coupable'))
  p.fais({ t: 'terminer', tel: 't0' })
  assert.ok(Object.values(p.g.titres).every((x) => x.detail === 'a gardé ses secrets'))
  p = jj(3, { mode: 'un' })
  p.fais({ t: 'preferer', tel: 't0', id: p.g.joueurs[2].id, val: 'oui' })
  p.fais({ t: 'reveler', tel: 't0' })
  assert.equal(p.g.pref.nb, 1)
  assert.equal(p.g.joueurs[2].vies, 4)
  p.fais({ t: 'retirer', tel: 't0', id: p.g.joueurs[2].id })
  assert.equal(p.g.pref.conteur, null)
  p.fais({ t: 'terminer', tel: 't0' })
  assert.equal(p.g.phase, 'recap')
})

test('réglages gardés : un nouveau thème arrive coché, un thème décoché le reste', () => {
  const nouveaux = ['soirees', 'voyages', 'bouffe', 'boulot']
  assert.deepEqual(reprend({ themes: ['amour'] }).themes, ['amour', ...nouveaux])
  const { g } = partie(2)
  g.themes = ['amour', 'bouffe']
  const r = reprend(aGarder(g))
  assert.deepEqual(r.themes, ['amour', 'bouffe'])
  assert.ok(!('connus' in r))
  assert.deepEqual(reprend(null), {})
})
