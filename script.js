const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav-links');
if (menuButton && nav) {
  menuButton.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(isOpen));
  });
  nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    nav.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
  }));
}

// Tarjetas de soluciones: cada botón "Ver detalles" abre su ventana emergente.
const trackButtons = document.querySelectorAll('[data-track]');
const trackModals = document.querySelectorAll('.track-modal');
if (trackButtons.length && trackModals.length) {
  trackButtons.forEach(button => {
    button.addEventListener('click', () => {
      const modal = document.getElementById('modal-' + button.dataset.track);
      if (modal && typeof modal.showModal === 'function') modal.showModal();
    });
  });
  trackModals.forEach(modal => {
    modal.querySelectorAll('[data-track-close]').forEach(close => {
      close.addEventListener('click', () => modal.close());
    });
    // Un clic fuera de la tarjeta (en el fondo oscurecido) cierra la ventana.
    modal.addEventListener('click', event => {
      const box = modal.getBoundingClientRect();
      const fuera = event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom;
      if (fuera) modal.close();
    });
  });
}

// Contacto: sin backend, el formulario arma un correo con los datos.
const contactForm = document.getElementById('contacto-form');
if (contactForm) {
  const nota = document.getElementById('contacto-nota');
  const aviso = (texto, tipo) => {
    nota.textContent = texto;
    nota.className = 'contact-note ' + tipo;
  };
  contactForm.addEventListener('submit', event => {
    event.preventDefault();
    const datos = new FormData(contactForm);
    const nombre = String(datos.get('nombre') || '').trim();
    const correo = String(datos.get('correo') || '').trim();
    const mensaje = String(datos.get('mensaje') || '').trim();
    if (!nombre || !correo || !mensaje) {
      aviso('Completa tu nombre, tu correo y el mensaje.', 'error');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
      aviso('Revisa el correo: parece que falta algo.', 'error');
      return;
    }
    const asunto = 'Consulta desde pegayo — ' + nombre;
    const cuerpo = mensaje + '\n\n' + nombre + '\n' + correo;
    aviso('Abrimos tu correo con el mensaje listo para enviar.', 'ok');
    window.location.href = 'mailto:pegayo.connection@gmail.com' +
      '?subject=' + encodeURIComponent(asunto) +
      '&body=' + encodeURIComponent(cuerpo);
  });
}

// WhatsApp: número único para todos los enlaces de conversación.
const WHATSAPP = '51960885901';
const enlaceWhatsApp = texto => 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(texto);
const abrirEnOtraPestana = enlace => {
  enlace.target = '_blank';
  enlace.rel = 'noopener noreferrer';
};

// Botones que ya traen su mensaje escrito en el atributo data-wa.
document.querySelectorAll('[data-wa]').forEach(enlace => {
  enlace.href = enlaceWhatsApp(enlace.dataset.wa);
  abrirEnOtraPestana(enlace);
});

// Cada "Iniciar una conversación" de las tarjetas nombra su sección.
document.querySelectorAll('.track-modal').forEach(modal => {
  const enlace = modal.querySelector('.track-modal-foot a');
  const titulo = modal.querySelector('h3');
  if (!enlace || !titulo) return;
  const texto = '¡Hola! Vengo de la página de Pegayo y me interesa la sección «' +
    titulo.textContent.trim() + '». ¿Podrían darme más información?';
  enlace.href = enlaceWhatsApp(texto);
  abrirEnOtraPestana(enlace);
});

// Evita que los enlaces internos salten detrás de la navegación fija.
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', event => {
    const target = document.querySelector(link.getAttribute('href'));
    if (target) {
      event.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
});

// Dropdown "Programas de inglés": "Empresa" lleva a la sección de rutas
// y abre la ventana emergente de Soluciones empresariales (7 rutas).
document.querySelectorAll('[data-modal]').forEach(enlace => {
  enlace.addEventListener('click', () => {
    const modal = document.getElementById('modal-' + enlace.dataset.modal);
    if (modal && typeof modal.showModal === 'function') modal.showModal();
  });
});

// Si se llega desde links.html con ?programa=empresas, abre el modal de Empresas.
if (new URLSearchParams(window.location.search).get('programa') === 'empresas') {
  const modalEmpresas = document.getElementById('modal-empresas');
  if (modalEmpresas && typeof modalEmpresas.showModal === 'function') {
    modalEmpresas.showModal();
  }
}
