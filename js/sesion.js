/**
 * pegayo · persistencia de la sesión
 * ----------------------------------
 * Guarda solo el identificador del usuario en sessionStorage (la sesión se
 * pierde al cerrar la pestaña). La validación contra la base la hace el portal.
 */
const CLAVE = 'pegayo.sesion.v1';

function almacenSesion() {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function sesionGuardada() {
  const almacen = almacenSesion();
  if (!almacen) return null;
  try {
    const crudo = almacen.getItem(CLAVE);
    if (!crudo) return null;
    const { id } = JSON.parse(crudo);
    return typeof id === 'string' && id ? id : null;
  } catch {
    return null;
  }
}

export function recordarSesion(usuarioId) {
  const almacen = almacenSesion();
  if (!almacen) return;
  try {
    almacen.setItem(CLAVE, JSON.stringify({ id: usuarioId }));
  } catch {
    /* la sesión queda solo en memoria */
  }
}

export function olvidarSesion() {
  const almacen = almacenSesion();
  if (!almacen) return;
  try {
    almacen.removeItem(CLAVE);
  } catch {
    /* nada que limpiar */
  }
}
