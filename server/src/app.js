"use strict";

const express = require("express");
const path = require("node:path");

const adminRoutes = require("./routes/adminRoutes");
const activityRoutes = require("./routes/activityRoutes");
const memoriaRoutes = require("./routes/memoriaRoutes");
const pageRoutes = require("./routes/pageRoutes");

const PROJECT_ROOT = path.join(__dirname, "..", "..");

const app = express();
app.disable("x-powered-by");

app.use(express.json({ limit: "1mb" }));

// Só css/, js/ e as páginas de pageRoutes são servidos: nada da pasta server/ fica acessível.
app.use("/css", express.static(path.join(PROJECT_ROOT, "css")));
app.use("/js", express.static(path.join(PROJECT_ROOT, "js"), { index: false }));

app.use("/api/admin", adminRoutes);
app.use("/api/activity", activityRoutes);
app.use("/api/memoria", memoriaRoutes);

app.use("/", pageRoutes);

// Nunca vazar stack trace/detalhes internos pro cliente — loga o detalhe no servidor e
// devolve uma mensagem genérica.
app.use((err, req, res, next) => {
  console.error("[erro não tratado]", err);
  res.status(500).json({ error: "Erro interno do servidor." });
});

module.exports = app;
