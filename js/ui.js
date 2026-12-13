/**
 * pegayo · utilidades de presentación
 * -----------------------------------
 * Funciones puras de formato y pequeños componentes de texto compartidos por
 * las vistas del portal. No conocen el estado de la aplicación.
 */
import { ETIQUETAS_ESTADO, ETIQUETAS_PRIORIDAD } from './data.js';

const $ = (sel, raiz = document) => raiz.querySelector(sel);

export const esc = (texto) =>
  String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const iniciales = (nombre) =>
  String(nombre || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

export function fechaCorta(iso) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const delta = Date.now() - ms;
  if (delta < 60e3) return 'ahora';
  if (delta < 60 * 60e3) return `hace ${Math.round(delta / 60e3)} min`;
  if (delta < 24 * 60 * 60e3) return `hace ${Math.round(delta / 36e5)} h`;
  if (delta < 7 * 24 * 60 * 60e3) return `hace ${Math.round(delta / 864e5)} d`;
  return new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short' }).format(ms);
}

export function fechaMensaje(iso) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(ms);
}

export function fechaLarga(iso) {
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

export const chipEstado = (estado) =>
  `<span class="etiqueta-estado estado-${estado}">${esc(ETIQUETAS_ESTADO[estado] || estado)}</span>`;

export const chipPrioridad = (prioridad) =>
  `<span class="etiqueta-prio prio-${prioridad}">${esc(ETIQUETAS_PRIORIDAD[prioridad] || prioridad)}</span>`;

export function toast(texto) {
  const nodo = $('#toast');
  if (!nodo) return;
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

export const mensajeError = (codigo) =>
  ERRORES[codigo] || 'No pudimos completar la acción. Inténtalo otra vez.';
