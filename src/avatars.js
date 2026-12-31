// Vingt personnages dessinés en SVG. Zone de dessin : 120 x 120, contour encre.
const K = '#2B1036'
const oeil = (x, y, r = 9) =>
  `<g class="oeil"><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + 1.5}" cy="${y + 1}" r="${r * 0.48}" fill="${K}" stroke="none"/></g>`
const yeux = (y, e = 13, r = 9, cx = 60) => oeil(cx - e, y, r) + oeil(cx + e, y, r)
const points = (y, e = 13, r = 5, cx = 60) =>
  `<g class="oeil" fill="${K}" stroke="none"><circle cx="${cx - e}" cy="${y}" r="${r}"/><circle cx="${cx + e}" cy="${y}" r="${r}"/></g>`
const sourire = (y, l = 12, cx = 60) => `<path d="M${cx - l} ${y}q${l} ${l} ${l * 2} 0" fill="none"/>`
const rire = (y, l = 14, cx = 60) =>
  `<path d="M${cx - l} ${y}h${l * 2}q-1 ${l * 1.25} -${l} ${l * 1.25}t-${l} -${l * 1.25}z" fill="${K}"/><path d="M${cx - l * 0.45} ${y + l * 0.95}q${l * 0.45} -${l * 0.5} ${l * 0.9} 0" fill="#FF6B81" stroke="none"/>`
const joues = (y, e = 26, c = '#FF8FA3') =>
  `<g fill="${c}" stroke="none"><circle cx="${60 - e}" cy="${y}" r="5.5"/><circle cx="${60 + e}" cy="${y}" r="5.5"/></g>`
const f = (d, c) => `<path d="${d}" fill="${c}"/>`
const r = (cx, cy, rx, ry, c) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${c}"/>`

export const AVATARS = [
  { id: 'boule', nom: 'Bouloche', c: '#FFD23F', d: f('M46 28q-8-16-16-14M60 24V8M74 28q8-16 16-14', 'none') + r(60, 66, 42, 42, '#FFD23F') + yeux(58) + rire(76) + joues(74, 29) },
  { id: 'croco', nom: 'Croco', c: '#4CC552', d: r(42, 32, 15, 15, '#4CC552') + r(78, 32, 15, 15, '#4CC552') + f('M20 60q0-24 40-24t40 24v24q0 24-40 24T20 84z', '#4CC552') + yeux(32, 18, 8) + f('M26 78h68l-6 10-7-10-7 10-7-10-7 10-7-10-7 10-7-10-6 10z', '#fff') + `<g fill="${K}" stroke="none"><circle cx="52" cy="58" r="3"/><circle cx="68" cy="58" r="3"/></g>` },
  { id: 'cyclope', nom: 'Cyclo', c: '#9B5DE5', d: f('M32 34L22 12l24 12M88 34l10-22-24 12', '#FFE8A3') + f('M18 68q0-46 42-46t42 46-12 40q-8 4-15-4-7 8-15 0-8 8-15 0-7 8-15 4-12-4-12-40z', '#9B5DE5') + oeil(60, 54, 18) + sourire(82, 13) },
  { id: 'fantome', nom: 'Bouh', c: '#EAF4FF', d: f('M24 106V56q0-42 36-42t36 42v50l-12-10-12 10-12-10-12 10-12-10z', '#F4F8FF') + points(52, 13, 6) + r(60, 73, 8, 10, K) + joues(66, 25) },
  { id: 'cactus', nom: 'Piquou', c: '#2FA866', d: f('M38 72H26q-12 0-12-14V46q0-6 6-6t6 6v10h12M82 62h12V44q0-6 6-6t6 6v14q0 16-12 16H82', '#2FA866') + f('M36 108V42q0-26 24-26t24 26v66z', '#2FA866') + r(60, 14, 9, 7, '#FF6FB5') + yeux(50, 11, 8) + sourire(68, 9) + '<path d="M46 88l4 4M70 90l4-4M58 98l4-3M46 32l3 3" fill="none" stroke-width="3"/>' },
  { id: 'pizza', nom: 'Margherita', c: '#FFB627', d: f('M16 34L60 112 104 34z', '#FFD166') + f('M12 34q-2-18 48-18t48 18q-2 10-48 10T12 34z', '#D98032') + r(42, 58, 7, 7, '#E63946') + r(80, 56, 6, 6, '#E63946') + yeux(66, 11, 8) + rire(80, 8) },
  { id: 'donut', nom: 'Donut', c: '#FF8CC6', d: r(60, 62, 46, 46, '#E0A35C') + f('M16 58q2-40 44-40t44 40q0 14-9 12-6-2-9 8-3 8-12 3-7-5-13 3-8 7-14-2-5-7-12-1-9 5-11-7-8-2-8-16z', '#FF8CC6') + yeux(52, 15, 9) + rire(68, 10) + '<g fill="none" stroke-width="4"><path d="M34 34l6 4" stroke="#fff"/><path d="M58 26l6 3" stroke="#35C6F4"/><path d="M82 34l-4 6" stroke="#FFD23F"/><path d="M26 58l5-4" stroke="#FFD23F"/><path d="M92 58l-3-6" stroke="#fff"/></g>' },
  { id: 'robot', nom: 'Bip', c: '#7FB7D6', d: f('M60 26V12', 'none') + r(60, 10, 6, 6, '#FF4D3D') + f('M12 54h10v24H12zM98 54h10v24H98z', '#FFD23F') + '<rect x="20" y="26" width="80" height="78" rx="14" fill="#8CC6E6"/><rect x="30" y="38" width="60" height="30" rx="8" fill="#2B1036"/><g class="oeil" fill="#7CFFCB" stroke="none"><circle cx="46" cy="53" r="7"/><circle cx="74" cy="53" r="7"/></g><path d="M40 82h40v10H40zM50 82v10M60 82v10M70 82v10" fill="#fff" stroke-width="3"/>' },
  { id: 'chat', nom: 'Minou', c: '#FF9F45', d: f('M22 54L20 14l26 18M98 54l2-40-26 18', '#FF9F45') + r(60, 66, 44, 38, '#FF9F45') + yeux(60, 17, 9) + f('M55 72h10l-5 6z', '#FF6B81') + '<path d="M60 78q-5 8-11 3M60 78q5 8 11 3M22 72L6 68M22 80L8 84M98 72l16-4M98 80l14 4M60 30v10M50 32v7M70 32v7" fill="none" stroke-width="4"/>' },
  { id: 'lapin', nom: 'Carotte', c: '#FFC9DE', d: r(42, 28, 11, 25, '#FFC9DE') + r(78, 28, 11, 25, '#FFC9DE') + r(42, 30, 4, 15, '#FF7BAC') + r(78, 30, 4, 15, '#FF7BAC') + r(60, 74, 38, 34, '#FFC9DE') + points(68, 15, 6) + joues(80, 24, '#FF7BAC') + f('M52 84h16v12H52zM60 84v12', '#fff') + sourire(80, 8) },
  { id: 'diable', nom: 'Diablotin', c: '#F23B4B', d: f('M30 42Q12 34 16 12q12 6 28 16M90 42q18-8 14-30-12 6-28 16', '#FFD23F') + r(60, 66, 40, 40, '#F23B4B') + yeux(60, 14, 10) + '<path d="M34 46l18 7M86 46l-18 7" fill="none"/>' + f('M40 78q20 10 40 0-4 18-20 18T40 78z', K) + f('M46 81l5 8 4-6M74 81l-5 8-4-6', '#fff') },
  { id: 'licorne', nom: 'Paillette', c: '#D9B8FF', d: f('M28 46l-4-22 18 10M92 46l4-22-18 10', '#fff') + f('M52 26L60 2l8 24z', '#FFD23F') + r(60, 66, 38, 42, '#fff') + f('M44 30q16-14 32 0-2 14-14 10-14 8-18-10z', '#FF8CC6') + r(60, 88, 24, 17, '#E3CCFF') + points(60, 17, 6) + joues(74, 28) + sourire(88, 9) },
  { id: 'champi', nom: 'Champi', c: '#E63946', d: f('M36 62h48v28q0 18-24 18T36 90z', '#FFE9C9') + f('M10 62q0-48 50-48t50 48q0 8-50 8t-50-8z', '#E63946') + r(38, 40, 9, 8, '#fff') + r(74, 32, 10, 8, '#fff') + r(94, 54, 6, 6, '#fff') + points(82, 11, 5) + sourire(90, 7) },
  { id: 'avocat', nom: 'Maître Avo', c: '#6BA539', d: f('M60 10q18 0 24 28 16 18 16 36 0 36-40 36T20 74q0-18 16-36 6-28 24-28z', '#4D8B31') + f('M60 22q11 0 16 24 12 14 12 28 0 24-28 24T32 74q0-14 12-28 5-24 16-24z', '#E4F2A2') + yeux(48, 10, 8) + r(60, 78, 16, 15, '#9C5B2E') + sourire(60, 6) },
  { id: 'poulpe', nom: 'Poulpy', c: '#FF7A5C', d: f('M22 60q0-46 38-46t38 46v18q14 6 10 20-8 8-16-4-4 18-14 12-6-4-8-12-2 14-10 14t-10-14q-2 8-8 12-10 6-14-12-8 12-16 4-4-14 10-20z', '#FF7A5C') + yeux(50, 15, 11) + r(60, 72, 6, 6, K) + joues(66, 28, '#FFC1AE') },
  { id: 'poulet', nom: 'Cocotte', c: '#FFFFFF', d: f('M44 24q-6-16 6-16 4 0 6 6 2-10 10-8 6 2 4 10 10-2 6 10z', '#E63946') + f('M20 72q0-52 40-52t40 52-40 38-40-38z', '#fff') + yeux(54, 15, 8) + f('M46 66h28L60 82z', '#FFB000') + f('M56 82q-4 14 4 14t4-14z', '#E63946') },
  { id: 'alien', nom: 'Zorg', c: '#B6E43A', d: f('M40 24L30 8M80 24l10-16', 'none') + r(29, 8, 5, 5, '#FF6FB5') + r(91, 8, 5, 5, '#FF6FB5') + f('M14 54q0-34 46-34t46 34-46 56q-46-22-46-56z', '#B6E43A') + '<g class="oeil"><g fill="#2B1036"><ellipse cx="40" cy="58" rx="12" ry="16" transform="rotate(-24 40 58)"/><ellipse cx="80" cy="58" rx="12" ry="16" transform="rotate(24 80 58)"/></g><g fill="#fff" stroke="none"><circle cx="43" cy="51" r="4"/><circle cx="83" cy="51" r="4"/></g></g>' + sourire(86, 8) },
  { id: 'citron', nom: 'Citron', c: '#FFE94A', d: f('M8 64q10-4 14-14 10-26 38-26t38 26q4 10 14 14-10 4-14 14-10 26-38 26T22 78Q18 68 8 64z', '#FFE94A') + f('M60 24q4-18 24-14-2 16-24 14z', '#4CC552') + f('M28 50h64q0 20-15 20-12 0-14-13h-6q-2 13-14 13-15 0-15-20z', K) + '<path d="M36 56l6 6M68 56l6 6" stroke="#fff" stroke-width="3" fill="none"/>' + sourire(82, 11) },
  { id: 'panda', nom: 'Bambou', c: '#8AA0B8', d: r(28, 30, 14, 14, K) + r(92, 30, 14, 14, K) + r(60, 66, 44, 40, '#fff') + '<g fill="#2B1036" stroke="none"><ellipse cx="42" cy="60" rx="13" ry="16" transform="rotate(20 42 60)"/><ellipse cx="78" cy="60" rx="13" ry="16" transform="rotate(-20 78 60)"/></g>' + yeux(58, 17, 7) + r(60, 76, 6, 4, K) + sourire(84, 9) },
  { id: 'oeuf', nom: 'Au Plat', c: '#FFF3D6', d: f('M22 40q12-26 36-20 22-14 36 8 20 12 12 36 6 28-22 34-20 18-40 4-30 4-30-26-14-20 8-36z', '#fff') + r(60, 62, 28, 27, '#FFC42E') + points(57, 10, 5) + rire(66, 9) },
]

const PAR_ID = Object.fromEntries(AVATARS.map((a) => [a.id, a]))
export const couleur = (id) => PAR_ID[id]?.c ?? '#fff'
export const dessin = (id) =>
  `<g stroke="${K}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">${PAR_ID[id]?.d ?? ''}</g>`

// Position des yeux [x gauche, x droit, y], pour poser les expressions dessus.
const YEUX = {
  boule: [47, 73, 58], croco: [42, 78, 32], cyclope: [60, 60, 54], fantome: [47, 73, 52], cactus: [49, 71, 50],
  pizza: [49, 71, 66], donut: [45, 75, 52], robot: [46, 74, 53], chat: [43, 77, 60], lapin: [45, 75, 68],
  diable: [46, 74, 60], licorne: [43, 77, 60], champi: [49, 71, 82], avocat: [50, 70, 48], poulpe: [45, 75, 50],
  poulet: [45, 75, 54], alien: [40, 80, 58], citron: [41, 79, 56], panda: [43, 77, 58], oeuf: [50, 70, 57],
}
const CLAIR = { robot: '#7CFFCB', panda: '#fff', citron: '#fff' } // traits clairs sur fond sombre

// humeur : rire | pleure | choc | amour | stress
function expression(id, humeur) {
  const [g, d, y] = YEUX[id]
  const deux = (f) => (g === d ? f(g) : f(g) + f(d))
  const trait = CLAIR[id] ?? K
  const t = `fill="none" stroke="${trait}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"`
  const larme = (x, i) => `<path class="larme" style="animation-delay:${i * 0.35}s" d="M${x} ${y + 8}q-7 10 0 14 7-4 0-14z" fill="#5CC8FF" stroke="${K}" stroke-width="3"/>`
  switch (humeur) {
    case 'rire':
      return deux((x) => `<path d="M${x - 8} ${y + 4}q8-13 16 0" ${t}/>`)
    case 'pleure':
      return deux((x) => `<path d="M${x - 8} ${y - 2}q8 10 16 0" ${t}/>`) + larme(g, 0) + larme(d, 1)
    case 'choc':
      return deux((x) => `<circle cx="${x}" cy="${y}" r="12" fill="#fff" stroke="${K}" stroke-width="4"/><circle cx="${x}" cy="${y}" r="3" fill="${K}"/>`)
    case 'amour':
      return deux((x) => `<path class="coeur" d="M${x} ${y + 11}l-10-11a6 6 0 0 1 10-7 6 6 0 0 1 10 7z" fill="#FF3B6B" stroke="${K}" stroke-width="3.5" stroke-linejoin="round"/>`)
    case 'stress':
      return `<path class="larme" d="M104 26q-8 12 0 17 8-5 0-17z" fill="#5CC8FF" stroke="${K}" stroke-width="3"/>`
  }
  return ''
}

export const avatar = (id, classe = '', humeur = '') =>
  `<svg class="avatar ${classe} ${humeur && 'h-' + humeur}" viewBox="-2 -4 124 122" aria-hidden="true">${dessin(id)}${humeur && YEUX[id] ? expression(id, humeur) : ''}</svg>`
