// Configuração do servidor. O arquivo server/.env é opcional: só serve para definir a porta.
"use strict";

const path = require("node:path");

try {
  process.loadEnvFile(path.join(__dirname, "..", "..", ".env"));
} catch {
  // sem .env: valem as variáveis do próprio servidor, se houver
}

// A porta vem do ambiente do servidor (PORT no .env ou na hospedagem); o sistema não impõe uma.
// O 3000 é só o padrão do Node quando nada foi definido.
const PORT = parseInt(process.env.PORT || "3000", 10);

module.exports = { PORT };
