import sqlite3
import json
from datetime import datetime
import os

class JournalManager:
    def __init__(self, db_path: str = "user_data/journal.sqlite"):
        self.db_path = db_path
        self._init_db()

    def _init_db(self):
        """Initializes the journal database and creates the entries table if it doesn't exist."""
        os.makedirs(os.path.dirname(self.db_path), exist_ok=True)
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS journal_entries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                symbol TEXT NOT NULL,
                order_id TEXT,
                side TEXT,
                amount REAL,
                price REAL,
                setup_tag TEXT,
                conviction TEXT,
                r_multiple REAL,
                meta TEXT
            )
        ''')
        conn.commit()
        conn.close()

    def add_entry(self, symbol: str, order_id: str, side: str, amount: float, price: float, setup_tag: str, conviction: str, r_multiple: float, meta: dict = None):
        """Adds a new entry to the journal."""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('''
            INSERT INTO journal_entries (symbol, order_id, side, amount, price, setup_tag, conviction, r_multiple, meta)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (symbol, order_id, side, amount, price, setup_tag, conviction, r_multiple, json.dumps(meta) if meta else None))
        conn.commit()
        conn.close()

    def get_entries(self, limit: int = 100):
        """Fetches recent journal entries."""
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM journal_entries ORDER BY timestamp DESC LIMIT ?', (limit,))
        rows = cursor.fetchall()
        entries = [dict(row) for row in rows]
        conn.close()
        return entries
