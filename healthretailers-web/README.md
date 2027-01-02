# HealthRetail Intelligence : site du rapport Power BI

Le site affiche le rapport Power BI existant, avec l'une des deux intégrations officielles décrites plus bas. Aucun graphique n'est recréé côté site, et « Publier sur le web » n'est pas utilisé.

## Lancer

```bash
npm install
npm run dev                  # http://localhost:3000
npm test
npm run build && npm start   # version de production
```

Sans réglages, le site fonctionne et l'espace rapport indique ce qui manque.

## Relier le rapport par le lien sécurisé (le plus simple)

1. Publier le rapport depuis Power BI Desktop, sur un poste où les données sont chargées.
2. Dans app.powerbi.com, ouvrir le rapport, puis Fichier > Incorporer le rapport > Site web ou portail. Ne pas choisir « Publier sur le web ».
3. Copier le lien, ou l'adresse de la page du rapport, dans `.env` (`POWERBI_EMBED_URL=...`), et y mettre un `SESSION_SECRET` (commande dans `.env.example`).
4. Créer un compte par personne : `npm run compte -- <identifiant> <rôle>`. Le mot de passe est généré et affiché une seule fois ; seule son empreinte est gardée dans `access.json`. Relancer la commande pour changer le rôle ou le mot de passe.
5. Redémarrer le serveur.

Le compte du site choisit les pages proposées. **Il ne filtre pas les données** : c'est le compte Microsoft ouvert dans Power BI qui compte. Pour que chaque personne ne voie que ses données, l'ajouter au rôle correspondant dans Power BI (modèle sémantique > Sécurité) et lui donner un accès en lecture seule.

Chaque visiteur se connecte à Power BI dans la page. Il lui faut un accès au rapport et une licence Pro ou PPU, sauf si le rapport est sur une capacité Premium ou Fabric F64. Microsoft demande un site en HTTPS. Le menu du site ouvre la bonne page, mais ne suit pas la navigation faite dans le rapport. Les rôles RLS ne s'appliquent pas au propriétaire du rapport ni aux membres qui peuvent le modifier.

## Relier le rapport par le SDK (visiteurs sans licence)

Mode « app owns data » avec `powerbi-client` : les visiteurs se connectent avec leur compte Microsoft, sans licence Power BI.

1. **Publier le rapport.** Ouvrir `tresorerie/HealthRetailers_tresorerie.pbip` (branche `finalDashboard`) dans Power BI Desktop, sur un poste où les données sont chargées : un `.pbip` ne contient pas les données. Publier dans un espace de travail, pas dans « Mon espace de travail ».
2. **Créer une application Entra** (portail Entra, Inscriptions d'applications) :
   - comptes de cet annuaire uniquement ;
   - URI de redirection de type Web : `http://localhost:3000/auth/callback`, puis celle du site en production ;
   - un secret client ;
   - ne pas ajouter d'autorisations d'API Power BI.
3. **Autoriser l'application dans Power BI.** Un administrateur Power BI active, pour un groupe de sécurité contenant l'application, « Allow service principals to use Power BI APIs » et « Embed content in apps ».
4. **Ajouter l'application à l'espace de travail** comme membre.
5. **Remplir `.env`** à partir de `.env.example`. Les deux identifiants Power BI se lisent dans l'adresse du rapport.
6. **Remplir `access.json`** à partir de `access.example.json`, puis redémarrer le serveur.
7. **Capacité.** Les jetons d'essai suffisent pour le développement. La production demande une capacité Fabric ou Power BI Embedded (payante) affectée à l'espace de travail.

## Modèles interactifs (section Machine learning)

Le visiteur choisit une situation, `POST /api/predictions/:model` répond avec la prédiction.

- **Reliés** : prévision de la demande (Ridge), segmentation des clients (K-Means) et opérations de caisse à vérifier (Isolation Forest).
- **En attente** : ventes à contrôler. Les réglages sont affichés désactivés, sans prédiction.

`python ml/export_models.py` relance les cellules des notebooks (`1_KMeans_clients`, `2_Prevision_demande`, `4_Anomalies_caisse`), vérifie leurs scores,
puis écrit `server/models.json`, `server/cash-forest.json`, `server/models.samples.json` et `src/months.json`. `npm test` contrôle que le site calcule comme Python.
Ces fichiers contiennent des paramètres et des moyennes par segment et par caisse, aucune vente ni aucun client. Les caisses portent le prénom des caissiers : elles sont numérotées.

Pour relier un modèle : l'exporter dans ce script, l'ajouter à `PREDICTORS` (`server/models.js`), puis à `LIVE` (`src/Lab.jsx`).

## Qui voit quoi

`access.json` est la liste des personnes autorisées. Un compte absent n'obtient ni page, ni lien, ni jeton.

- `role` : `Admin`, `Direction`, `Commercial`, `Client`, `Stock`, `Achats` ou `Finance`. Il choisit les pages proposées par le site.

Le filtrage des données est fait par Power BI. Avec le SDK, chaque `role` correspond à l'un des 6 rôles décideurs du modèle (`server/powerbi.js`), et `Admin` aux six réunis. Aucune adresse n'est enregistrée dans le rapport.

Si le menu du rapport ou ses pages changent, mettre à jour `shared/pages.js`.

## Sécurité

- `.env` et `access.json` sont ignorés par Git : ne jamais les publier, le dépôt de l'équipe est public.
- Le secret et le jeton Entra restent sur le serveur. Le navigateur ne reçoit qu'un jeton d'intégration de courte durée, lié à une personne et à un rôle.
- En production, `BASE_URL` doit commencer par `https://`.
