import '@fontsource/titan-one/400.css'
import '@fontsource-variable/grandstander/index.css'
import './style.css'
import './tele.css'
import './tel.css'
import { pret } from './net/index.js'
import { lanceTele } from './tele.js'
import { lanceTel } from './tel.js'

const app = document.getElementById('app')
const code = (new URLSearchParams(location.search).get('c') || '').toUpperCase()
const mobile = /Mobi|iPhone|iPod/i.test(navigator.userAgent) && !/TV|Tizen|Web0S|WebOS/i.test(navigator.userAgent)
const estTel = location.hash === '#tel' || (location.hash !== '#tele' && (code || mobile))

// Passer d'un rôle à l'autre par les liens #tele et #tel.
addEventListener('hashchange', () => location.reload())

if (!pret) {
  document.body.className = 'tel'
  app.innerHTML = `<main class="page centre"><h1>Encore une étape</h1><p>La base Firebase n'est pas configurée. Remplis <b>src/firebase-config.js</b> en suivant le README, puis republie le site.</p></main>`
} else if (estTel) lanceTel(app, /^[A-Z]{4}$/.test(code) ? code : null)
else lanceTele(app)
