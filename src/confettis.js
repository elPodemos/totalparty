// Confettis partagés par la télé et les téléphones : bouts de papier, pastilles et serpentins.
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches
const TEINTES = ['#FFD23F', '#FF4D3D', '#2F6BFF', '#3DDC97', '#FF8CC6', '#fff']
let papiers = []

// depuis : 'bas' (gerbe), 'cotes' (deux canons) ou 'ciel' (pluie).
export function confettis(c, n, depuis = 'bas') {
  if (calme || !c) return
  const x = c.getContext('2d')
  if (!papiers.length) {
    c.width = innerWidth
    c.height = innerHeight
    requestAnimationFrame(boucle)
  }
  const [W, H] = [c.width, c.height]
  for (let i = 0; i < n; i++) {
    const droite = i % 2
    const p = { a: Math.random() * 6, va: (Math.random() - 0.5) * 0.3, f: Math.random() * 6, vf: 0.1 + Math.random() * 0.2, t: H * (0.012 + Math.random() * 0.014), c: TEINTES[i % 6], forme: i % 5 === 0 ? 'rond' : i % 7 === 0 ? 'ruban' : 'papier' }
    if (depuis === 'cotes') Object.assign(p, { x: droite ? W + 10 : -10, y: H * 0.8, vx: (droite ? -1 : 1) * W * (0.006 + Math.random() * 0.018), vy: -H * (0.014 + Math.random() * 0.022) })
    else if (depuis === 'ciel') Object.assign(p, { x: Math.random() * W, y: -Math.random() * H * 0.9 - 20, vx: 0, vy: H * 0.003 })
    else Object.assign(p, { x: W * (0.2 + Math.random() * 0.6), y: H * 0.55, vx: (Math.random() - 0.5) * W * 0.02, vy: -H * (0.012 + Math.random() * 0.02) })
    papiers.push(p)
  }
  let avant = performance.now()
  function boucle(t) {
    // Même vitesse à 30 ou 120 images par seconde.
    const k = Math.min(3, Math.max(0.2, (t - avant) / 16.7))
    avant = t
    x.clearRect(0, 0, c.width, c.height)
    papiers = papiers.filter((p) => p.y < c.height + 40)
    for (const p of papiers) {
      p.vy = Math.min(p.vy + c.height * 0.0006 * k, c.height * 0.008)
      p.vx *= Math.pow(0.985, k)
      p.f += p.vf * k
      p.x += (p.vx + Math.sin(p.f * 0.5) * c.width * 0.0006) * k
      p.y += p.vy * k
      p.a += p.va * k
      x.save()
      x.translate(p.x, p.y)
      x.rotate(p.a)
      x.fillStyle = p.c
      if (p.forme === 'rond') {
        x.beginPath()
        x.arc(0, 0, p.t * 0.36, 0, 7)
        x.fill()
      } else {
        x.scale(1, Math.cos(p.f)) // le papier se retourne en tombant
        const l = p.forme === 'ruban' ? 2 : 1
        x.fillRect((-p.t * l) / 2, -p.t / (4 * l), p.t * l, p.t / (2 * l))
      }
      x.restore()
    }
    if (papiers.length) requestAnimationFrame(boucle)
  }
}
