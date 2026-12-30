// Choix du transport : Firebase en ligne, relais local pendant le développement.
import { firebaseConfig } from '../firebase-config.js'
import * as fb from './firebase.js'
import * as relais from './relais.js'

const local = import.meta.env.VITE_RELAIS || (import.meta.env.DEV && !firebaseConfig)
export const pret = local || !!firebaseConfig
export const { ouvreTele, ouvreTel, adresse } = local ? relais : fb
