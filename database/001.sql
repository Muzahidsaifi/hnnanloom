CREATE TABLE IF NOT EXISTS hl_products(id TEXT PRIMARY KEY,name TEXT NOT NULL,kind TEXT,active INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS hl_skus(sku TEXT PRIMARY KEY, product_id TEXT NOT NULL REFERENCES hl_products(id), available INTEGER NOT NULL CHECK(available>=0), price INTEGER NOT NULL CHECK(price>0));
CREATE INDEX IF NOT EXISTS hl_stock_product ON hl_skus(product_id,available);
CREATE TABLE IF NOT EXISTS hl_orders(id TEXT PRIMARY KEY,owner TEXT NOT NULL,created BIGINT NOT NULL,stage TEXT NOT NULL,payment TEXT NOT NULL,total INTEGER NOT NULL,currency TEXT NOT NULL,provider_session TEXT UNIQUE);
CREATE INDEX IF NOT EXISTS hl_owner_history ON hl_orders(owner,created);
CREATE INDEX IF NOT EXISTS hl_reports ON hl_orders(stage,payment,created);
CREATE TABLE IF NOT EXISTS hl_lines(order_id TEXT NOT NULL REFERENCES hl_orders(id),sku TEXT NOT NULL REFERENCES hl_skus(sku),quantity INTEGER NOT NULL CHECK(quantity>0),unit_price INTEGER NOT NULL,product_title TEXT NOT NULL,PRIMARY KEY(order_id,sku));
CREATE INDEX IF NOT EXISTS hl_sales_sku ON hl_lines(sku);
