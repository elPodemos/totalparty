// Transport local (Wi-Fi de la maison), servi par relais-plugin.js.
const envoie = (code, corps) =>
  fetch('/__relais/envoi?code=' + code, { method: 'POST', body: JSON.stringify(corps) })

function ecoute(code, role, id, sur) {
  const es = new EventSource(`/__relais/flux?code=${code}&role=${role}&id=${id}`)
  es.onmessage = (e) => sur(JSON.parse(e.data))
  return es
}

export async function adresse() {
  const { ip } = await (await fetch('/__relais/info')).json()
  const h = /^(localhost|127\.)/.test(location.hostname) ? ip : location.hostname
  return `${location.protocol}//${h}:${location.port}${location.pathname}`
}

export async function ouvreTele(code, { surMessage, surPresence }) {
  const es = ecoute(code, 'tele', 'tele', (d) => {
    if (d.type === 'msg') surMessage(d.val)
    if (d.type === 'presence') surPresence(new Set(d.val))
  })
  return {
    etat: (val) => envoie(code, { type: 'etat', val }),
    ferme: () => es.close(),
  }
}

export function ouvreTel(code, tel, { surEtat, surTele }) {
  const es = ecoute(code, 'tel', tel, (d) => {
    if (d.type === 'etat') surEtat(d.val)
    if (d.type === 'tele') surTele(d.val)
  })
  return {
    envoie: (m) => envoie(code, { type: 'msg', val: { ...m, tel } }),
    ferme: () => es.close(),
  }
}
