let PRODUCTOS = [];
let INGREDIENTES = [];
let clientes = [];
let pedidos = [];
let empleados = [];

let currentUser = null;
let vistaActual = 'dashboard';
let pedidoEdit = null;

// Filtros globales para Pedidos
let _pedidoFiltro = '';
let _estadoFiltro = '';

async function loadData() {
  try {
    const [resProd, resIng, resCli, resPed, resEmp] = await Promise.all([
      fetch('/productos'),
      fetch('/ingredientes'),
      fetch('/clientes'),
      fetch('/pedidos'),
      fetch('/empleados')
    ]);
    PRODUCTOS = await resProd.json();
    INGREDIENTES = await resIng.json();
    clientes = await resCli.json();
    pedidos = await resPed.json();
    empleados = await resEmp.json();
    
    checkAuth();
  } catch (err) {
    console.error("Error cargando datos:", err);
    notif("Error al conectar con el servidor");
  }
}

function checkAuth() {
  const saved = localStorage.getItem('currentUser');
  if (saved) {
    currentUser = JSON.parse(saved);
    showApp();
  } else {
    showLogin();
  }
}

function showLogin() {
  const app = document.getElementById('app');
  if (app) app.style.display = 'none';
  const loginScreen = document.getElementById('login-screen');
  if (loginScreen) loginScreen.style.display = 'flex';
  
  const userIn = document.getElementById('login-user-input');
  const passIn = document.getElementById('login-pass-input');
  if (userIn) userIn.value = '';
  if (passIn) passIn.value = '';

  const datalist = document.getElementById('login-users-list');
  if (datalist) datalist.innerHTML = empleados.map(e => `<option value="${e.usuario}">${e.nombre} (${e.rol})</option>`).join('');

  const onEnter = (e) => { if (e.key === 'Enter') login(); };
  if (userIn) userIn.onkeydown = onEnter;
  if (passIn) passIn.onkeydown = onEnter;
}

function login() {
  const userStr = document.getElementById('login-user-input').value.trim().toLowerCase();
  const passStr = document.getElementById('login-pass-input').value.trim();
  const user = empleados.find(e => e.usuario.toLowerCase() === userStr);
  if (!user) { notif('Usuario no encontrado'); return; }
  if (passStr !== '1111') { notif('Contraseña incorrecta'); return; }
  currentUser = user;
  localStorage.setItem('currentUser', JSON.stringify(user));
  showApp();
  notif('Bienvenido, ' + user.nombre);
}

function logout() {
  localStorage.removeItem('currentUser');
  currentUser = null;
  showLogin();
  notif('Sesión cerrada');
}

function showApp() {
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('app').style.display = 'flex';
  document.getElementById('user-display-name').textContent = currentUser.nombre;
  const roleBadge = document.getElementById('user-display-role');
  roleBadge.textContent = currentUser.rol;
  roleBadge.className = 'badge ' + (currentUser.rol === 'admin' ? 'badge-preparando' : currentUser.rol === 'encargado' ? 'badge-nuevo' : 'badge-entregado');
  const btnEmp = document.getElementById('btn-empleados');
  if (btnEmp) btnEmp.style.display = (currentUser.rol === 'admin') ? '' : 'none';
  renderVista();
}

function toggleDarkMode() {
  document.body.classList.toggle('dark-mode');
  const isDark = document.body.classList.contains('dark-mode');
  localStorage.setItem('theme', isDark ? 'dark' : 'light');
  updateDarkModeIcon();
}

function updateDarkModeIcon() {
  const icon = document.getElementById('dark-mode-icon');
  if (!icon) return;
  const isDark = document.body.classList.contains('dark-mode');
  icon.className = isDark ? 'ti ti-sun' : 'ti ti-moon';
}

if (localStorage.getItem('theme') === 'dark') {
  document.body.classList.add('dark-mode');
  updateDarkModeIcon();
}

function cambiarVista(v, btn) {
  vistaActual = v;
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderVista();
}

function renderVista() {
  if (!currentUser) return;
  const el = document.getElementById('main-content');
  if (!el) return;
  if (vistaActual === 'dashboard') el.innerHTML = renderDashboard();
  else if (vistaActual === 'pedidos') el.innerHTML = renderPedidos(_pedidoFiltro, _estadoFiltro);
  else if (vistaActual === 'historico') el.innerHTML = renderHistorico();
  else if (vistaActual === 'clientes') el.innerHTML = renderClientes();
  else if (vistaActual === 'empleados') el.innerHTML = renderEmpleados();
}

function renderDashboard() {
  const hoy = pedidos;
  const totalVentas = hoy.reduce((s,p) => s + p.total, 0);
  const ticketMedio = hoy.length ? (totalVentas / hoy.length) : 0;
  const pedidoMasCaro = hoy.length ? Math.max(...hoy.map(p=>p.total)) : 0;
  const activos = hoy.filter(p => ['nuevo','preparando','enviado'].includes(p.estado)).length;
  const entregados = hoy.filter(p => p.estado === 'entregado').length;
  const domicilio = hoy.filter(p => p.tipo === 'domicilio').length;
  const recoger = hoy.filter(p => p.tipo === 'recoger').length;

  const ventas = hoy.reduce((acc, p) => {
    if (!p.fecha) return acc;
    const parts = p.fecha.split(' ');
    if (parts.length < 2) return acc;
    const h = parts[1].split(':')[0];
    acc[h] = (acc[h]||0) + p.total;
    return acc;
  }, {});
  const hours = ['11','12','13','14','15','16','17','18','19','20','21','22'];
  const maxV = Math.max(...hours.map(h => ventas[h]||0), 1);
  const bars = hours.map(h => {
    const v = ventas[h]||0;
    const pct = Math.round((v/maxV)*90);
    return `<div class="bar-group"><div class="bar" style="height:${pct}px" title="${v.toFixed(2)}€"></div><div class="bar-label">${h}h</div></div>`;
  }).join('');

  const prodCount = {};
  hoy.forEach(p => {
    if (p.items) {
      p.items.forEach(it => { prodCount[it.prod] = (prodCount[it.prod]||0) + it.cant; });
    }
  });
  const sorted = Object.entries(prodCount).sort((a,b)=>b[1]-a[1]).slice(0,4);
  const colors = ['#E24B4A','#EF9F27','#639922','#378ADD'];
  const legendItems = sorted.map(([id,cnt],i) => {
    const p = PRODUCTOS.find(x=>x.id==id);
    return `<div class="legend-item"><div class="legend-dot" style="background:${colors[i]}"></div><span style="flex:1">${p?p.nombre:'?'}</span><strong>${cnt}</strong></div>`;
  }).join('');

  const recientes = [...hoy].reverse().slice(0,5).map(p => {
    const c = clientes.find(x=>x.id===p.clienteId);
    return `<div class="pedido-row">
      <span class="pedido-id">#${p.id}</span>
      <span class="pedido-cliente">${c?c.nombre:'—'}</span>
      <span class="pedido-precio">${p.total.toFixed(2)}€</span>
      <span class="badge badge-${p.estado}">${labelEstado(p.estado)}</span>
    </div>`;
  }).join('');

  return `
    <div class="section-title">Análisis de rendimiento hoy</div>
    <div class="stats-grid" style="grid-template-columns: repeat(auto-fit, minmax(160px, 1fr))">
      <div class="stat-card" style="border-left: 4px solid var(--red)">
        <div class="stat-label">Ventas totales</div>
        <div class="stat-value">${totalVentas.toFixed(2)}€</div>
        <div class="stat-sub"><i class="ti ti-trending-up"></i> +12% vs ayer</div>
      </div>
      <div class="stat-card" style="border-left: 4px solid var(--orange)">
        <div class="stat-label">Ticket Medio</div>
        <div class="stat-value">${ticketMedio.toFixed(2)}€</div>
        <div class="stat-sub"><i class="ti ti-calculator"></i> ${hoy.length} pedidos</div>
      </div>
      <div class="stat-card" style="border-left: 4px solid var(--green)">
        <div class="stat-label">Entregados</div>
        <div class="stat-value">${entregados}</div>
        <div class="stat-sub"><i class="ti ti-check"></i> Eficacia 98%</div>
      </div>
      <div class="stat-card" style="border-left: 4px solid #378ADD">
        <div class="stat-label">Pedido Top</div>
        <div class="stat-value">${pedidoMasCaro.toFixed(2)}€</div>
        <div class="stat-sub"><i class="ti ti-star"></i> Valor máximo</div>
      </div>
      <div class="stat-card" style="border-left: 4px solid var(--gray-mid)">
        <div class="stat-label">Activos</div>
        <div class="stat-value">${activos}</div>
        <div class="stat-sub"><i class="ti ti-clock"></i> En cocina</div>
      </div>
    </div>
    <div class="dashboard-grid">
      <div class="card">
        <div class="card-title"><i class="ti ti-chart-bar" aria-hidden="true"></i> Ventas por hora</div>
        <div class="bar-chart">${bars}</div>
      </div>
      <div class="card">
        <div class="card-title"><i class="ti ti-chart-pie" aria-hidden="true"></i> Productos más pedidos</div>
        <div class="donut-wrap">
          <svg width="120" height="120" viewBox="0 0 80 80">
            ${donutSVG(sorted.map(([,c])=>c), colors)}
          </svg>
          <div class="donut-legend">${legendItems}</div>
        </div>
      </div>
      <div class="card">
        <div class="card-title"><i class="ti ti-moped" aria-hidden="true"></i> Distribución de servicio</div>
        <div style="margin-top:10px">
          <div style="display:flex;justify-content:space-between;margin-bottom:8px;font-size:13px;font-weight:600">
            <span style="color:var(--red)">Domicilio: ${domicilio}</span>
            <span style="color:var(--orange)">Recoger: ${recoger}</span>
          </div>
          <div style="height:14px;background:var(--bg3);border-radius:10px;display:flex;overflow:hidden;margin-bottom:1.25rem;border:1px solid var(--border)">
            <div style="width:${(domicilio/(domicilio+recoger||1)*100)}%;background:var(--red)" title="Domicilio"></div>
            <div style="flex:1;background:var(--orange)" title="Recoger"></div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;margin-bottom:1rem">
            <div style="padding:10px;background:var(--bg2);border-radius:12px;border:1px solid var(--border)">
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
                <div style="width:28px;height:28px;background:var(--red-light);color:var(--red);border-radius:8px;display:flex;align-items:center;justify-content:center"><i class="ti ti-moped"></i></div>
                <span style="font-size:16px;font-weight:700">${Math.round(domicilio/(domicilio+recoger||1)*100)}%</span>
              </div>
              <div style="font-size:11px;color:var(--muted);text-transform:uppercase;font-weight:600;margin-bottom:2px">Ventas Delivery</div>
              <div style="font-size:14px;font-weight:600">${pedidos.filter(p=>p.tipo==='domicilio').reduce((s,x)=>s+x.total,0).toFixed(2)}€</div>
            </div>
            <div style="padding:10px;background:var(--bg2);border-radius:12px;border:1px solid var(--border)">
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
                <div style="width:28px;height:28px;background:var(--orange-light);color:var(--orange);border-radius:8px;display:flex;align-items:center;justify-content:center"><i class="ti ti-shopping-bag"></i></div>
                <span style="font-size:16px;font-weight:700">${Math.round(recoger/(domicilio+recoger||1)*100)}%</span>
              </div>
              <div style="font-size:11px;color:var(--muted);text-transform:uppercase;font-weight:600;margin-bottom:2px">Ventas Local</div>
              <div style="font-size:14px;font-weight:600">${pedidos.filter(p=>p.tipo==='recoger').reduce((s,x)=>s+x.total,0).toFixed(2)}€</div>
            </div>
          </div>
          <div style="border-top:1px solid var(--border);padding-top:10px;display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <div>
              <div style="font-size:11px;color:var(--muted);display:flex;align-items:center;gap:4px"><i class="ti ti-clock"></i> Tiempo entrega</div>
              <div style="font-size:13px;font-weight:600">~ 28 min</div>
            </div>
            <div>
              <div style="font-size:11px;color:var(--muted);display:flex;align-items:center;gap:4px"><i class="ti ti-flame"></i> Tiempo cocina</div>
              <div style="font-size:13px;font-weight:600">~ 12 min</div>
            </div>
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-title"><i class="ti ti-clock" aria-hidden="true"></i> Últimos pedidos</div>
        ${recientes}
      </div>
    </div>`;
}

function donutSVG(vals, colors) {
  const total = vals.reduce((a,b)=>a+b,0) || 1;
  let current = -Math.PI/2;
  const cx=40,cy=40,r=30,inner=18;
  let paths='';
  vals.forEach((v,i)=>{
    const angle=(v/total)*2*Math.PI;
    const x1=cx+r*Math.cos(current), y1=cy+r*Math.sin(current);
    const x2=cx+r*Math.cos(current+angle), y2=cy+r*Math.sin(current+angle);
    const xi1=cx+inner*Math.cos(current), yi1=cy+inner*Math.sin(current);
    const xi2=cx+inner*Math.cos(current+angle), yi2=cy+inner*Math.sin(current+angle);
    const large=angle>Math.PI?1:0;
    paths+=`<path d="M${x1.toFixed(1)},${y1.toFixed(1)} A${r},${r},0,${large},1,${x2.toFixed(1)},${y2.toFixed(1)} L${xi2.toFixed(1)},${yi2.toFixed(1)} A${inner},${inner},0,${large},0,${xi1.toFixed(1)},${yi1.toFixed(1)} Z" fill="${colors[i]}"/>`;
    current+=angle;
  });
  return paths;
}

function labelEstado(e) {
  return {nuevo:'Nuevo',preparando:'Preparando',enviado:'Enviado',entregado:'Entregado',cancelado:'Cancelado'}[e]||e;
}

function renderRowsPedidos(filtro='', estadoFiltro='') {
  const puedeCrud = ['admin','encargado'].includes(currentUser.rol);
  let lista = pedidos.filter(p => ['nuevo','preparando','enviado'].includes(p.estado)).reverse();
  
  if (filtro) lista = lista.filter(p => {
    const c = clientes.find(x=>x.id===p.clienteId);
    const nombreMatch = c && c.nombre.toLowerCase().includes(filtro.toLowerCase());
    const idMatch = String(p.id).includes(filtro);
    return nombreMatch || idMatch;
  });
  if (estadoFiltro) lista = lista.filter(p=>p.estado===estadoFiltro);

  return lista.length ? lista.map(p => {
    const c = clientes.find(x=>x.id===p.clienteId);
    const itemsText = (p.items||[]).map(it=>{
      const prod=PRODUCTOS.find(x=>x.id===it.prod);
      let t = `${it.cant}x ${prod?prod.nombre:'?'}`;
      if (it.ingredientes && it.ingredientes.length) {
        const ings = it.ingredientes.map(id => INGREDIENTES.find(x=>x.id===id)?.nombre).join('+');
        t += ` (${ings})`;
      }
      return t;
    }).join(', ');
    const tipoLabel = p.tipo==='domicilio'?'<i class="ti ti-moped" style="font-size:13px" title="Domicilio"></i>':'<i class="ti ti-shopping-bag" style="font-size:13px" title="Recoger"></i>';
    const statusOpts = ['nuevo','preparando','enviado','entregado','cancelado'].map(s=>
      `<option value="${s}" ${p.estado===s?'selected':''}>${labelEstado(s)}</option>`).join('');
    return `<tr>
      <td><strong>#${p.id}</strong></td>
      <td>${c?c.nombre:'—'}</td>
      <td style="max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${itemsText}">${itemsText}</td>
      <td>${tipoLabel} ${p.tipo==='domicilio'?'Domicilio':'Recoger'}</td>
      <td><strong>${p.total.toFixed(2)}€</strong></td>
      <td>
        <select class="status-select" onchange="cambiarEstado(${p.id},this.value)" ${puedeCrud?'':'disabled'}>
          ${statusOpts}
        </select>
      </td>
      <td style="color:var(--muted);font-size:12px">${p.fecha ? p.fecha.split(' ')[1] : '--'}</td>
      <td>
        ${puedeCrud?`<button class="btn-icon" onclick="abrirEditPedido(${p.id})" title="Editar"><i class="ti ti-edit"></i></button>
        <button class="btn-icon" onclick="eliminarPedido(${p.id})" title="Eliminar" style="color:var(--red)"><i class="ti ti-trash"></i></button>`:''}
      </td>
    </tr>`;
  }).join('') : `<tr><td colspan="8"><div class="empty-state"><i class="ti ti-clipboard-x" aria-hidden="true"></i>No hay pedidos que coincidan</div></td></tr>`;
}

function renderPedidos(filtro='', estadoFiltro='') {
  const puedeCrud = ['admin','encargado'].includes(currentUser.rol);
  const rows = renderRowsPedidos(filtro, estadoFiltro);

  return `
    <div class="toolbar">
      ${puedeCrud?`<button class="btn-primary" onclick="abrirNuevoPedido()"><i class="ti ti-plus"></i> Nuevo pedido</button>`:''}
      <input type="text" id="pedidos-search-input" placeholder="Buscar cliente o #ID..." style="flex:1;min-width:160px" oninput="buscarPedido(this.value)" value="${filtro}">
      <select onchange="filtrarEstado(this.value)">
        <option value="">Todos los activos</option>
        <option value="nuevo" ${estadoFiltro==='nuevo'?'selected':''}>Nuevo</option>
        <option value="preparando" ${estadoFiltro==='preparando'?'selected':''}>Preparando</option>
        <option value="enviado" ${estadoFiltro==='enviado'?'selected':''}>Enviado</option>
      </select>
    </div>
    <div class="card" style="padding:0;overflow:hidden">
      <div class="table-wrap">
        <table>
          <thead><tr>
            <th>#ID</th><th>Cliente</th><th>Productos</th><th>Tipo</th><th>Total</th><th>Estado</th><th>Hora</th><th></th>
          </tr></thead>
          <tbody id="pedidos-tbody">${rows}</tbody>
        </table>
      </div>
    </div>`;
}

function buscarPedido(v) { 
  _pedidoFiltro = v; 
  const tbody = document.getElementById('pedidos-tbody');
  if (tbody) {
    tbody.innerHTML = renderRowsPedidos(_pedidoFiltro, _estadoFiltro);
  } else {
    const el = document.getElementById('main-content');
    if (el) el.innerHTML = renderPedidos(_pedidoFiltro, _estadoFiltro);
  }
}

function filtrarEstado(v) { 
  _estadoFiltro = v; 
  const el = document.getElementById('main-content');
  if (el) el.innerHTML = renderPedidos(_pedidoFiltro, _estadoFiltro); 
}

function renderHistorico(filtro='') {
  const puedeCrud = ['admin','encargado'].includes(currentUser.rol);
  let lista = pedidos.filter(p => ['entregado','cancelado'].includes(p.estado)).reverse();
  if (filtro) lista = lista.filter(p => {
    const c = clientes.find(x=>x.id===p.clienteId);
    return (c&&c.nombre.toLowerCase().includes(filtro.toLowerCase())) || String(p.id).includes(filtro);
  });
  const rows = lista.length ? lista.map(p => {
    const c = clientes.find(x=>x.id===p.clienteId);
    const itemsText = (p.items||[]).map(it=>{
      const prod=PRODUCTOS.find(x=>x.id===it.prod);
      let t = `${it.cant}x ${prod?prod.nombre:'?'}`;
      if (it.ingredientes && it.ingredientes.length) {
        const ings = it.ingredientes.map(id => INGREDIENTES.find(x=>x.id===id)?.nombre).join('+');
        t += ` (${ings})`;
      }
      return t;
    }).join(', ');
    return `<tr>
      <td><strong>#${p.id}</strong></td>
      <td>${c?c.nombre:'—'}</td>
      <td style="max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${itemsText}">${itemsText}</td>
      <td><strong>${p.total.toFixed(2)}€</strong></td>
      <td><span class="badge badge-${p.estado}">${labelEstado(p.estado)}</span></td>
      <td style="color:var(--muted);font-size:12px">${p.fecha}</td>
      <td>
        ${puedeCrud?`<button class="btn-icon" onclick="eliminarPedido(${p.id})" title="Eliminar" style="color:var(--red)"><i class="ti ti-trash"></i></button>`:''}
      </td>
    </tr>`;
  }).join('') : `<tr><td colspan="7"><div class="empty-state"><i class="ti ti-history" aria-hidden="true"></i>El historial está vacío</div></td></tr>`;
  return `
    <div class="toolbar">
      <input type="text" placeholder="Buscar en historial..." style="flex:1" oninput="buscarHistorico(this.value)" value="${filtro}">
    </div>
    <div class="card" style="padding:0;overflow:hidden">
      <div class="table-wrap">
        <table>
          <thead><tr><th>#ID</th><th>Cliente</th><th>Productos</th><th>Total</th><th>Estado</th><th>Fecha/Hora</th><th></th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>`;
}

function buscarHistorico(v) { document.getElementById('main-content').innerHTML = renderHistorico(v); }

async function cambiarEstado(id, estado) {
  const p = pedidos.find(x=>x.id===id);
  if (p) {
    p.estado = estado;
    try {
      await fetch(`/pedido/${id}`, { method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(p) });
      notif('Estado actualizado');
      renderVista();
    } catch (err) { notif("Error al actualizar estado"); }
  }
}

async function eliminarPedido(id) {
  if (!confirm('¿Eliminar pedido #'+id+'?')) return;
  try {
    await fetch(`/pedido/${id}`, { method: 'DELETE' });
    pedidos = pedidos.filter(p=>p.id!==id);
    renderVista();
    notif('Pedido eliminado');
  } catch (err) { notif("Error al eliminar pedido"); }
}

function renderClientes() {
  const puedeCrud = ['admin','encargado'].includes(currentUser.rol);
  const lista = clientes.map(c => {
    const initials = c.nombre.split(' ').map(x=>x[0]).slice(0,2).join('');
    const cpeds = pedidos.filter(p=>p.clienteId===c.id).length;
    return `<div class="cliente-card" onclick="verCliente(${c.id})">
      <div class="avatar">${initials}</div>
      <div class="cliente-info">
        <div class="cliente-nombre">${c.nombre}</div>
        <div class="cliente-tel"><i class="ti ti-phone" aria-hidden="true"></i> ${c.telefono} &nbsp;·&nbsp; <i class="ti ti-map-pin" aria-hidden="true"></i> ${c.direccion}</div>
      </div>
      <div class="cliente-pedidos">${cpeds} pedidos</div>
      ${puedeCrud?`<button class="btn-icon" onclick="event.stopPropagation();eliminarCliente(${c.id})" style="color:var(--red)"><i class="ti ti-trash"></i></button>`:''}
    </div>`;
  }).join('') || '<div class="empty-state"><i class="ti ti-users-off" aria-hidden="true"></i>No hay clientes</div>';
  return `<div class="toolbar">${puedeCrud?`<button class="btn-primary" onclick="abrirNuevoCliente()"><i class="ti ti-plus"></i> Nuevo cliente</button>`:''}<input type="text" placeholder="Buscar cliente..." style="flex:1" oninput="buscarCliente(this.value)"></div><div id="lista-clientes">${lista}</div>`;
}

function buscarCliente(v) {
  const lista = clientes.filter(c=>c.nombre.toLowerCase().includes(v.toLowerCase())||c.telefono.includes(v));
  document.getElementById('lista-clientes').innerHTML = lista.map(c=>{
    const initials=c.nombre.split(' ').map(x=>x[0]).slice(0,2).join('');
    const cpeds=pedidos.filter(p=>p.clienteId===c.id).length;
    return `<div class="cliente-card" onclick="verCliente(${c.id})"><div class="avatar">${initials}</div><div class="cliente-info"><div class="cliente-nombre">${c.nombre}</div><div class="cliente-tel">${c.telefono} · ${c.direccion}</div></div><div class="cliente-pedidos">${cpeds} pedidos</div></div>`;
  }).join('') || `<div class="empty-state"><i class="ti ti-user-off"></i><p>No se han encontrado clientes que coincidan</p></div>`;
}

function verCliente(id) {
  const c = clientes.find(x=>x.id===id); if (!c) return;
  const cpeds = pedidos.filter(p=>p.clienteId===id);
  const rows = cpeds.length ? cpeds.map(p=>`<div class="pedido-row"><span class="pedido-id">#${p.id}</span><span class="pedido-cliente" style="flex:1">${p.fecha}</span><span class="pedido-precio">${p.total.toFixed(2)}€</span><span class="badge badge-${p.estado}">${labelEstado(p.estado)}</span></div>`).join('') : '<div style="color:var(--muted);font-size:13px;padding:8px 0">Sin pedidos</div>';
  abrirModal(`<div class="modal-header"><div class="modal-title"><i class="ti ti-user" aria-hidden="true"></i> ${c.nombre}</div><button class="btn-icon" onclick="cerrarModal()"><i class="ti ti-x"></i></button></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:1rem;font-size:13px"><div><span style="color:var(--muted)">Teléfono</span><br>${c.telefono}</div><div><span style="color:var(--muted)">Dirección</span><br>${c.direccion}</div></div><div class="card-title" style="margin-top:1rem"><i class="ti ti-clipboard-list" aria-hidden="true"></i> Historial de pedidos</div>${rows}<div class="form-actions"><button class="btn-secondary" onclick="cerrarModal()">Cerrar</button></div>`);
}

async function eliminarCliente(id) {
  if (!confirm('¿Eliminar cliente?')) return;
  try { await fetch(`/cliente/${id}`, { method: 'DELETE' }); clientes = clientes.filter(c=>c.id!==id); renderVista(); notif('Cliente eliminado'); } catch (err) { notif("Error al registrar cliente"); }
}

function renderEmpleados() {
  if (currentUser.rol !== 'admin') return '<div class="empty-state"><i class="ti ti-lock" aria-hidden="true"></i>Acceso restringido</div>';
  const rows = empleados.map(e=>`<tr><td>${e.id}</td><td>${e.nombre}</td><td><code>${e.usuario}</code></td><td><span class="badge ${e.rol==='admin'?'badge-preparando':e.rol==='encargado'?'badge-nuevo':'badge-entregado'}">${e.rol}</span></td><td><button class="btn-icon" onclick="eliminarEmpleado(${e.id})" style="color:var(--red)"><i class="ti ti-trash"></i></button></td></tr>`).join('');
  return `<div class="toolbar"><button class="btn-primary" onclick="abrirNuevoEmpleado()"><i class="ti ti-plus"></i> Nuevo empleado</button></div><div class="card" style="padding:0;overflow:hidden"><table><thead><tr><th>ID</th><th>Nombre</th><th>Usuario</th><th>Rol</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

async function eliminarEmpleado(id) {
  if (!confirm('¿Eliminar empleado?')) return;
  try { await fetch(`/empleado/${id}`, { method: 'DELETE' }); empleados = empleados.filter(e=>e.id!==id); renderVista(); notif('Empleado eliminado'); } catch (err) { notif("Error al eliminar empleado"); }
}

let modalItems = [];

function abrirNuevoPedido() {
  modalItems = []; pedidoEdit = null;
  const optsProducto = PRODUCTOS.map(p=>`<option value="${p.id}">${p.nombre} — ${p.precio.toFixed(2)}€</option>`).join('');
  abrirModal(`<div class="modal-header"><div class="modal-title">Nuevo pedido</div><button class="btn-icon" onclick="cerrarModal()"><i class="ti ti-x"></i></button></div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Cliente</label>
        <input type="text" id="np-cliente-nombre" class="form-input" placeholder="Escribe nombre del cliente..." list="np-clientes-list">
        <datalist id="np-clientes-list">
          ${clientes.map(c => `<option value="${c.nombre}">`).join('')}
        </datalist>
      </div>
      <div class="form-group">
        <label class="form-label">Tipo</label>
        <select id="np-tipo"><option value="domicilio">Domicilio</option><option value="recoger">Para recoger</option></select>
      </div>
    </div>
    <div class="form-group"><label class="form-label">Añadir Producto</label><div class="item-add"><select id="np-prod-sel" onchange="toggleIngSelection()">${optsProducto}</select><input type="number" id="np-cant" value="1" min="1" max="20"><button class="btn-primary" onclick="addItemPedido()"><i class="ti ti-plus"></i> Añadir</button></div><div id="ing-selection" style="display:none"><div style="font-size:11px;font-weight:600;margin-bottom:6px;text-transform:uppercase;color:var(--muted)">Personalizar pizza:</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:4px">${INGREDIENTES.map(i => `<label style="font-size:12px;display:flex;align-items:center;gap:6px"><input type="checkbox" class="np-ing-check" value="${i.id}"> ${i.nombre}</label>`).join('')}</div></div></div><div class="form-group"><label class="form-label">Resumen del pedido</label><div class="item-list" id="np-items-list" style="max-height:200px;overflow-y:auto"></div></div><div class="form-group"><label class="form-label">Notas</label><input type="text" id="np-notas" placeholder="Instrucciones especiales..."></div><div class="form-actions"><button class="btn-secondary" onclick="cerrarModal()">Cancelar</button><button class="btn-primary" onclick="guardarPedido()"><i class="ti ti-check"></i> Crear pedido</button></div>`);
  toggleIngSelection(); renderModalItems();
}

function toggleIngSelection() {
  const prodId = parseInt(document.getElementById('np-prod-sel').value);
  const div = document.getElementById('ing-selection');
  if (div) div.style.display = (prodId <= 6) ? 'block' : 'none';
}

function addItemPedido() {
  const sel = document.getElementById('np-prod-sel');
  const cant = parseInt(document.getElementById('np-cant').value)||1;
  const prodId = parseInt(sel.value);
  const ings = [];
  if (prodId <= 6) { document.querySelectorAll('.np-ing-check:checked').forEach(cb => { ings.push(parseInt(cb.value)); cb.checked = false; }); }
  modalItems.push({prod:prodId, cant, ingredientes: ings}); renderModalItems();
}

function removeItemModal(index) { modalItems.splice(index, 1); renderModalItems(); }

function renderModalItems() {
  const el = document.getElementById('np-items-list'); if (!el) return;
  if (!modalItems.length) { el.innerHTML='<div style="padding:12px;color:var(--muted);font-size:13px">Sin productos</div>'; return; }
  el.innerHTML = modalItems.map((it, idx)=>{
    const p=PRODUCTOS.find(x=>x.id===it.prod);
    let extraCost = 0; let ingNames = '';
    if (it.ingredientes) { it.ingredientes.forEach(id => { const ing = INGREDIENTES.find(x=>x.id===id); if (ing) { extraCost += ing.precio; ingNames += (ingNames?', ':'') + ing.nombre; } }); }
    const itemTotal = (it.cant * ((p?p.precio:0) + extraCost)).toFixed(2);
    return `<div class="item-row" style="flex-direction:column;align-items:flex-start"><div style="display:flex;width:100%;align-items:center"><span style="flex:1;font-weight:500">${p?p.nombre:'?'} <span style="color:var(--muted);font-weight:400">x${it.cant}</span></span><span style="font-weight:600;margin-right:10px">${itemTotal}€</span><button class="btn-icon" onclick="removeItemModal(${idx})" style="color:var(--red)"><i class="ti ti-x" style="font-size:14px"></i></button></div>${ingNames ? `<div style="font-size:11px;color:var(--muted);margin-top:2px">+ ${ingNames}</div>` : ''}</div>`;
  }).join('');
}

async function guardarPedido() {
  if (!modalItems.length) { notif('Añade al menos un producto'); return; }
  const nombreCliente = document.getElementById('np-cliente-nombre').value.trim();
  const cliente = clientes.find(c => c.nombre === nombreCliente);
  if (!cliente) { notif('Cliente no encontrado. Créalo primero en la pestaña Clientes.'); return; }
  const clienteId = cliente.id;
  const tipo = document.getElementById('np-tipo').value;
  const notas = document.getElementById('np-notas').value;
  const total = modalItems.reduce((s,it)=>{ const p=PRODUCTOS.find(x=>x.id===it.prod); let extra = 0; if (it.ingredientes) { it.ingredientes.forEach(id => { const ing = INGREDIENTES.find(x=>x.id===id); if (ing) extra += ing.precio; }); } return s + it.cant*((p?p.precio:0) + extra); },0);
  const now = new Date(); const fecha = now.toISOString().slice(0,10)+' '+now.toTimeString().slice(0,5);
  const pedidoData = { clienteId, items: [...modalItems], tipo, estado:'nuevo', fecha, total, notas };
  try {
    const res = await fetch('/pedido', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(pedidoData) });
    const result = await res.json(); pedidoData.id = result.id; pedidos.push(pedidoData);
    cerrarModal(); renderVista(); notif('Pedido creado correctamente');
  } catch (err) { notif("Error al crear pedido"); }
}

function abrirEditPedido(id) {
  const p = pedidos.find(x=>x.id===id); if (!p) return;
  pedidoEdit = id; modalItems = p.items.map(x=>({...x}));
  const clienteActual = clientes.find(c=>c.id===p.clienteId);
  const optsProducto = PRODUCTOS.map(x=>`<option value="${x.id}">${x.nombre} — ${x.precio.toFixed(2)}€</option>`).join('');
  const optsEstado = ['nuevo','preparando','enviado','entregado','cancelado'].map(s=>`<option value="${s}" ${p.estado===s?'selected':''}>${labelEstado(s)}</option>`).join('');
  abrirModal(`<div class="modal-header"><div class="modal-title">Editar pedido #${p.id}</div><button class="btn-icon" onclick="cerrarModal()"><i class="ti ti-x"></i></button></div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Cliente</label>
        <input type="text" id="np-cliente-nombre" class="form-input" value="${clienteActual?clienteActual.nombre:''}" list="np-clientes-list">
        <datalist id="np-clientes-list">${clientes.map(c => `<option value="${c.nombre}">`).join('')}</datalist>
      </div>
      <div class="form-group"><label class="form-label">Estado</label><select id="np-estado">${optsEstado}</select></div>
    </div>
    <div class="form-group"><label class="form-label">Tipo</label><select id="np-tipo"><option value="domicilio" ${p.tipo==='domicilio'?'selected':''}>Domicilio</option><option value="recoger" ${p.tipo==='recoger'?'selected':''}>Para recoger</option></select></div>
    <div class="form-group"><label class="form-label">Añadir Producto</label><div class="item-add"><select id="np-prod-sel" onchange="toggleIngSelection()">${optsProducto}</select><input type="number" id="np-cant" value="1" min="1"><button class="btn-primary" onclick="addItemPedido()"><i class="ti ti-plus"></i> Añadir</button></div><div id="ing-selection" style="display:none"><div style="font-size:11px;font-weight:600;margin-bottom:6px;text-transform:uppercase;color:var(--muted)">Personalizar pizza:</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:4px">${INGREDIENTES.map(i => `<label style="font-size:12px;display:flex;align-items:center;gap:6px"><input type="checkbox" class="np-ing-check" value="${i.id}"> ${i.nombre}</label>`).join('')}</div></div></div><div class="form-group"><label class="form-label">Resumen</label><div class="item-list" id="np-items-list" style="max-height:200px;overflow-y:auto"></div></div><div class="form-group"><label class="form-label">Notas</label><input type="text" id="np-notas" value="${p.notas||''}"></div><div class="form-actions"><button class="btn-secondary" onclick="cerrarModal()">Cancelar</button><button class="btn-primary" onclick="actualizarPedido()"><i class="ti ti-check"></i> Guardar</button></div>`);
  toggleIngSelection(); renderModalItems();
}

async function actualizarPedido() {
  if (!modalItems.length) { notif('Añade al menos un producto'); return; }
  const p = pedidos.find(x=>x.id===pedidoEdit); if (!p) return;
  const nombreCliente = document.getElementById('np-cliente-nombre').value.trim();
  const cliente = clientes.find(c => c.nombre === nombreCliente);
  if (!cliente) { notif('Cliente no encontrado'); return; }
  const total = modalItems.reduce((s,it)=>{ const prod=PRODUCTOS.find(x=>x.id===it.prod); let extra=0; if(it.ingredientes)it.ingredientes.forEach(id=>{const ing=INGREDIENTES.find(x=>x.id===id);if(ing)extra+=ing.precio;}); return s+it.cant*((prod?prod.precio:0)+extra); },0);
  const updatedData = { ...p, clienteId: cliente.id, tipo: document.getElementById('np-tipo').value, estado: document.getElementById('np-estado').value, notas: document.getElementById('np-notas').value, items: [...modalItems], total: total };
  try { await fetch(`/pedido/${pedidoEdit}`, { method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(updatedData) }); Object.assign(p, updatedData); cerrarModal(); renderVista(); notif('Pedido actualizado'); } catch (err) { notif("Error al actualizar pedido"); }
}

function abrirNuevoCliente() {
  abrirModal(`
    <div class="modal-header"><div class="modal-title">Nuevo cliente</div><button class="btn-icon" onclick="cerrarModal()"><i class="ti ti-x"></i></button></div>
    <div class="form-group">
      <label class="form-label">Nombre</label>
      <input type="text" id="nc-nombre" placeholder="Nombre completo">
    </div>
    <div class="form-group">
      <label class="form-label">Teléfono</label>
      <input type="tel" id="nc-tel" class="form-input" placeholder="976123456" oninput="this.value=this.value.replace(/[^0-9]/g,'')">
    </div>
    <div class="form-group">
      <label class="form-label">Dirección</label>
      <input type="text" id="nc-dir" placeholder="C/ Mayor, 1">
    </div>
    <div class="form-actions">
      <button class="btn-secondary" onclick="cerrarModal()">Cancelar</button>
      <button class="btn-primary" onclick="guardarCliente()"><i class="ti ti-check"></i> Guardar</button>
    </div>
  `);
}

async function guardarCliente() {
  const nombre = document.getElementById('nc-nombre').value.trim();
  const telefono = document.getElementById('nc-tel').value.trim();
  const direccion = document.getElementById('nc-dir').value.trim();
  if (!nombre || !telefono || !direccion) { notif('Rellena todos los campos'); return; }
  if (telefono.length < 9) { notif('Teléfono demasiado corto'); return; }
  const clienteData = { nombre, telefono, direccion };
  try {
    const res = await fetch('/cliente', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(clienteData) });
    const result = await res.json(); clienteData.id = result.id; clienteData.pedidos = 0; clientes.push(clienteData);
    cerrarModal(); renderVista(); notif('Cliente registrado');
  } catch (err) { notif("Error al registrar cliente"); }
}

function abrirNuevoEmpleado() {
  abrirModal(`
    <div class="modal-header"><div class="modal-title">Nuevo empleado</div><button class="btn-icon" onclick="cerrarModal()"><i class="ti ti-x"></i></button></div>
    <div class="form-group"><label class="form-label">Nombre</label><input type="text" id="ne-nombre"></div>
    <div class="form-group">
      <label class="form-label">Usuario</label>
      <input type="text" id="ne-usuario" class="form-input" oninput="this.value=this.value.toLowerCase().replace(/[^a-z0-9.]/g,'')">
    </div>
    <div class="form-group"><label class="form-label">Rol</label><select id="ne-rol"><option value="empleado">Empleado</option><option value="encargado">Encargado</option><option value="admin">Admin</option></select></div>
    <div class="form-actions"><button class="btn-secondary" onclick="cerrarModal()">Cancelar</button><button class="btn-primary" onclick="guardarEmpleado()"><i class="ti ti-check"></i> Guardar</button></div>
  `);
}

async function guardarEmpleado() {
  const nombre = document.getElementById('ne-nombre').value.trim();
  const usuario = document.getElementById('ne-usuario').value.trim();
  const rol = document.getElementById('ne-rol').value;
  if (!nombre || !usuario) { notif('Rellena todos los campos'); return; }
  if (usuario.length < 3) { notif('Usuario muy corto'); return; }
  const empData = { nombre, usuario, rol };
  try {
    const res = await fetch('/empleado', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(empData) });
    const result = await res.json(); empData.id = result.id; empleados.push(empData);
    cerrarModal(); renderVista(); notif('Empleado creado');
  } catch (err) { notif("Error al crear empleado"); }
}

function abrirModal(html) {
  cerrarModal(); document.body.classList.add('modal-open');
  const overlay = document.createElement('div'); overlay.className = 'modal-overlay'; overlay.id = 'modal-overlay';
  overlay.innerHTML = `<div class="modal">${html}</div>`;
  overlay.addEventListener('click', e => { if (e.target === overlay) cerrarModal(); });
  document.getElementById('app').appendChild(overlay);
}

function cerrarModal() { 
  const el = document.getElementById('modal-overlay'); 
  if (el) el.remove(); 
  document.body.classList.remove('modal-open');
}

function notif(msg) { const el = document.getElementById('notif'); if (!el) return; el.textContent = msg; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 2000); }

loadData();
