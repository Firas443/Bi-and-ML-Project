# Trésorerie et rôle Trésorier

`HealthRetailers_tresorerie.pbix` est une copie du rapport du groupe (`HealthRetailers_final.pbix`), avec la partie Trésorerie retravaillée.

**Version à jour : `HealthRetailers_tresorerie.pbip`**, qui réunit Stock, Achats et Trésorerie. Le `.pbix` ne contient pas les changements Achats. Le projet ne contient pas les données en cache : après un clonage, il faut l'actualiser depuis SQL Server.

## Stock

- Page Stock revue, avec deux nouvelles pages : **Stock liste complète** et **Stock prévisions IA**.

## Achats

- **Rôle Achats** (table `Securite`) : accès à Accueil et Achats, avec `RLS_Complet` ou `RLS_SansCout`.
- **Alertes sur Accueil** : produits en hausse de prix et fournisseur au surcoût le plus élevé, sur le dernier mois de données.
- **Détail des achats** (nouvelle page) : surcoûts par produit et par fournisseur, comparaison des prix.

## Changements

- **Trésorerie** : vue d'ensemble avec 4 KPI, la courbe mensuelle et un bouton « Vue détaillée ».
- **Trésorerie détail** (nouvelle page) : 4 KPI, flux net par mois, moyens de paiement, top 5 des fournisseurs et 35 opérations de caisse à vérifier, issues du notebook d'anomalies de caisse.
- **Filtres** Année et Mois communs aux deux pages, avec les mois en lettres.
- **Rôle Trésorier** (rôle `Finance` dans la table `Securite`) : accès à Accueil et Trésorerie seulement.
- **Modèle** : relation `fait_encaissements` → `dim_client` désactivée, car la sécurité sur les clients masquait une partie des encaissements au rôle Finance.

## Tester le rôle

Dans Power BI Desktop : **Modélisation → Voir comme**, cocher `RLS_Complet` et **Autre utilisateur**, puis saisir un e-mail présent dans la table `Securite` avec le rôle `Finance`. Utiliser Ctrl + clic pour les boutons.

## À savoir

- Les tables `Securite` et `anomalie_caisse` sont enregistrées dans le fichier : elles ne suivent plus la base SQL.
- Une actualisation complète demande l'accès au serveur SQL d'origine.
- Une alerte signale une opération inhabituelle à contrôler, pas une preuve de fraude. Les motifs viennent de règles simples, pas du modèle.
- Le « Flux net (30 derniers jours) » ne suit pas les filtres Année et Mois.
- La relation `risque_rupture` → `dim_produit` est passée en plusieurs à un : elle masquait les ventes et les achats aux rôles sans accès au stock.
