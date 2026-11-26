(function () {
  "use strict";

  const esc = CF.utils && CF.utils.escapeHtml ? CF.utils.escapeHtml : (s) => s;

  async function api(path, options) {
    const res = await fetch(path, {
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      ...options
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Erro (HTTP ${res.status})`);
    return data;
  }

  // ---------- Navegação entre abas ----------
  function wireTabs() {
    document.querySelectorAll(".admin-nav-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".admin-nav-item").forEach((b) => b.classList.remove("active"));
        document.querySelectorAll(".admin-tab").forEach((t) => t.classList.remove("active"));
        btn.classList.add("active");
        document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
        loadTab(btn.dataset.tab);
      });
    });
  }

  function loadTab(tab) {
    if (tab === "alerta") {
      const f = document.getElementById("alerta-frame");
      if (!f.getAttribute("src")) f.setAttribute("src", "/?embed=1"); // carrega uma vez; mantém o lote em andamento ao trocar de aba
    }
    if (tab === "dashboard") loadDashboard();
    if (tab === "memoria") loadMemoria();
    if (tab === "logs") loadLogs();
  }

  // ---------- Dashboard ----------
  async function loadDashboard() {
    const el = document.getElementById("dashboard-content");
    try {
      const d = await api("/api/admin/dashboard");
      const atividades = d.ultimasAtividades
        ? `<ul>${d.ultimasAtividades.map((a) => `<li>${esc(a.tipo)} — ${esc(a.quando)}</li>`).join("")}</ul>`
        : `<p class="empty-note">Nenhum dado disponível.</p>`;
      el.innerHTML = `
        <dl class="kv-list">
          <dt>Análises realizadas</dt>
          <dd>${d.analisesRealizadas == null ? "Nenhum dado disponível." : d.analisesRealizadas}</dd>
          <dt>Relatórios processados</dt>
          <dd>${d.relatoriosProcessados == null ? "Nenhum dado disponível." : d.relatoriosProcessados}</dd>
          <dt>Últimas atividades</dt>
          <dd>${atividades}</dd>
        </dl>`;
    } catch (err) {
      el.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
    }
  }

  // ---------- Memória do Alerta DAS ----------
  const fmtComp = (m) => (m ? String(m.mes).padStart(2, "0") + "/" + m.ano : "—");
  const fmtBRL = (m) => (m ? m.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "—");

  const fmtFat = (m) => (m && m.faturamento != null ? m.faturamento.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "—");

  async function loadMemoria() {
    const el = document.getElementById("memoria-content");
    try {
      const lista = await api("/api/admin/memoria");
      if (!lista.length) { el.innerHTML = `<p class="empty-note">Nenhum cliente na memória.</p>`; return; }
      el.innerHTML = `
        <p><strong>${lista.length}</strong> cliente(s) guardado(s). <button class="btn" id="memoria-limpar">Limpar toda a memória</button></p>
        <div class="admin-table-wrap"><table class="admin-table">
          <thead><tr><th>Empresa</th><th>CNPJ</th><th>Mês anterior</th><th>Valor</th><th>Faturamento</th><th>Mês atual</th><th>Valor</th><th>Faturamento</th><th>Atualizado</th><th></th></tr></thead>
          <tbody>${lista.map((m) => `<tr>
            <td>${esc(m.empresa)}</td><td>${esc(m.cnpj)}</td>
            <td>${fmtComp(m.anterior)}</td><td>${fmtBRL(m.anterior)}</td><td>${fmtFat(m.anterior)}</td>
            <td>${fmtComp(m.atual)}</td><td>${fmtBRL(m.atual)}</td><td>${fmtFat(m.atual)}</td>
            <td>${esc(m.atualizadoEm || "")}</td>
            <td><button class="btn" data-del-cnpj="${esc(m.cnpj)}">Apagar</button></td>
          </tr>`).join("")}</tbody>
        </table></div>`;
      el.querySelectorAll("[data-del-cnpj]").forEach((b) => b.addEventListener("click", async () => {
        if (!confirm("Apagar este cliente da memória?")) return;
        try { await api("/api/admin/memoria/" + encodeURIComponent(b.dataset.delCnpj), { method: "DELETE" }); } catch (err) { alert(err.message); }
        loadMemoria();
      }));
      document.getElementById("memoria-limpar").addEventListener("click", async () => {
        if (!confirm("Apagar TODA a memória? No próximo mês será preciso enviar os dois meses de cada cliente.")) return;
        try { await api("/api/admin/memoria", { method: "DELETE" }); } catch (err) { alert(err.message); }
        loadMemoria();
      });
    } catch (err) {
      el.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
    }
  }

  // ---------- Logs ----------
  async function loadLogs() {
    const el = document.getElementById("logs-content");
    try {
      const logs = await api("/api/admin/logs");
      el.innerHTML = logs.length
        ? `<div class="admin-table-wrap"><table class="admin-table">
            <thead><tr><th>Evento</th><th>Detalhe</th><th>Quando</th></tr></thead>
            <tbody>${logs
              .map(
                (l) =>
                  `<tr><td>${esc(l.event_type)}</td><td>${esc(l.detail || "—")}</td><td>${esc(l.created_at)}</td></tr>`
              )
              .join("")}</tbody>
          </table></div>`
        : `<p class="empty-note">Nenhum dado disponível.</p>`;
    } catch (err) {
      el.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    wireTabs();
    loadTab("alerta");
  });
})();
