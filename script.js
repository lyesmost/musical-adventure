(() => {
  'use strict';

  document.querySelector('#year').textContent = new Date().getFullYear();

  const root = document.documentElement;
  const control = document.querySelector('.motion');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  // The studio asked to see motion on the development server, even in reduced-motion mode.
  const preview = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  let savedMotion;
  try { savedMotion = localStorage.getItem('cmd-motion'); } catch { /* Storage is optional. */ }
  const defaultMotion = () => (preview || !preference.matches) ? 'on' : 'off';
  const canMove = () => root.dataset.motion === 'on';
  const ease = 'cubic-bezier(.22,.78,.22,1)';

  // Fit all six words at one type size so the headline and the grid below stay still.
  const heading = document.querySelector('.headline');
  const title = heading.querySelector('h1');
  const reel = heading.querySelector('.reel');
  const words = [...reel.querySelectorAll('.word')];
  const lead = heading.querySelector('.lead');
  let currentWord = 0;
  let timer;
  let visible = false;
  let fitted = false;

  function settleWord() {
    reel.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
  }
  function fitHeadline() {
    settleWord();
    const width = heading.clientWidth;
    const testSize = width / 10;
    title.style.fontSize = testSize + 'px';
    const longest = Math.max(...[lead, ...words].map(node => node.getBoundingClientRect().width));
    const size = Math.min(testSize * 1.07, testSize * (width - 2) / longest);
    title.style.fontSize = size + 'px';
    fitted = true;
    scheduleWord();
  }
  function scheduleWord() {
    clearTimeout(timer);
    if (fitted && visible && !document.hidden && canMove()) {
      timer = setTimeout(rollWord, 2950);
    }
  }
  function rollWord() {
    const outgoing = words[currentWord];
    currentWord = (currentWord + 1) % words.length;
    const incoming = words[currentWord];
    const from = outgoing.getBoundingClientRect().width;
    const to = incoming.getBoundingClientRect().width;
    outgoing.classList.remove('current');
    incoming.classList.add('current');

    // Widen just ahead of the new type, or let the longer line clear before contracting.
    const growing = to > from;
    reel.animate([{ width: from + 'px' }, { width: to + 'px' }], {
      duration: 780,
      easing: growing ? 'cubic-bezier(.38,0,.18,1)' : 'cubic-bezier(.68,0,.28,1)'
    });
    const sweep = { duration: 730, easing: 'cubic-bezier(.62,.01,.2,1)' };
    outgoing.animate([
      { visibility: 'visible', transform: 'translateY(0)', opacity: 1, filter: 'blur(0)' },
      { visibility: 'visible', transform: 'translateY(-106%)', opacity: .15, filter: 'blur(3px)' }
    ], sweep);
    incoming.animate([
      { transform: 'translateY(107%)', opacity: .22, filter: 'blur(3px)' },
      { transform: 'translateY(0)', opacity: 1, filter: 'blur(0)' }
    ], { ...sweep, delay: 38, fill: 'backwards' });
    scheduleWord();
  }
  let measuredWidth;
  const resizer = new ResizeObserver(([entry]) => {
    if (measuredWidth === entry.contentRect.width) return;
    measuredWidth = entry.contentRect.width;
    fitHeadline();
  });
  resizer.observe(heading);
  document.fonts.ready.then(fitHeadline);
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    scheduleWord();
  });
  visibility.observe(reel);
  document.addEventListener('visibilitychange', scheduleWord);

  // The continuous stroke resolves from a sketch into a direction.
  const journey = document.querySelector('.journey');
  const trace = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    journey.classList.replace('waiting', 'draw');
    trace.unobserve(journey);
  }, { threshold: .14 });
  function setMotion(mode) {
    root.dataset.motion = mode;
    control.setAttribute('aria-pressed', String(canMove()));
    control.querySelector('span').textContent = 'Motion ' + mode;
    if (canMove()) {
      journey.classList.remove('draw');
      journey.classList.add('waiting');
      trace.observe(journey);
    } else {
      settleWord();
      journey.classList.remove('waiting','draw');
      trace.disconnect();
      document.querySelectorAll('details.moving').forEach(panel => {
        panel.getAnimations().forEach(animation => animation.finish());
      });
    }
    scheduleWord();
  }
  control.hidden = false;
  setMotion(savedMotion || defaultMotion());
  preference.addEventListener('change', () => {
    if (!savedMotion) setMotion(defaultMotion());
  });
  control.addEventListener('click', () => {
    savedMotion = canMove() ? 'off' : 'on';
    setMotion(savedMotion);
    try { localStorage.setItem('cmd-motion', savedMotion); } catch { /* Session only. */ }
  });

  // Keep native disclosure semantics and reverse from the current frame on rapid clicks.
  document.querySelectorAll('.offerings details').forEach(panel => {
    const trigger = panel.querySelector('summary');
    const copy = panel.querySelector('p');
    let slide;
    let fade;
    trigger.addEventListener('click', event => {
      if (!canMove()) return;
      event.preventDefault();
      const close = panel.open && !panel.classList.contains('closing');
      const height = panel.getBoundingClientRect().height;
      const alpha = panel.open ? Number(getComputedStyle(copy).opacity) : 0;
      slide?.cancel();
      fade?.cancel();
      panel.open = true;
      panel.classList.add('moving');
      panel.classList.toggle('closing', close);
      const full = panel.getBoundingClientRect().height;
      const folded = full - copy.getBoundingClientRect().height;
      const target = close ? folded : full;
      const fraction = Math.min(1, Math.abs(height - target) / Math.max(1,full - folded));
      const timing = { duration: 180 + (close ? 270 : 380) * fraction, easing: ease };
      slide = panel.animate([{ height: height + 'px' }, { height: target + 'px' }], timing);
      fade = copy.animate([
        { opacity: alpha, transform: 'translateY(' + ((alpha - 1) * 10) + 'px)' },
        { opacity: close ? 0 : 1, transform: close ? 'translateY(-10px)' : 'translateY(0)' }
      ], { ...timing, fill: 'both' });
      slide.onfinish = () => {
        panel.open = !close;
        panel.classList.remove('moving', 'closing');
        fade.cancel();
      };
    });
  });

  const header = document.querySelector('.mast');
  const menu = header.querySelector('.menu');
  const nav = header.querySelector('nav');
  const mobile = matchMedia('(max-width: 650px)');

  function setMenu(open) {
    header.classList.toggle('expanded', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  menu.addEventListener('click', () => {
    const open = !header.classList.contains('expanded');
    setMenu(open);
    if (open) nav.querySelector('a').focus({ preventScroll: true });
  });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) setMenu(false);
  });
  document.addEventListener('focusin', event => {
    if (!header.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && header.classList.contains('expanded')) {
      setMenu(false);
      menu.focus();
    }
  });
  mobile.addEventListener('change', () => setMenu(false));

  // Native dialogs handle focus trapping, focus restoration and Escape.
  if (!window.HTMLDialogElement) return;
  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.querySelector('.close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
  });

  const projects = [...document.querySelectorAll('.project')];
  const viewer = document.querySelector('#case');
  let current = 0;

  function showProject(index) {
    current = (index + projects.length) % projects.length;
    const project = projects[current];
    const artwork = project.querySelector('.photo').cloneNode(true);
    artwork.querySelector('img').loading = 'eager';
    const art = viewer.querySelector('.art');
    art.className = 'art ' + project.classList[1];
    art.replaceChildren(artwork);
    viewer.querySelector('.case-count').textContent =
      'Studio concept ' + String(current + 1).padStart(2, '0') + ' / ' + String(projects.length).padStart(2, '0');
    viewer.querySelector('h2').textContent = project.querySelector('h2').textContent;
    viewer.querySelector('.case-services').textContent = project.querySelector('.caption p').textContent;
    viewer.querySelector('.case-text').textContent = project.querySelector('.description').textContent;
    if (!viewer.open) {
      viewer.showModal();
    } else if (canMove()) {
      artwork.animate([{ opacity: .5, transform: 'scale(1.035)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 520, easing: ease });
      viewer.querySelector('[aria-live]').animate([
        { opacity: .35, transform: 'translateY(7px)' }, { opacity: 1, transform: 'none' }
      ], { duration: 400, easing: ease });
    }
    viewer.scrollTop = 0;
  }
  projects.forEach((project, index) => {
    project.querySelector('a').addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      showProject(index);
    });
  });
  viewer.querySelector('.next').addEventListener('click', () => showProject(current + 1));
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') showProject(current + 1);
    if (event.key === 'ArrowLeft') showProject(current - 1);
  });

  const inquiry = document.querySelector('#inquiry');
  const form = inquiry.querySelector('form');
  const { service, details } = form.elements;
  const feedback = form.querySelector('#feedback');
  const email = document.querySelector('meta[name="studio-email"]').content.trim();
  if (email) {
    form.querySelector('.form-note').textContent = 'Opens a draft addressed to ' + email + '.';
  }
  document.querySelectorAll('.offerings summary').forEach(item => {
    service.add(new Option(item.textContent));
  });
  document.querySelectorAll('[data-inquiry]').forEach(link => {
    link.addEventListener('click', event => {
      event.preventDefault();
      feedback.textContent = '';
      inquiry.showModal();
    });
  });
  form.addEventListener('input', () => {
    details.setCustomValidity(details.value.trim() ? '' : 'Add a few details about your project.');
    feedback.textContent = '';
  });
  const brief = () => 'Hello CMD,\n\n' + details.value.trim();
  const subject = () => service.value === 'New project' ? 'New project' : 'New project — ' + service.value;
  form.addEventListener('submit', event => {
    event.preventDefault();
    location.href = 'mailto:' + email + '?subject=' + encodeURIComponent(subject()) +
      '&body=' + encodeURIComponent(brief());
  });
  form.querySelector('.copy').addEventListener('click', async () => {
    if (!form.reportValidity()) return;
    try {
      await navigator.clipboard.writeText(subject() + '\n\n' + brief());
      feedback.textContent = 'Brief copied.';
    } catch {
      details.focus();
      details.select();
      feedback.textContent = 'Your message is selected. Use your device’s copy command.';
    }
  });
})();
