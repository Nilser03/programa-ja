// PROGRAMA JA — Lógica Dinámica con Roles (Usuario Normal vs Administrador) y Publicación en GitHub

const ADMIN_USER = "admin";
// Hash SHA-256 de la contraseña de administrador por defecto ("AdminJA2026!")
const ADMIN_PASS_SHA256 = "84829588b10caf9122eb0c376f2671638325b61a94126a48e00294a0135fba19";
const STORAGE_DATA_KEY = "programa_ja_data_v1";
const STORAGE_ROLE_KEY = "programa_ja_role_v1";
const STORAGE_GH_KEY = "programa_ja_gh_cfg_v1";

// Respaldo embebido por si se abre con doble clic (file://) sin servidor HTTP
const FALLBACK_DATA = {
  titulo: "PROGRAMA JA",
  subtitulo: "Cronograma Dinámico de Actividades Sábados • Trimestre I (Enero – Marzo)",
  actualizado: "2026-12-27",
  nota: "*Número especial: confirmar participación con anticipación.",
  meses: [
    { id: "enero", nombre: "Enero", abrev: "Ene", dias: [2, 9, 16, 23, 30] },
    { id: "febrero", nombre: "Febrero", abrev: "Feb", dias: [6, 13, 20, 27] },
    { id: "marzo", nombre: "Marzo", abrev: "Mar", dias: [6, 13, 20, 27] }
  ].map((m) => ({
    id: m.id,
    nombre: m.nombre,
    abrev: m.abrev,
    sabados: m.dias.map((d) => ({
      id: `${m.abrev.toLowerCase()}-${d}`,
      dia: d,
      temaTitulo: "",
      items: [
        { id: "canto", nombre: "Espacio de canto", categoria: "alabanza", detalle: "", encargado: "", estado: "pendiente" },
        { id: "bienvenida", nombre: "Bienvenida", categoria: "bienvenida", detalle: "", encargado: "", estado: "pendiente" },
        { id: "oracion_ini", nombre: "Oración inicial", categoria: "oracion", detalle: "", encargado: "", estado: "pendiente" },
        { id: "dinamica", nombre: "Dinámica", categoria: "dinamica", detalle: "", encargado: "", estado: "pendiente" },
        { id: "oracion_int", nombre: "Oración intercesora", categoria: "oracion", detalle: "", encargado: "", estado: "pendiente" },
        { id: "testimonio", nombre: "Testimonio", categoria: "testimonio", detalle: "", encargado: "", estado: "pendiente" },
        { id: "especial", nombre: "Número especial*", categoria: "especial", detalle: "", encargado: "", estado: "pendiente" },
        { id: "tema", nombre: "TEMA", categoria: "tema", detalle: "", encargado: "", estado: "pendiente", destacado: true },
        { id: "ofrendas", nombre: "Recojo de ofrendas", categoria: "ofrendas", detalle: "", encargado: "", estado: "pendiente" },
        { id: "despedida", nombre: "Despedida del sábado", categoria: "despedida", detalle: "", encargado: "", estado: "pendiente" }
      ]
    }))
  }))
};

let state = {
  data: null,
  role: "normal", // "normal" | "admin"
  filterMonth: "all",
  filterSaturday: "all",
  search: "",
  viewMode: "table" // "table" | "cards"
};

// ----------------- UTILIDADES -----------------
async function sha256Hex(text) {
  if (window.crypto && window.crypto.subtle) {
    const buf = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Fallback simple en entornos sin HTTPS/localhost
  return text === "AdminJA2026!" ? ADMIN_PASS_SHA256 : "";
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add("hidden"), 3200);
}

function categoryClass(cat) {
  const map = {
    alabanza: "cat-alabanza",
    bienvenida: "cat-bienvenida",
    oracion: "cat-oracion",
    testimonio: "cat-testimonio",
    dinamica: "cat-dinamica",
    especial: "cat-especial",
    tema: "cat-tema",
    ofrendas: "cat-ofrendas",
    despedida: "cat-despedida"
  };
  return map[cat] || "";
}

function statusClass(st) {
  if (st === "confirmado") return "st-confirmado";
  if (st === "completado") return "st-completado";
  return "st-pendiente";
}

function statusLabel(st) {
  if (st === "confirmado") return "Confirmado";
  if (st === "completado") return "Completado";
  return "Pendiente";
}

// ----------------- CARGA Y PERSISTENCIA -----------------
async function loadData() {
  const savedRole = sessionStorage.getItem(STORAGE_ROLE_KEY);
  if (savedRole === "admin") {
    state.role = "admin";
  }

  let remoteData = null;
  try {
    const res = await fetch(`./data/programa.json?v=${Date.now()}`, { cache: "no-store" });
    if (res.ok) {
      remoteData = await res.json();
      document.getElementById("syncBadge").textContent = "🌐 Datos en vivo";
    }
  } catch (e) {
    document.getElementById("syncBadge").textContent = "💾 Modo local";
  }

  const localDraft = localStorage.getItem(STORAGE_DATA_KEY);
  if (state.role === "admin" && localDraft) {
    try {
      state.data = JSON.parse(localDraft);
      document.getElementById("syncBadge").textContent = "📝 Borrador Admin local";
    } catch {
      state.data = remoteData || structuredClone(FALLBACK_DATA);
    }
  } else {
    state.data = remoteData || (localDraft ? JSON.parse(localDraft) : structuredClone(FALLBACK_DATA));
  }
}

function saveLocalDraft() {
  state.data.actualizado = new Date().toISOString().slice(0, 10);
  localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(state.data));
  document.getElementById("lastUpdatedChip").textContent = `🕒 Actualizado: ${state.data.actualizado}`;
  document.getElementById("syncBadge").textContent = "📝 Borrador sin publicar";
  updateKpis();
}

// ----------------- RENDERIZADO UI -----------------
function renderAll() {
  renderRoleUI();
  renderHeaderAndTabs();
  populateSaturdaySelect();
  updateKpis();
  renderProgram();
}

function renderRoleUI() {
  const badge = document.getElementById("roleStatusBadge");
  const text = document.getElementById("roleStatusText");
  const adminBar = document.getElementById("adminToolbar");
  const btnLogout = document.getElementById("btnLogoutAdmin");

  if (state.role === "admin") {
    badge.querySelector(".role-dot").className = "role-dot admin";
    text.textContent = "🛡️ Administrador • Modo Edición Activo";
    adminBar.classList.remove("hidden");
    btnLogout.classList.remove("hidden");
  } else {
    badge.querySelector(".role-dot").className = "role-dot reader";
    text.textContent = "👤 Usuario Normal • Modo Solo Lectura";
    adminBar.classList.add("hidden");
    btnLogout.classList.add("hidden");
  }
}

function renderHeaderAndTabs() {
  document.getElementById("docTitle").textContent = state.data.titulo || "PROGRAMA JA";
  document.getElementById("docSubtitle").textContent = state.data.subtitulo || "";
  document.getElementById("lastUpdatedChip").textContent = `🕒 Actualizado: ${state.data.actualizado || "—"}`;
  document.getElementById("footerNote").textContent = state.data.nota || "";

  const tabsEl = document.getElementById("monthTabs");
  const totalSats = state.data.meses.reduce((acc, m) => acc + m.sabados.length, 0);
  let html = `<button class="tab-btn ${state.filterMonth === "all" ? "active" : ""}" data-month="all">Todos (${totalSats})</button>`;
  for (const m of state.data.meses) {
    html += `<button class="tab-btn ${state.filterMonth === m.id ? "active" : ""}" data-month="${escapeHtml(m.id)}">${escapeHtml(m.nombre)} (${m.sabados.length})</button>`;
  }
  tabsEl.innerHTML = html;

  tabsEl.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.filterMonth = btn.dataset.month;
      state.filterSaturday = "all";
      renderHeaderAndTabs();
      populateSaturdaySelect();
      renderProgram();
    });
  });
}

function populateSaturdaySelect() {
  const sel = document.getElementById("saturdaySelect");
  const prev = state.filterSaturday;
  let opts = `<option value="all">Todos los sábados</option>`;
  for (const m of state.data.meses) {
    if (state.filterMonth !== "all" && m.id !== state.filterMonth) continue;
    for (const s of m.sabados) {
      opts += `<option value="${escapeHtml(s.id)}">Sábado ${s.dia} ${escapeHtml(m.abrev)}</option>`;
    }
  }
  sel.innerHTML = opts;
  if ([...sel.options].some((o) => o.value === prev)) {
    sel.value = prev;
  } else {
    state.filterSaturday = "all";
  }
}

function updateKpis() {
  let totalSats = 0;
  let totalItems = 0;
  let assigned = 0;
  let confirmados = 0;

  for (const m of state.data.meses) {
    totalSats += m.sabados.length;
    for (const s of m.sabados) {
      for (const it of s.items) {
        totalItems++;
        if ((it.encargado || "").trim() !== "") assigned++;
        if (it.id === "tema" && (it.estado === "confirmado" || it.estado === "completado")) {
          confirmados++;
        }
      }
    }
  }

  const pct = totalItems > 0 ? Math.round((assigned / totalItems) * 100) : 0;
  document.getElementById("kpiMeses").textContent = state.data.meses.length;
  document.getElementById("kpiSabados").textContent = totalSats;
  document.getElementById("kpiAsignados").textContent = assigned;
  document.getElementById("kpiTotalItems").textContent = totalItems;
  document.getElementById("kpiProgressBar").style.width = `${pct}%`;
  document.getElementById("kpiConfirmados").textContent = confirmados;
}

function getFilteredMonths() {
  const q = state.search.trim().toLowerCase();
  const res = [];

  for (const m of state.data.meses) {
    if (state.filterMonth !== "all" && m.id !== state.filterMonth) continue;
    const sabs = [];
    for (const s of m.sabados) {
      if (state.filterSaturday !== "all" && s.id !== state.filterSaturday) continue;
      if (!q) {
        sabs.push(s);
        continue;
      }
      const matchSab =
        String(s.dia).includes(q) ||
        m.nombre.toLowerCase().includes(q) ||
        (s.temaTitulo || "").toLowerCase().includes(q) ||
        s.items.some(
          (it) =>
            it.nombre.toLowerCase().includes(q) ||
            (it.encargado || "").toLowerCase().includes(q) ||
            (it.detalle || "").toLowerCase().includes(q)
        );
      if (matchSab) sabs.push(s);
    }
    if (sabs.length > 0) {
      res.push({ ...m, sabados: sabs });
    }
  }
  return res;
}

function renderProgram() {
  const container = document.getElementById("programContainer");
  const months = getFilteredMonths();

  if (months.length === 0) {
    container.innerHTML = `<div class="table-card" style="padding:32px;text-align:center;color:#64748b;font-weight:700;">No se encontraron resultados para tu búsqueda o filtro.</div>`;
    return;
  }

  if (state.viewMode === "cards") {
    renderCardsView(container, months);
  } else {
    renderTableView(container, months);
  }
}

function renderTableView(container, months) {
  const isAdmin = state.role === "admin";
  let html = "";

  for (const m of months) {
    const totalRows = m.sabados.reduce((acc, s) => acc + s.items.length, 0);
    const daysText = m.sabados.map((s) => s.dia).join(", ");
    html += `
      <div class="month-section">
        <div class="month-heading">
          <h2>${escapeHtml(m.nombre)}</h2>
          <span>${m.sabados.length} sábados (Días ${escapeHtml(daysText)})</span>
        </div>
        <div class="table-card">
          <table class="ja-table">
            <thead>
              <tr>
                <th class="center">Mes</th>
                <th class="center">Sábado</th>
                <th>Programa</th>
                <th>Encargado</th>
                <th class="center">Estado</th>
              </tr>
            </thead>
            <tbody>
    `;

    m.sabados.forEach((s, sIdx) => {
      const satBgClass = sIdx % 2 === 0 ? "sat-even" : "sat-odd";
      s.items.forEach((it, pIdx) => {
        const isFirstMonth = sIdx === 0 && pIdx === 0;
        const isFirstSab = pIdx === 0;
        const isLastSab = pIdx === s.items.length - 1;
        const rowClass = isLastSab ? "sat-end" : "";

        const temaBlock =
          it.id === "tema"
            ? isAdmin
              ? `<input type="text" class="tema-sub-input" data-mid="${escapeHtml(m.id)}" data-sid="${escapeHtml(s.id)}" value="${escapeHtml(s.temaTitulo || "")}" placeholder="Escribe el título del TEMA..." />`
              : s.temaTitulo
              ? `<span class="tema-sub-readonly">“${escapeHtml(s.temaTitulo)}”</span>`
              : ""
            : "";

        const encHtml = isAdmin
          ? `<input type="text" class="enc-input" data-mid="${escapeHtml(m.id)}" data-sid="${escapeHtml(s.id)}" data-idx="${pIdx}" value="${escapeHtml(it.encargado || "")}" placeholder="Asignar encargado..." />`
          : it.encargado
          ? `<span class="enc-readonly">${escapeHtml(it.encargado)}</span>`
          : `<span class="enc-empty">Por asignar</span>`;

        const estadoHtml = isAdmin
          ? `<select class="status-select ${statusClass(it.estado)}" data-mid="${escapeHtml(m.id)}" data-sid="${escapeHtml(s.id)}" data-idx="${pIdx}">
               <option value="pendiente" ${it.estado === "pendiente" ? "selected" : ""}>Pendiente</option>
               <option value="confirmado" ${it.estado === "confirmado" ? "selected" : ""}>Confirmado</option>
               <option value="completado" ${it.estado === "completado" ? "selected" : ""}>Completado</option>
             </select>`
          : `<span class="status-badge ${statusClass(it.estado)}">${statusLabel(it.estado)}</span>`;

        html += `<tr class="${rowClass}">`;

        if (isFirstMonth) {
          html += `
            <td class="cell-mes" rowspan="${totalRows}">
              <div class="mes-sticky">
                <span class="mes-name">${escapeHtml(m.nombre)}</span>
                <span class="mes-count">${m.sabados.length} sábados</span>
              </div>
            </td>
          `;
        }

        if (isFirstSab) {
          html += `
            <td class="cell-sabado ${satBgClass}" rowspan="${s.items.length}">
              <span class="sat-day">${s.dia}</span>
              <span class="sat-abrev">${escapeHtml(m.abrev)}</span>
            </td>
          `;
        }

        html += `
          <td class="cell-prog ${categoryClass(it.categoria)}">
            <div class="prog-row-inner">
              <span>${escapeHtml(it.nombre)}</span>
              ${temaBlock}
            </div>
          </td>
          <td class="cell-encargado ${satBgClass}">${encHtml}</td>
          <td class="cell-estado ${satBgClass}">${estadoHtml}</td>
        </tr>`;
      });
    });

    html += `</tbody></table></div></div>`;
  }

  container.innerHTML = html;
  attachEditListeners(container);
}

function renderCardsView(container, months) {
  const isAdmin = state.role === "admin";
  let html = "";

  for (const m of months) {
    html += `
      <div class="month-section">
        <div class="month-heading">
          <h2>${escapeHtml(m.nombre)}</h2>
          <span>${m.sabados.length} sábados</span>
        </div>
        <div class="cards-grid">
    `;

    for (const s of m.sabados) {
      html += `
        <article class="sat-card">
          <div class="sat-card-header">
            <div class="sat-card-title">Sábado ${s.dia} de ${escapeHtml(m.nombre)}</div>
            <span class="meta-chip" style="font-size:11px;padding:3px 9px;">${s.items.filter((i) => i.encargado).length}/${s.items.length} asignados</span>
          </div>
          <div class="sat-card-list">
      `;

      s.items.forEach((it, pIdx) => {
        const encBlock = isAdmin
          ? `<input type="text" class="enc-input" style="max-width:155px;padding:3px 7px;font-size:12px;" data-mid="${escapeHtml(m.id)}" data-sid="${escapeHtml(s.id)}" data-idx="${pIdx}" value="${escapeHtml(it.encargado || "")}" placeholder="Encargado..." />`
          : `<span style="font-size:12.5px;font-weight:700;color:${it.encargado ? "#0f172a" : "#94a3b8"}">${it.encargado ? escapeHtml(it.encargado) : "Por asignar"}</span>`;

        html += `
          <div class="sat-card-row ${categoryClass(it.categoria)}">
            <div>
              <div style="font-weight:${it.id === "tema" ? "800" : "700"}">${escapeHtml(it.nombre)}</div>
              ${it.id === "tema" && s.temaTitulo ? `<div class="tema-sub-readonly">“${escapeHtml(s.temaTitulo)}”</div>` : ""}
            </div>
            ${encBlock}
          </div>
        `;
      });

      html += `</div></article>`;
    }

    html += `</div></div>`;
  }

  container.innerHTML = html;
  attachEditListeners(container);
}

function attachEditListeners(container) {
  if (state.role !== "admin") return;

  container.querySelectorAll(".enc-input").forEach((inp) => {
    inp.addEventListener("input", (e) => {
      const { mid, sid, idx } = e.target.dataset;
      const sat = findSaturday(mid, sid);
      if (sat) {
        sat.items[Number(idx)].encargado = e.target.value;
        saveLocalDraft();
      }
    });
  });

  container.querySelectorAll(".tema-sub-input").forEach((inp) => {
    inp.addEventListener("input", (e) => {
      const { mid, sid } = e.target.dataset;
      const sat = findSaturday(mid, sid);
      if (sat) {
        sat.temaTitulo = e.target.value;
        saveLocalDraft();
      }
    });
  });

  container.querySelectorAll(".status-select").forEach((sel) => {
    sel.addEventListener("change", (e) => {
      const { mid, sid, idx } = e.target.dataset;
      const sat = findSaturday(mid, sid);
      if (sat) {
        const val = e.target.value;
        sat.items[Number(idx)].estado = val;
        e.target.className = `status-select ${statusClass(val)}`;
        saveLocalDraft();
      }
    });
  });
}

function findSaturday(monthId, satId) {
  const m = state.data.meses.find((x) => x.id === monthId);
  if (!m) return null;
  return m.sabados.find((s) => s.id === satId) || null;
}

// ----------------- AUTENTICACIÓN Y PUBLICACIÓN GITHUB -----------------
function setupModalsAndEvents() {
  // Filtros
  document.getElementById("saturdaySelect").addEventListener("change", (e) => {
    state.filterSaturday = e.target.value;
    renderProgram();
  });

  document.getElementById("searchInput").addEventListener("input", (e) => {
    state.search = e.target.value;
    renderProgram();
  });

  document.getElementById("btnViewTable").addEventListener("click", () => {
    state.viewMode = "table";
    document.getElementById("btnViewTable").classList.add("active");
    document.getElementById("btnViewCards").classList.remove("active");
    renderProgram();
  });

  document.getElementById("btnViewCards").addEventListener("click", () => {
    state.viewMode = "cards";
    document.getElementById("btnViewCards").classList.add("active");
    document.getElementById("btnViewTable").classList.remove("active");
    renderProgram();
  });

  document.getElementById("btnPrint").addEventListener("click", () => window.print());

  // Modal Auth
  const authModal = document.getElementById("authModal");
  const choiceNormal = document.getElementById("choiceNormal");
  const choiceAdmin = document.getElementById("choiceAdmin");
  const normalPane = document.getElementById("normalLoginPane");
  const adminPane = document.getElementById("adminLoginPane");

  const selectRoleTab = (role) => {
    if (role === "admin") {
      choiceAdmin.classList.add("active");
      choiceNormal.classList.remove("active");
      adminPane.classList.remove("hidden");
      normalPane.classList.add("hidden");
    } else {
      choiceNormal.classList.add("active");
      choiceAdmin.classList.remove("active");
      normalPane.classList.remove("hidden");
      adminPane.classList.add("hidden");
    }
  };

  document.getElementById("btnOpenAuth").addEventListener("click", () => {
    document.getElementById("authErrorMsg").classList.add("hidden");
    selectRoleTab(state.role === "admin" ? "admin" : "normal");
    authModal.classList.remove("hidden");
  });

  document.getElementById("btnCloseAuth").addEventListener("click", () => authModal.classList.add("hidden"));
  choiceNormal.addEventListener("click", () => selectRoleTab("normal"));
  choiceAdmin.addEventListener("click", () => selectRoleTab("admin"));

  document.getElementById("btnEnterNormal").addEventListener("click", async () => {
    state.role = "normal";
    sessionStorage.setItem(STORAGE_ROLE_KEY, "normal");
    authModal.classList.add("hidden");
    await loadData();
    renderAll();
    showToast("👤 Modo Usuario Normal (Solo Lectura) activado.");
  });

  document.getElementById("btnLogoutAdmin").addEventListener("click", async () => {
    state.role = "normal";
    sessionStorage.setItem(STORAGE_ROLE_KEY, "normal");
    await loadData();
    renderAll();
    showToast("Has vuelto al modo Usuario Normal (Solo Lectura).");
  });

  adminPane.addEventListener("submit", async (e) => {
    e.preventDefault();
    const user = document.getElementById("adminUser").value.trim();
    const pass = document.getElementById("adminPass").value;
    const errEl = document.getElementById("authErrorMsg");
    const hash = await sha256Hex(pass);

    if (user === ADMIN_USER && hash === ADMIN_PASS_SHA256) {
      state.role = "admin";
      sessionStorage.setItem(STORAGE_ROLE_KEY, "admin");
      authModal.classList.add("hidden");
      document.getElementById("adminPass").value = "";
      await loadData();
      renderAll();
      const hasDraft = !!localStorage.getItem(STORAGE_DATA_KEY);
      showToast(
        hasDraft
          ? "🛡️ Sesión Admin iniciada — borrador local recuperado (recuerda Publicar en GitHub)."
          : "🛡️ Sesión de Administrador iniciada. ¡Ya puedes editar!"
      );
    } else {
      errEl.textContent = "Usuario o contraseña de administrador incorrectos.";
      errEl.classList.remove("hidden");
    }
  });

  // Exportar JSON
  document.getElementById("btnExportJson").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "programa.json";
    a.click();
    showToast("⬇️ Archivo programa.json descargado.");
  });

  // Recargar original
  document.getElementById("btnResetLocal").addEventListener("click", async () => {
    if (!confirm("¿Descartar cambios locales sin publicar y recargar los datos originales del repositorio?")) return;
    localStorage.removeItem(STORAGE_DATA_KEY);
    await loadData();
    renderAll();
    showToast("🔄 Datos recargados desde el archivo original.");
  });

  // Agregar Sábado
  const addSatModal = document.getElementById("addSatModal");
  document.getElementById("btnAddSaturday").addEventListener("click", () => addSatModal.classList.remove("hidden"));
  document.getElementById("btnCloseAddSat").addEventListener("click", () => addSatModal.classList.add("hidden"));
  document.getElementById("btnCancelAddSat").addEventListener("click", () => addSatModal.classList.add("hidden"));

  document.getElementById("addSatForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const monthId = document.getElementById("newSatMonth").value;
    const dia = Number(document.getElementById("newSatDay").value);
    const temaTitulo = document.getElementById("newSatTema").value.trim();

    let mes = state.data.meses.find((m) => m.id === monthId);
    if (!mes && monthId === "abril") {
      mes = { id: "abril", nombre: "Abril", abrev: "Abr", sabados: [] };
      state.data.meses.push(mes);
    }
    if (!mes) return;

    mes.sabados.push({
      id: `${mes.abrev.toLowerCase()}-${dia}-${Date.now().toString().slice(-3)}`,
      dia,
      temaTitulo,
      items: FALLBACK_DATA.meses[0].sabados[0].items.map((it) => ({ ...it }))
    });
    mes.sabados.sort((a, b) => a.dia - b.dia);

    saveLocalDraft();
    addSatModal.classList.add("hidden");
    document.getElementById("addSatForm").reset();
    renderAll();
    showToast(`✅ Sábado ${dia} de ${mes.nombre} agregado.`);
  });

  // Publicar en GitHub
  const ghModal = document.getElementById("githubModal");
  const savedGh = localStorage.getItem(STORAGE_GH_KEY);
  if (savedGh) {
    try {
      const cfg = JSON.parse(savedGh);
      document.getElementById("ghOwner").value = cfg.owner || "Nilser03";
      document.getElementById("ghRepo").value = cfg.repo || "programa-ja";
      document.getElementById("ghBranch").value = cfg.branch || "main";
      document.getElementById("ghToken").value = cfg.token || "";
    } catch {}
  }

  document.getElementById("btnPublishGithub").addEventListener("click", () => {
    document.getElementById("publishStatus").classList.add("hidden");
    ghModal.classList.remove("hidden");
  });
  document.getElementById("btnCloseGithub").addEventListener("click", () => ghModal.classList.add("hidden"));
  document.getElementById("btnCancelGithub").addEventListener("click", () => ghModal.classList.add("hidden"));

  document.getElementById("githubPublishForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const owner = document.getElementById("ghOwner").value.trim();
    const repo = document.getElementById("ghRepo").value.trim();
    const branch = document.getElementById("ghBranch").value.trim();
    const token = document.getElementById("ghToken").value.trim();
    const statusBox = document.getElementById("publishStatus");
    const btn = document.getElementById("btnConfirmPublish");

    localStorage.setItem(STORAGE_GH_KEY, JSON.stringify({ owner, repo, branch, token }));

    btn.disabled = true;
    btn.textContent = "⏳ Publicando...";
    statusBox.classList.add("hidden");

    try {
      const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/data/programa.json`;
      // 1. Obtener SHA actual del archivo
      let sha = undefined;
      const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json"
        }
      });
      if (getRes.ok) {
        const meta = await getRes.json();
        sha = meta.sha;
      }

      // 2. Codificar JSON a Base64 (soporta UTF-8 / tildes)
      state.data.actualizado = new Date().toISOString().slice(0, 10);
      const jsonStr = JSON.stringify(state.data, null, 2);
      const utf8Bytes = new TextEncoder().encode(jsonStr);
      let binStr = "";
      utf8Bytes.forEach((b) => (binStr += String.fromCharCode(b)));
      const contentB64 = btoa(binStr);

      const putRes = await fetch(apiUrl, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message: `Actualizar Programa JA (${state.data.actualizado})`,
          content: contentB64,
          branch,
          ...(sha ? { sha } : {})
        })
      });

      if (!putRes.ok) {
        const errData = await putRes.json().catch(() => ({}));
        throw new Error(errData.message || `Error HTTP ${putRes.status}`);
      }

      localStorage.removeItem(STORAGE_DATA_KEY);
      document.getElementById("syncBadge").textContent = "🌐 Publicado en GitHub";
      statusBox.textContent = "✅ ¡Publicado con éxito! En ~30 segundos todo el mundo verá los nuevos datos en GitHub Pages.";
      statusBox.className = "publish-status ok";
      statusBox.classList.remove("hidden");
      showToast("🚀 ¡Programa JA publicado para todo el mundo!");
    } catch (err) {
      statusBox.textContent = `❌ No se pudo publicar: ${err.message}. Verifica el nombre del repo, rama y permisos del Token.`;
      statusBox.className = "publish-status err";
      statusBox.classList.remove("hidden");
    } finally {
      btn.disabled = false;
      btn.textContent = "🚀 Publicar Cambios Ahora";
    }
  });
}

// ----------------- INICIO -----------------
document.addEventListener("DOMContentLoaded", async () => {
  await loadData();
  setupModalsAndEvents();
  renderAll();
});
