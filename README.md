# HealthRetailers Power BI

Open `HealthRetailers/HealthRetailers.pbip` in Power BI Desktop. Keep the Report and SemanticModel folders beside it. This branch contains the latest saved seven-page report.

1. Synthèse
2. Commercial
3. Clients
4. Stock
5. Paiements
6. Achats
7. Règlements

The semantic model contains five warehouse dimensions, five facts, a customer-behaviour helper table, a measures container, 96 DAX measures including display helpers, and 13 active relationships. The current-stock fact has no active date relationship because its snapshot date is unknown.

The report includes expandable business matrices, sales and purchasing treemaps, a sales/margin bubble chart, a weekday sales heatmap, customer activity and repeat-purchase views, stock statuses, and payment/reference tracking. Pages use a navigation sidebar and individual filter-reset buttons. Scroll down where needed to see the lower analysis panels.

Git does not contain the machine-local imported-data cache. First run SQL/SSIS setup, then refresh this project using Windows credentials for `localhost` / `DW_Health_Dimensions`. Change `ServeurSQL` and `BaseDW` in Power Query if needed. Authentication is performed by the user, not stored in the repository.

`HealthRetailers_Theme.json` is the reusable navy, olive, beige, terracotta and charcoal theme. Import it into another report through View → Themes → Browse for themes. `mesures_cahier.dax` and `measure_catalog.json` are generated from the saved semantic model. Previously recorded SQL/DAX reconciliation evidence is on `validation`.

BI uses real transactions through 2025-04-30. The calendar extends beyond the loaded sales history; no generated transactions were added to this report. Margin excludes lines with unknown costs. Payment allocations and sales amounts have different grains and should not be joined directly.

The Paiements trend shows daily values when one month is selected and monthly totals otherwise. Payment methods retain fixed theme colors when filtered.
