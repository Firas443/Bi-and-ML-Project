# Trésorerie et rôle Trésorier

`HealthRetailers_tresorerie.pbix` est une copie du rapport du groupe (`HealthRetailers_final.pbix`), avec la partie Trésorerie retravaillée.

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
- Reste à corriger : les rôles Direction, Commercial et Client ne voient aucune vente, à cause de la relation entre `risque_rupture` et `dim_produit`.
