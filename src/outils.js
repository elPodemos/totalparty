const E = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => E[c])
export const lis = (cle) => {
  try {
    return JSON.parse(localStorage.getItem(cle))
  } catch {
    return null
  }
}
export const garde = (cle, val) => {
  try {
    localStorage.setItem(cle, JSON.stringify(val))
  } catch {
    // stockage plein ou bloqué : on joue sans mémoire
  }
}
// Empêche l'écran de s'éteindre pendant la partie, quand le navigateur le permet.
export function resteAllume() {
  const demande = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').catch(() => {})
  demande()
  document.addEventListener('visibilitychange', demande)
  document.addEventListener('click', demande, { once: true })
}
// Espaces insécables du français, hors des balises : ni « ? » seul en début de ligne, ni « remercie- / le ».
export const typo = (html) =>
  html.replace(/(^|>)[^<]+/g, (t) => t.replace(/ ([?!:;»%])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/-(?=(?:les?|la|moi|toi|lui|nous|vous|leur|il|elle|on|tu|ce|ci|là|en|y)(?![a-zà-ÿ]))/g, '-\u2060'))
