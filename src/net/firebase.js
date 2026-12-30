// Transport en ligne : Firebase Realtime Database.
// salons/CODE/{etat, tele, boite, presents}. L'état est du JSON en texte :
// la base supprime sinon les listes vides et les null.
import { initializeApp } from 'firebase/app'
import {
  getDatabase, ref, set, get, push, remove, update, onValue, onChildAdded, onDisconnect, serverTimestamp,
} from 'firebase/database'
import { firebaseConfig } from '../firebase-config.js'

let base
const db = () => (base ??= getDatabase(initializeApp(firebaseConfig)))
const PERIME = 12 * 3600e3

export const adresse = async () => location.origin + location.pathname

// Garde une présence à jour, y compris après une coupure réseau.
function presence(r) {
  return onValue(ref(db(), '.info/connected'), async (s) => {
    if (!s.val()) return
    await onDisconnect(r).remove()
    await set(r, true)
  })
}

export async function ouvreTele(code, { surMessage, surPresence, neuf }) {
  const racine = ref(db(), 'salons/' + code)
  const sous = (c) => ref(db(), `salons/${code}/${c}`)
  if (neuf) {
    const maj = (await get(sous('maj'))).val()
    if (maj && Date.now() - maj < PERIME) throw new Error('occupe')
    await remove(racine)
  } else await remove(sous('boite')) // messages envoyés pendant que la télé était éteinte
  const stop = [
    presence(sous('tele')),
    onChildAdded(sous('boite'), (s) => {
      remove(s.ref)
      try {
        surMessage(JSON.parse(s.val()))
      } catch {
        // message illisible : ignoré
      }
    }),
    onValue(sous('presents'), (s) => surPresence(new Set(Object.keys(s.val() ?? {})))),
  ]
  return {
    etat: (val) => update(racine, { etat: JSON.stringify(val), maj: serverTimestamp() }),
    ferme: () => {
      stop.forEach((f) => f())
      return remove(racine)
    },
  }
}

export function ouvreTel(code, tel, { surEtat, surTele }) {
  const sous = (c) => ref(db(), `salons/${code}/${c}`)
  const stop = [
    onValue(sous('etat'), (s) => surEtat(s.val() ? JSON.parse(s.val()) : null)),
    onValue(sous('tele'), (s) => surTele(!!s.val())),
    presence(sous('presents/' + tel)),
  ]
  return {
    envoie: (m) => push(sous('boite'), JSON.stringify({ ...m, tel })),
    ferme: () => {
      stop.forEach((f) => f())
      return remove(sous('presents/' + tel))
    },
  }
}
