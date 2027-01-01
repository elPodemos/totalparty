import { complete } from './ajouts.js'
import { PREFERES_SUITE } from './preferes-suite.js'

// « Tu préfères » : thème > niveau (soft, modéré, hot) > liste de "choix A | choix B".
const PREMIER = {
  amour: [
    ["Un premier rendez-vous au karaoké | Un premier rendez-vous à la laverie", "Un poème d'amour en public | Une chanson d'amour ratée en public", "Être avec quelqu'un qui ronfle | Être avec quelqu'un qui parle en dormant", "Ne plus jamais dire « je t'aime » | Le dire à la fin de chaque phrase", "Rencontrer l'amour au rayon surgelés | Rencontrer l'amour chez le dentiste", "Un mariage déguisé | Un mariage en pyjama"],
    ["Sortir avec ton premier ex | Sortir avec ton dernier ex", "Savoir tout ce que pense ton partenaire | Qu'il sache tout ce que tu penses", "Un couple sans disputes et ennuyeux | Un couple explosif et passionné", "Que tes parents choisissent ton partenaire | Que tes potes le choisissent", "Te faire larguer par message | Te faire larguer devant tout le monde", "Embrasser quelqu'un qui sent l'ail | Embrasser quelqu'un qui sent le tabac froid"],
    ["Une nuit parfaite avec un inconnu | Une nuit moyenne avec ton crush", "Des préliminaires sans fin | Aller droit au but", "Ne plus jamais embrasser | Ne plus jamais avoir de câlins sous la couette", "Ton ex au lit une dernière fois | Un an sans rien", "Le faire toujours dans le noir | Le faire toujours en pleine lumière", "Qu'on te murmure des mots doux | Qu'on te murmure des cochonneries"],
  ],
  honte: [
    ["Tomber dans l'escalier devant ton crush | Avoir du persil entre les dents toute la soirée", "Appeler ton patron « maman » | Appeler ta mère « patron »", "Porter un costume de poulet au travail | Porter un maillot de bain à un mariage", "Rire à un enterrement | Pleurer à un anniversaire", "Chanter chaque phrase pendant un jour | Danser à chaque pas pendant un jour", "Avoir le hoquet à vie | Éternuer toutes les cinq minutes à vie"],
    ["Péter dans un ascenseur plein | Roter pendant ton entretien d'embauche", "Que tes parents lisent tes messages | Que ton patron les lise", "Vomir sur ton rencard | Que ton rencard te vomisse dessus", "Aller au travail en slip | Aller chez tes beaux-parents en slip", "Revivre ta pire honte chaque lundi | En vivre une nouvelle chaque mois", "Avoir ton historique affiché sur la télé | Avoir tes notes vocales diffusées en boîte"],
    ["Que tes parents te surprennent au lit | Surprendre tes parents au lit", "Crier le mauvais prénom | Entendre le mauvais prénom", "T'endormir en pleine action | Que l'autre s'endorme", "Rire au pire moment | Pleurer au pire moment", "Que tes voisins entendent tout | Que tes voisins mettent une note", "Envoyer un message coquin à ta mère | Envoyer un message coquin à ton patron"],
  ],
  potes: [
    ["Vivre en coloc avec tout le groupe | Ne voir le groupe qu'une fois par an", "Un pote toujours en retard | Un pote qui annule toujours", "Partir en vacances sans téléphone | Partir en vacances sans valise", "Être le plus drôle du groupe | Être le plus intelligent du groupe", "Faire tous les trajets en voiture | Faire toute la vaisselle", "Un pote qui chante tout le temps | Un pote qui se plaint tout le temps"],
    ["Savoir ce que tes potes disent de toi | Ne jamais savoir qu'ils parlent de toi", "Prêter mille euros à un pote | Lui prêter ton appart un mois", "Dire à un pote que son couple est nul | Te taire et supporter", "Perdre ton meilleur pote | Perdre ton grand amour", "Partager ton lit avec un pote qui bouge | Dormir par terre", "Dénoncer un pote | Prendre à sa place"],
    ["Embrasser quelqu'un du groupe sur la joue pendant une minute | Lui faire un massage de vingt minutes", "Savoir qui du groupe a craqué sur toi | Que tout le monde sache sur qui tu as craqué", "Une nuit avec un pote, puis on n'en parle plus | Un crush secret pendant dix ans", "Entendre les ébats de tes potes | Qu'ils entendent les tiens", "Que ton pote sorte avec ton ex | Sortir avec l'ex de ton pote", "Un strip-poker imaginaire avec le groupe | Un jacuzzi avec tous tes ex"],
  ],
  tel: [
    ["Un mois sans téléphone | Un mois sans musique", "Un téléphone toujours à 5 % | Un réseau toujours à une barre", "Ne plus jamais envoyer d'emojis | N'envoyer que des emojis", "Répondre à tous les appels inconnus | Ne plus jamais pouvoir appeler", "Des vocaux de dix minutes | Des messages envoyés mot par mot", "Perdre toutes tes photos | Perdre tous tes contacts"],
    ["Donner ton téléphone déverrouillé à ta mère | Le donner à ton ex", "Voir qui regarde ton profil | Que les autres voient quand tu regardes le leur", "Lire les messages de ton partenaire | Qu'il lise les tiens", "Liker une photo de 2014 de ton crush | L'appeler par erreur à trois heures du matin", "Publier ta pire photo | Publier ta dernière recherche", "Être bloqué par ton crush | Être mis en « vu » à vie"],
    ["Recevoir une photo torride au travail | En envoyer une à la mauvaise personne", "Des messages chauds sans jamais se voir | Se voir sans jamais s'écrire", "Lire à voix haute ton message le plus chaud | Montrer le plus gênant", "Un appel coquin avec un accent ridicule | Un appel coquin avec un réseau pourri", "Que ton ex garde vos messages | Qu'il les fasse lire à son nouveau crush", "Un an sans appli de rencontre | Un rendez-vous par jour pendant un mois"],
  ],
  talents: [
    ["Savoir parler toutes les langues | Savoir jouer de tous les instruments", "Chanter divinement mais danser comme une poutre | Danser divinement mais chanter comme une poutre", "Être champion du monde de pétanque | Être moyen dans tous les sports", "Pouvoir voler à un mètre du sol | Être invisible dix secondes par jour", "Cuisiner comme un chef sans rien goûter | Manger chez les plus grands chefs sans savoir cuire un œuf", "Une mémoire parfaite | Un sommeil parfait"],
    ["Savoir mentir parfaitement | Repérer tous les mensonges", "Être célèbre pour une honte | Être inconnu avec un immense talent", "Gagner en trichant | Perdre en étant honnête", "Être payé à ne rien faire | Adorer un métier mal payé", "Avoir du charisme sans cerveau | Avoir du cerveau sans charisme", "Imiter parfaitement ton patron | Que ton patron t'imite parfaitement"],
    ["Être un dieu du baiser | Être un dieu du massage", "Un partenaire doué mais prétentieux | Un partenaire maladroit mais adorable", "Tout savoir en théorie | Tout apprendre sur le tas", "Être noté après chaque nuit | Devoir noter l'autre en face", "Un talent fou de deux minutes | Un talent moyen de deux heures", "Séduire par la voix | Séduire par le regard"],
  ],
  absurde: [
    ["Avoir des doigts en saucisse | Avoir des cheveux en spaghetti", "Te battre contre une oie furieuse | Te battre contre dix poussins organisés", "Avoir un cou de girafe | Avoir des jambes de teckel", "Transpirer de la mayonnaise | Pleurer du ketchup", "Vivre dans une boule à neige | Vivre dans une boule disco", "Aboyer quand tu es content | Remuer une queue invisible quand tu mens"],
    ["Être ministre des frites | Être ambassadeur du fromage", "Partager ta douche avec un pingouin | Partager ton lit avec un cochon", "Te réveiller chaque jour dans un pays différent | Te réveiller chaque jour dans un corps différent", "Avoir un sosie maléfique | Être le sosie maléfique", "Manger une chaussette propre | Lécher une barre de métro", "Une vie avec un narrateur que tout le monde entend | Une vie avec des rires enregistrés"],
    ["Le faire avec des chaussettes de ski | Le faire avec un casque de vélo", "Une fanfare à chaque baiser | Un confetti à chaque caresse", "Un lit à eau percé | Un lit superposé, toi en haut", "Séduire uniquement en mimant | Séduire uniquement en rimant", "Un partenaire vampire | Un partenaire loup-garou", "Hennir au moment fatidique | Applaudir au moment fatidique"],
  ],
  secrets: [
    ["Connaître la date de ta mort | Connaître la cause de ta mort", "Relire ton journal d'ado à voix haute | Refaire ta coupe d'ado", "Dire toujours la vérité | Mentir une fois sur deux", "Garder un secret énorme à vie | Avouer un petit secret chaque jour", "Lire dans les pensées | Que personne ne puisse jamais te mentir", "Remonter le temps une fois | Voir le futur une fois"],
    ["Savoir si on t'a déjà trompé | Ne jamais le savoir", "Avouer ton pire mensonge à tes parents | L'avouer à ce groupe", "Voler un inconnu sans être pris | Être accusé d'un vol que tu n'as pas commis", "Que tout le monde connaisse ton salaire | Que tout le monde connaisse ta dernière dispute", "Effacer ton pire souvenir | Revivre ton meilleur", "Apprendre un secret sur ta famille | Qu'elle apprenne le tien"],
    ["Avouer ton nombre de conquêtes | Avouer ta dernière fois", "Révéler ton fantasme au groupe | Deviner celui de tout le monde", "Une aventure secrète d'un an | Une relation officielle sans passion", "Raconter ta pire nuit | Raconter ta meilleure", "Que ton ex raconte tout | Que ton ex invente tout", "Être surpris avec la mauvaise personne | Surprendre ton crush avec quelqu'un d'autre"],
  ],
}

const base = Object.fromEntries(
  Object.entries(PREMIER).map(([t, niveaux]) => [t, niveaux.map((l, i) => [...l, ...PREFERES_SUITE[t][i]])]),
)

export const PREFERES = complete(base, 'tp')
