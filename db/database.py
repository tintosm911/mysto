"""天机道长 · 数据库连接管理（SQLite + WAL 模式）"""
import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

DB_DIR = Path(__file__).parent
DB_PATH = DB_DIR / "tianji.db"
SCHEMA_PATH = DB_DIR / "schema.sql"


def get_connection() -> sqlite3.Connection:
    """获取数据库连接（带 WAL 模式 + 外键）"""
    conn = sqlite3.connect(str(DB_PATH), timeout=10, isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    conn.execute("PRAGMA synchronous=NORMAL")
    return conn


@contextmanager
def get_cursor():
    """上下文管理器：自动 commit/rollback + close"""
    conn = get_connection()
    try:
        cur = conn.cursor()
        yield cur
    except Exception:
        conn.execute("ROLLBACK")
        raise
    finally:
        cur.close()
        conn.close()


def _ensure_columns(cur) -> None:
    """幂等加列：老库升级用（schema.sql 的 CREATE TABLE IF NOT EXISTS 不会给已有表补列）"""
    for table, col, ddl in (
        ("orders", "unlock_granted_at",
         "ALTER TABLE orders ADD COLUMN unlock_granted_at TIMESTAMP"),
    ):
        cur.execute(f"PRAGMA table_info({table})")
        cols = {r["name"] for r in cur.fetchall()}
        if col not in cols:
            cur.execute(ddl)
            print(f"🧱 已为 {table} 添加列 {col}")


def init_db():
    """初始化数据库（首次启动时调用）"""
    if not SCHEMA_PATH.exists():
        raise FileNotFoundError(f"Schema not found: {SCHEMA_PATH}")
    with get_cursor() as cur:
        cur.executescript(SCHEMA_PATH.read_text(encoding="utf-8"))
        _ensure_columns(cur)
    # 限制 DB 文件权限（仅 owner 可读写）
    if os.name == "posix":
        os.chmod(DB_PATH, 0o600)


if __name__ == "__main__":
    init_db()
    print(f"✅ DB initialized: {DB_PATH}")
