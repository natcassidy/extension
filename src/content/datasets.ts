// What the live SQL cards can query: table and column names per dataset, for
// the schema strip under the editor. tests/runners.test.ts checks this list
// against the real seed scripts in content/datasets/.
export const DATASETS = {
  shop: {
    label: 'Shop',
    tables: {
      customers: ['id', 'name', 'email', 'city', 'country', 'signup_date'],
      categories: ['id', 'name'],
      products: ['id', 'name', 'category_id', 'price'],
      orders: ['id', 'customer_id', 'order_date', 'status'],
      order_items: ['order_id', 'product_id', 'quantity', 'unit_price'],
      logins: ['customer_id', 'login_date'],
      signups: ['id', 'email', 'source', 'created_at'],
      employees: ['id', 'name', 'department', 'salary', 'manager_id'],
    },
  },
  history: {
    label: 'Religious history',
    tables: {
      places: ['id', 'name', 'modern_name', 'country'],
      councils: ['id', 'name', 'start_year', 'end_year', 'place_id', 'recognized_by'],
      texts: ['id', 'title', 'kind', 'year', 'council_id'],
      translations: ['id', 'name', 'language', 'year', 'approx', 'translator'],
      sources: ['table_name', 'title', 'url'],
    },
  },
} as const satisfies Record<string, { label: string; tables: Record<string, readonly string[]> }>;

export type DatasetId = keyof typeof DATASETS;
