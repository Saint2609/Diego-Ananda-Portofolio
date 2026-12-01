(() => {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;
  try { sessionStorage.setItem('da-loaded', '1'); } catch (e) {} // loader plays once per visit

  /* ---------- Theme ---------- */
  document.querySelector('[data-theme-toggle]').addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('da-theme', next); } catch (e) {}
    grid.redraw();
  });

  /* ---------- Nav: mobile menu + active link ---------- */
  const nav = document.querySelector('[data-nav]');
  const menuBtn = document.querySelector('[data-menu]');
  const setMenu = (open) => {
    nav.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', open);
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  nav.querySelectorAll('.nav__links a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  document.addEventListener('click', (e) => { if (!nav.contains(e.target)) setMenu(false); });

  const links = new Map([...nav.querySelectorAll('.nav__links a')].map((a) => [a.hash.slice(1), a]));
  const activeObs = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      links.forEach((a) => a.classList.remove('is-active'));
      links.get(en.target.id)?.classList.add('is-active');
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('main section[id]').forEach((s) => activeObs.observe(s));

  /* ---------- Blur-in reveal ---------- */
  const revealObs = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('in'); revealObs.unobserve(en.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  // hero waits for the intro loader to clear
  const heroDelay = reduced || root.classList.contains('no-loader') ? 0 : 1500;
  // stagger siblings that reveal together (cards in a grid, columns side by side)
  document.querySelectorAll('.reveal').forEach((el) => {
    const sibs = [...el.parentElement.children].filter((c) => c.classList.contains('reveal'));
    const i = sibs.indexOf(el);
    if (sibs.length > 1 && i > 0) el.style.setProperty('--d', `${Math.min(i, 4) * 0.1}s`);
  });
  setTimeout(() => document.querySelectorAll('.reveal').forEach((el) => revealObs.observe(el)), heroDelay);


  /* ---------- Typewriter role ---------- */
  const typeEl = document.querySelector('[data-type]');
  if (typeEl) { // owner's choice: runs even with reduced motion
    const words = JSON.parse(typeEl.dataset.type);
    let w = 0, i = 0, deleting = false;
    typeEl.textContent = '';
    const step = () => {
      const word = words[w];
      i += deleting ? -1 : 1;
      typeEl.textContent = word.slice(0, i);
      let wait = deleting ? 40 : 75;
      if (!deleting && i === word.length) { deleting = true; wait = 2200; }
      else if (deleting && i === 0) { deleting = false; w = (w + 1) % words.length; wait = 350; }
      setTimeout(step, wait);
    };
    setTimeout(step, heroDelay + 400);
  }

  /* ---------- Timeline progress line ---------- */
  const tl = document.querySelector('[data-timeline]');
  const updateTl = () => {
    const r = tl.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight * 0.6 - r.top) / r.height));
    tl.style.setProperty('--p', p.toFixed(3));
  };
  addEventListener('scroll', updateTl, { passive: true });
  updateTl();

  /* ---------- Project dialogs ---------- */
  document.querySelectorAll('[data-open]').forEach((btn) => {
    const dlg = document.getElementById(btn.dataset.open);
    btn.addEventListener('click', () => dlg.showModal());
  });
  document.querySelectorAll('dialog.modal').forEach((dlg) => {
    dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); // backdrop click
  });

  /* ---------- Image stages: tabs with a wipe transition ---------- */
  document.querySelectorAll('[data-stage]').forEach((stage) => {
    const imgs = [...stage.querySelectorAll('.stage__frames img')];
    const tabs = [...stage.querySelectorAll('[role="tab"]')];
    const show = (i) => {
      const cur = imgs.findIndex((im) => im.classList.contains('is-active'));
      if (i === cur) return;
      imgs.forEach((im) => im.classList.remove('is-leaving'));
      imgs[cur].classList.replace('is-active', 'is-leaving');
      imgs[i].classList.add('is-active');
      // drop the old frame once the wipe ends, or it shows through "contain" padding
      clearTimeout(stage._t);
      stage._t = setTimeout(() => imgs.forEach((im) => im.classList.remove('is-leaving')), reduced ? 0 : 850);
      tabs.forEach((t, j) => { t.setAttribute('aria-selected', j === i); t.tabIndex = j === i ? 0 : -1; });
    };
    tabs.forEach((t, i) => {
      t.tabIndex = i === 0 ? 0 : -1;
      t.addEventListener('click', () => show(i));
      t.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        const n = (i + d + tabs.length) % tabs.length;
        tabs[n].focus();
        show(n);
      });
    });
  });

  /* ---------- Copy email ---------- */
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    const toast = btn.parentElement.querySelector('.toast');
    btn.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(btn.dataset.copy); toast.textContent = 'Copied!'; }
      catch (e) { toast.textContent = 'Copy failed. Select the address instead'; }
      toast.classList.add('show');
      clearTimeout(btn._t);
      btn._t = setTimeout(() => toast.classList.remove('show'), 2000);
    });
  });

  /* ---------- Contact form -> mail app ---------- */
  // shortcut: static site, no backend; opens the visitor's mail client. Swap for Formspree etc. if a real inbox form is wanted.
  document.querySelector('[data-mailform]').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const subject = `Portfolio message from ${f.get('name')}`;
    const body = `${f.get('message')}\n\n${f.get('name')} (${f.get('email')})`;
    location.href = `mailto:anandadeigo@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });

  /* ---------- Background: cursor glow + reactive dot grid ---------- */
  const glow = document.querySelector('.bg-glow');
  const canvas = document.querySelector('.bg-grid');
  const ctx = canvas.getContext('2d');
  const GAP = 30, R = 150;
  const mouse = { x: -9999, y: -9999 };
  const eased = { x: -9999, y: -9999 }; // no highlight until a real pointer moves
  let w, h, running = false;

  const grid = {
    resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = innerWidth; h = innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.redraw();
    },
    redraw() {
      const rgb = getComputedStyle(root).getPropertyValue('--dot').trim();
      ctx.clearRect(0, 0, w, h);
      const ox = (w % GAP) / 2, oy = (h % GAP) / 2;
      for (let x = ox; x < w; x += GAP) {
        for (let y = oy; y < h; y += GAP) {
          const dx = x - eased.x, dy = y - eased.y;
          const dist = Math.hypot(dx, dy);
          const f = dist < R ? 1 - dist / R : 0; // 0..1 influence near cursor
          const push = f * f * 6;
          const px = x + (dist ? (dx / dist) * push : 0);
          const py = y + (dist ? (dy / dist) * push : 0);
          ctx.fillStyle = `rgba(${rgb},${0.08 + f * 0.4})`;
          ctx.fillRect(px - 0.75 - f, py - 0.75 - f, 1.5 + f * 2, 1.5 + f * 2);
        }
      }
    },
  };

  const loop = () => {
    eased.x += (mouse.x - eased.x) * 0.12;
    eased.y += (mouse.y - eased.y) * 0.12;
    glow.style.transform = `translate3d(${eased.x}px, ${eased.y}px, 0)`;
    grid.redraw();
    if (Math.abs(mouse.x - eased.x) + Math.abs(mouse.y - eased.y) > 0.5) requestAnimationFrame(loop);
    else running = false;
  };

  addEventListener('resize', () => grid.resize());
  grid.resize();

  if (!reduced && finePointer) {
    addEventListener('pointermove', (e) => {
      mouse.x = e.clientX; mouse.y = e.clientY;
      if (eased.x < -999) { eased.x = mouse.x; eased.y = mouse.y; }
      if (!running) { running = true; requestAnimationFrame(loop); }
    }, { passive: true });
  }
})();
