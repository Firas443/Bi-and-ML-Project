# HealthRetailers: Clients dashboard and roles

`HealthRetailers_final_Clients.pbix` is a copy of the team report `HealthRetailers_final` with the changes below. Open it in Power BI Desktop.

## What changed

- **Clients**: KPI cards, revenue by client, active clients per month, revenue and purchase frequency by client type. Filters: Année, Mois, Type de client, Client.
- **Détail clients**: K-Means purchase profiles, clients to follow up, value against recency. Opened with "Voir détail".
- **Accueil**: "Choisissez votre rôle", one card per décideur.
- **Roles**: the six décideurs of the cahier de spécification (section 3) replace `RLS_Complet` and `RLS_SansCout`. The cost column is no longer hidden from any role that can read sales.
- **Model**: the link `risque_rupture` to `dim_produit` is now many-to-one. As one-to-one, blocking `risque_rupture` for a role also hid all its sales and purchases.

The other pages only gained the role name in the sidebar and a hidden role filter. "Vue d'ensemble" is still in the file, but no menu leads to it.

## Good to know

- In Desktop, use Ctrl+click on buttons. To test a role: Modeling > View as.
- The cards on Accueil are navigation, not protection. Data is locked only once people are assigned to the roles in the Power BI service, and only for Viewers.
- The segments are embedded in the model, from `ml-features/customer_segmentation/customer_segments.csv` (branch `data`): 60 clients in 6 segments. They do not update when the notebook is re-run.
- A refresh needs the original data sources, which are on teammates' machines.
