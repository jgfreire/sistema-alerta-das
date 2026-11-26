// Dashboard e Logs do painel.
"use strict";

const logModel = require("../models/logModel");

function dashboard(req, res) {
  const logs = logModel.listRecent(10);
  res.json({
    ultimasAtividades: logs.length ? logs.map((l) => ({ tipo: l.event_type, quando: l.created_at })) : null,
    analisesRealizadas: logModel.countByEventType("ANALISE_EXECUTADA"),
    relatoriosProcessados: logModel.countByEventType("RELATORIO_GERADO")
  });
}

function logs(req, res) {
  res.json(logModel.listRecent(200));
}

module.exports = { dashboard, logs };
