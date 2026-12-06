"""MySQL storage for the storefront's existing JSON-shaped API records."""
import asyncio
import json
import os
import re
from datetime import date
from types import SimpleNamespace

import pymysql
from pymysql.constants import CLIENT

TABLES = "products categories users orders addresses coupons sellers seller_reviews reviews".split()


def connect():
    kwargs = dict(
        host=os.environ["MYSQL_HOST"],
        port=int(os.environ.get("MYSQL_PORT", "3306")),
        user=os.environ["MYSQL_USER"],
        password=os.environ["MYSQL_PASSWORD"],
        database=os.environ["MYSQL_DATABASE"],
        charset="utf8mb4",
        client_flag=CLIENT.FOUND_ROWS,
    )
    if os.getenv("MYSQL_SSL", "").lower() in ("1", "true", "yes"):
        kwargs["ssl"] = {"ssl": {}}
    return pymysql.connect(**kwargs)


def execute(statement, params=(), read=False):
    with connect() as conn, conn.cursor() as cur:
        cur.execute(statement, params)
        result = cur.fetchall() if read else cur.rowcount
        conn.commit()
        return result


def encode(value):
    def default(obj):
        if isinstance(obj, date):
            return obj.isoformat()
        raise TypeError(type(obj).__name__)
    return json.dumps(value, default=default, ensure_ascii=False)


def path(field):
    if not re.fullmatch(r"[a-zA-Z_][a-zA-Z_0-9]*", field):
        raise ValueError("Unsupported field")
    return "'$." + field + "'"


def predicate(query):
    terms, args = [], []
    for key, value in query.items():
        if key == "$or":
            sub = [predicate(q) for q in value]
            terms.append("(" + " OR ".join(sql for sql, _ in sub) + ")")
            for _, values in sub:
                args.extend(values)
            continue
        field = "JSON_EXTRACT(doc," + path(key) + ")"
        if key == "id" and isinstance(value, str):
            terms.append("id=%s")
            args.append(value)
        elif isinstance(value, dict) and "$regex" in value:
            terms.append("LOCATE(LOWER(%s),LOWER(JSON_UNQUOTE(" + field + ")))>0")
            args.append(value["$regex"])
        else:
            for op, val in (value if isinstance(value, dict) else {"eq": value}).items():
                symbol = {"eq": "=", "$gte": ">=", "$lte": "<=", "$ne": "!="}[op]
                terms.append(f"({field} IS NULL OR {field} != CAST(%s AS JSON))" if op=="$ne" else f"{field} {symbol} CAST(%s AS JSON)")
                args.append(encode(val))
    return " AND ".join(terms) or "1", args


class Query:
    def __init__(self, table, query):
        self.table = table
        self.where, self.args = predicate(query)
        self.offset, self.maximum, self.order = 0, None, "seq"

    def skip(self, offset):
        self.offset = offset
        return self

    def limit(self, maximum):
        self.maximum = maximum
        return self

    def sort(self, key, direction):
        self.order = "JSON_EXTRACT(doc," + path(key) + ")" + (" DESC" if direction < 0 else " ASC") + ",seq"
        return self

    async def to_list(self, length=None):
        limits = [v for v in (self.maximum, length) if v is not None]
        sql = f"SELECT doc FROM {self.table} WHERE {self.where} ORDER BY {self.order} LIMIT %s OFFSET %s"
        rows = await asyncio.to_thread(execute, sql, [*self.args, min(limits, default=2**63-1), self.offset], True)
        return [json.loads(row[0]) for row in rows]


class Collection:
    def __init__(self, name):
        if name not in TABLES:
            raise ValueError("Unknown table")
        self.name = name

    def find(self, query, projection=None):
        return Query(self.name, query)

    async def find_one(self, query, projection=None):
        rows = await self.find(query).to_list(1)
        return rows[0] if rows else None

    async def count_documents(self, query):
        where, args = predicate(query)
        rows = await asyncio.to_thread(execute, f"SELECT COUNT(*) FROM {self.name} WHERE {where}", args, True)
        return rows[0][0]

    async def insert_one(self, record):
        await asyncio.to_thread(execute, f"INSERT INTO {self.name}(id,doc) VALUES(%s,%s)", (record["id"], encode(record)))
        return SimpleNamespace(inserted_id=record["id"])

    async def update(self, query, updates, suffix):
        where, filters = predicate(query)
        expr, args = "doc", []
        for field, value in updates.get("$set", {}).items():
            expr = f"JSON_SET({expr},{path(field)},CAST(%s AS JSON))"
            args.append(encode(value))
        for field, value in updates.get("$push", {}).items():
            key = path(field)
            expr = f"JSON_SET({expr},{key},JSON_ARRAY_APPEND(COALESCE(JSON_EXTRACT(doc,{key}),JSON_ARRAY()),'$',CAST(%s AS JSON)))"
            args.append(encode(value))
        count = await asyncio.to_thread(execute, f"UPDATE {self.name} SET doc={expr} WHERE {where}{suffix}", args + filters)
        return SimpleNamespace(matched_count=count)

    async def update_one(self, query, updates):
        return await self.update(query, updates, " LIMIT 1")

    async def update_many(self, query, updates):
        return await self.update(query, updates, "")

    async def delete_one(self, query):
        where, args = predicate(query)
        count = await asyncio.to_thread(execute, f"DELETE FROM {self.name} WHERE {where} LIMIT 1", args)
        return SimpleNamespace(deleted_count=count)


class Database:
    def __init__(self):
        for name in TABLES:
            setattr(self, name, Collection(name))

    async def ping(self):
        await asyncio.to_thread(execute, "SELECT 1", (), True)


