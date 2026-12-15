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
