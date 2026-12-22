/**
 * SQLite database connection + schema.
 * Uses better-sqlite3 (synchronous, simple, fast).
 */
const path = require("path");
const fs = require("fs");
const Database = require("better-sqlite3");

const DATA_DIR = path.join(__dirname, "data");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, "tracker.db");
const db = new Database(DB_PATH);

// Pragmas for reliability + concurrency
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

/** Create tables if they do not exist. */
function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS teams (
      id   INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS employees (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      team_id    INTEGER NOT NULL,
      name       TEXT NOT NULL,
      emp_code   TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
      UNIQUE (team_id, name)
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT NOT NULL,
      tool_name  TEXT,
      is_current INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS installations (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id  INTEGER NOT NULL,
      campaign_id  INTEGER NOT NULL,
      completed_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
      FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
      UNIQUE (employee_id, campaign_id)
    );

    CREATE INDEX IF NOT EXISTS idx_emp_team ON employees(team_id);
    CREATE INDEX IF NOT EXISTS idx_inst_campaign ON installations(campaign_id);
  `);

  // Seed the two teams
  const insertTeam = db.prepare(
    "INSERT OR IGNORE INTO teams (name) VALUES (?)"
  );
  insertTeam.run("Chennai");
  insertTeam.run("Mumbai");

  // Ensure there is always one current campaign
  const current = db
    .prepare("SELECT id FROM campaigns WHERE is_current = 1")
    .get();
  if (!current) {
    db.prepare(
      "INSERT INTO campaigns (name, tool_name, is_current) VALUES (?, ?, 1)"
    ).run("Initial Campaign", "IT Tool");
  }
}

/** Return the current active campaign row. */
function getCurrentCampaign() {
  return db.prepare("SELECT * FROM campaigns WHERE is_current = 1").get();
}

module.exports = { db, initSchema, getCurrentCampaign, DB_PATH };
