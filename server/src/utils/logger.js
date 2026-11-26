// Ponto único de registro de eventos (análises, planilhas, memória).
"use strict";

const logModel = require("../models/logModel");

function logEvent(eventType, { detail } = {}) {
  try {
    logModel.insert({ eventType, detail: detail == null ? null : String(detail).slice(0, 500) });
  } catch (err) {
    console.error("[logger] Falha ao gravar log:", err.message);
  }
}

module.exports = { logEvent };
