// Acesso à tabela `logs`.
"use strict";

const db = require("../db/database");

function insert({ eventType, detail }) {
  db.prepare("INSERT INTO logs (event_type, detail) VALUES (?, ?)").run(eventType, detail || null);
}

function listRecent(limit = 200) {
  return db.prepare("SELECT id, event_type, detail, created_at FROM logs ORDER BY created_at DESC LIMIT ?").all(limit);
}

function countByEventType(eventType) {
  const row = db.prepare("SELECT COUNT(*) AS total FROM logs WHERE event_type = ?").get(eventType);
  return row ? row.total : 0;
}

module.exports = { insert, listRecent, countByEventType };
