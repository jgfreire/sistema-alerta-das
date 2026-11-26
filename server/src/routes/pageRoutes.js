// Serve as páginas HTML da aplicação.
"use strict";

const express = require("express");
const path = require("node:path");

const PROJECT_ROOT = path.join(__dirname, "..", "..", "..");

const router = express.Router();

function pagina(arquivo) {
  return (req, res) => {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.sendFile(path.join(PROJECT_ROOT, arquivo));
  };
}

router.get(["/", "/index.html"], pagina("index.html"));
router.get(["/admin", "/admin.html"], pagina("admin.html"));

module.exports = router;
