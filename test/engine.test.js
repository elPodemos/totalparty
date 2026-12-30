import test from 'node:test'
import assert from 'node:assert/strict'
import { nouvellePartie, applique, etatPublic, remplit, cartes, joueur, tempsEcoule } from '../src/engine.js'
import { CONTENU, THEMES, GAGES } from '../src/contenu.js'
import { AVATARS } from '../src/avatars.js'

function alea(graine) {
  return () => ((graine = (graine * 16807) % 2147483647) - 1) / 2147483646
}
function partie(n, { mode = 'tous', graine = 7, reglages = {} } = {}) {
  const g = nouvellePartie('TEST')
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

test('contenu : 8 cartes partout, aucun doublon, balises valides', () => {
  const tout = []
  for (const t of THEMES)
    for (const n of [0, 1, 2])
      for (const k of ['v', 'a']) {
        assert.equal(CONTENU[t.id][n][k].length, 8, `${t.id} ${n} ${k}`)
        tout.push(...CONTENU[t.id][n][k])
      }
  assert.equal(new Set(tout).size, 336)
  for (const c of tout) {
    assert.match(c, /^[^|]+(\|\d+)?$/)
    assert.ok(!/[{}]/.test(c.replaceAll('{j}', '')), c)
  }
  assert.equal(GAGES.length, 30)
  assert.equal(new Set(AVATARS.map((a) => a.id)).size, 20)
})

test('élision des prénoms', () => {
  assert.equal(remplit('La main de {j}', 'Alice'), "La main d'Alice")
  assert.equal(remplit('La main de {j}', 'Tom'), 'La main de Tom')
  assert.equal(remplit('Pendant que {j} rit', 'Élise'), "Pendant qu'Élise rit")
})

for (const n of [2, 3, 5, 8])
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
  for (let i = 0; i < 56; i++) {
    jusquaCarte('verite')
    ids.push(g.carte.id)
    fais({ t: 'fait', tel: 't0' })
  }
  assert.equal(new Set(ids).size, 56)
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
  fais({ t: 'fait', tel: 't0' })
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
  assert.deepEqual(g.gage, { type: 'gorgees', n: 2 })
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

test('huit joueurs au maximum, avatars uniques', () => {
  const { g } = partie(12)
  assert.equal(g.joueurs.length, 8)
  assert.equal(new Set(g.joueurs.map((j) => j.avatar)).size, 8)
})
