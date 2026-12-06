"""Create the storefront tables or adopt matching pre-Alembic tables."""
from alembic import op
from sqlalchemy import inspect, text

revision = "0001_storefront"
down_revision = None
branch_labels = None
depends_on = None

TABLES = ("products", "categories", "users", "orders", "addresses", "coupons",
          "sellers", "seller_reviews", "reviews")


def upgrade():
    connection = op.get_bind()
    inspector = inspect(connection)
    for name in TABLES:
        if not inspector.has_table(name):
            continue
        columns = inspector.get_columns(name)
        types = {c["name"]: str(c["type"]).upper() for c in columns}
        seq = next((c for c in columns if c["name"] == "seq"), {})
        unique = inspector.get_unique_constraints(name)
        if (types != {"seq": "BIGINT", "id": "VARCHAR(191)", "doc": "JSON"}
                or any(c["nullable"] for c in columns)
                or not seq.get("autoincrement") or not seq["type"].unsigned
                or inspector.get_pk_constraint(name)["constrained_columns"] != ["seq"]
                or not any(k["column_names"] == ["id"] for k in unique)):
            raise RuntimeError(f"Unexpected existing schema for {name}")
    for name in TABLES:
        connection.execute(text(f"CREATE TABLE IF NOT EXISTS {name} ("
                                "seq BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, "
                                "id VARCHAR(191) NOT NULL UNIQUE, doc JSON NOT NULL) ENGINE=InnoDB"))


def downgrade():
    raise RuntimeError("The baseline adopts existing store data and cannot be dropped automatically.")
