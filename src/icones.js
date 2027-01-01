// Pictogrammes dessinés dans le même trait que les personnages.
const K = '#2B1036'
const svg = (d, classe = '') => `<svg class="icone ${classe}" viewBox="0 0 60 60" aria-hidden="true"><g stroke="${K}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round">${d}</g></svg>`

export const JEU = {
  av: svg('<circle cx="30" cy="32" r="24" fill="#FFD23F"/><path d="M30 32V8a24 24 0 0 1 22.8 16.6z" fill="#FF4D3D"/><path d="M30 32l14.1 19.4A24 24 0 0 1 15.9 51.4z" fill="#2F6BFF"/><path d="M30 32L7.2 24.6A24 24 0 0 1 30 8z" fill="#FF8CC6"/><circle cx="30" cy="32" r="6" fill="#fff"/><path d="M23 2h14l-7 12z" fill="#fff"/>'),
  tp: svg('<path d="M6 10h28L24 52H6z" fill="#FF4D3D"/><path d="M36 10h18v42H26z" fill="#2F6BFF"/><circle cx="30" cy="31" r="10" fill="#FFD23F"/><path d="M26 31h8" fill="none"/>'),
  qs: svg('<path d="M9 46L5 16l14 10L30 8l11 18 14-10-4 30z" fill="#FFD23F"/><path d="M9 46h42v8H9z" fill="#FF8CC6"/><circle cx="30" cy="36" r="4" fill="#FF4D3D"/>'),
  jj: svg('<ellipse cx="30" cy="10" rx="15" ry="5.5" fill="#FFD23F"/><path d="M12 24L8 14l11 5M48 24l4-10-11 5" fill="#F23B4B"/><circle cx="30" cy="36" r="19" fill="#B58BF0"/><path d="M22 33v2M38 33v2M22 44q8 6 16 0" fill="none"/>'),
}
export const TELE = svg('<path d="M20 4l10 10L40 4" fill="none"/><rect x="5" y="14" width="50" height="36" rx="7" fill="#fff"/><rect x="11" y="20" width="38" height="24" rx="3" fill="#FFD23F"/><path d="M16 50l-3 6M44 50l3 6" fill="none"/><path d="M26 26l10 6-10 6z" fill="#FF4D3D"/>', 'tv')
export const JOKER = svg('<rect x="13" y="5" width="34" height="50" rx="6" fill="#fff"/><path d="M30 17l4 9 10 1-7.5 6.5 2 10L30 38l-8.5 5.5 2-10L16 27l10-1z" fill="#9B5DE5" stroke-width="3.5"/>')
export const COCHE = svg('<circle cx="30" cy="30" r="25" fill="#25B877"/><path d="M18 31l9 9 16-19" fill="none" stroke="#fff" stroke-width="8"/>', 'coche')
export const COEUR = '<svg class="icone" viewBox="0 0 24 22" aria-hidden="true"><path d="M12 20L3 11a5 5 0 0 1 9-6 5 5 0 0 1 9 6z" fill="#FF3B6B" stroke="#2B1036" stroke-width="2.5" stroke-linejoin="round"/></svg>'
