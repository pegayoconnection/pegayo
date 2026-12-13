import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ESTADOS,
  PRIORIDADES,
  SOLUCIONES,
  dbInicial,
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
} from '../js/data.js';

const T0 = Date.parse('2026-12-01T10:00:00.000Z');

function clienteDe(db) {
  return db.usuarios.find((u) => u.rol === 'cliente');
}
function trabajadorDe(db) {
  return db.usuarios.find((u) => u.rol === 'trabajador');
}
function adminDe(db) {
  return db.usuarios.find((u) => u.rol === 'admin');
}
function memoria() {
  const datos = new Map();
  return {
    getItem: (k) => (datos.has(k) ? datos.get(k) : null),
    setItem: (k, v) => datos.set(k, String(v)),
    removeItem: (k) => datos.delete(k),
    _datos: datos,
  };
}

test('dbInicial crea catalogo, usuarios y conversaciones coherentes', () => {
  const db = dbInicial(T0);
  assert.ok(db.usuarios.length >= 5);
  assert.ok(db.conversaciones.length >= 4);
  assert.ok(SOLUCIONES.length >= 4);
  for (const c of db.conversaciones) {
    assert.ok(ESTADOS.includes(c.estado), `estado invalido: ${c.estado}`);
    assert.ok(PRIORIDADES.includes(c.prioridad));
    assert.ok(c.mensajes.length >= 1);
    assert.ok(db.usuarios.some((u) => u.id === c.clienteId), 'cliente inexistente');
    assert.ok(SOLUCIONES.some((s) => s.id === c.solucionId), 'solucion inexistente');
  }
});

test('login acepta credenciales correctas y rechaza incorrectas', () => {
  const db = dbInicial(T0);
  const ok = login(db, 'ADMIN@pegayo.pe', 'pegayo123');
  assert.equal(ok.ok, true);
  assert.equal(ok.usuario.rol, 'admin');

  const malo = login(db, 'admin@pegayo.pe', 'otra');
  assert.equal(malo.ok, false);
  assert.equal(malo.error, 'credenciales_invalidas');

  const desconocido = login(db, 'nadie@pegayo.pe', 'x');
  assert.equal(desconocido.ok, false);
});

test('crearCuentaCliente valida, evita duplicados y permite iniciar sesion', () => {
  const db = dbInicial(T0);
  const nuevo = crearCuentaCliente(
    db,
    { nombre: 'Ana Torres', email: 'ana@correo.pe', password: 'secreto1' },
    T0
  );
  assert.equal(nuevo.ok, true);
  assert.equal(nuevo.db.usuarios.length, db.usuarios.length + 1);
  assert.equal(db.usuarios.length, dbInicial(T0).usuarios.length, 'no debe mutar el original');

  const loginOk = login(nuevo.db, 'ana@correo.pe', 'secreto1');
  assert.equal(loginOk.ok, true);
  assert.equal(loginOk.usuario.rol, 'cliente');

  const duplicado = crearCuentaCliente(
    nuevo.db,
    { nombre: 'Otra', email: 'ANA@correo.pe', password: 'secreto1' },
    T0
  );
  assert.equal(duplicado.ok, false);
  assert.equal(duplicado.error, 'correo_en_uso');

  const malCorreo = crearCuentaCliente(db, { nombre: 'X', email: 'no-es-correo', password: '123456' }, T0);
  assert.equal(malCorreo.ok, false);
  assert.equal(malCorreo.error, 'correo_invalido');

  const claveCorta = crearCuentaCliente(db, { nombre: 'X', email: 'x@y.pe', password: '123' }, T0);
  assert.equal(claveCorta.ok, false);
  assert.equal(claveCorta.error, 'clave_corta');
});

test('crearConversacion valida campos y no muta la base original', () => {
  const db = dbInicial(T0);
  const cliente = clienteDe(db);

  const corto = crearConversacion(db, { clienteId: cliente.id, solucionId: SOLUCIONES[0].id, asunto: 'abc', mensaje: 'mensaje suficientemente largo' }, T0);
  assert.equal(corto.ok, false);
  assert.equal(corto.error, 'asunto_invalido');

  const mensajeCorto = crearConversacion(db, { clienteId: cliente.id, solucionId: SOLUCIONES[0].id, asunto: 'Necesito informacion', mensaje: 'corto' }, T0);
  assert.equal(mensajeCorto.ok, false);
  assert.equal(mensajeCorto.error, 'mensaje_invalido');

  const solucionMala = crearConversacion(db, { clienteId: cliente.id, solucionId: 'no-existe', asunto: 'Necesito informacion', mensaje: 'Quiero saber mas del programa.' }, T0);
  assert.equal(solucionMala.ok, false);
  assert.equal(solucionMala.error, 'solucion_invalida');

  const antes = db.conversaciones.length;
  const ok = crearConversacion(db, { clienteId: cliente.id, solucionId: SOLUCIONES[0].id, asunto: 'Necesito informacion', mensaje: 'Quiero saber mas del programa.' }, T0);
  assert.equal(ok.ok, true);
  assert.equal(ok.db.conversaciones.length, antes + 1);
  assert.equal(db.conversaciones.length, antes, 'no debe mutar');

  const c = ok.conversacion;
  assert.equal(c.estado, 'nueva');
  assert.equal(c.trabajadorId, null);
  assert.equal(c.mensajes.length, 1);
  assert.equal(c.mensajes[0].autorId, cliente.id);
  assert.deepEqual(c.leidaPor, [cliente.id]);
});

test('agregarMensaje actualiza, valida y marca no leido para el otro', () => {
  const db = dbInicial(T0);
  const trabajador = trabajadorDe(db);
  const conv = db.conversaciones.find((c) => c.clienteId !== null);
  const original = db.conversaciones.length;

  const vacio = agregarMensaje(db, { conversacionId: conv.id, autorId: trabajador.id, texto: '   ' }, T0 + 1000);
  assert.equal(vacio.ok, false);
  assert.equal(vacio.error, 'mensaje_invalido');

  const ok = agregarMensaje(db, { conversacionId: conv.id, autorId: trabajador.id, texto: 'Hola, revisemos tu caso.' }, T0 + 2000);
  assert.equal(ok.ok, true);
  const actualizada = ok.db.conversaciones.find((c) => c.id === conv.id);
  assert.equal(actualizada.mensajes.length, conv.mensajes.length + 1);
  assert.equal(actualizada.actualizadaEn, new Date(T0 + 2000).toISOString());
  assert.ok(!actualizada.leidaPor.includes(conv.clienteId), 'el cliente debe tenerla sin leer');
  assert.equal(ok.db.conversaciones.length, original);

  const inexistente = agregarMensaje(db, { conversacionId: 'nope', autorId: trabajador.id, texto: 'hola mundo' }, T0);
  assert.equal(inexistente.ok, false);
  assert.equal(inexistente.error, 'conversacion_no_encontrada');
});

test('cambiarEstado valida, registra evento y resuelve', () => {
  const db = dbInicial(T0);
  const admin = adminDe(db);
  const conv = db.conversaciones.find((c) => c.estado !== 'resuelta');

  const malo = cambiarEstado(db, { conversacionId: conv.id, estado: 'inventado', actorId: admin.id }, T0);
  assert.equal(malo.ok, false);
  assert.equal(malo.error, 'estado_invalido');

  const ok = cambiarEstado(db, { conversacionId: conv.id, estado: 'en_progreso', actorId: admin.id }, T0 + 5000);
  assert.equal(ok.ok, true);
  const actualizada = ok.db.conversaciones.find((c) => c.id === conv.id);
  assert.equal(actualizada.estado, 'en_progreso');
  const evento = actualizada.mensajes.at(-1);
  assert.equal(evento.tipo, 'sistema');
  assert.match(evento.texto, /en progreso/i);

  const resuelta = cambiarEstado(ok.db, { conversacionId: conv.id, estado: 'resuelta', actorId: admin.id }, T0 + 6000);
  assert.equal(resuelta.ok, true);
  assert.ok(resuelta.db.conversaciones.find((c) => c.id === conv.id).resueltaEn);
});

test('asignar trabajador abre la conversacion y es inmutable', () => {
  const db = dbInicial(T0);
  const admin = adminDe(db);
  const trabajador = trabajadorDe(db);
  const nueva = crearConversacion(db, {
    clienteId: clienteDe(db).id,
    solucionId: SOLUCIONES[1].id,
    asunto: 'Quiero una propuesta',
    mensaje: 'Necesito una propuesta para mi equipo.',
  }, T0).conversacion;

  const conNueva = { ...db, conversaciones: [nueva, ...db.conversaciones] };
  const ok = asignar(conNueva, { conversacionId: nueva.id, trabajadorId: trabajador.id, actorId: admin.id }, T0 + 1000);
  assert.equal(ok.ok, true);
  const asignada = ok.db.conversaciones.find((c) => c.id === nueva.id);
  assert.equal(asignada.trabajadorId, trabajador.id);
  assert.equal(asignada.estado, 'abierta');
  assert.equal(conNueva.conversaciones[0].trabajadorId, null, 'no debe mutar');
});

test('marcarLeida y noLeidas cuentan por usuario', () => {
  const db = dbInicial(T0);
  const admin = adminDe(db);
  const cliente = clienteDe(db);
  const conv = crearConversacion(db, {
    clienteId: cliente.id,
    solucionId: SOLUCIONES[0].id,
    asunto: 'Consulta de niveles',
    mensaje: 'Quisiera saber que niveles tienen.',
  }, T0).conversacion;
  const db2 = { ...db, conversaciones: [conv, ...db.conversaciones] };

  const antesAdmin = noLeidas(db2, admin.id);
  assert.ok(antesAdmin >= 1);
  assert.equal(noLeidas(db2, cliente.id) >= 0, true);

  const leida = marcarLeida(db2, { conversacionId: conv.id, usuarioId: admin.id }, T0 + 1000);
  assert.equal(leida.ok, true);
  assert.equal(noLeidas(leida.db, admin.id), antesAdmin - 1);

  const otraVez = marcarLeida(leida.db, { conversacionId: conv.id, usuarioId: admin.id }, T0 + 2000);
  assert.equal(otraVez.ok, true);
  assert.equal(noLeidas(otraVez.db, admin.id), antesAdmin - 1, 'idempotente');
});

test('filtrar combina estado, prioridad, texto y cliente', () => {
  const db = dbInicial(T0);
  const todasAbiertas = filtrar(db, { estado: 'abierta' });
  assert.ok(todasAbiertas.every((c) => c.estado === 'abierta'));

  const texto = filtrar(db, { texto: 'ingles' });
  assert.ok(Array.isArray(texto));

  const cliente = clienteDe(db);
  const suyas = filtrar(db, { clienteId: cliente.id });
  assert.ok(suyas.every((c) => c.clienteId === cliente.id));

  const sinAsignar = filtrar(db, { sinAsignar: true });
  assert.ok(sinAsignar.every((c) => !c.trabajadorId));

  const alta = filtrar(db, { prioridad: 'alta' });
  assert.ok(alta.every((c) => c.prioridad === 'alta'));
});

test('kpis y conversacionesDe respetan el rol', () => {
  const db = dbInicial(T0);
  const admin = adminDe(db);
  const cliente = clienteDe(db);

  const k = kpis(db, T0);
  assert.equal(k.total, db.conversaciones.length);
  assert.equal(k.nuevas + k.abiertas + k.enProgreso + k.resueltas, k.total);
  assert.equal(k.sinAsignar, db.conversaciones.filter((c) => !c.trabajadorId).length);

  const vistaAdmin = conversacionesDe(db, admin.id);
  assert.equal(vistaAdmin.length, db.conversaciones.length);

  const vistaCliente = conversacionesDe(db, cliente.id);
  assert.ok(vistaCliente.every((c) => c.clienteId === cliente.id));
});

test('load y save persisten en el almacenamiento', () => {
  const storage = memoria();
  const db = load(storage, T0);
  assert.ok(db.usuarios.length > 0);

  const modificada = crearConversacion(db, {
    clienteId: clienteDe(db).id,
    solucionId: SOLUCIONES[0].id,
    asunto: 'Persistencia de prueba',
    mensaje: 'Este mensaje debe sobrevivir al guardado.',
  }, T0).db;

  save(storage, modificada);
  const recargada = load(storage, T0 + 5000);
  assert.equal(recargada.conversaciones.length, modificada.conversaciones.length);
  assert.ok(recargada.conversaciones.some((c) => c.asunto === 'Persistencia de prueba'));
});

test('load recupera de un JSON corrupto sin romper', () => {
  const storage = memoria();
  storage.setItem('pegayo.portal.v1', '{no es json');
  const db = load(storage, T0);
  assert.ok(db.usuarios.length > 0);
  assert.ok(Array.isArray(db.conversaciones));
});
