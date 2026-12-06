from sqlalchemy import Column, Index, MetaData, String, Table
from sqlalchemy.dialects.mysql import BIGINT, JSON
from mysql_store import TABLES

metadata = MetaData()
for name in TABLES:
    table = Table(name, metadata,
                  Column("seq", BIGINT(unsigned=True), primary_key=True, autoincrement=True),
                  Column("id", String(191), nullable=False),
                  Column("doc", JSON, nullable=False))
    Index("id", table.c.id, unique=True)
from sqlalchemy import Computed, ForeignKey, Numeric, CHAR
products = metadata.tables["products"]
products.append_column(Column("category_key", String(191), Computed("json_unquote(json_extract(doc,'$.category'))", persisted=True)))
products.append_column(Column("price_value", Numeric(12,2), Computed("json_extract(doc,'$.price')", persisted=True)))
Index("ix_catalog_category_price", products.c.category_key, products.c.price_value)
Index("ix_catalog_price", products.c.price_value)
Table("checkout_requests", metadata,
      Column("request_key", CHAR(64), primary_key=True),
      Column("fingerprint", CHAR(64), nullable=False),
      Column("order_id", String(191), ForeignKey("orders.id")))
from sqlalchemy import Integer, CheckConstraint
Table("basket_items",metadata,
      Column("owner_key",CHAR(64),primary_key=True),Column("kind",String(8),primary_key=True),
      Column("product_id",String(191),ForeignKey("products.id",ondelete="CASCADE"),primary_key=True),
      Column("size",String(64),primary_key=True),Column("color",String(64),primary_key=True),
      Column("quantity",Integer,nullable=False),CheckConstraint("quantity BETWEEN 1 AND 100",name="ck_basket_quantity"))
