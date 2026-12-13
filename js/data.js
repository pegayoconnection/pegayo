/**
 * pegayo · capa de datos del portal de conversaciones
 * ----------------------------------------------------
 * Módulo puro (sin DOM) para poder probarlo con Node y reutilizarlo en el
 * navegador. Todas las operaciones son inmutables: reciben una base y devuelven
 * una base nueva, de modo que la UI pueda comparar estados y deshacer cambios.
 *
 * Persistencia: localStorage en el navegador. El respaldo real (multiusuario)
 * vive en un backend; esta capa mantiene el mismo contrato para migrar después.
 */

export const CLAVE_ALMACEN = 'pegayo.portal.v1';

/** Estados posibles de una conversación, en orden de avance. */
export const ESTADOS = ['nueva', 'abierta', 'en_progreso', 'resuelta'];

/** Prioridades disponibles. */
export const PRIORIDADES = ['baja', 'media', 'alta'];

/** Etiquetas legibles de cada estado. */
export const ETIQUETAS_ESTADO = {
  nueva: 'Nueva',
  abierta: 'Abierta',
  en_progreso: 'En progreso',
  resuelta: 'Resuelta',
};

/** Etiquetas legibles de cada prioridad. */
export const ETIQUETAS_PRIORIDAD = {
  baja: 'Baja',
  media: 'Media',
  alta: 'Alta',
};

/** Catálogo de soluciones que ofrece pegayo como conectora. */
export const SOLUCIONES = [
  {
    id: 'programa-ingles',
    nombre: 'Programa de inglés',
    detalle: 'Rutas de aprendizaje, niveles y acompañamiento para hablar con confianza.',
  },
  {
    id: 'clases-personalizadas',
    nombre: 'Clases personalizadas',
    detalle: 'Sesiones uno a uno según objetivo, horario y ritmo.',
  },
  {
    id: 'preparacion-examenes',
    nombre: 'Preparación de exámenes',
    detalle: 'Acompañamiento para certificaciones y pruebas de nivel.',
  },
  {
    id: 'asesoria-estudios',
    nombre: 'Asesoría de estudios',
    detalle: 'Orientación para elegir programas, instituciones y rutas de estudio.',
  },
  {
    id: 'mentoria-laboral',
    nombre: 'Mentoría laboral',
    detalle: 'Preparación para entrevistas, CV y comunicación profesional.',
  },
  {
    id: 'traducciones',
    nombre: 'Traducciones y revisión',
    detalle: 'Apoyo puntual con documentos, correos y presentaciones.',
  },
];

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_CLAVE = 6;
const MIN_ASUNTO = 5;
const MIN_MENSAJE = 10;

/* ------------------------------------------------------------------ */
/* Utilidades internas                                                 */
/* ------------------------------------------------------------------ */

const iso = (ms) => new Date(ms).toISOString();

const sinAcentos = (texto) =>
  String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const idNuevo = (prefijo, ahora) =>
  `${prefijo}-${ahora.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const copiar = (valor) => JSON.parse(JSON.stringify(valor));

const buscarUsuario = (db, id) => db.usuarios.find((u) => u.id === id) || null;

const buscarConversacion = (db, id) =>
  db.conversaciones.find((c) => c.id === id) || null;

const reemplazarConversacion = (db, id, cambios) => ({
  ...db,
  conversaciones: db.conversaciones.map((c) =>
    c.id === id ? { ...c, ...cambios } : c
  ),
});

const mensajeSistema = (texto, ahora) => ({
  id: idNuevo('msg', ahora),
  tipo: 'sistema',
  autorId: null,
  texto,
  creadoEn: iso(ahora),
});

const normalizarDb = (db) => {
  if (!db || !Array.isArray(db.usuarios) || !Array.isArray(db.conversaciones)) {
    return null;
  }
  return {
    ...db,
    soluciones: Array.isArray(db.soluciones) && db.soluciones.length
      ? db.soluciones
      : SOLUCIONES,
    conversaciones: db.conversaciones.map((c) => ({
      ...c,
      mensajes: Array.isArray(c.mensajes) ? c.mensajes : [],
      leidaPor: Array.isArray(c.leidaPor) ? c.leidaPor : [],
    })),
  };
};

/* ------------------------------------------------------------------ */
/* Base inicial                                                        */
/* ------------------------------------------------------------------ */

/**
 * Construye la base de demostración. Las fechas se derivan de `ahora` para que
 * el orden de la bandeja sea estable y las pruebas sean reproducibles.
 */
export function dbInicial(ahora = Date.now()) {
  const dia = 24 * 60 * 60 * 1000;
  const usuarios = [
    {
      id: 'u-admin',
      nombre: 'Equipo pegayo',
      email: 'admin@pegayo.pe',
      password: 'pegayo123',
      rol: 'admin',
      ciudad: 'Lima',
      creadoEn: iso(ahora - 90 * dia),
    },
    {
      id: 'u-cliente-1',
      nombre: 'Camila Rojas',
      email: 'camila@correo.pe',
      password: 'cliente1',
      rol: 'cliente',
      ciudad: 'Arequipa',
      creadoEn: iso(ahora - 30 * dia),
    },
    {
      id: 'u-cliente-2',
      nombre: 'Diego Salazar',
      email: 'diego@correo.pe',
      password: 'cliente2',
      rol: 'cliente',
      ciudad: 'Trujillo',
      creadoEn: iso(ahora - 12 * dia),
    },
    {
      id: 'u-trabajador-1',
      nombre: 'Valeria Núñez',
      email: 'valeria@pegayo.pe',
      password: 'equipo1',
      rol: 'trabajador',
      ciudad: 'Lima',
      creadoEn: iso(ahora - 60 * dia),
    },
    {
      id: 'u-trabajador-2',
      nombre: 'Marco Paredes',
      email: 'marco@pegayo.pe',
      password: 'equipo2',
      rol: 'trabajador',
      ciudad: 'Cusco',
      creadoEn: iso(ahora - 45 * dia),
    },
  ];

  const conversaciones = [
    {
      id: 'c-ingles',
      asunto: 'Quiero retomar inglés después de años',
      solucionId: 'programa-ingles',
      clienteId: 'u-cliente-1',
      trabajadorId: 'u-trabajador-1',
      estado: 'en_progreso',
      prioridad: 'alta',
      creadaEn: iso(ahora - 3 * dia),
      actualizadaEn: iso(ahora - 2 * 60 * 60 * 1000),
      leidaPor: ['u-trabajador-1'],
      mensajes: [
        {
          id: 'm-1',
          tipo: 'usuario',
          autorId: 'u-cliente-1',
          texto:
            'Estudié inglés en el colegio pero dejé de practicar. Quiero conversar con confianza para mi trabajo.',
          creadoEn: iso(ahora - 3 * dia),
        },
        {
          id: 'm-2',
          tipo: 'usuario',
          autorId: 'u-trabajador-1',
          texto:
            '¡Hola Camila! Empezamos con una prueba de nivel corta y armamos un plan de dos sesiones por semana. ¿Te va bien por las noches?',
          creadoEn: iso(ahora - 2 * 60 * 60 * 1000),
        },
      ],
    },
    {
      id: 'c-mentoria',
      asunto: 'Preparar mi entrevista en inglés',
      solucionId: 'mentoria-laboral',
      clienteId: 'u-cliente-2',
      trabajadorId: 'u-trabajador-1',
      estado: 'abierta',
      prioridad: 'alta',
      creadaEn: iso(ahora - 2 * dia),
      actualizadaEn: iso(ahora - 26 * 60 * 60 * 1000),
      leidaPor: ['u-cliente-2'],
      mensajes: [
        {
          id: 'm-3',
          tipo: 'usuario',
          autorId: 'u-cliente-2',
          texto:
            'Tengo una entrevista para un puesto remoto en dos semanas y necesito practicar la presentación personal.',
          creadoEn: iso(ahora - 2 * dia),
        },
        {
          id: 'm-4',
          tipo: 'usuario',
          autorId: 'u-trabajador-1',
          texto:
            'Podemos ensayar respuestas y grabarte para revisar pronunciación. Te dejo tres horarios disponibles en la conversación.',
          creadoEn: iso(ahora - 26 * 60 * 60 * 1000),
        },
      ],
    },
    {
      id: 'c-traduccion',
      asunto: 'Revisión de un correo para un cliente',
      solucionId: 'traducciones',
      clienteId: 'u-cliente-2',
      trabajadorId: null,
      estado: 'nueva',
      prioridad: 'media',
      creadaEn: iso(ahora - 5 * 60 * 60 * 1000),
      actualizadaEn: iso(ahora - 5 * 60 * 60 * 1000),
      leidaPor: ['u-cliente-2'],
      mensajes: [
        {
          id: 'm-5',
          tipo: 'usuario',
          autorId: 'u-cliente-2',
          texto:
            'Necesito revisar un correo en inglés antes de enviarlo. Son dos párrafos, idealmente hoy.',
          creadoEn: iso(ahora - 5 * 60 * 60 * 1000),
        },
      ],
    },
    {
      id: 'c-estudios',
      asunto: 'Opciones para estudiar una maestría',
      solucionId: 'asesoria-estudios',
      clienteId: 'u-cliente-1',
      trabajadorId: 'u-trabajador-2',
      estado: 'resuelta',
      prioridad: 'baja',
      creadaEn: iso(ahora - 20 * dia),
      actualizadaEn: iso(ahora - 9 * dia),
      resueltaEn: iso(ahora - 9 * dia),
      leidaPor: ['u-cliente-1', 'u-trabajador-2', 'u-admin'],
      mensajes: [
        {
          id: 'm-6',
          tipo: 'usuario',
          autorId: 'u-cliente-1',
          texto:
            'Quisiera comparar maestrías con clases en línea y saber qué certificados piden.',
          creadoEn: iso(ahora - 20 * dia),
        },
        {
          id: 'm-7',
          tipo: 'usuario',
          autorId: 'u-trabajador-2',
          texto:
            'Te compartí una lista con tres programas, requisitos y fechas. Avísame si quieres que revisemos una postulación juntos.',
          creadoEn: iso(ahora - 10 * dia),
        },
        {
          id: 'm-8',
          tipo: 'sistema',
          autorId: null,
          texto: 'Conversación marcada como resuelta.',
          creadoEn: iso(ahora - 9 * dia),
        },
      ],
    },
  ];

  return {
    version: 1,
    generadoEn: iso(ahora),
    soluciones: copiar(SOLUCIONES),
    usuarios,
    conversaciones,
  };
}

/* ------------------------------------------------------------------ */
/* Persistencia                                                        */
/* ------------------------------------------------------------------ */

/** Carga la base desde un almacenamiento tipo localStorage. */
export function load(storage, ahora = Date.now()) {
  const respaldo = dbInicial(ahora);
  if (!storage || typeof storage.getItem !== 'function') return respaldo;
  try {
    const crudo = storage.getItem(CLAVE_ALMACEN);
    if (!crudo) return respaldo;
    return normalizarDb(JSON.parse(crudo)) || respaldo;
  } catch {
    return respaldo;
  }
}

/** Guarda la base. Devuelve true si el almacenamiento lo aceptó. */
export function save(storage, db) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    storage.setItem(CLAVE_ALMACEN, JSON.stringify(db));
    return true;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Cuentas y sesión                                                    */
/* ------------------------------------------------------------------ */

/**
 * Valida credenciales. El correo se compara sin distinguir mayúsculas.
 * @returns {{ok: true, usuario: object} | {ok: false, error: string}}
 */
export function login(db, email, password) {
  const correo = sinAcentos(email);
  const usuario = db.usuarios.find((u) => sinAcentos(u.email) === correo);
  if (!usuario || usuario.password !== password) {
    return { ok: false, error: 'credenciales_invalidas' };
  }
  const { password: _omitida, ...publico } = usuario;
  return { ok: true, usuario: publico };
}

/**
 * Crea una cuenta de cliente. No muta la base recibida.
 * @returns {{ok: true, db: object, usuario: object} | {ok: false, error: string}}
 */
export function crearCuentaCliente(db, datos, ahora = Date.now()) {
  const nombre = String(datos?.nombre || '').trim();
  const email = String(datos?.email || '').trim();
  const password = String(datos?.password || '');

  if (!nombre) return { ok: false, error: 'nombre_invalido' };
  if (!CORREO.test(email)) return { ok: false, error: 'correo_invalido' };
  if (password.length < MIN_CLAVE) return { ok: false, error: 'clave_corta' };

  const correo = sinAcentos(email);
  if (db.usuarios.some((u) => sinAcentos(u.email) === correo)) {
    return { ok: false, error: 'correo_en_uso' };
  }

  const usuario = {
    id: idNuevo('u', ahora),
    nombre,
    email,
    password,
    rol: 'cliente',
    ciudad: '',
    creadoEn: iso(ahora),
  };
  const { password: _omitida, ...publico } = usuario;
  return {
    ok: true,
    db: { ...db, usuarios: [...db.usuarios, usuario] },
    usuario: publico,
  };
}

/* ------------------------------------------------------------------ */
/* Conversaciones                                                      */
/* ------------------------------------------------------------------ */

/**
 * Abre una conversación nueva desde el cliente.
 * @returns {{ok: true, db: object, conversacion: object} | {ok: false, error: string}}
 */
export function crearConversacion(db, datos, ahora = Date.now()) {
  const clienteId = String(datos?.clienteId || '');
  const solucionId = String(datos?.solucionId || '');
  const asunto = String(datos?.asunto || '').trim();
  const mensaje = String(datos?.mensaje || '').trim();

  if (!buscarUsuario(db, clienteId)) return { ok: false, error: 'cliente_invalido' };
  if (!db.soluciones.some((s) => s.id === solucionId)) {
    return { ok: false, error: 'solucion_invalida' };
  }
  if (asunto.length < MIN_ASUNTO) return { ok: false, error: 'asunto_invalido' };
  if (mensaje.length < MIN_MENSAJE) return { ok: false, error: 'mensaje_invalido' };

  const prioridad = PRIORIDADES.includes(datos?.prioridad) ? datos.prioridad : 'media';
  const creadoEn = iso(ahora);

  const conversacion = {
    id: idNuevo('c', ahora),
    asunto,
    solucionId,
    clienteId,
    trabajadorId: null,
    estado: 'nueva',
    prioridad,
    creadaEn: creadoEn,
    actualizadaEn: creadoEn,
    leidaPor: [clienteId],
    mensajes: [
      {
        id: idNuevo('m', ahora),
        tipo: 'usuario',
        autorId: clienteId,
        texto: mensaje,
        creadoEn,
      },
    ],
  };

  return {
    ok: true,
    db: { ...db, conversaciones: [conversacion, ...db.conversaciones] },
    conversacion,
  };
}

/** Agrega un mensaje al hilo y reinicia la marca de leído para el resto. */
export function agregarMensaje(db, datos, ahora = Date.now()) {
  const conversacionId = String(datos?.conversacionId || '');
  const autorId = String(datos?.autorId || '');
  const texto = String(datos?.texto || '').trim();

  const conversacion = buscarConversacion(db, conversacionId);
  if (!conversacion) return { ok: false, error: 'conversacion_no_encontrada' };
  if (!buscarUsuario(db, autorId)) return { ok: false, error: 'autor_invalido' };
  if (!texto) return { ok: false, error: 'mensaje_invalido' };

  const mensaje = {
    id: idNuevo('m', ahora),
    tipo: 'usuario',
    autorId,
    texto,
    creadoEn: iso(ahora),
  };

  return {
    ok: true,
    db: reemplazarConversacion(db, conversacionId, {
      mensajes: [...conversacion.mensajes, mensaje],
      actualizadaEn: iso(ahora),
      leidaPor: [autorId],
      // Responder una conversación nueva o abierta la pone en progreso.
      estado:
        conversacion.estado === 'nueva' || conversacion.estado === 'abierta'
          ? 'en_progreso'
          : conversacion.estado,
    }),
    mensaje,
  };
}

/** Cambia el estado y deja un registro visible en el hilo. */
export function cambiarEstado(db, datos, ahora = Date.now()) {
  const conversacionId = String(datos?.conversacionId || '');
  const estado = String(datos?.estado || '');
  const actorId = String(datos?.actorId || '');

  const conversacion = buscarConversacion(db, conversacionId);
  if (!conversacion) return { ok: false, error: 'conversacion_no_encontrada' };
  if (!ESTADOS.includes(estado)) return { ok: false, error: 'estado_invalido' };
  if (!buscarUsuario(db, actorId)) return { ok: false, error: 'autor_invalido' };

  const etiqueta = ETIQUETAS_ESTADO[estado].toLowerCase();
  const eventoSistema = mensajeSistema(`Estado actualizado a ${etiqueta}.`, ahora);

  const cambios = {
    estado,
    actualizadaEn: iso(ahora),
    mensajes: [...conversacion.mensajes, eventoSistema],
    leidaPor: [actorId],
  };
  if (estado === 'resuelta') cambios.resueltaEn = iso(ahora);

  return { ok: true, db: reemplazarConversacion(db, conversacionId, cambios) };
}

/** Asigna la conversación a un miembro del equipo y la abre. */
export function asignar(db, datos, ahora = Date.now()) {
  const conversacionId = String(datos?.conversacionId || '');
  const trabajadorId = String(datos?.trabajadorId || '');
  const actorId = String(datos?.actorId || '');

  const conversacion = buscarConversacion(db, conversacionId);
  if (!conversacion) return { ok: false, error: 'conversacion_no_encontrada' };
  const trabajador = buscarUsuario(db, trabajadorId);
  if (!trabajador || !['trabajador', 'admin'].includes(trabajador.rol)) {
    return { ok: false, error: 'trabajador_invalido' };
  }
  if (!buscarUsuario(db, actorId)) return { ok: false, error: 'autor_invalido' };

  const cambios = {
    trabajadorId,
    estado: conversacion.estado === 'nueva' ? 'abierta' : conversacion.estado,
    actualizadaEn: iso(ahora),
  };

  return { ok: true, db: reemplazarConversacion(db, conversacionId, cambios) };
}

/** Marca la conversación como leída por un usuario. Idempotente. */
export function marcarLeida(db, datos, ahora = Date.now()) {
  const conversacionId = String(datos?.conversacionId || '');
  const usuarioId = String(datos?.usuarioId || '');

  const conversacion = buscarConversacion(db, conversacionId);
  if (!conversacion) return { ok: false, error: 'conversacion_no_encontrada' };
  if (!buscarUsuario(db, usuarioId)) return { ok: false, error: 'usuario_invalido' };
  if (conversacion.leidaPor.includes(usuarioId)) return { ok: true, db };

  return {
    ok: true,
    db: reemplazarConversacion(db, conversacionId, {
      leidaPor: [...conversacion.leidaPor, usuarioId],
    }),
  };
}

/* ------------------------------------------------------------------ */
/* Consultas                                                           */
/* ------------------------------------------------------------------ */

/** Conversaciones visibles para un usuario según su rol. */
export function conversacionesDe(db, usuarioId) {
  const usuario = buscarUsuario(db, usuarioId);
  if (!usuario) return [];
  if (usuario.rol === 'admin') return ordenar(db.conversaciones);
  if (usuario.rol === 'trabajador') {
    return ordenar(db.conversaciones.filter((c) => c.trabajadorId === usuarioId));
  }
  return ordenar(db.conversaciones.filter((c) => c.clienteId === usuarioId));
}

/** Cantidad de conversaciones sin leer para un usuario. */
export function noLeidas(db, usuarioId) {
  return conversacionesDe(db, usuarioId).filter(
    (c) => !c.leidaPor.includes(usuarioId)
  ).length;
}

/** Filtra la bandeja. Devuelve una lista nueva ordenada por actividad. */
export function filtrar(db, filtros = {}) {
  const texto = sinAcentos(filtros.texto);
  const soluciones = new Map(db.soluciones.map((s) => [s.id, s.nombre]));
  const usuarios = new Map(db.usuarios.map((u) => [u.id, u.nombre]));

  const resultado = db.conversaciones.filter((c) => {
    if (filtros.estado && c.estado !== filtros.estado) return false;
    if (filtros.prioridad && c.prioridad !== filtros.prioridad) return false;
    if (filtros.solucionId && c.solucionId !== filtros.solucionId) return false;
    if (filtros.clienteId && c.clienteId !== filtros.clienteId) return false;
    if (filtros.trabajadorId && c.trabajadorId !== filtros.trabajadorId) return false;
    if (filtros.sinAsignar && c.trabajadorId) return false;
    if (!texto) return true;

    const heno = sinAcentos(
      [
        c.asunto,
        soluciones.get(c.solucionId) || '',
        usuarios.get(c.clienteId) || '',
        ...c.mensajes.map((m) => m.texto),
      ].join(' ')
    );
    return heno.includes(texto);
  });

  return ordenar(resultado);
}

/** Indicadores de la bandeja administrativa. */
export function kpis(db, ahora = Date.now()) {
  const total = db.conversaciones.length;
  const contar = (estado) =>
    db.conversaciones.filter((c) => c.estado === estado).length;
  return {
    total,
    nuevas: contar('nueva'),
    abiertas: contar('abierta'),
    enProgreso: contar('en_progreso'),
    resueltas: contar('resuelta'),
    sinAsignar: db.conversaciones.filter((c) => !c.trabajadorId).length,
    actualizadoEn: iso(ahora),
  };
}

/** Miembros del equipo que pueden recibir conversaciones. */
export function trabajadores(db) {
  return db.usuarios.filter((u) => u.rol === 'trabajador' || u.rol === 'admin');
}

function ordenar(lista) {
  return [...lista].sort(
    (a, b) => Date.parse(b.actualizadaEn) - Date.parse(a.actualizadaEn)
  );
}
