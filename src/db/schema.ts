export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS canonical_products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  canonical_key TEXT NOT NULL UNIQUE,
  ean TEXT,
  brand TEXT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  model_code TEXT,
  specs_json TEXT,
  image_url TEXT,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_canonical_ean ON canonical_products(ean);
CREATE INDEX IF NOT EXISTS idx_canonical_cat_brand ON canonical_products(category, brand);

CREATE TABLE IF NOT EXISTS store_listings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  canonical_id INTEGER REFERENCES canonical_products(id) ON DELETE CASCADE,
  store TEXT NOT NULL,
  external_id TEXT NOT NULL,
  title TEXT NOT NULL,
  brand TEXT NOT NULL,
  category TEXT NOT NULL,
  ean TEXT,
  model_code TEXT,
  price INTEGER NOT NULL,
  original_price INTEGER NOT NULL,
  discount_pct REAL NOT NULL DEFAULT 0,
  installments_text TEXT,
  installments_count INTEGER,
  url TEXT NOT NULL,
  image_url TEXT,
  in_stock INTEGER NOT NULL DEFAULT 1,
  is_best_seller INTEGER NOT NULL DEFAULT 0,
  best_seller_rank INTEGER,
  veracity_status TEXT NOT NULL DEFAULT 'single_store',
  veracity_diff_pct REAL,
  reference_store TEXT,
  reference_price INTEGER,
  reference_url TEXT,
  reference_title TEXT,
  specs_json TEXT,
  last_seen_at TEXT NOT NULL,
  UNIQUE(store, external_id)
);

CREATE INDEX IF NOT EXISTS idx_listings_filter
  ON store_listings(category, brand, discount_pct, price);
CREATE INDEX IF NOT EXISTS idx_listings_canonical
  ON store_listings(canonical_id);
CREATE INDEX IF NOT EXISTS idx_listings_veracity
  ON store_listings(veracity_status, discount_pct);
CREATE INDEX IF NOT EXISTS idx_listings_bestseller
  ON store_listings(is_best_seller, best_seller_rank);

CREATE TABLE IF NOT EXISTS price_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  listing_id INTEGER NOT NULL REFERENCES store_listings(id) ON DELETE CASCADE,
  price INTEGER NOT NULL,
  original_price INTEGER NOT NULL,
  discount_pct REAL NOT NULL,
  recorded_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_history_listing
  ON price_history(listing_id, recorded_at);

CREATE TABLE IF NOT EXISTS sync_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  status TEXT NOT NULL,
  summary_json TEXT
);
`;
