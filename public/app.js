/* ============================================================
   CALENDARIO ROMÁNTICO - FRONTEND (conectado a API Node/MySQL)
   ------------------------------------------------------------
   Carga calendario desde GET /api/calendarios/:id
   Marca días abiertos via POST /api/calendarios/:id/dias/:dia/abrir
   ============================================================ */

(() => {
  "use strict";

  // --- Config ---
  const CALENDARIO_ID = Number(
    new URLSearchParams(window.location.search).get("id") || window.CALENDARIO_ID || 1
  );
  const API_BASE = `/api/calendarios/${CALENDARIO_ID}`;

  // --- Estado ---
  let calendario = null;
  let dias = [];

  // --- DOM ---
  const landing = document.getElementById("landing");
  const enterBtn = document.getElementById("enter-btn");
  const calendarView = document.getElementById("calendar-view");
  const grid = document.getElementById("calendar-grid");
  const progressText = document.getElementById("progress-text");
  const progressFill = document.getElementById("progress-fill");
  const progressBar = document.querySelector(".progress-bar");
  const landingTitle = document.querySelector(".landing-title");
  const landingSubtitle = document.querySelector(".landing-subtitle");
  const headerTitle = document.querySelector(".header-title");
  const headerSubtitle = document.querySelector(".header-subtitle");

  const modalOverlay = document.getElementById("modal-overlay");
  const modalClose = document.getElementById("modal-close");
  const modalDay = document.getElementById("modal-day");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const toast = document.getElementById("toast");
  const toastMessage = document.getElementById("toast-message");

  let lastFocusedBeforeModal = null;
  let toastTimer = null;

  // --- Iconos ---
  const icons = {
    lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 1 1 8 0v3"/></svg>`,
    unlock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.7-1.7"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`,
    gift: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M7.5 8a2.5 2.5 0 1 1 0-5C9.5 3 12 6 12 8c0-2 2.5-5 4.5-5a2.5 2.5 0 1 1 0 5"/></svg>`,
    music: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
    heart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5 5 0 0 0-7.1 0L12 6.3l-1.7-1.7a5 5 0 0 0-7.1 7.1l1.7 1.7L12 20.5l7.1-7.1 1.7-1.7a5 5 0 0 0 0-7.1Z"/></svg>`,
    note: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M10 13h4M10 17h4"/></svg>`,
  };
  function iconForExtra(tipo) {
    const map = { vale: "gift", cancion: "music", recuerdo: "heart", nota: "note" };
    return icons[map[tipo] || "note"];
  }
  function labelForExtra(tipo) {
    const map = { vale: "Vale romántico", cancion: "Canción", recuerdo: "Recuerdo", nota: "Nota" };
    return map[tipo] || "Detalle";
  }

  // --- Utils ---
  function formatDateLong(dateStr) {
    // dateStr "YYYY-MM-DD"
    const [y, m, d] = dateStr.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric" }).format(dt);
  }
  function escapeHTML(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function escapeAttr(str) { return escapeHTML(str).replace(/`/g, "&#96;"); }

  function showToast(message) {
    toastMessage.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 3600);
  }

  // --- API ---
  async function fetchCalendario() {
    const res = await fetch(API_BASE, { headers: { Accept: "application/json" } });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || `Error ${res.status} al cargar el calendario`);
    }
    return res.json();
  }

  async function marcarAbierto(diaNum) {
    try {
      const res = await fetch(`${API_BASE}/dias/${diaNum}/abrir`, { method: "POST" });
      if (!res.ok) return null;
      return res.json();
    } catch {
      return null;
    }
  }

  // --- Render ---
  function applyCalendarioMeta() {
    if (!calendario) return;
    document.title = calendario.titulo || "24 Días Contigo";
    // Título landing: "24 Días <span>Contigo</span>" si el formato encaja, si no texto plano
    const t = calendario.titulo || "24 Días Contigo";
    const parts = t.split(/\s+/);
    if (parts.length >= 2) {
      const last = parts.pop();
      landingTitle.innerHTML = `${escapeHTML(parts.join(" "))} <span>${escapeHTML(last)}</span>`;
    } else {
      landingTitle.textContent = t;
    }
    if (calendario.subtitulo) landingSubtitle.textContent = calendario.subtitulo;
    headerTitle.textContent = t;
    if (calendario.subtitulo) headerSubtitle.textContent = calendario.subtitulo;
  }

  function renderGrid() {
    grid.innerHTML = "";
    dias.forEach((day) => {
      const unlocked = !!day.desbloqueado;
      const opened = !!day.abierto;
      const card = document.createElement("button");
      card.type = "button";
      card.className = `day-card ${unlocked ? "available" : "locked"}${opened ? " opened" : ""}`;
      card.dataset.day = String(day.dia);
      card.setAttribute(
        "aria-label",
        unlocked
          ? `Día ${day.dia}${opened ? ", ya abierto" : ", disponible"}. ${day.titulo}`
          : `Día ${day.dia}, bloqueado. Se desbloquea el ${formatDateLong(day.fechaDesbloqueo)}`
      );
      const statusIcon = !unlocked ? icons.lock : opened ? icons.check : icons.unlock;
      card.innerHTML = `
        <span class="day-shimmer" aria-hidden="true"></span>
        <span class="day-status-icon">${statusIcon}</span>
        <span class="day-num">${day.dia}</span>
        <span class="day-label">Día</span>
      `;
      card.addEventListener("click", () => handleDayClick(day));
      grid.appendChild(card);
    });
    updateProgress();
  }

  function updateProgress() {
    const count = dias.filter((d) => d.abierto).length;
    progressText.textContent = `${count} / 24 descubiertos`;
    progressFill.style.width = `${(count / 24) * 100}%`;
    progressBar.setAttribute("aria-valuenow", String(count));
  }

  function refreshCard(dayNumber) {
    const day = dias.find((d) => d.dia === dayNumber);
    const card = grid.querySelector(`.day-card[data-day="${dayNumber}"]`);
    if (!card || !day) return;
    card.classList.toggle("opened", !!day.abierto);
    const iconWrap = card.querySelector(".day-status-icon");
    if (iconWrap) iconWrap.innerHTML = day.abierto ? icons.check : icons.unlock;
    card.setAttribute("aria-label", `Día ${day.dia}, ya abierto. ${day.titulo}`);
  }

  // --- Interacción ---
  function handleDayClick(day) {
    if (!day.desbloqueado) {
      showToast(`Aún no es momento... este detalle se desbloquea el ${formatDateLong(day.fechaDesbloqueo)}.`);
      return;
    }
    openModal(day);
  }

  async function openModal(day) {
    lastFocusedBeforeModal = document.activeElement;
    modalDay.textContent = `Día ${day.dia}`;
    modalTitle.textContent = day.titulo;
    modalBody.innerHTML = buildModalContent(day);
    modalOverlay.classList.add("active");
    modalOverlay.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => modalClose.focus());

    if (!day.abierto) {
      const res = await marcarAbierto(day.dia);
      if (res && res.ok) {
        day.abierto = true;
        day.abiertoEn = res.abiertoEn;
        refreshCard(day.dia);
        updateProgress();
      }
    }
  }

  function closeModal() {
    modalOverlay.classList.remove("active");
    modalOverlay.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === "function") {
      lastFocusedBeforeModal.focus();
    }
  }

  function buildModalContent(day) {
    let html = "";
    if (day.poema) {
      html += `<div class="modal-poem">${escapeHTML(day.poema)}</div>`;
    }
    if (day.foto) {
      const caption = day.fotoCaption ? `<figcaption>${escapeHTML(day.fotoCaption)}</figcaption>` : "";
      html += `
        <figure class="modal-photo">
          <img src="${escapeAttr(day.foto)}" alt="${escapeAttr(day.fotoCaption || `Foto del día ${day.dia}`)}" loading="lazy" onerror="this.style.display='none';">
          ${caption}
        </figure>`;
    }
    if (day.extra && day.extra.contenido) {
      const tipo = day.extra.tipo || "nota";
      html += `
        <div class="modal-extra">
          <p class="extra-type">${iconForExtra(tipo)}<span>${escapeHTML(labelForExtra(tipo))}</span></p>
          <p class="extra-title">${escapeHTML(day.extra.titulo || "")}</p>
          <p class="extra-content">${escapeHTML(day.extra.contenido)}</p>
        </div>`;
    }
    return html;
  }

  // --- Eventos ---
  enterBtn.addEventListener("click", () => {
    landing.classList.add("fade-out");
    const onEnd = (e) => {
      if (e.propertyName !== "opacity") return;
      landing.removeEventListener("transitionend", onEnd);
      landing.classList.add("hidden");
      calendarView.classList.remove("hidden");
      const heading = calendarView.querySelector(".header-title");
      if (heading) { heading.setAttribute("tabindex", "-1"); heading.focus({ preventScroll: true }); }
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    landing.addEventListener("transitionend", onEnd);
    setTimeout(() => {
      if (!landing.classList.contains("hidden")) {
        landing.classList.add("hidden");
        calendarView.classList.remove("hidden");
      }
    }, 700);
  });

  modalClose.addEventListener("click", closeModal);
  modalOverlay.addEventListener("click", (e) => { if (e.target === modalOverlay) closeModal(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalOverlay.classList.contains("active")) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || !modalOverlay.classList.contains("active")) return;
    const modal = modalOverlay.querySelector(".modal");
    const focusable = modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (!focusable.length) return;
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  // --- Init ---
  async function init() {
    enterBtn.disabled = true;
    enterBtn.style.opacity = "0.7";
    try {
      const data = await fetchCalendario();
      calendario = data.calendario;
      dias = data.dias || [];
      applyCalendarioMeta();
      renderGrid();
      enterBtn.disabled = false;
      enterBtn.style.opacity = "";
    } catch (err) {
      console.error(err);
      showToast("No se pudo cargar el calendario. Verifica el servidor y la base de datos.");
      enterBtn.disabled = false;
      enterBtn.style.opacity = "";
    }
  }

  init();
})();
