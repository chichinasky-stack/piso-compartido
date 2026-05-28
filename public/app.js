/* ═══════════════════════════════════════════════
   PisoApp — app.js
   Vanilla JS, sin frameworks, mobile-first
═══════════════════════════════════════════════ */

const App = (() => {
  // ── Estado ──────────────────────────────────
  const state = {
    piso: null,      // { id, codigo, nombre }
    userName: null,
    socket: null,
    data: {
      tareas: [], turnos: [], gastos: { gastos: [], balance: {} },
      compra: [], mensajes: [], debates: [], reclamaciones: []
    }
  };

  // ── Utils ────────────────────────────────────
  const $ = (id) => document.getElementById(id);
  const val = (id) => $(id)?.value.trim();
  const clear = (...ids) => ids.forEach(id => { if ($(id)) $(id).value = ''; });
  const fmt = (d) => new Date(d).toLocaleString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  const fmtDate = (d) => new Date(d).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });

  async function api(method, path, body) {
    const opts = { method, headers: { 'Content-Type': 'application/json' } };
    if (body) opts.body = JSON.stringify(body);
    const r = await fetch(`/api/p/${state.piso.id}${path}`, opts);
    if (!r.ok) { const e = await r.json(); throw new Error(e.error || 'Error'); }
    return r.json();
  }

  // ── Setup ────────────────────────────────────
  async function setup() {
    const nombre = val('s-nombre');
    const codigo = val('s-codigo')?.toUpperCase();
    const pisoNombre = val('s-pisonomre') || codigo;

    $('setup-error').style.display = 'none';
    if (!nombre || !codigo) return showErr('Rellena tu nombre y el código del piso');

    try {
      const piso = await (await fetch('/api/pisos/join', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo, nombre: pisoNombre })
      })).json();

      if (piso.error) return showErr(piso.error);
      state.piso = piso;
      state.userName = nombre;
      localStorage.setItem('pc_piso', JSON.stringify(piso));
      localStorage.setItem('pc_user', nombre);
      initApp();
    } catch (e) { showErr('No se pudo conectar al servidor'); }
  }

  function showErr(msg) {
    $('setup-error').textContent = msg;
    $('setup-error').style.display = 'block';
  }

  // ── Init app ─────────────────────────────────
  async function initApp() {
    $('setup').style.display = 'none';
    $('app').classList.add('visible');
    $('topbar-user').textContent = state.userName;
    $('topbar-code').textContent = state.piso.codigo;
    $('topbar-piso').textContent = state.piso.nombre;

    await loadAll();
    connectSocket();
  }

  async function loadAll() {
    const [tareas, turnos, gastos, compra, mensajes, debates, reclam] = await Promise.all([
      api('GET', '/tareas'),
      api('GET', '/turnos'),
      api('GET', '/gastos'),
      api('GET', '/compra'),
      api('GET', '/mensajes'),
      api('GET', '/debates'),
      api('GET', '/reclamaciones'),
    ]);
    state.data.tareas = tareas;
    state.data.turnos = turnos;
    state.data.gastos = gastos;
    state.data.compra = compra;
    state.data.mensajes = mensajes;
    state.data.debates = debates;
    state.data.reclamaciones = reclam;
    renderAll();
  }

  function renderAll() {
    renderTareas(); renderTurnos(); renderGastos();
    renderCompra(); renderMensajes(); renderDebates(); renderReclamaciones();
  }

  // ── Socket.io ─────────────────────────────────
  function connectSocket() {
    state.socket = io();
    state.socket.emit('join-piso', state.piso.codigo);

    state.socket.on('connect', () => setDot(true));
    state.socket.on('disconnect', () => setDot(false));

    state.socket.on('update', ({ section, data }) => {
      state.data[section] = data;
      const renders = { tareas: renderTareas, turnos: renderTurnos, gastos: renderGastos,
        compra: renderCompra, mensajes: renderMensajes, debates: renderDebates, reclamaciones: renderReclamaciones };
      renders[section]?.();
    });
  }

  function setDot(online) {
    const dot = $('conn-dot');
    dot.classList.toggle('offline', !online);
    dot.title = online ? 'Conectado' : 'Sin conexión';
  }

  // ── Navigation ───────────────────────────────
  function goTo(tab, btn) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    $(`sec-${tab}`)?.classList.add('active');
    btn.classList.add('active');
    if (tab === 'mensajes') scrollMensajes();
  }

  function toggleForm(id) {
    const f = $(id);
    f.classList.toggle('open');
  }

  // ═══════════════════════════
  //  TAREAS
  // ═══════════════════════════
  async function addTarea() {
    const titulo = val('t-titulo');
    if (!titulo) return;
    await api('POST', '/tareas', { titulo, prioridad: val('t-prio'), asignado_a: val('t-asignado'), created_by: state.userName });
    clear('t-titulo', 't-asignado');
    $('form-tarea').classList.remove('open');
  }

  async function toggleTarea(id, completada) {
    await api('PUT', `/tareas/${id}`, { completada: completada ? 0 : 1 });
  }

  async function deleteTarea(id) {
    if (!confirm('¿Eliminar tarea?')) return;
    await api('DELETE', `/tareas/${id}`);
  }

  function renderTareas() {
    const list = $('list-tareas');
    const tareas = state.data.tareas;
    if (!tareas.length) { list.innerHTML = '<div class="empty">Sin tareas pendientes 🎉</div>'; return; }

    list.innerHTML = tareas.map(t => `
      <div class="card ${t.completada ? 'completada' : ''}" id="tarea-${t.id}">
        <div class="card-header">
          <div class="check-row">
            <div class="check-box ${t.completada ? 'checked' : ''}" onclick="App.toggleTarea(${t.id}, ${t.completada})"></div>
            <div>
              <div class="card-title">${esc(t.titulo)}</div>
              <div class="card-meta">
                <span class="prio prio-${t.prioridad}">${t.prioridad}</span>
                ${t.asignado_a ? `<span class="tag" style="margin-left:.35rem">👤 ${esc(t.asignado_a)}</span>` : ''}
                ${t.created_by ? `<span style="color:var(--muted);font-size:.72rem;margin-left:.35rem">por ${esc(t.created_by)}</span>` : ''}
              </div>
            </div>
          </div>
          <button class="btn-icon" onclick="App.deleteTarea(${t.id})">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>
          </button>
        </div>
      </div>
    `).join('');
  }

  // ═══════════════════════════
  //  TURNOS
  // ═══════════════════════════
  async function addTurno() {
    const titulo = val('tu-titulo'), persona = val('tu-persona');
    if (!titulo || !persona) return;
    await api('POST', '/turnos', { titulo, persona, semana: val('tu-semana'), created_by: state.userName });
    clear('tu-titulo', 'tu-persona', 'tu-semana');
    $('form-turno').classList.remove('open');
  }

  async function deleteTurno(id) {
    if (!confirm('¿Eliminar turno?')) return;
    await api('DELETE', `/turnos/${id}`);
  }

  function renderTurnos() {
    const list = $('list-turnos');
    const turnos = state.data.turnos;
    if (!turnos.length) { list.innerHTML = '<div class="empty">No hay turnos asignados</div>'; return; }

    list.innerHTML = turnos.map(t => `
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">${esc(t.titulo)}</div>
            <div class="card-meta">
              👤 <strong>${esc(t.persona)}</strong>
              ${t.semana ? ` · 📅 ${esc(t.semana)}` : ''}
            </div>
          </div>
          <button class="btn-icon" onclick="App.deleteTurno(${t.id})">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/></svg>
          </button>
        </div>
      </div>
    `).join('');
  }

  // ═══════════════════════════
  //  GASTOS
  // ═══════════════════════════
  async function addGasto() {
    const descripcion = val('g-desc'), importe = val('g-importe');
    const pagado_por = val('g-pago'), participantesRaw = val('g-participantes');
    if (!descripcion || !importe || !pagado_por || !participantesRaw) return;
    const participantes = participantesRaw.split(',').map(s => s.trim()).filter(Boolean);
    if (!participantes.length) return;
    await api('POST', '/gastos', { descripcion, importe: parseFloat(importe), pagado_por, participantes });
    clear('g-desc', 'g-importe', 'g-pago', 'g-participantes');
    $('form-gasto').classList.remove('open');
  }

  async function deleteGasto(id) {
    if (!confirm('¿Eliminar gasto?')) return;
    await api('DELETE', `/gastos/${id}`);
  }

  function renderGastos() {
    const { gastos, balance } = state.data.gastos;
    const balEl = $('balance-gastos');
    const listEl = $('list-gastos');

    // Balance
    const personas = Object.keys(balance);
    if (personas.length) {
      balEl.innerHTML = personas.map(p => {
        const v = balance[p];
        const cls = v >= 0 ? 'balance-pos' : 'balance-neg';
        const sign = v >= 0 ? '+' : '';
        return `<div class="balance-card"><div class="balance-name">${esc(p)}</div><div class="balance-amount ${cls}">${sign}${v.toFixed(2)}€</div></div>`;
      }).join('');
    } else {
      balEl.innerHTML = '';
    }

    // Lista
    if (!gastos.length) { listEl.innerHTML = '<div class="empty">Sin gastos registrados</div>'; return; }
    listEl.innerHTML = gastos.map(g => {
      const parts = JSON.parse(g.participantes);
      const pp = (g.importe / parts.length).toFixed(2);
      return `
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">${esc(g.descripcion)}</div>
              <div class="card-meta">
                💳 Pagó <strong>${esc(g.pagado_por)}</strong> · <strong>${parseFloat(g.importe).toFixed(2)}€</strong>
                · ${pp}€/persona
              </div>
              <div class="card-meta" style="margin-top:.25rem">Entre: ${parts.map(esc).join(', ')}</div>
              <div class="card-meta">${fmtDate(g.created_at)}</div>
            </div>
            <button class="btn-icon" onclick="App.deleteGasto(${g.id})">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/></svg>
            </button>
          </div>
        </div>`;
    }).join('');
  }

  // ═══════════════════════════
  //  COMPRA
  // ═══════════════════════════
  async function addCompra() {
    const articulo = val('c-art');
    if (!articulo) return;
    await api('POST', '/compra', { articulo, cantidad: val('c-cant') || '1', created_by: state.userName });
    clear('c-art', 'c-cant');
    $('form-compra').classList.remove('open');
  }

  async function toggleCompra(id) {
    await api('PUT', `/compra/${id}/toggle`);
  }

  async function deleteCompra(id) {
    await api('DELETE', `/compra/${id}`);
  }

  async function limpiarCompra() {
    await api('DELETE', '/compra');
  }

  function renderCompra() {
    const list = $('list-compra');
    const items = state.data.compra;
    if (!items.length) { list.innerHTML = '<div class="empty" style="padding:1rem 0">Lista vacía</div>'; return; }

    list.innerHTML = items.map(i => `
      <div class="compra-item ${i.comprado ? 'comprado' : ''}">
        <div class="check-box ${i.comprado ? 'checked' : ''}" onclick="App.toggleCompra(${i.id})"></div>
        <div class="articulo">${esc(i.articulo)}</div>
        <div class="cantidad">${esc(i.cantidad)}</div>
        <button class="btn-icon" onclick="App.deleteCompra(${i.id})">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    `).join('');
  }

  // ═══════════════════════════
  //  MENSAJES
  // ═══════════════════════════
  async function addMensaje() {
    const texto = val('msg-texto');
    if (!texto) return;
    await api('POST', '/mensajes', { autor: state.userName, texto });
    clear('msg-texto');
  }

  async function deleteMensaje(id) {
    await api('DELETE', `/mensajes/${id}`);
  }

  function scrollMensajes() {
    setTimeout(() => {
      const list = $('list-mensajes');
      if (list) list.scrollTop = list.scrollHeight;
    }, 50);
  }

  function renderMensajes() {
    const list = $('list-mensajes');
    const msgs = state.data.mensajes;
    if (!msgs.length) { list.innerHTML = '<div class="empty">Sin mensajes aún</div>'; return; }

    list.innerHTML = msgs.map(m => {
      const mine = m.autor === state.userName;
      return `
        <div class="msg-bubble ${mine ? 'mine' : ''}">
          <div class="msg-author">${esc(m.autor)}</div>
          <div class="msg-text">${esc(m.texto)}</div>
          <div class="msg-time" style="display:flex;justify-content:space-between;align-items:center">
            <span>${fmt(m.created_at)}</span>
            ${mine ? `<button class="btn-icon" style="font-size:.75rem;color:var(--muted)" onclick="App.deleteMensaje(${m.id})">✕</button>` : ''}
          </div>
        </div>`;
    }).join('');

    scrollMensajes();
  }

  // ═══════════════════════════
  //  DEBATES
  // ═══════════════════════════
  function openDebateModal()  { $('modal-debate').classList.add('open'); }
  function closeDebateModal() { $('modal-debate').classList.remove('open'); }

  async function addDebate() {
    const titulo = val('d-titulo');
    const opcionesRaw = $('d-opciones')?.value.trim();
    if (!titulo || !opcionesRaw) return;
    const opciones = opcionesRaw.split('\n').map(s => s.trim()).filter(Boolean);
    if (opciones.length < 2) return alert('Necesitas al menos 2 opciones');
    await api('POST', '/debates', { titulo, descripcion: val('d-desc'), opciones, created_by: state.userName });
    clear('d-titulo', 'd-desc'); $('d-opciones').value = '';
    closeDebateModal();
  }

  async function votar(debateId, opcion) {
    await api('POST', `/debates/${debateId}/votar`, { opcion, usuario: state.userName });
  }

  async function deleteDebate(id) {
    if (!confirm('¿Eliminar debate?')) return;
    await api('DELETE', `/debates/${id}`);
  }

  function renderDebates() {
    const list = $('list-debates');
    const debates = state.data.debates;
    if (!debates.length) { list.innerHTML = '<div class="empty">Sin debates abiertos</div>'; return; }

    list.innerHTML = debates.map(d => {
      const total = Object.values(d.conteo).reduce((a, b) => a + b, 0);
      const miVoto = d.votos.find(v => v.usuario === state.userName)?.opcion;

      const opcionesHtml = d.opciones.map(o => {
        const n = d.conteo[o] || 0;
        const pct = total ? Math.round((n / total) * 100) : 0;
        const voted = miVoto === o;
        return `
          <div class="opcion-row">
            <button class="btn btn-ghost opcion-vote-btn ${voted ? 'btn-primary' : ''}" onclick="App.votar(${d.id}, '${esc(o)}')">${esc(o)}</button>
            <div class="opcion-bar-wrap"><div class="opcion-bar" style="width:${pct}%"></div></div>
            <div class="opcion-count">${n}</div>
          </div>`;
      }).join('');

      return `
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">${esc(d.titulo)}</div>
              ${d.descripcion ? `<div class="card-meta">${esc(d.descripcion)}</div>` : ''}
              <div class="card-meta">${total} voto${total !== 1 ? 's' : ''} · ${fmtDate(d.created_at)}</div>
            </div>
            <button class="btn-icon" onclick="App.deleteDebate(${d.id})">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/></svg>
            </button>
          </div>
          <div class="debate-opciones">${opcionesHtml}</div>
        </div>`;
    }).join('');
  }

  // ═══════════════════════════
  //  RECLAMACIONES
  // ═══════════════════════════
  async function addReclam() {
    const texto = val('r-texto');
    if (!texto) return;
    await api('POST', '/reclamaciones', { autor: state.userName, texto, destinatario: val('r-dest') });
    clear('r-texto', 'r-dest');
    $('form-reclam').classList.remove('open');
  }

  async function resolverReclam(id) {
    await api('PUT', `/reclamaciones/${id}/resolver`);
  }

  async function deleteReclam(id) {
    if (!confirm('¿Eliminar reclamación?')) return;
    await api('DELETE', `/reclamaciones/${id}`);
  }

  function renderReclamaciones() {
    const list = $('list-reclamaciones');
    const items = state.data.reclamaciones;
    if (!items.length) { list.innerHTML = '<div class="empty">¡Todo en paz por aquí! 🕊️</div>'; return; }

    list.innerHTML = items.map(r => `
      <div class="card reclam-card ${r.resuelta ? 'resuelta' : ''}">
        <div class="card-header">
          <div style="flex:1">
            <div class="card-title">
              ${esc(r.texto)}
              ${r.destinatario ? `<span class="tag-dest">→ ${esc(r.destinatario)}</span>` : ''}
            </div>
            <div class="card-meta">
              😤 ${esc(r.autor)} · ${fmtDate(r.created_at)}
              ${r.resuelta ? ' · <span style="color:var(--success)">✓ Resuelta</span>' : ''}
            </div>
          </div>
          <div class="card-actions">
            <button class="btn ${r.resuelta ? 'btn-ghost' : 'btn-success'}" onclick="App.resolverReclam(${r.id})" style="padding:.3rem .6rem;font-size:.75rem">
              ${r.resuelta ? 'Reabrir' : 'Resolver'}
            </button>
            <button class="btn-icon" onclick="App.deleteReclam(${r.id})">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/></svg>
            </button>
          </div>
        </div>
      </div>
    `).join('');
  }

  // ── Escape HTML ──────────────────────────────
  function esc(str) {
    if (!str) return '';
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  // ── Auto-restore session ──────────────────────
  function tryRestore() {
    const piso = JSON.parse(localStorage.getItem('pc_piso') || 'null');
    const user = localStorage.getItem('pc_user');
    if (piso && user) {
      state.piso = piso; state.userName = user;
      initApp();
      return true;
    }
    return false;
  }

  // ── Public API ───────────────────────────────
  return {
    setup, goTo, toggleForm,
    addTarea, toggleTarea, deleteTarea,
    addTurno, deleteTurno,
    addGasto, deleteGasto,
    addCompra, toggleCompra, deleteCompra, limpiarCompra,
    addMensaje, deleteMensaje,
    openDebateModal, closeDebateModal, addDebate, votar, deleteDebate,
    addReclam, resolverReclam, deleteReclam,
    _tryRestore: tryRestore
  };
})();

// Arranque
document.addEventListener('DOMContentLoaded', () => {
  if (!App._tryRestore()) {
    // Pre-fill código si viene en la URL: /piso/CODIGO
    const match = location.pathname.match(/^\/piso\/([A-Z0-9]+)$/i);
    if (match) { const i = document.getElementById('s-codigo'); if (i) i.value = match[1].toUpperCase(); }
  }
});
