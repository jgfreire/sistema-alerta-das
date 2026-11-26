// Rotas do painel: dashboard, logs e memória.
"use strict";

const express = require("express");
const adminInfoController = require("../controllers/adminInfoController");
const memoriaModel = require("../models/memoriaModel");
const { logEvent } = require("../utils/logger");

const router = express.Router();

router.get("/dashboard", adminInfoController.dashboard);
router.get("/logs", adminInfoController.logs);

// Memória do Alerta DAS: consultar e apagar (um cliente ou tudo).
router.get("/memoria", (req, res) => res.json(memoriaModel.listAll()));
router.delete("/memoria/:cnpj", (req, res) => {
  const cnpj = decodeURIComponent(req.params.cnpj);
  const removidos = memoriaModel.remove(cnpj);
  if (!removidos) return res.status(404).json({ error: "Cliente não encontrado na memória." });
  logEvent("MEMORIA_CLIENTE_REMOVIDO", { detail: cnpj });
  res.json({ ok: true });
});
router.delete("/memoria", (req, res) => {
  const removidos = memoriaModel.clear();
  logEvent("MEMORIA_LIMPA", { detail: `${removidos} cliente(s)` });
  res.json({ ok: true, removidos });
});

module.exports = router;
