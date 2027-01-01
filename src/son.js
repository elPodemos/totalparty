// Effets sonores fabriqués à la volée, aucun fichier à charger.
let ctx
let sortie
let muet = false
export const coupe = (m) => (muet = m)
export const sonActif = () => ctx?.state === 'running'
export async function debloque() {
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return
  if (!ctx) {
    ctx = new AC()
    sortie = ctx.createGain()
    sortie.gain.value = 0.5
    sortie.connect(ctx.destination)
  }
  await ctx.resume()
}

function note(freq, t = 0, duree = 0.15, type = 'triangle', vol = 0.4, vers) {
  if (muet || !sonActif()) return
  const d = ctx.currentTime + t
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, d)
  if (vers) o.frequency.exponentialRampToValueAtTime(vers, d + duree)
  g.gain.setValueAtTime(0.0001, d)
  g.gain.exponentialRampToValueAtTime(vol, d + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, d + duree)
  o.connect(g)
  g.connect(sortie)
  o.start(d)
  o.stop(d + duree + 0.02)
}

export const sons = {
  tic: () => note(900, 0, 0.04, 'square', 0.15),
  rideau: () => (note(180, 0, 0.35, 'sawtooth', 0.12, 1200), note(1200, 0.35, 0.35, 'sawtooth', 0.1, 200)),
  pop: () => note(300, 0, 0.14, 'sine', 0.6, 900),
  arrivee: () => [523, 659, 784].forEach((f, i) => note(f, i * 0.08)),
  depart: () => note(500, 0, 0.3, 'triangle', 0.4, 150),
  gagne: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.09, 0.3)),
  carte: () => (note(200, 0, 0.18, 'sawtooth', 0.25, 700), note(880, 0.15, 0.25)),
  vote: () => [392, 330, 392, 330].forEach((f, i) => note(f, i * 0.13, 0.12, 'square', 0.18)),
  accepte: () => [440, 554, 659].forEach((f) => note(f, 0, 0.5)),
  refuse: () => (note(160, 0, 0.3, 'sawtooth', 0.35, 120), note(120, 0.3, 0.5, 'sawtooth', 0.35, 80)),
  bravo: () => [659, 784, 988, 1319].forEach((f, i) => note(f, i * 0.06, 0.25)),
  gage: () => [330, 311, 294, 277].forEach((f, i) => note(f, i * 0.2, i === 3 ? 0.7 : 0.2, 'sawtooth', 0.25)),
  sonne: () => [0, 0.15, 0.3, 0.6, 0.75, 0.9].forEach((t) => note(1200, t, 0.1, 'square', 0.25)),
  surprise: () => [392, 494, 587, 784, 587, 784, 988].forEach((f, i) => note(f, i * 0.07, 0.2, 'square', 0.18)),
  renvoi: () => (note(900, 0, 0.35, 'sine', 0.5, 200), note(200, 0.3, 0.3, 'sine', 0.5, 900)),
  double: () => [262, 330, 392, 523, 659].forEach((f, i) => note(f, i * 0.05, 0.35, 'sawtooth', 0.16)),
  recap: () => [523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) => note(f, [0, 0.12, 0.24, 0.36, 0.6, 0.84, 0.96, 1.1][i], 0.35, 'triangle', 0.45)),
}
