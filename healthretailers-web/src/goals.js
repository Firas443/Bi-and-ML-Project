// Wording follows the project specification (docs/cahier-de-spec.html, sections 6 and 11) and the visuals of each page.
// Public text: no figures from the report, no customer or supplier names.
export const GOALS = {
  'vue-ensemble': {
    aim: 'Réunir les priorités de tous les domaines pour savoir, en une lecture, où agir en premier.',
    questions: ['Quels produits manquent ou vont manquer ?', 'Le mois dernier a-t-il été meilleur que le précédent ?', 'Quelles actions sont prioritaires ?'],
    shows: ['Ruptures et stocks faibles', 'Flux net sur 30 jours', 'Clients inactifs', 'CA par mois, famille et marque'],
  },
  direction: {
    aim: 'Suivre la performance globale du drugstore avec un nombre limité de mesures, les mêmes dans tout le rapport.',
    questions: ['Quel est le chiffre d’affaires ?', 'Combien de ventes, et pour quel panier moyen ?', 'Comment l’activité évolue-t-elle ?'],
    shows: ['CA HT', 'Nombre de ventes', 'Panier moyen', 'Évolution sur 30 jours'],
  },
  commercial: {
    aim: 'Analyser les ventes et repérer les produits, familles et marques qui contribuent le plus à l’activité.',
    questions: ['Quels produits se vendent le plus ?', 'Lesquels sont les plus rentables ?', 'Quelles ventes méritent une vérification ?'],
    shows: ['CA HT et marge HT', 'Quantité vendue', 'Marge par marque', 'Ventes à contrôler'],
    limit: 'Les lignes de vente sans coût connu sont exclues du calcul de la marge.',
  },
  clients: {
    aim: 'Mesurer la valeur et l’activité des clients identifiés pour orienter la fidélisation.',
    questions: ['Quels clients apportent le plus de valeur ?', 'À quelle fréquence achètent-ils ?', 'Lesquels sont encore actifs ?'],
    shows: ['Clients actifs et récurrents', 'Part du CA total', 'Panier moyen', 'Inactifs depuis 30 jours'],
    limit: 'Les ventes anonymes ne sont pas comptées ici.',
  },
  'clients-detail': {
    aim: 'Passer du constat à l’action : savoir qui fidéliser, qui relancer, et dans quel ordre.',
    questions: ['À quel segment appartient chaque client ?', 'Quels bons clients n’achètent plus ?', 'Quelle action pour chaque segment ?'],
    shows: ['Segments de clients', 'Valeur et récence', 'Clients à suivre', 'Action par segment'],
  },
  stock: {
    aim: 'Connaître l’état actuel du stock et repérer vite les produits qui demandent une action.',
    questions: ['Quels produits sont en rupture ?', 'Lesquels passent sous leur seuil d’alerte ?', 'Que faut-il commander en premier ?'],
    shows: ['Stock disponible', 'Produits en rupture', 'Stock faible', 'Produits prioritaires'],
  },
  'stock-liste': {
    aim: 'Donner la liste de travail complète : chaque produit en rupture ou en stock faible, avec la suite à donner.',
    questions: ['Quels produits commander ?', 'Lesquels surveiller ?', 'Quelles quantités faut-il vérifier ?'],
    shows: ['À commander', 'À surveiller', 'À vérifier', 'Seuil d’alerte par produit'],
  },
  'stock-previsions': {
    aim: 'Anticiper la demande pour préparer l’approvisionnement avant la rupture, et non après.',
    questions: ['Quels produits risquent de manquer ?', 'Combien d’unités se vendront la semaine prochaine ?', 'La prévision suit-elle les ventes réelles ?'],
    shows: ['Produits à risque de rupture', 'Demande réelle par semaine', 'Demande prévue'],
  },
  achats: {
    aim: 'Suivre les achats par fournisseur et par produit, et savoir chez qui chaque produit est acheté.',
    questions: ['Combien achetons-nous chaque mois ?', 'De quels fournisseurs dépendons-nous ?', 'Quels produits ont augmenté ?'],
    shows: ['Achats nets HT', 'Produits en hausse de prix', 'Surcoût lié aux hausses', 'Principaux fournisseurs'],
    limit: 'Le solde dû à un fournisseur n’est pas calculé : achats et paiements ne sont pas sur la même base de taxe.',
  },
  'achats-detail': {
    aim: 'Remonter d’une hausse de prix au fournisseur, au produit et aux achats qui l’expliquent.',
    questions: ['Quel fournisseur coûte plus cher qu’avant ?', 'Sur quels produits ?', 'Depuis quand ?'],
    shows: ['Surcoût par fournisseur', 'Surcoût par produit', 'Historique des achats'],
  },
  tresorerie: {
    aim: 'Suivre les encaissements et les paiements aux fournisseurs, et ce qu’il en reste.',
    questions: ['Combien a été encaissé ?', 'Combien a été payé aux fournisseurs ?', 'Le flux net est-il positif ?'],
    shows: ['Montant encaissé', 'Montant décaissé', 'Flux net', 'Nombre de paiements'],
  },
  'tresorerie-detail': {
    aim: 'Comprendre la répartition des flux et contrôler les opérations de caisse inhabituelles.',
    questions: ['Comment les clients paient-ils ?', 'Quels fournisseurs pèsent le plus ?', 'Quelles opérations faut-il vérifier ?'],
    shows: ['Flux net par mois', 'Moyens de paiement', 'Fournisseurs les plus payés', 'Opérations à vérifier'],
    limit: 'Le moyen de paiement n’a été saisi qu’en septembre et octobre 2024.',
  },
};

// Direction and Achats have no machine learning case in the specification.
export const MODELS = [
  {
    menu: 'Stock',
    page: 'stock-previsions',
    title: 'Prévision de la demande',
    aim: 'Prévoir les quantités vendues la semaine suivante, pour préparer l’approvisionnement et limiter les ruptures.',
    method: 'Régression sur séries hebdomadaires, comparée à une prévision naïve.',
    reads: 'Ventes des semaines passées, prix, remises et calendrier. La météo et les épidémies ne restent que si elles améliorent le résultat.',
    limit: 'Sept mois d’historique réel, prolongés par des données synthétiques.',
  },
  {
    menu: 'Commercial',
    page: 'commercial',
    title: 'Ventes à contrôler',
    aim: 'Repérer les lignes de vente inhabituelles et les classer pour une vérification humaine.',
    method: 'Détection d’anomalies non supervisée (Isolation Forest).',
    reads: 'Remise, écart entre prix et coût, quantité, type de document, famille, vendeur et heure.',
    limit: 'Une vente signalée est à vérifier. Ce n’est ni une erreur ni une fraude prouvée.',
  },
  {
    menu: 'Trésorerie',
    page: 'tresorerie-detail',
    title: 'Opérations de caisse à vérifier',
    aim: 'Faire ressortir les opérations de caisse et les annulations qui sortent de l’ordinaire.',
    method: 'Détection d’anomalies non supervisée (Isolation Forest).',
    reads: 'Montant, moment, rythme de la caisse, caissier, type de client et annulations passées.',
    limit: 'Une opération annulée ou atypique n’est pas forcément frauduleuse.',
  },
  {
    menu: 'Clients',
    page: 'clients-detail',
    title: 'Segmentation des clients',
    aim: 'Regrouper les clients qui achètent de la même façon, pour adapter la fidélisation et les relances.',
    method: 'Regroupement automatique (K-Means).',
    reads: 'CA, fréquence d’achat, panier moyen, récence et ancienneté.',
    limit: 'Les segments montrent des tendances, pas des groupes stricts.',
  },
];
