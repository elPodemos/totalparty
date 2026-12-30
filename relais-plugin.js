// Petit relais en mémoire pour jouer en Wi-Fi local sans Firebase (npm run dev).
import { networkInterfaces } from 'node:os'

export default function relais() {
  const salons = new Map()
  const salon = (c) => {
    if (!salons.has(c)) salons.set(c, { etat: null, tele: null, tels: new Map() })
    return salons.get(c)
  }
  const dit = (res, type, val) => res?.write(`data: ${JSON.stringify({ type, val })}\n\n`)
  const presence = (s) => dit(s.tele, 'presence', [...s.tels.keys()])

  const monte = (serveur) => {
    serveur.middlewares.use('/__relais', (req, res) => {
      const url = new URL(req.url, 'http://x')
      const s = salon(url.searchParams.get('code'))
      if (url.pathname === '/info') {
        const ips = Object.values(networkInterfaces()).flat().filter((i) => i.family === 'IPv4' && !i.internal).map((i) => i.address)
        return res.end(JSON.stringify({ ip: ips.find((i) => i.startsWith('192.168.')) ?? ips[0] ?? 'localhost' }))
      }
      if (url.pathname === '/flux') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
        const id = url.searchParams.get('id')
        if (url.searchParams.get('role') === 'tele') {
          s.tele = res
          presence(s)
          s.tels.forEach((t) => dit(t, 'tele', true))
          req.on('close', () => {
            if (s.tele !== res) return
            s.tele = null
            s.tels.forEach((t) => dit(t, 'tele', false))
          })
        } else {
          s.tels.set(id, res)
          dit(res, 'etat', s.etat)
          dit(res, 'tele', !!s.tele)
          presence(s)
          req.on('close', () => {
            if (s.tels.get(id) !== res) return
            s.tels.delete(id)
            presence(s)
          })
        }
        return
      }
      let corps = ''
      req.on('data', (d) => (corps += d))
      req.on('end', () => {
        const { type, val } = JSON.parse(corps)
        if (type === 'etat') {
          s.etat = val
          s.tels.forEach((t) => dit(t, 'etat', val))
        } else dit(s.tele, 'msg', val)
        res.end('ok')
      })
    })
  }
  return { name: 'relais-local', configureServer: monte, configurePreviewServer: monte }
}
