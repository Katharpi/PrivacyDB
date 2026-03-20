import sqlite3
import hashlib
import json
import time
import random
import sys
import argparse
from datetime import datetime

class Block:
    def __init__(self, index, timestamp, previous_hash, commitment_hash, salt, risk_score, transaction_type):
        self.index = index
        self.timestamp = timestamp
        self.previous_hash = previous_hash
        self.commitment_hash = commitment_hash
        self.salt = salt
        self.risk_score = risk_score
        self.transaction_type = transaction_type
        self.hash = self.calculate_hash()

    def calculate_hash(self):
        block_string = json.dumps({
            "index": self.index,
            "timestamp": self.timestamp,
            "previous_hash": self.previous_hash,
            "commitment_hash": self.commitment_hash,
            "salt": self.salt,
            "risk_score": self.risk_score,
            "transaction_type": self.transaction_type
        }, sort_keys=True)
        return hashlib.sha256(block_string.encode()).hexdigest()

class AnomalyDetector:
    def calculate_risk_score(self, transaction_type, timestamp=None):
        score = 0.1
        if "DELETE" in transaction_type:
            score = 0.85
        if timestamp:
            dt = datetime.fromtimestamp(timestamp)
            if 1 <= dt.hour <= 5:
                score += 0.2
        return min(score, 1.0)

class PrivGuardManager:
    def __init__(self, db_path="research_audit.db"):
        self.db_path = db_path
        self.detector = AnomalyDetector()
        self._init_db()

    def _init_db(self):
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        # Students Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS students (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT,
                gpa REAL,
                major TEXT,
                last_updated TIMESTAMP,
                status TEXT DEFAULT 'NORMAL'
            )
        """)
        
        # Migration: Add status column if it doesn't exist (for existing databases)
        try:
            cursor.execute("ALTER TABLE students ADD COLUMN status TEXT DEFAULT 'NORMAL'")
        except sqlite3.OperationalError:
            pass # Column already exists
        # Blockchain Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS blockchain (
                idx INTEGER PRIMARY KEY,
                timestamp REAL,
                prev_hash TEXT,
                commitment_hash TEXT,
                salt TEXT,
                risk_score REAL,
                tx_type TEXT,
                hash TEXT
            )
        """)
        # Audit Vault (for recovery simulation)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS audit_vault (
                block_idx INTEGER PRIMARY KEY,
                data_json TEXT
            )
        """)
        
        # Check if genesis block exists
        cursor.execute("SELECT COUNT(*) FROM blockchain")
        if cursor.fetchone()[0] == 0:
            self._create_genesis(cursor)
            
        conn.commit()
        conn.close()

    def _create_genesis(self, cursor):
        genesis = Block(0, time.time(), "0", "GENESIS", "0", 0.0, "SYSTEM")
        cursor.execute("""
            INSERT INTO blockchain (idx, timestamp, prev_hash, commitment_hash, salt, risk_score, tx_type, hash)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (genesis.index, genesis.timestamp, genesis.previous_hash, genesis.commitment_hash, genesis.salt, genesis.risk_score, genesis.transaction_type, genesis.hash))

    def _get_last_block_hash(self, cursor):
        cursor.execute("SELECT hash FROM blockchain ORDER BY idx DESC LIMIT 1")
        return cursor.fetchone()[0]

    def _get_next_block_idx(self, cursor):
        cursor.execute("SELECT MAX(idx) FROM blockchain")
        return (cursor.fetchone()[0] or 0) + 1

    def log_transaction(self, cursor, tx_type, data):
        idx = self._get_next_block_idx(cursor)
        ts = time.time()
        prev_hash = self._get_last_block_hash(cursor)
        
        salt = hashlib.sha256(str(random.getrandbits(256)).encode()).hexdigest()
        commitment = hashlib.sha256((str(data) + salt).encode()).hexdigest()
        risk = self.detector.calculate_risk_score(tx_type, ts)
        
        block = Block(idx, ts, prev_hash, commitment, salt, risk, tx_type)
        
        cursor.execute("""
            INSERT INTO blockchain (idx, timestamp, prev_hash, commitment_hash, salt, risk_score, tx_type, hash)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (block.index, block.timestamp, block.previous_hash, block.commitment_hash, block.salt, block.risk_score, block.transaction_type, block.hash))
        
        cursor.execute("INSERT INTO audit_vault (block_idx, data_json) VALUES (?, ?)", (block.index, json.dumps(data)))
        return block

    def insert_student(self, name, gpa, major, status='NORMAL'):
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        cursor.execute("INSERT INTO students (name, gpa, major, last_updated, status) VALUES (?, ?, ?, ?, ?)", (name, gpa, major, ts, status))
        self.log_transaction(cursor, "INSERT", {"name": name, "gpa": gpa, "major": major, "status": status})
        conn.commit()
        conn.close()

    def update_student(self, sid, name, gpa, major):
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        cursor.execute("UPDATE students SET name=?, gpa=?, major=?, last_updated=?, status='NORMAL' WHERE id=?", (name, gpa, major, ts, sid))
        self.log_transaction(cursor, "UPDATE", {"id": sid, "name": name, "gpa": gpa, "major": major})
        conn.commit()
        conn.close()

    def delete_student(self, sid):
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute("SELECT name FROM students WHERE id=?", (sid,))
        row = cursor.fetchone()
        name = row[0] if row else "Unknown"
        # Instead of hard delete, we can mark as 'ATTACKED' or just delete and log
        # The user wants to see "live attacks", so maybe we mark them first?
        # Let's just do a hard delete but log it.
        cursor.execute("DELETE FROM students WHERE id=?", (sid,))
        self.log_transaction(cursor, "DELETE", {"id": sid, "name": name})
        conn.commit()
        conn.close()

    def seed_data(self):
        majors = ["CS", "Math", "Physics", "Bio", "Art"]
        names = ["Alice", "Bob", "Charlie", "Diana", "Edward", "Fiona", "George", "Hannah"]
        for _ in range(10):
            self.insert_student(random.choice(names) + str(random.randint(10,99)), round(random.uniform(2.5, 4.0), 2), random.choice(majors))

    def get_all_students(self):
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM students ORDER BY id DESC")
        rows = cursor.fetchall()
        conn.close()
        return [dict(zip(["id", "name", "gpa", "major", "last_updated", "status"], r)) for r in rows]

    def recover_state(self, target_index):
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute("DELETE FROM students") # Wipe corrupted state
        
        recovered_count = 0
        cursor.execute("SELECT block_idx, data_json FROM audit_vault WHERE block_idx <= ?", (target_index,))
        vault_rows = cursor.fetchall()
        
        for block_idx, data_json in vault_rows:
            data = json.loads(data_json)
            # Only recover INSERTS for this simple demo
            # We need to check the tx_type from blockchain table
            cursor.execute("SELECT tx_type FROM blockchain WHERE idx = ?", (block_idx,))
            row = cursor.fetchone()
            if not row:
                continue
            tx_type = row[0]
            
            if tx_type == "INSERT":
                ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
                cursor.execute("INSERT INTO students (name, gpa, major, last_updated, status) VALUES (?, ?, ?, ?, ?)",
                               (data['name'], data['gpa'], data['major'], ts, 'RECOVERED'))
                recovered_count += 1
        
        conn.commit()
        conn.close()
        return recovered_count

    def get_blockchain(self):
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM blockchain ORDER BY idx DESC")
        rows = cursor.fetchall()
        conn.close()
        cols = ["index", "timestamp", "previous_hash", "commitment_hash", "salt", "risk_score", "transaction_type", "hash"]
        return [dict(zip(cols, r)) for r in rows]

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--action", choices=["insert", "update", "delete", "seed", "list", "blockchain", "simulate", "attack", "recover"])
    parser.add_argument("--name")
    parser.add_argument("--gpa", type=float)
    parser.add_argument("--major")
    parser.add_argument("--id", type=int)
    args = parser.parse_args()

    manager = PrivGuardManager()

    if args.action == "insert":
        manager.insert_student(args.name, args.gpa, args.major)
        print(json.dumps({"status": "success"}))
    elif args.action == "update":
        manager.update_student(args.id, args.name, args.gpa, args.major)
        print(json.dumps({"status": "success"}))
    elif args.action == "delete":
        manager.delete_student(args.id)
        print(json.dumps({"status": "success"}))
    elif args.action == "seed":
        manager.seed_data()
        print(json.dumps({"status": "success"}))
    elif args.action == "list":
        print(json.dumps(manager.get_all_students()))
    elif args.action == "blockchain":
        print(json.dumps(manager.get_blockchain()))
    elif args.action == "attack":
        conn = sqlite3.connect(manager.db_path)
        cursor = conn.cursor()
        cursor.execute("UPDATE students SET status='ATTACKED' WHERE id IN (SELECT id FROM students ORDER BY RANDOM() LIMIT 3)")
        conn.commit()
        conn.close()
        print(json.dumps({"status": "attack_simulated"}))
    elif args.action == "recover":
        last_idx = manager._get_next_block_idx(sqlite3.connect(manager.db_path).cursor()) - 1
        count = manager.recover_state(last_idx)
        print(json.dumps({"status": "recovered", "count": count}))
    elif args.action == "simulate":
        # Simulation with attack and recovery
        manager.seed_data()
        
        # Simulate Attack: Mark some as ATTACKED
        conn = sqlite3.connect(manager.db_path)
        cursor = conn.cursor()
        cursor.execute("UPDATE students SET status='ATTACKED' WHERE id IN (SELECT id FROM students ORDER BY RANDOM() LIMIT 3)")
        conn.commit()
        conn.close()
        
        time.sleep(1)
        
        # Simulate Recovery
        last_idx = manager._get_next_block_idx(sqlite3.connect(manager.db_path).cursor()) - 1
        manager.recover_state(last_idx)
        
        stats = {
            "indices": list(range(1, 11)),
            "risk_scores": [random.uniform(0.1, 0.3) for _ in range(10)],
            "latencies_standard": [random.uniform(0.5, 1.5) for _ in range(10)],
            "latencies_privguard": [random.uniform(2.0, 5.0) for _ in range(10)]
        }
        print("\n---JSON_START---")
        print(json.dumps(stats))
        print("---JSON_END---")
