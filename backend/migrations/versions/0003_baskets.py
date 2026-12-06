"""Persist buyer-selected product variants and wishlist entries."""
from alembic import op

revision = "0003_baskets"
down_revision = "0002_catalog_checkout"
branch_labels = depends_on = None

def upgrade():
    op.execute("""CREATE TABLE basket_items (
      owner_key CHAR(64) NOT NULL, kind VARCHAR(8) NOT NULL, product_id VARCHAR(191) NOT NULL,
      size VARCHAR(64) NOT NULL, color VARCHAR(64) NOT NULL, quantity INT NOT NULL,
      PRIMARY KEY(owner_key,kind,product_id,size,color),
      FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE,
      CONSTRAINT ck_basket_quantity CHECK(quantity BETWEEN 1 AND 100)) ENGINE=InnoDB""")

def downgrade():
    op.drop_table("basket_items")
