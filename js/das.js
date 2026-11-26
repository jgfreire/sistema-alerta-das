// Lógica do Alerta DAS: lê o texto do "Documento de Arrecadação do Simples Nacional" e
// classifica a variação entre dois documentos. Sem dependência de navegador — roda também no Node (testes).
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else { root.CF = root.CF || {}; root.CF.das = factory(); }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const MESES = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const MONEY = String.raw`(\d{1,3}(?:\.\d{3})*,\d{2})`;

  function semAcento(s) {
    return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "");
  }

  function parseMoney(txt) {
    return Math.round(parseFloat(String(txt).replace(/\./g, "").replace(",", ".")) * 100) / 100;
  }

  // Extrai { cnpj, empresa, ano, mes, valor } do texto do DAS. Lança Error com mensagem clara se não achar.
  function parseDasText(raw) {
    const text = semAcento(String(raw || "")).replace(/\s+/g, " ");
    if (!/Arrecadacao do Simples Nacional/i.test(text)) {
      throw new Error("O arquivo não parece ser um Documento de Arrecadação do Simples Nacional (DAS).");
    }

    const cnpjM = text.match(/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/);
    if (!cnpjM) throw new Error("CNPJ não encontrado no documento.");
    const cnpj = cnpjM[0];

    // Nome da empresa: texto entre o CNPJ e o cabeçalho "Período de Apuração". Não depende do
    // rótulo "Razão Social", que o leitor de PDF do navegador entrega em ordem diferente.
    const nomeM = text.match(new RegExp(cnpj.replace(/[.\/-]/g, "\\$&") + String.raw`\s+(.+?)\s+Periodo de Apuracao`, "i"));
    const empresa = nomeM ? nomeM[1].trim() : "";
    if (!empresa) throw new Error("Nome da empresa não encontrado no documento.");

    // Competência: primeiro "mês/ano" (ex.: agosto/2026) depois do cabeçalho "Período de Apuração".
    const perM = text.match(new RegExp(String.raw`Periodo de Apuracao.*?\b(` + MESES.join("|") + String.raw`)\s*/\s*(\d{4})`, "i"));
    if (!perM) throw new Error("Período de apuração (competência) não encontrado no documento.");
    const mes = MESES.indexOf(perM[1].toLowerCase()) + 1;
    const ano = parseInt(perM[2], 10);

    // O campo "Totais" da composição sai fora de ordem em alguns PDFs; só serve de reserva.
    const totM =
      text.match(new RegExp(String.raw`Valor Total do Documento\s+` + MONEY, "i")) ||
      text.match(new RegExp(String.raw`Totais\s+` + MONEY, "i"));
    if (!totM) throw new Error("Valor total do documento não encontrado.");
    const valor = parseMoney(totM[1]);

    return { cnpj, empresa, ano, mes, valor };
  }

  // Relatórios da Domínio que compõem o faturamento do mês:
  //  - "ACOMPANHAMENTO DE SERVIÇOS" (fonte "servicos");
  //  - "ACOMPANHAMENTO DE SAÍDAS" (fonte "saidas", o relatório de vendas).
  // O valor lido é o "Valor Contábil" da linha "Total Geral". Nas saídas, as linhas de devolução
  // (acumulador com "DEV" no nome) NÃO entram no faturamento e são descontadas do Total Geral.
  // O leitor de PDF entrega cada linha na ordem: Base de Cálculo, Valor, Isentas, Outras, Tipo e
  // Valor Contábil (ex.: "0,00 0,00 23.000,00 0,00 ISS 23.000,00"). O Tipo não existe quando não há
  // imposto (ex.: locação: "0,00 0,00 0,00 0,00 900,00") e pode ter duas partes ("ISS Ret", "INSS-RET").
  // Só a PRIMEIRA linha de cada acumulador (e do Total Geral) traz o Valor Contábil; as demais são
  // impostos adicionais. Cada relatório só é aceito se a soma dos acumuladores bater com o Total Geral;
  // qualquer dúvida vira erro (Pendências) e nunca um valor chutado.
  const NUM = String.raw`\d{1,3}(?:\.\d{3})*,\d{2}`;
  const LINHA_VALOR = new RegExp(String.raw`(?:\b` + NUM + String.raw`\s+){4}(?:[A-Z][A-Za-z./-]*\s+(?:(?:Ret|RET|ST)\s+)?)?(` + NUM + ")");
  function valorContabil(trecho) {
    const m = trecho.match(LINHA_VALOR);
    return m ? parseMoney(m[1]) : null;
  }

  function parseRelatorioDominio(raw) {
    const text = semAcento(String(raw || "")).replace(/\s+/g, " ");
    let fonte;
    if (/ACOMPANHAMENTO DE SERVICOS/i.test(text)) fonte = "servicos";
    else if (/ACOMPANHAMENTO DE SAIDAS/i.test(text)) fonte = "saidas";
    else throw new Error("O arquivo não parece ser um relatório de faturamento (Acompanhamento de Serviços ou de Saídas).");
    const nomeRel = fonte === "servicos" ? "serviços" : "saídas (vendas)";

    const cnpjM = text.match(/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/);
    if (!cnpjM) throw new Error("CNPJ não encontrado no relatório de " + nomeRel + ".");

    // O período aparece como "01/08/2026 até 31/08/2026"; a ordem dos rótulos varia entre relatórios.
    const perM = text.match(/(\d{2})\/(\d{2})\/(\d{4})\s+ate\s+(\d{2})\/(\d{2})\/(\d{4})/i);
    if (!perM) throw new Error("Período não encontrado no relatório de " + nomeRel + ".");
    if (perM[2] !== perM[5] || perM[3] !== perM[6]) {
      throw new Error("O relatório de " + nomeRel + " cobre mais de um mês (" + perM[1] + "/" + perM[2] + "/" + perM[3] + " até " + perM[4] + "/" + perM[5] + "/" + perM[6] + "). Gere um relatório por mês.");
    }

    const i = text.toLowerCase().lastIndexOf("total geral");
    if (i < 0) throw new Error("Linha \"Total Geral\" não encontrada no relatório de " + nomeRel + ".");
    const total = valorContabil(text.slice(i));
    if (total == null) {
      throw new Error("Não foi possível identificar com segurança o valor do \"Total Geral\" no relatório de " + nomeRel + ".");
    }

    // Acumuladores: cada um tem um único valor contábil; a soma deve bater com o Total Geral.
    const partes = text.slice(0, i).split(/Acumulador:\s*/i).slice(1);
    if (!partes.length) throw new Error("Nenhum acumulador encontrado no relatório de " + nomeRel + ".");
    let soma = 0, devolucoes = 0, remessas = 0;
    const avisos = [];
    for (const p of partes) {
      const vc = valorContabil(p);
      if (vc == null) throw new Error("Não foi possível ler um dos acumuladores do relatório de " + nomeRel + ".");
      soma += vc;
      if (fonte !== "saidas") continue;
      const nm = p.match(/^(\d+)\s*-\s*(.+?)(?=\s\d{4}\b|\s\d{1,3}(?:\.\d{3})*,\d{2}|\s\d\s|$)/);
      const nome = nm ? nm[2].trim() : p.slice(0, 60);
      // Fora do faturamento: devoluções e remessas/retornos. Os demais acumuladores contam (regra do
      // escritório: inclui industrialização, bem recebido para conserto e "outras saídas").
      if (/\bDEV/i.test(nome)) devolucoes += vc;
      else if (/\b(REMESSA|RETORN)/i.test(nome) && !/^VENDA/i.test(nome)) remessas += vc;
      else if (!/VENDA/i.test(nome)) avisos.push("acumulador " + (nm ? nm[1] : "?") + " (" + nome + ") não é venda e foi incluído no faturamento");
    }
    if (Math.abs(soma - total) > 0.005) {
      throw new Error("A soma dos acumuladores (" + fmtBRL(soma) + ") não bate com o Total Geral (" + fmtBRL(total) + ") no relatório de " + nomeRel + ".");
    }
    devolucoes = Math.round(devolucoes * 100) / 100;
    remessas = Math.round(remessas * 100) / 100;
    const valor = Math.round((total - devolucoes - remessas) * 100) / 100;
    if (valor < 0) throw new Error("O faturamento de " + nomeRel + " ficou negativo depois de descontar devoluções e remessas.");

    return { cnpj: cnpjM[0], fonte, ano: parseInt(perM[3], 10), mes: parseInt(perM[2], 10), valor, bruto: total, devolucoes, remessas, avisos };
  }

  // Descobre se o PDF é um DAS ou um relatório de faturamento. `tipo` diz qual.
  function parseDocumento(raw) {
    const text = semAcento(String(raw || ""));
    if (/ACOMPANHAMENTO DE (SERVICOS|SAIDAS)/i.test(text) && !/Arrecadacao do Simples Nacional/i.test(text)) {
      return Object.assign({ tipo: "faturamento" }, parseRelatorioDominio(raw));
    }
    return Object.assign({ tipo: "das" }, parseDasText(raw));
  }

  // Níveis: até 20% normalidade, 21–50% atenção, acima de 50% crítico (aumento ou queda).
  function classify(valorAnterior, valorAtual) {
    let pct;
    if (valorAnterior === 0) pct = valorAtual === 0 ? 0 : Infinity;
    else pct = (Math.abs(valorAtual - valorAnterior) / valorAnterior) * 100;
    const pctArred = Math.round(pct * 100) / 100;
    let nivel, cor;
    if (pct <= 20) { nivel = "Normalidade"; cor = "verde"; }
    else if (pct <= 50) { nivel = "Atenção"; cor = "amarelo"; }
    else { nivel = "Crítico"; cor = "vermelho"; }
    return { nivel, cor, pct: pctArred, texto: nivel + " (" + cor + ")" };
  }

  function fmtComp(d) { return String(d.mes).padStart(2, "0") + "/" + d.ano; }

  // { valor: diferença em R$, pct: variação % sobre o mês anterior (null se o anterior for zero e o atual não) }
  function variacao(anterior, atual) {
    const valor = Math.round((atual - anterior) * 100) / 100;
    const pct = anterior === 0 ? (atual === 0 ? 0 : null) : Math.round(((atual - anterior) / anterior) * 10000) / 100;
    return { valor, pct };
  }

  // Recebe dois resultados de parseDasText, valida e ordena por competência.
  function compare(a, b) {
    if (a.cnpj !== b.cnpj) {
      throw new Error("Os dois documentos são de empresas diferentes (" + a.cnpj + " e " + b.cnpj + ").");
    }
    const ka = a.ano * 12 + a.mes, kb = b.ano * 12 + b.mes;
    if (ka === kb) throw new Error("Os dois documentos têm a mesma competência (" + fmtComp(a) + ").");
    const [ant, atu] = ka < kb ? [a, b] : [b, a];
    return {
      empresa: atu.empresa, cnpj: atu.cnpj, anterior: ant, atual: atu,
      diferenca: Math.round((atu.valor - ant.valor) * 100) / 100,
      alerta: classify(ant.valor, atu.valor),
      // Variações com sinal (queda = negativo): do imposto (DAS) e do faturamento. O faturamento só tem
      // variação quando os dois meses têm faturamento; senão fica em branco (null), nunca zero.
      varImposto: variacao(ant.valor, atu.valor),
      varFat: ant.faturamento != null && atu.faturamento != null ? variacao(ant.faturamento, atu.faturamento) : null
    };
  }

  const ORDEM_NIVEL = { "Crítico": 0, "Atenção": 1, "Normalidade": 2 };

  const chave = (d) => d.ano * 12 + d.mes;
  // Faturamento do mês = soma das fontes existentes (serviços e vendas); em branco (null) se não houver nenhuma.
  const somaFat = (d) => (d.fatServicos == null && d.fatSaidas == null ? null : Math.round(((d.fatServicos || 0) + (d.fatSaidas || 0)) * 100) / 100);
  const fmtBRL = (n) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  // Lote com memória. `items` = [{ arquivo, dados }] (dados = parseDasText) ou [{ arquivo, erro }].
  // `memoria` = [{ cnpj, empresa, atual:{ano,mes,valor}, anterior:{...}|null }] (o que já ficou guardado).
  // Para cada cliente enviado: junta os meses dos PDFs com os da memória, compara os dois mais recentes
  // e devolve em `memoriaNova` o par que deve ficar guardado (o mês mais antigo é descartado).
  function analyzeBatch(items, memoria) {
    const pendencias = [];
    const porCnpj = new Map();      // DAS enviados, por CNPJ
    const fatPorCnpj = new Map();   // relatórios de faturamento enviados, por CNPJ
    const mem = new Map((memoria || []).map((m) => [m.cnpj, m]));

    for (const it of items) {
      if (it.erro) { pendencias.push({ arquivo: it.arquivo, empresa: "", motivo: it.erro }); continue; }
      const alvo = it.dados.tipo === "faturamento" ? fatPorCnpj : porCnpj;
      if (!alvo.has(it.dados.cnpj)) alvo.set(it.dados.cnpj, []);
      alvo.get(it.dados.cnpj).push(it);
    }

    const resultados = [];
    const memoriaNova = [];
    let usaramMemoria = 0;

    for (const cnpj of new Set([...porCnpj.keys(), ...fatPorCnpj.keys()])) {
      const docs = porCnpj.get(cnpj) || [];
      const fats = fatPorCnpj.get(cnpj) || [];
      const m = mem.get(cnpj);
      const arquivos = [...docs, ...fats].map((d) => d.arquivo).join(" | ");
      const empresa = docs.length ? docs[docs.length - 1].dados.empresa : (m ? m.empresa : "");
      const pool = new Map(); // competência -> { dados, daMemoria, enviado }
      if (m) {
        for (const x of [m.atual, m.anterior]) {
          if (x) pool.set(x.ano * 12 + x.mes, { dados: { cnpj, empresa, ano: x.ano, mes: x.mes, valor: x.valor, fatServicos: x.fatServicos == null ? null : x.fatServicos, fatSaidas: x.fatSaidas == null ? null : x.fatSaidas, faturamento: null }, daMemoria: true, enviado: false });
        }
      }

      let conflito = null;
      for (const d of docs) {
        const k = chave(d.dados);
        const ja = pool.get(k);
        if (!ja) pool.set(k, { dados: Object.assign({}, d.dados, { fatServicos: null, fatSaidas: null, faturamento: null }), daMemoria: false, enviado: true });
        else if (ja.dados.valor === d.dados.valor) ja.enviado = true;
        else if (ja.daMemoria) conflito = "O DAS de " + fmtComp(d.dados) + " veio com valor " + fmtBRL(d.dados.valor) + ", mas a memória tem " + fmtBRL(ja.dados.valor) + " para essa competência (retificação?). Nada foi alterado: se o novo valor estiver certo, apague o cliente da memória no painel administrativo e envie de novo.";
        else conflito = "A competência " + fmtComp(d.dados) + " aparece em mais de um DAS com valores diferentes.";
      }
      if (conflito) { pendencias.push({ arquivo: arquivos, empresa, motivo: conflito }); continue; }

      // Faturamento: cada relatório entra na competência do mesmo mês do DAS (enviado agora ou já guardado).
      // Por mês há duas fontes: serviços e saídas (vendas, já sem devoluções); o faturamento é a soma do que existir.
      // Nunca se inventa valor: sem relatório, o campo fica em branco.
      const obsFat = []; // { k: competência, texto }
      let fatAplicado = 0;
      const fatPorComp = new Map();
      for (const f of fats) {
        const k = chave(f.dados);
        if (!fatPorComp.has(k)) fatPorComp.set(k, []);
        fatPorComp.get(k).push(f);
      }
      for (const [k, lista] of fatPorComp) {
        const alvo = pool.get(k);
        const comp = fmtComp(lista[0].dados);
        if (!alvo) {
          pendencias.push({ arquivo: lista.map((f) => f.arquivo).join(" | "), empresa, motivo: "Relatório de faturamento de " + comp + " sem o DAS dessa competência (envie o DAS junto, ou ele precisa já estar na memória). O faturamento não foi guardado." });
          continue;
        }
        for (const fonte of ["servicos", "saidas"]) {
          const daFonte = lista.filter((f) => f.dados.fonte === fonte);
          if (!daFonte.length) continue;
          const campo = fonte === "servicos" ? "fatServicos" : "fatSaidas";
          const nomeFonte = fonte === "servicos" ? "serviços" : "vendas";
          const valores = [...new Set(daFonte.map((f) => f.dados.valor))];
          if (valores.length > 1) { obsFat.push({ k, texto: "Faturamento de " + comp + " (" + nomeFonte + "): relatórios com valores diferentes, nada foi alterado." }); continue; }
          if (alvo.dados[campo] != null && alvo.dados[campo] !== valores[0]) {
            obsFat.push({ k, texto: "Faturamento de " + comp + " (" + nomeFonte + ") atualizado: era " + fmtBRL(alvo.dados[campo]) + ", agora " + fmtBRL(valores[0]) + "." });
          }
          alvo.dados[campo] = valores[0];
          fatAplicado++;
          const dev = daFonte[0].dados.devolucoes || 0;
          if (dev > 0) obsFat.push({ k, texto: "Vendas de " + comp + ": devoluções de " + fmtBRL(dev) + " não entraram no faturamento." });
          const rem = daFonte[0].dados.remessas || 0;
          if (rem > 0) obsFat.push({ k, texto: "Vendas de " + comp + ": remessas/retornos de " + fmtBRL(rem) + " não entraram no faturamento." });
          for (const av of daFonte[0].dados.avisos || []) obsFat.push({ k, texto: "Vendas de " + comp + ": " + av + "." });
        }
      }
      for (const x of pool.values()) x.dados.faturamento = somaFat(x.dados);
      if (!pool.size || (!docs.length && !fatAplicado)) continue; // nada novo para este cliente

      const chaves = [...pool.keys()].sort((x, y) => x - y);
      const topo = chaves.slice(-2).map((k) => pool.get(k));
      const mesGuardado = (x) => ({ ano: x.dados.ano, mes: x.dados.mes, valor: x.dados.valor, fatServicos: x.dados.fatServicos == null ? null : x.dados.fatServicos, fatSaidas: x.dados.fatSaidas == null ? null : x.dados.fatSaidas });
      const guardar = (par) => memoriaNova.push({
        cnpj, empresa,
        atual: mesGuardado(par[par.length - 1]),
        anterior: par.length > 1 ? mesGuardado(par[0]) : null
      });

      if (chaves.length < 2) {
        guardar(topo);
        pendencias.push({ arquivo: arquivos, empresa, motivo: "Só existe o DAS de " + fmtComp(topo[0].dados) + ": ele foi guardado na memória. Envie o DAS do mês seguinte para comparar." });
        continue;
      }

      const [ant, atu] = topo;
      const r = compare(ant.dados, atu.dados);
      const obs = obsFat.filter((o) => o.k === chave(ant.dados) || o.k === chave(atu.dados)).map((o) => o.texto);
      // De onde veio o faturamento de cada mês: avisa quando só há um dos dois relatórios (pode faltar o outro).
      for (const x of [ant, atu]) {
        const s = x.dados.fatServicos, v = x.dados.fatSaidas;
        if (s != null && v == null) obs.push("Faturamento de " + fmtComp(x.dados) + " só com serviços (sem relatório de vendas).");
        if (v != null && s == null) obs.push("Faturamento de " + fmtComp(x.dados) + " só com vendas (sem relatório de serviços).");
      }
      if (ant.daMemoria && !ant.enviado) { obs.push("Mês anterior (" + fmtComp(ant.dados) + ") veio da memória."); usaramMemoria++; }
      if (chaveDif(ant.dados, atu.dados) > 1) obs.push("Entre " + fmtComp(ant.dados) + " e " + fmtComp(atu.dados) + " há mês(es) sem DAS comparado.");
      const ignorados = chaves.slice(0, -2).map((k) => pool.get(k)).filter((x) => x.enviado);
      if (ignorados.length) obs.push("DAS de " + ignorados.map((x) => fmtComp(x.dados)).join(", ") + " ignorado(s): mais antigo(s) que os dois meses analisados.");
      r.observacao = obs.join(" ");
      resultados.push(r);
      guardar(topo);
    }

    resultados.sort((a, b) =>
      ORDEM_NIVEL[a.alerta.nivel] - ORDEM_NIVEL[b.alerta.nivel] ||
      b.alerta.pct - a.alerta.pct ||
      a.empresa.localeCompare(b.empresa, "pt-BR"));
    pendencias.sort((a, b) => a.empresa.localeCompare(b.empresa, "pt-BR") || a.arquivo.localeCompare(b.arquivo, "pt-BR"));

    const resumo = { total: resultados.length, "Crítico": 0, "Atenção": 0, "Normalidade": 0, pendencias: pendencias.length, daMemoria: usaramMemoria };
    for (const r of resultados) resumo[r.alerta.nivel]++;
    return { resultados, pendencias, resumo, memoriaNova };
  }

  function chaveDif(a, b) { return chave(b) - chave(a); }

  return { parseDasText, parseRelatorioDominio, parseDocumento, somaFat, classify, compare, fmtComp, analyzeBatch };
});
