/**
 * pegayo · controlador del portal de conversaciones
 * -------------------------------------------------
 * Capa de interfaz sobre js/data.js. Sin dependencias: módulos ES nativos.
 * Toda la persistencia de esta demo ocurre en localStorage.
 */
import {
  load,
  save,
  login,
  crearCuentaCliente,
  crearConversacion,
  agregarMensaje,
  cambiarEstado,
  asignar,
  marcarLeida,
  noLeidas,
  filtrar,
  kpis,
  conversacionesDe,
  trabajadores,
  ESTADOS,
  PRIORIDADES,
  ETIQUETAS_ESTADO,
  ETIQUETAS_PRIORIDAD,
} from './data.js';

const CLAVE_SESION = 'pegayo.sesion.v1';
const almacen = safeStorage();
let db = load(almacen);
let usuario = null;
let filtros = { texto: '', estado: '', prioridad: '', sinAsignar: false };

const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => Array.from(raiz.querySelectorAll(sel));

/* ------------------------------------------------------------------ */
/* Utilidades de presentación                                          */
/* ------------------------------------------------------------------ */

function safeStorage() {
  try {
    const prueba = '__pegayo__';
    window.localStorage.setItem(prueba, '1');
    window.localStorage.removeItem(prueba);
    return window.localStorage;
  } catch {
    return null;
  }
}

const esc = (texto) =>
  String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const iniciales = (nombre) =>
  String(nombre || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

const usuarioPorId = (id) => db.usuarios.find((u) => u.id === id) || null;
const solucionPorId = (id) => db.soluciones.find((s) => s.id === id) || null;

function fechaCorta(iso) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const delta = Date.now() - ms;
  if (delta < 60e3) return 'ahora';
  if (delta < 60 * 60e3) return `hace ${Math.round(delta / 60e3)} min`;
  if (delta < 24 * 60 * 60e3) return `hace ${Math.round(delta / 36e5)} h`;
  if (delta < 7 * 24 * 60 * 60e3) return `hace ${Math.round(delta / 864e5)} d`;
  return new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short' }).format(ms);
}

function fechaMensaje(iso) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(ms);
}

function fechaLarga(iso) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(ms);
}

const chipEstado = (estado) =>
  `<span class="etiqueta-estado estado-${estado}">${esc(ETIQUETAS_ESTADO[estado] || estado)}</span>`;

const chipPrioridad = (prioridad) =>
  `<span class="etiqueta-prio prio-${prioridad}">${esc(ETIQUETAS_PRIORIDAD[prioridad] || prioridad)}</span>`;

function toast(texto) {
  const nodo = $('#toast');
  nodo.textContent = texto;
  nodo.classList.add('visible');
  window.clearTimeout(toast.t);
  toast.t = window.setTimeout(() => nodo.classList.remove('visible'), 2600);
}

const ERRORES = {
  credenciales_invalidas: 'Correo o contraseña incorrectos. Revisa tus datos.',
  nombre_invalido: 'Escribe tu nombre para continuar.',
  correo_invalido: 'Ese correo no parece válido. Usa el formato nombre@dominio.com',
  correo_en_uso: 'Ya existe una cuenta con ese correo. Inicia sesión.',
  clave_corta: 'La contraseña debe tener al menos 6 caracteres.',
  asunto_invalido: 'El asunto necesita al menos 5 caracteres.',
  mensaje_invalido: 'El mensaje necesita al menos 10 caracteres.',
  solucion_invalida: 'Elige una solución de la lista.',
  conversacion_no_encontrada: 'Esa conversación ya no está disponible.',
  trabajador_invalido: 'Elige un miembro del equipo válido.',
  estado_invalido: 'Ese estado no es válido.',
};

const mensajeError = (codigo) => ERRORES[codigo] || 'No pudimos completar la acción. Inténtalo otra vez.';

function guardar() {
  save(almacen, db);
}

/* ------------------------------------------------------------------ */
/* Sesión                                                             */
/* ------------------------------------------------------------------ */

function leerSesion() {
  try {
    const crudo = window.sessionStorage.getItem(CLAVE_SESION);
    if (!crudo) return null;
    const { id } = JSON.parse(crudo);
    return usuarioPorId(id) ? id : null;
  } catch {
    return null;
  }
}

function abrirSesion(usuarioId) {
  usuario = usuarioPorId(usuarioId);
  try {
    window.sessionStorage.setItem(CLAVE_SESION, JSON.stringify({ id: usuarioId }));
  } catch {
    /* sesión solo en memoria */
  }
  $('#auth').hidden = true;
  $('#app').hidden = false;
  const partes = usuario.nombre.split(/\s+/);
  $('#avatar').textContent = iniciales(usuario.nombre);
  $('#nombre-usuario').textContent = partes.slice(0, 2).join(' ');
  const rol = usuario.rol === 'admin' ? 'Administración' : usuario.rol === 'trabajador' ? 'Equipo pegayo' : 'Cliente';
  $('#rol-usuario').textContent = rol;
  $('#nav-rol').textContent = rol;
  if (!window.location.hash) window.location.hash = usuario.rol === 'admin' ? '#/panel' : '#/bandeja';
  pintarApp();
}

function cerrarSesion() {
  usuario = null;
  try {
    window.sessionStorage.removeItem(CLAVE_SESION);
  } catch {
    /* nada que limpiar */
  }
  $('#app').hidden = true;
  $('#auth').hidden = false;
  history.replaceState(null, '', window.location.pathname);
  mostrarAuth();
  toast('Sesión cerrada.');
}

/* ------------------------------------------------------------------ */
/* Autenticación                                                      */
/* ------------------------------------------------------------------ */

function mostrarAuth(modo = 'login') {
  const esLogin = modo === 'login';
  $('#tab-login').setAttribute('aria-selected', String(esLogin));
  $('#tab-registro').setAttribute('aria-selected', String(!esLogin));
  $('#form-login').hidden = !esLogin;
  $('#form-registro').hidden = esLogin;
  $('#auth-modo-titulo').textContent = esLogin ? 'Bienvenido de vuelta' : 'Crea tu cuenta';
  $('#auth-modo-texto').textContent = esLogin
    ? 'Ingresa para revisar tus conversaciones y novedades.'
    : 'Cuéntanos quién eres y empecemos a conectar.';
  const caja = $('#auth-error');
  caja.classList.remove('visible');
  caja.textContent = '';
}

function errorAuth(texto) {
  const caja = $('#auth-error');
  caja.textContent = texto;
  caja.classList.add('visible');
}

const DEMO = {
  cliente: { email: 'camila@correo.pe', password: 'cliente1' },
  trabajador: { email: 'valeria@pegayo.pe', password: 'equipo1' },
  admin: { email: 'admin@pegayo.pe', password: 'pegayo123' },
};

function conectarAuth() {
  $('#tab-login').addEventListener('click', () => mostrarAuth('login'));
  $('#tab-registro').addEventListener('click', () => mostrarAuth('registro'));

  $$('[data-demo]').forEach((boton) => {
    boton.addEventListener('click', () => {
      const datos = DEMO[boton.dataset.demo];
      if (!datos) return;
      mostrarAuth('login');
      $('#login-email').value = datos.email;
      $('#login-password').value = datos.password;
      $('#login-password').focus();
    });
  });

  $('#form-login').addEventListener('submit', (evento) => {
    evento.preventDefault();
    const email = $('#login-email').value.trim();
    const password = $('#login-password').value;
    if (!email || !password) return errorAuth('Completa tu correo y contraseña.');
    const resultado = login(db, email, password);
    if (!resultado.ok) return errorAuth(mensajeError(resultado.error));
    abrirSesion(resultado.usuario.id);
    toast(`Hola, ${resultado.usuario.nombre.split(' ')[0]}.`);
  });

  $('#form-registro').addEventListener('submit', (evento) => {
    evento.preventDefault();
    const datos = {
      nombre: $('#reg-nombre').value.trim(),
      email: $('#reg-email').value.trim(),
      password: $('#reg-password').value,
    };
    const resultado = crearCuentaCliente(db, datos);
    if (!resultado.ok) return errorAuth(mensajeError(resultado.error));
    db = resultado.db;
    guardar();
    abrirSesion(resultado.usuario.id);
    window.location.hash = '#/nueva';
    toast('Cuenta creada. Empecemos con tu primera consulta.');
  });
}

/* ------------------------------------------------------------------ */
/* Shell de la aplicación                                             */
/* ------------------------------------------------------------------ */

function enlacesNav() {
  const cuenta = noLeidas(db, usuario.id);
  const badge = cuenta ? `<span class="conteo">${cuenta > 9 ? '9+' : cuenta}</span>` : '';
  if (usuario.rol === 'admin') {
    return [
      { ruta: '#/panel', icono: '▦', texto: 'Panel general' },
      { ruta: '#/bandeja', icono: '✉', texto: 'Conversaciones', badge },
    ];
  }
  if (usuario.rol === 'trabajador') {
    return [{ ruta: '#/bandeja', icono: '✉', texto: 'Mi bandeja', badge }];
  }
  return [
    { ruta: '#/bandeja', icono: '✉', texto: 'Mis conversaciones', badge },
    { ruta: '#/nueva', icono: '＋', texto: 'Nueva consulta' },
  ];
}

function pintarNav() {
  $('#nav').innerHTML = enlacesNav()
    .map(
      (e) =>
        `<a href="${e.ruta}"><span class="ico" aria-hidden="true">${e.icono}</span>${e.texto}${e.badge || ''}</a>`
    )
    .join('');
  const activa = rutaActual();
  $$('#nav a').forEach((a) => {
    const destino = a.getAttribute('href').replace('#/', '');
    a.setAttribute('aria-current', destino === activa || (activa.startsWith('c/') && destino === 'bandeja') ? 'page' : 'false');
  });
}

function pintarApp() {
  pintarNav();
  renderRuta();
}

function rutaActual() {
  const valor = window.location.hash.replace(/^#\/?/, '');
  return valor || 'bandeja';
}

function ir(ruta) {
  const destino = ruta.startsWith('#') ? ruta : `#/${ruta}`;
  if (window.location.hash === destino) renderRuta();
  else window.location.hash = destino;
}

function actualizarTitulo(ruta) {
  const nodo = $('#titulo-vista');
  if (!nodo) return;
  if (ruta.startsWith('c/')) nodo.textContent = 'Conversación';
  else if (ruta === 'panel') nodo.textContent = 'Panel general';
  else if (ruta === 'nueva') nodo.textContent = 'Nueva consulta';
  else nodo.textContent = usuario.rol === 'cliente' ? 'Mis conversaciones' : 'Conversaciones';
  document.title = `${nodo.textContent} | pegayo`;
}

function renderRuta() {
  if (!usuario) return;
  const vista = $('#vista');
  const ruta = rutaActual();
  cerrarMenu();
  actualizarTitulo(ruta);

  if (ruta.startsWith('c/')) {
    const id = ruta.slice(2);
    vista.innerHTML = vistaConversacion(id);
    conectarConversacion(id);
    return;
  }
  if (ruta === 'panel' && usuario.rol === 'admin') {
    vista.innerHTML = vistaPanel();
    conectarPanel();
    return;
  }
  if (ruta === 'nueva' && usuario.rol === 'cliente') {
    vista.innerHTML = vistaNueva();
    conectarNueva();
    return;
  }
  if (ruta === 'panel' || ruta === 'nueva') {
    ir('bandeja');
    return;
  }
  vista.innerHTML = vistaBandeja();
  conectarBandeja();
}

/* ------------------------------------------------------------------ */
/* Bandeja                                                            */
/* ------------------------------------------------------------------ */

function visibles() {
  return new Set(conversacionesDe(db, usuario.id).map((c) => c.id));
}

function listaFiltrada() {
  const ids = visibles();
  const opciones = {
    texto: filtros.texto,
    estado: filtros.estado || undefined,
    prioridad: filtros.prioridad || undefined,
    sinAsignar: filtros.sinAsignar || undefined,
  };
  return filtrar(db, opciones).filter((c) => ids.has(c.id));
}

function filaConversacion(conv) {
  const cliente = usuarioPorId(conv.clienteId);
  const solucion = solucionPorId(conv.solucionId);
  const ultimo = conv.mensajes[conv.mensajes.length - 1];
  const sinLeer = !conv.leidaPor.includes(usuario.id);
  const autor = ultimo?.autorId ? usuarioPorId(ultimo.autorId) : null;
  const prefijo = ultimo?.tipo === 'sistema' ? '' : autor ? `${autor.id === usuario.id ? 'Tú' : autor.nombre.split(' ')[0]}: ` : '';
  return `
    <article class="fila${sinLeer ? ' no-leida' : ''}" data-conv="${esc(conv.id)}" tabindex="0" role="link"
      aria-label="Abrir conversación: ${esc(conv.asunto)}">
      <span class="avatar" aria-hidden="true">${esc(iniciales(cliente?.nombre || '?'))}</span>
      <div class="fila-principal">
        <div class="fila-titulo">
          <h3>${esc(conv.asunto)}</h3>
          ${chipEstado(conv.estado)}
          ${conv.prioridad === 'alta' ? chipPrioridad('alta') : ''}
        </div>
        <div class="fila-meta">
          <span><b>${esc(solucion?.nombre || 'Solución')}</b></span>
          ${usuario.rol === 'cliente' ? '' : `<span>${esc(cliente?.nombre || 'Cliente')}</span>`}
          <span>${esc(fechaCorta(conv.actualizadaEn))}</span>
          <span>${conv.trabajadorId
            ? `Atiende: ${esc(usuarioPorId(conv.trabajadorId)?.nombre.split(' ')[0] || '—')}`
            : usuario.rol === 'cliente' ? '' : 'Sin asignar'}</span>
        </div>
        <p class="fila-ultimo">${ultimo ? esc(prefijo + ultimo.texto) : 'Sin mensajes todavía.'}</p>
      </div>
      <div class="fila-der">
        ${sinLeer ? '<span class="punto-nuevo" title="Sin leer" aria-label="Sin leer"></span>' : ''}
        <span aria-hidden="true">›</span>
      </div>
    </article>`;
}

function htmlLista(lista, vacio = null) {
  if (!lista.length) {
    if (vacio) {
      return `<div class="vacio"><b>${esc(vacio.titulo)}</b><p>${esc(vacio.texto)}</p>${vacio.cta || ''}</div>`;
    }
    return `<div class="vacio">
      <b>${filtros.texto || filtros.estado || filtros.prioridad || filtros.sinAsignar ? 'No hay coincidencias' : 'Todavía no hay conversaciones'}</b>
      <p>${filtros.texto || filtros.estado || filtros.prioridad || filtros.sinAsignar
        ? 'Prueba con otro filtro o limpia la búsqueda.'
        : usuario.rol === 'cliente'
          ? 'Abre tu primera consulta y cuéntanos qué necesitas.'
          : 'Cuando un cliente escriba, su conversación aparecerá aquí.'}</p>
      ${usuario.rol === 'cliente' && !filtros.texto ? '<a class="btn btn-verde btn-sm" href="#/nueva">Nueva consulta</a>' : ''}
    </div>`;
  }
  return `<div class="lista">${lista.map(filaConversacion).join('')}</div>`;
}

function vistaBandeja() {
  const resumen = kpis(db);
  const lista = listaFiltrada();
  const esAdmin = usuario.rol === 'admin';
  const tarjetas = esAdmin
    ? `<div class="kpis">
        <div class="kpi azul"><span>Total</span><b>${resumen.total}</b><small>conversaciones</small></div>
        <div class="kpi verde"><span>Nuevas</span><b>${resumen.nuevas}</b><small>esperando respuesta</small></div>
        <div class="kpi"><span>En progreso</span><b>${resumen.enProgreso}</b><small>en atención</small></div>
        <div class="kpi coral"><span>Sin asignar</span><b>${resumen.sinAsignar}</b><small>por tomar</small></div>
      </div>`
    : '';

  return `
    <div class="vista-cab">
      <div>
        <h2>${usuario.rol === 'cliente' ? 'Mis conversaciones' : 'Conversaciones'}</h2>
        <p>${usuario.rol === 'cliente'
          ? 'Todo lo que conversamos contigo, en un solo lugar.'
          : 'Revisa, responde y da seguimiento a cada caso.'}</p>
      </div>
      <div class="acciones">
        ${usuario.rol === 'cliente' ? '<a class="btn btn-verde" href="#/nueva">Nueva consulta ＋</a>' : ''}
      </div>
    </div>
    ${tarjetas}
    <div class="panel-filtros">
      <label class="buscador">
        <span aria-hidden="true">⌕</span>
        <input id="buscar" type="search" placeholder="Buscar por asunto, cliente o mensaje" value="${esc(filtros.texto)}" aria-label="Buscar conversaciones">
      </label>
      <div class="filtros" role="group" aria-label="Filtrar por estado">
        <button type="button" class="chip" data-estado="" aria-pressed="${filtros.estado === ''}">Todas</button>
        ${ESTADOS.map(
          (estado) =>
            `<button type="button" class="chip" data-estado="${estado}" aria-pressed="${filtros.estado === estado}">${ETIQUETAS_ESTADO[estado]}</button>`
        ).join('')}
      </div>
      <select class="filtro" id="filtro-prio" aria-label="Filtrar por prioridad">
        <option value="">Prioridad: todas</option>
        ${PRIORIDADES.map(
          (p) => `<option value="${p}" ${filtros.prioridad === p ? 'selected' : ''}>Prioridad ${ETIQUETAS_PRIORIDAD[p]}</option>`
        ).join('')}
      </select>
      ${esAdmin
        ? `<button type="button" class="chip" id="filtro-sinasignar" aria-pressed="${filtros.sinAsignar}">Sin asignar</button>`
        : ''}
    </div>
    <div id="lista">${htmlLista(lista)}</div>`;
}

function refrescarLista() {
  const caja = $('#lista');
  if (!caja) return;
  caja.innerHTML = htmlLista(listaFiltrada());
  conectarFilas();
}

function conectarBandeja() {
  const buscador = $('#buscar');
  if (buscador) {
    buscador.addEventListener('input', () => {
      filtros.texto = buscador.value;
      refrescarLista();
    });
  }
  $$('[data-estado]').forEach((chip) => {
    chip.addEventListener('click', () => {
      filtros.estado = chip.dataset.estado;
      $$('[data-estado]').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
      refrescarLista();
    });
  });
  const prio = $('#filtro-prio');
  if (prio) {
    prio.addEventListener('change', () => {
      filtros.prioridad = prio.value;
      refrescarLista();
    });
  }
  const sinAsignar = $('#filtro-sinasignar');
  if (sinAsignar) {
    sinAsignar.addEventListener('click', () => {
      filtros.sinAsignar = !filtros.sinAsignar;
      sinAsignar.setAttribute('aria-pressed', String(filtros.sinAsignar));
      refrescarLista();
    });
  }
  conectarFilas();
}

function conectarFilas() {
  $$('[data-conv]').forEach((fila) => {
    fila.addEventListener('click', () => ir(`c/${fila.dataset.conv}`));
    fila.addEventListener('keydown', (evento) => {
      if (evento.key === 'Enter' || evento.key === ' ') {
        evento.preventDefault();
        ir(`c/${fila.dataset.conv}`);
      }
    });
  });
}

/* ------------------------------------------------------------------ */
/* Detalle de conversación                                            */
/* ------------------------------------------------------------------ */

function mensajeHtml(conv, mensaje) {
  const autor = mensaje.autorId ? usuarioPorId(mensaje.autorId) : null;
  if (mensaje.tipo === 'sistema' || !autor) {
    return `<div class="mensaje sistema"><div class="mensaje-cuerpo"><div class="burbuja">${esc(mensaje.texto)}</div></div></div>`;
  }
  const propio = autor.id === usuario.id;
  return `
    <div class="mensaje${propio ? ' propio' : ''}">
      <span class="avatar" aria-hidden="true">${esc(iniciales(autor.nombre))}</span>
      <div class="mensaje-cuerpo">
        <div class="mensaje-top"><b>${esc(propio ? 'Tú' : autor.nombre)}</b><span>${esc(fechaMensaje(mensaje.creadoEn))}</span></div>
        <div class="burbuja">${esc(mensaje.texto)}</div>
      </div>
    </div>`;
}

function vistaConversacion(id) {
  const conv = db.conversaciones.find((c) => c.id === id);
  if (!conv || !visibles().has(conv.id)) {
    return `<div class="vacio"><b>Conversación no disponible</b><p>Puede que se haya cerrado o no tengas acceso a ella.</p><a class="btn btn-linea btn-sm" href="#/bandeja">Volver a la bandeja</a></div>`;
  }

  if (!conv.leidaPor.includes(usuario.id)) {
    const leida = marcarLeida(db, { conversacionId: conv.id, usuarioId: usuario.id });
    if (leida.ok) {
      db = leida.db;
      guardar();
      pintarNav();
    }
  }

  const cliente = usuarioPorId(conv.clienteId);
  const solucion = solucionPorId(conv.solucionId);
  const asignado = conv.trabajadorId ? usuarioPorId(conv.trabajadorId) : null;
  const autorizado = usuario.rol === 'admin' || usuario.rol === 'trabajador';

  const accionesLateral = autorizado
    ? `<div class="tarjeta">
        <h3>Gestión del caso</h3>
        <form id="form-estado" class="campo">
          <label for="estado-select">Estado</label>
          <select id="estado-select">
            ${ESTADOS.map((e) => `<option value="${e}" ${conv.estado === e ? 'selected' : ''}>${ETIQUETAS_ESTADO[e]}</option>`).join('')}
          </select>
          <button class="btn btn-linea btn-sm" type="submit">Actualizar estado</button>
        </form>
        ${usuario.rol === 'admin'
          ? `<form id="form-asignar" class="campo">
              <label for="asignar-select">Asignar a</label>
              <select id="asignar-select">
                <option value="">Sin asignar</option>
                ${trabajadores(db)
                  .filter((t) => t.rol === 'trabajador')
                  .map((t) => `<option value="${t.id}" ${conv.trabajadorId === t.id ? 'selected' : ''}>${esc(t.nombre)}</option>`)
                  .join('')}
              </select>
              <button class="btn btn-verde btn-sm" type="submit">Guardar asignación</button>
            </form>`
          : ''}
      </div>`
    : '';

  return `
    <div class="vista-cab">
      <div>
        <a class="migas" href="#/bandeja">← Volver a la bandeja</a>
        <h2>${esc(conv.asunto)}</h2>
        <div class="fila-meta">
          ${chipEstado(conv.estado)} ${chipPrioridad(conv.prioridad)}
          <span><b>${esc(solucion?.nombre || 'Solución')}</b></span>
          <span>${esc(cliente?.nombre || 'Cliente')}</span>
        </div>
      </div>
    </div>
    <div class="detalle">
      <section class="hilo-caja" aria-label="Historial de mensajes">
        <div class="hilo" id="hilo">
          ${conv.mensajes.map((m) => mensajeHtml(conv, m)).join('')}
        </div>
        <form class="compositor" id="form-respuesta">
          <label class="campo" for="respuesta" style="gap:6px">
            <span class="pista" style="font-size:12px;color:var(--texto-tenue)">Tu respuesta</span>
            <textarea id="respuesta" placeholder="Escribe un mensaje claro y concreto…" required></textarea>
          </label>
          <div class="compositor-pie">
            <span class="pista">Enter envía · Shift + Enter salta de línea</span>
            <button class="btn btn-verde" type="submit">Enviar mensaje</button>
          </div>
        </form>
      </section>
      <aside class="lateral">
        <div class="tarjeta">
          <h3>Detalle</h3>
          <div class="dato"><span>Solución</span><b>${esc(solucion?.nombre || '—')}</b></div>
          <div class="dato"><span>Cliente</span><b>${esc(cliente?.nombre || '—')}</b></div>
          <div class="dato"><span>Atiende</span><b>${esc(asignado?.nombre || 'Sin asignar')}</b></div>
          <div class="dato"><span>Creada</span><b>${esc(fechaLarga(conv.creadaEn))}</b></div>
          <div class="dato"><span>Última actividad</span><b>${esc(fechaLarga(conv.actualizadaEn))}</b></div>
        </div>
        ${accionesLateral}
      </aside>
    </div>`;
}

function conectarConversacion(id) {
  const hilo = $('#hilo');
  if (hilo) hilo.scrollTop = hilo.scrollHeight;

  const formulario = $('#form-respuesta');
  const area = $('#respuesta');
  if (area) {
    area.addEventListener('keydown', (evento) => {
      if (evento.key === 'Enter' && !evento.shiftKey) {
        evento.preventDefault();
        formulario.requestSubmit();
      }
    });
    area.focus({ preventScroll: true });
  }
  formulario?.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const texto = area.value.trim();
    if (!texto) return toast('Escribe un mensaje antes de enviar.');
    const resultado = agregarMensaje(db, { conversacionId: id, autorId: usuario.id, texto });
    if (!resultado.ok) return toast(mensajeError(resultado.error));
    db = resultado.db;
    guardar();
    area.value = '';
    toast('Mensaje enviado.');
    pintarApp();
  });

  $('#form-estado')?.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const estado = $('#estado-select').value;
    const resultado = cambiarEstado(db, { conversacionId: id, estado, actorId: usuario.id });
    if (!resultado.ok) return toast(mensajeError(resultado.error));
    db = resultado.db;
    guardar();
    toast(`Estado actualizado a ${ETIQUETAS_ESTADO[estado].toLowerCase()}.`);
    pintarApp();
  });

  $('#form-asignar')?.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const trabajadorId = $('#asignar-select').value;
    if (!trabajadorId) return toast('Elige un miembro del equipo.');
    const resultado = asignar(db, { conversacionId: id, trabajadorId, actorId: usuario.id });
    if (!resultado.ok) return toast(mensajeError(resultado.error));
    db = resultado.db;
    guardar();
    toast('Conversación asignada.');
    pintarApp();
  });
}

/* ------------------------------------------------------------------ */
/* Nueva consulta                                                     */
/* ------------------------------------------------------------------ */

function vistaNueva() {
  return `
    <div class="vista-cab">
      <div>
        <a class="migas" href="#/bandeja">← Volver a mis conversaciones</a>
        <h2>Cuéntanos qué necesitas</h2>
        <p>Elige la solución que más se acerque. Si no estás seguro, escríbenos igual: te orientamos.</p>
      </div>
    </div>
    <form class="form-caja" id="form-nueva">
      <div class="form-grid">
        <div class="campo ancho">
          <label for="nueva-solucion">¿Qué buscas?</label>
          <select id="nueva-solucion" required>
            ${db.soluciones
              .map((s) => `<option value="${s.id}">${esc(s.nombre)} — ${esc(s.detalle)}</option>`)
              .join('')}
          </select>
        </div>
        <div class="campo">
          <label for="nueva-asunto">Asunto</label>
          <input id="nueva-asunto" type="text" maxlength="90" placeholder="Ej.: Quiero retomar inglés" required>
        </div>
        <div class="campo">
          <label for="nueva-prioridad">Prioridad</label>
          <select id="nueva-prioridad">
            ${PRIORIDADES.map((p) => `<option value="${p}" ${p === 'media' ? 'selected' : ''}>${ETIQUETAS_PRIORIDAD[p]}</option>`).join('')}
          </select>
        </div>
        <div class="campo ancho">
          <label for="nueva-mensaje">Mensaje</label>
          <textarea id="nueva-mensaje" placeholder="Cuéntanos tu objetivo, tu horario y cualquier detalle que nos ayude a conectarte mejor." required></textarea>
          <span class="pista">Mínimo 10 caracteres. Evita compartir contraseñas o datos sensibles.</span>
        </div>
      </div>
      <div class="form-pie">
        <span class="pista">Al enviar, tu conversación entra a la bandeja del equipo.</span>
        <a class="btn btn-linea" href="#/bandeja">Cancelar</a>
        <button class="btn btn-verde" type="submit">Abrir conversación</button>
      </div>
    </form>`;
}

function conectarNueva() {
  $('#form-nueva')?.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const resultado = crearConversacion(db, {
      clienteId: usuario.id,
      solucionId: $('#nueva-solucion').value,
      asunto: $('#nueva-asunto').value,
      mensaje: $('#nueva-mensaje').value,
      prioridad: $('#nueva-prioridad').value,
    });
    if (!resultado.ok) return toast(mensajeError(resultado.error));
    db = resultado.db;
    guardar();
    toast('Conversación abierta. Te responderemos pronto.');
    ir(`c/${resultado.conversacion.id}`);
  });
}

/* ------------------------------------------------------------------ */
/* Panel administrativo                                               */
/* ------------------------------------------------------------------ */

function vistaPanel() {
  const resumen = kpis(db);
  const cola = filtrar(db, { sinAsignar: true });
  const recientes = conversacionesDe(db, usuario.id).slice(0, 6);
  const equipo = trabajadores(db).filter((u) => u.rol === 'trabajador');
  const carga = equipo.map((t) => {
    const suyas = db.conversaciones.filter((c) => c.trabajadorId === t.id);
    const abiertas = suyas.filter((c) => c.estado !== 'resuelta').length;
    return { ...t, total: suyas.length, abiertas };
  });

  return `
    <div class="vista-cab">
      <div>
        <h2>Resumen del día</h2>
        <p>Lo que necesita atención ahora mismo: casos nuevos, sin asignar y en progreso.</p>
      </div>
      <div class="acciones">
        <a class="btn btn-verde" href="#/bandeja" data-panel-filtro="nueva">Ver nuevas</a>
        <a class="btn btn-linea" href="#/bandeja" data-panel-filtro="sinasignar">Sin asignar</a>
      </div>
    </div>

    <div class="kpis">
      <div class="kpi azul"><span>Total</span><b>${resumen.total}</b><small>conversaciones</small></div>
      <div class="kpi verde"><span>Nuevas</span><b>${resumen.nuevas}</b><small>por responder</small></div>
      <div class="kpi"><span>En progreso</span><b>${resumen.enProgreso}</b><small>en atención</small></div>
      <div class="kpi coral"><span>Sin asignar</span><b>${resumen.sinAsignar}</b><small>requieren dueño</small></div>
      <div class="kpi"><span>Resueltas</span><b>${resumen.resueltas}</b><small>cerradas</small></div>
    </div>

    <div class="vista-cab" style="margin-top:6px">
      <div><h2 style="font-size:19px">Cola sin asignar</h2><p>${cola.length ? 'Toma un caso y asígnalo para que no se enfríe.' : 'Todo asignado. Buen trabajo.'}</p></div>
    </div>
    <div id="cola">${htmlLista(cola.slice(0, 5), {
      titulo: 'Todo asignado',
      texto: 'No quedan conversaciones sin dueño. Buen trabajo.',
    })}</div>

    <div class="vista-cab" style="margin-top:6px">
      <div><h2 style="font-size:19px">Actividad reciente</h2><p>Las últimas conversaciones con movimiento.</p></div>
      <a class="btn btn-linea btn-sm" href="#/bandeja">Ver todas</a>
    </div>
    <div id="recientes">${htmlLista(recientes.slice(0, 4), {
      titulo: 'Sin actividad todavía',
      texto: 'Cuando llegue la primera consulta aparecerá aquí.',
    })}</div>

    <div class="vista-cab" style="margin-top:6px">
      <div><h2 style="font-size:19px">Carga del equipo</h2><p>Casos abiertos por persona.</p></div>
    </div>
    <div class="kpis">
      ${carga
        .map(
          (t) => `<div class="kpi"><span>${esc(t.nombre.split(' ')[0])}</span><b>${t.abiertas}</b><small>${t.total} en total · ${t.abiertas ? 'con casos activos' : 'al día'}</small></div>`
        )
        .join('')}
    </div>`;
}

function conectarPanel() {
  conectarFilas();
  $$('[data-panel-filtro]').forEach((enlace) => {
    enlace.addEventListener('click', (evento) => {
      evento.preventDefault();
      if (enlace.dataset.panelFiltro === 'sinasignar') {
        filtros = { texto: '', estado: '', prioridad: '', sinAsignar: true };
      } else {
        filtros = { texto: '', estado: 'nueva', prioridad: '', sinAsignar: false };
      }
      ir('bandeja');
    });
  });
}

/* ------------------------------------------------------------------ */
/* Menú móvil                                                         */
/* ------------------------------------------------------------------ */

function abrirMenu() {
  $('#sidebar').classList.add('abierta');
  $('#overlay').classList.add('visible');
  $('#menu-btn').setAttribute('aria-expanded', 'true');
}

function cerrarMenu() {
  $('#sidebar')?.classList.remove('abierta');
  $('#overlay')?.classList.remove('visible');
  $('#menu-btn')?.setAttribute('aria-expanded', 'false');
}

/* ------------------------------------------------------------------ */
/* Arranque                                                           */
/* ------------------------------------------------------------------ */

function iniciar() {
  conectarAuth();
  mostrarAuth('login');

  $('#menu-btn').addEventListener('click', () => {
    if ($('#sidebar').classList.contains('abierta')) cerrarMenu();
    else abrirMenu();
  });
  $('#overlay').addEventListener('click', cerrarMenu);
  $('#salir').addEventListener('click', cerrarSesion);

  window.addEventListener('hashchange', () => {
    if (!usuario) return;
    pintarApp();
  });

  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape') cerrarMenu();
  });

  const sesion = leerSesion();
  if (sesion) abrirSesion(sesion);
  else if (window.location.hash.startsWith('#/')) {
    // Enlace profundo sin sesión: mostrar acceso.
    history.replaceState(null, '', window.location.pathname);
  }
}

iniciar();
