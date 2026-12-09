import os
from datetime import date, datetime
from decimal import Decimal
import mysql.connector
from mysql.connector import pooling
from dotenv import load_dotenv

load_dotenv()

_pool = None


def get_pool():
    """Initialize and return a singleton MySQL connection pool."""
    global _pool
    if _pool is None:
        _pool = pooling.MySQLConnectionPool(
            pool_name="rentease_pool",
            pool_size=10,
            pool_reset_session=True,
            host=os.getenv("DB_HOST", "127.0.0.1"),
            port=int(os.getenv("DB_PORT", "3306")),
            user=os.getenv("DB_USER", "root"),
            password=os.getenv("DB_PASSWORD", ""),
            database=os.getenv("DB_NAME", "rental_management"),
            charset="utf8mb4",
            autocommit=False,
        )
    return _pool


def get_db_connection():
    """Acquire a pooled MySQL connection."""
    return get_pool().get_connection()


def serialize_value(val):
    """Convert MySQL Decimal, date, and datetime values into JSON-safe types."""
    if isinstance(val, Decimal):
        return float(val)
    if isinstance(val, datetime):
        return val.strftime("%Y-%m-%d %H:%M:%S")
    if isinstance(val, date):
        return val.strftime("%Y-%m-%d")
    return val


def serialize_row(row):
    """Serialize a dictionary cursor row."""
    if row is None:
        return None
    return {k: serialize_value(v) for k, v in row.items()}


def serialize_rows(rows):
    """Serialize a list of dictionary cursor rows."""
    return [serialize_row(r) for r in rows]
