// `name` is the internal page name in HealthRetailers_tresorerie.pbip; titles and questions are the report's own.
export const PAGES = [
  { slug: 'vue-ensemble', name: 'page2', menu: 'Vue d’ensemble', title: 'Vue d’ensemble', question: 'Les priorités de tous les domaines' },
  { slug: 'direction', name: 'page3', menu: 'Direction', title: 'Direction générale', question: 'Comment va l’activité ?' },
  { slug: 'commercial', name: 'page4', menu: 'Commercial', title: 'Ventes', question: 'Qu’est-ce qui vend et rapporte ?' },
  { slug: 'clients', name: 'page5', menu: 'Clients', title: 'Clients identifiés', question: 'Qui sont-ils et que valent-ils ?' },
  { slug: 'clients-detail', name: 'page13', menu: 'Clients', title: 'Détail clients', question: 'Qui fidéliser, qui relancer ?' },
  { slug: 'stock', name: 'page6', menu: 'Stock', title: 'Stock', question: 'Vue globale et détaillée du stock' },
  { slug: 'stock-liste', name: 'page11', menu: 'Stock', title: 'Liste complète', question: 'Tous les produits en rupture ou en stock faible' },
  { slug: 'stock-previsions', name: 'page12', menu: 'Stock', title: 'Prévisions IA', question: 'Risque de rupture et prévision de la demande' },
  { slug: 'achats', name: 'page7', menu: 'Achats', title: 'Achats', question: 'Dépenses et dépendance aux fournisseurs' },
  { slug: 'achats-detail', name: 'page10', menu: 'Achats', title: 'Détail des achats', question: 'Choisissez un fournisseur, puis un produit' },
  { slug: 'tresorerie', name: 'page8', menu: 'Trésorerie', title: 'Trésorerie', question: 'Encaissements et décaissements' },
  { slug: 'tresorerie-detail', name: 'page9', menu: 'Trésorerie', title: 'Vue détaillée', question: 'Répartition des flux et opérations de caisse à contrôler' },
];

export const MENUS = [...new Set(PAGES.map((p) => p.menu))];

// Same mapping as the 'Menu 1'..'Menu 8' measures in the semantic model.
export const ROLES = {
  Admin: MENUS,
  Direction: ['Vue d’ensemble', 'Direction'],
  Commercial: ['Vue d’ensemble', 'Commercial'],
  Client: ['Vue d’ensemble', 'Clients'],
  Stock: ['Vue d’ensemble', 'Stock', 'Achats'],
  Achats: ['Vue d’ensemble', 'Achats'],
  Finance: ['Vue d’ensemble', 'Trésorerie'],
};

export const pagesFor = (role) => PAGES.filter((p) => ROLES[role].includes(p.menu)).map((p) => p.slug);
