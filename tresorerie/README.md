# Rapport final HealthRetailers

`HealthRetailers_tresorerie.pbip` est le rapport final du groupe : Stock, Achats, Clients et Trésorerie, avec un design commun à toutes les pages.

L'ancien `.pbix` n'est pas dans cette branche : il reste sur les branches du groupe. Le projet ne contient pas les données en cache : après un clonage, il faut l'actualiser depuis SQL Server.

**Rôles** : les 6 décideurs du cahier de spécification. Aucune adresse e-mail n'est enregistrée dans le fichier.

## Stock

- Page Stock revue, avec deux nouvelles pages : **Stock liste complète** et **Stock prévisions IA**.

## Achats

- **Rôle `Responsable achats`** : Vue d’ensemble et Achats.
- **Détail des achats** (nouvelle page) : surcoûts par produit et par fournisseur, comparaison des prix.

## Clients

- **Clients** (page refaite) : 6 KPI, clients par CA, évolution des clients actifs, CA et fréquence d’achat par type. Bouton « Voir détail ».
- **Détail clients** (nouvelle page) : segments K-Means, action conseillée, clients à suivre, valeur et récence.
- **Filtres** Année, Mois, Type de client et Client communs aux deux pages, avec un bouton « Effacer ». Une infobulle s’affiche au survol des graphiques et tableaux.
- **Modèle** : 22 mesures (dossier `Clients`), colonnes `Client` et `Type de client` dans `dim_client`. `segment_client` est enregistrée dans le fichier (60 clients segmentés, 20 non segmentés) et ne suit plus la base SQL ; sa relation avec `dim_client` filtre dans les deux sens.

## Changements

- **Trésorerie** : vue d'ensemble avec 4 KPI, la courbe mensuelle et un bouton « Vue détaillée ».
- **Trésorerie détail** (nouvelle page) : 4 KPI, flux net par mois, moyens de paiement, top 5 des fournisseurs et 35 opérations de caisse à vérifier, issues du notebook d'anomalies de caisse.
- **Filtres** Année et Mois communs aux deux pages, avec les mois en lettres.
- **Rôle `Responsable financier / caisse`** : Vue d’ensemble et Trésorerie.
- **Modèle** : relation `fait_encaissements` → `dim_client` désactivée, car la sécurité sur les clients masquait une partie des encaissements au responsable financier.

## Tester le rôle

Dans Power BI Desktop : **Modélisation → Voir comme**, cocher un seul décideur, puis OK. Aucun e-mail à saisir. Sans rôle coché, tout est visible. Utiliser Ctrl + clic pour les boutons. Après publication, ajouter chaque personne à son rôle dans Power BI Service (modèle sémantique → Sécurité).

## À savoir

- Les tables `Securite` et `anomalie_caisse` sont enregistrées dans le fichier : elles ne suivent plus la base SQL.
- Une actualisation complète demande l'accès au serveur SQL d'origine.
- Une alerte signale une opération inhabituelle à contrôler, pas une preuve de fraude. Les motifs viennent de règles simples, pas du modèle.
- Le « Flux net (30 derniers jours) » ne suit pas les filtres Année et Mois.
- La relation `risque_rupture` → `dim_produit` est passée en plusieurs à un : elle masquait les ventes et les achats aux rôles sans accès au stock.
