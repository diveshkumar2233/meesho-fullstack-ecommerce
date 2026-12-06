"""Add generated catalog index columns and the checkout replay ledger."""
from alembic import op

revision = "0002_catalog_checkout"
down_revision = "0001_storefront"
branch_labels = depends_on = None

def upgrade():
    op.execute("""ALTER TABLE products
      ADD category_key VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc,'$.category'))) STORED,
      ADD price_value DECIMAL(12,2) GENERATED ALWAYS AS (JSON_EXTRACT(doc,'$.price')) STORED,
      ADD INDEX ix_catalog_category_price(category_key,price_value),
      ADD INDEX ix_catalog_price(price_value)""")
    op.execute("""CREATE TABLE checkout_requests (
      request_key CHAR(64) PRIMARY KEY, fingerprint CHAR(64) NOT NULL, order_id VARCHAR(191),
      FOREIGN KEY(order_id) REFERENCES orders(id)) ENGINE=InnoDB""")

def downgrade():
    op.drop_table("checkout_requests")
    op.execute("ALTER TABLE products DROP INDEX ix_catalog_category_price, DROP INDEX ix_catalog_price, DROP COLUMN category_key, DROP COLUMN price_value")
