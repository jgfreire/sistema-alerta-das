// Banco de dados SQLite (módulo nativo do Node — sem dependência externa): memória dos clientes e
// registros de uso.
"use strict";

const path = require("node:path");
const fs = require("node:fs");
const { DatabaseSync } = require("node:sqlite");

// Em produção (ex.: Render), DATA_DIR aponta para um disco persistente montado fora do
// código da aplicação, para que usuários/logs sobrevivam a cada novo deploy. Sem DATA_DIR
// (uso local), cai no diretório server/data de sempre.
const dataDir = process.env.DATA_DIR || path.join(__dirname, "..", "..", "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new DatabaseSync(path.join(dataDir, "app.db"));

db.exec(`
  CREATE TABLE IF NOT EXISTS logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT NOT NULL,
    detail TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Memória do Alerta DAS: por cliente (CNPJ), os dois últimos meses analisados. Quando entra um
  -- mês novo, o mais antigo é descartado.
  CREATE TABLE IF NOT EXISTS das_memoria (
    cnpj TEXT PRIMARY KEY,
    empresa TEXT NOT NULL,
    atual_ano INTEGER NOT NULL,
    atual_mes INTEGER NOT NULL,
    atual_valor REAL NOT NULL,
    anterior_ano INTEGER,
    anterior_mes INTEGER,
    anterior_valor REAL,
    atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// O sistema não tem login: remove as tabelas de usuários e sessões de bancos antigos.
db.exec("DROP TABLE IF EXISTS users; DROP TABLE IF EXISTS sessions;");

// Migração: faturamento de cada mês guardado na memória, separado por fonte (serviços e saídas/vendas);
// vazio = sem relatório. As colunas antigas *_faturamento (só serviços) são copiadas e deixam de ser usadas.
const memCols = db.prepare("PRAGMA table_info(das_memoria)").all().map((c) => c.name);
for (const col of ["atual_faturamento", "anterior_faturamento", "atual_fat_servicos", "atual_fat_saidas", "anterior_fat_servicos", "anterior_fat_saidas"]) {
  if (!memCols.includes(col)) db.exec(`ALTER TABLE das_memoria ADD COLUMN ${col} REAL`);
}
if (!memCols.includes("atual_fat_servicos")) {
  db.exec("UPDATE das_memoria SET atual_fat_servicos = atual_faturamento, anterior_fat_servicos = anterior_faturamento");
}

module.exports = db;
