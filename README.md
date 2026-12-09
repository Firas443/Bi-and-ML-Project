# HealthRetailers Power BI

Open `HealthRetailers/HealthRetailers.pbip` in Power BI Desktop. Keep the Report and SemanticModel folders beside it. This branch contains the latest saved seven-page report.

1. Synthèse
2. Commercial
3. Clients
4. Stock
5. Paiements
6. Achats
7. Règlements

The semantic model contains five warehouse dimensions, five facts, a customer-behaviour helper table, a measures container, 154 DAX measures including display helpers, and 13 active relationships. The current-stock fact has no active date relationship because its snapshot date is unknown.

Synthèse opens on the saved period. The period filter accepts a whole year or a single month. It shows revenue, document count, and average sale, with a recent sales trend and the largest changes by product family. A single month shows up to six months of context. Multiple selected periods show their exact totals. The period, family and brand filters are shared with Commercial.

The seven pages use the Ledger Blue Illustrated theme, with illustrated headers, color-coded KPI cards, and coordinated chart and table panels.

The report includes expandable business matrices, signed sales and purchasing rankings, a filled sales and margin trend, customer activity and repeat-purchase views, stock statuses, and payment/reference tracking. Each page has an Effacer les filtres action in the navigation sidebar, along with the individual filter controls. Scroll down where needed to see the lower analysis panels.

Git does not contain the machine-local imported-data cache. First run SQL/SSIS setup, then refresh this project using Windows credentials for `localhost` / `DW_Health_Dimensions`. Change `ServeurSQL` and `BaseDW` in Power Query if needed. Authentication is performed by the user, not stored in the repository.

`HealthRetailers_Theme.json` is the reusable navy, olive, beige, terracotta and charcoal theme. Import it into another report through View → Themes → Browse for themes. `mesures_cahier.dax` and `measure_catalog.json` are generated from the saved semantic model. Previously recorded SQL/DAX reconciliation evidence is on `validation`.

BI uses real transactions through 2025-04-30. The calendar extends beyond the loaded sales history; no generated transactions were added to this report. Margin excludes lines with unknown costs. Payment allocations and sales amounts have different grains and should not be joined directly.

The Paiements trend shows daily values when one month is selected and monthly totals otherwise. Payment methods retain fixed theme colors when filtered.
