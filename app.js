(() => {
  /* CONFIGURAÇÃO — preencha antes de publicar */
  const CHECKOUT_URL = ''; // ex.: 'https://pay.exemplo.com/matricula' (link do checkout)

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  try {
  /* =========================================================
     1. MOTOR DA ANIMAÇÃO DE CÂMERA NO SCROLL
     ========================================================= */
  const ORIGINAL_FRAMES = 149;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const isMobile = window.matchMedia('(max-width: 960px)').matches;
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  const STEP = saveData ? 4 : isMobile ? 2 : 1;          // celular usa metade dos frames
  const TOTAL_FRAMES = Math.ceil(ORIGINAL_FRAMES / STEP);
  const CONCURRENCY = isMobile ? 3 : 6;
  const DAMPING = 9.5;
  const pad = (n) => String(n).padStart(3, '0');
  const frameNumber = (index) => index * STEP + 1;
  const frameFallback = (index) => `./Camera_orbits/ezgif-frame-${pad(frameNumber(index))}.jpg`;
  const frameUrl = (index) =>
    STEP > 1 ? `./Camera_orbits_mobile/m-${pad((frameNumber(index) + 1) / 2)}.webp` : frameFallback(index);

  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('canvas indisponível');

  const frames = new Array(TOTAL_FRAMES).fill(null);
  let loadedCount = 0;

  let viewW = 0;
  let viewH = 0;
  let dpr = 1;

  let targetFrame = 0;
  let currentFrame = 0;
  let lastTime = performance.now();
  let dirty = true;
  let lastDrawnKey = '';
  let running = true;

  function wake() {
    if (!running) {
      running = true;
      lastTime = performance.now();
      requestAnimationFrame(tick);
    }
  }

  function resize() {
    viewW = window.innerWidth;
    // no celular a barra de endereço muda a altura: desenha com 12% de sobra
    viewH = coarse ? Math.round(window.innerHeight * 1.12) : window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(viewW * dpr));
    canvas.height = Math.max(1, Math.round(viewH * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    canvas.style.width = viewW + 'px';
    canvas.style.height = viewH + 'px';
    dirty = true;
    wake();
  }

  function computeTarget() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    targetFrame = progress * (TOTAL_FRAMES - 1);
  }

  function drawCover(img, alpha) {
    const imgW = img.naturalWidth || img.width;
    const imgH = img.naturalHeight || img.height;
    if (!imgW || !imgH) return;

    const imgAspect = imgW / imgH;
    const viewAspect = viewW / viewH;

    let drawW, drawH, offsetX, offsetY;
    if (viewAspect > imgAspect) {
      drawW = viewW;
      drawH = viewW / imgAspect;
      offsetX = 0;
      offsetY = (viewH - drawH) * 0.5;
    } else {
      drawH = viewH;
      drawW = viewH * imgAspect;
      offsetX = (viewW - drawW) * 0.5;
      offsetY = 0;
    }

    ctx.globalAlpha = alpha;
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  }

  function findNearestIndex(targetIdx) {
    if (frames[targetIdx]) return targetIdx;
    for (let offset = 1; offset < TOTAL_FRAMES; offset++) {
      const left = targetIdx - offset;
      if (left >= 0 && frames[left]) return left;
      const right = targetIdx + offset;
      if (right < TOTAL_FRAMES && frames[right]) return right;
    }
    return -1;
  }

  function render() {
    const baseIdx = Math.floor(currentFrame);
    const nextIdx = Math.min(TOTAL_FRAMES - 1, baseIdx + 1);
    const frac = currentFrame - baseIdx;

    const resolvedBase = findNearestIndex(baseIdx);
    if (resolvedBase === -1) return;

    const canBlend =
      !reducedMotion &&
      frac > 0.008 &&
      resolvedBase === baseIdx &&
      frames[nextIdx] !== null;

    const drawKey = `${resolvedBase}|${canBlend ? nextIdx : -1}|${canBlend ? frac.toFixed(3) : '0'}|${viewW}x${viewH}`;
    if (!dirty && drawKey === lastDrawnKey) return;

    ctx.globalAlpha = 1;
    ctx.fillStyle = '#060a06';
    ctx.fillRect(0, 0, viewW, viewH);

    drawCover(frames[resolvedBase], 1);
    if (canBlend) {
      drawCover(frames[nextIdx], frac);
      ctx.globalAlpha = 1;
    }

    lastDrawnKey = drawKey;
    dirty = false;
  }

  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
    lastTime = now;

    const diff = targetFrame - currentFrame;
    if (reducedMotion || Math.abs(diff) < 0.0005) {
      currentFrame = targetFrame;
    } else {
      const factor = 1 - Math.exp(-DAMPING * dt);
      currentFrame += diff * factor;
    }

    render();
    if (!dirty && Math.abs(targetFrame - currentFrame) < 0.0005) {
      running = false;   // parado: não gasta bateria
      return;
    }
    requestAnimationFrame(tick);
  }

  function buildLoadOrder() {
    const order = [];
    const added = new Uint8Array(TOTAL_FRAMES);

    const push = (i) => {
      if (i >= 0 && i < TOTAL_FRAMES && !added[i]) {
        added[i] = 1;
        order.push(i);
      }
    };

    push(0);
    push(TOTAL_FRAMES - 1);
    for (const step of [16, 8, 4, 2, 1]) {
      for (let i = 0; i < TOTAL_FRAMES; i += step) push(i);
    }
    return order;
  }

  function loadFrame(index) {
    return new Promise((resolve) => {
      const img = new Image();
      let triedFallback = false;
      img.decoding = 'async';
      img.src = frameUrl(index);

      const finish = () => {
        frames[index] = img;
        loadedCount++;
        if (index === 0 || Math.abs(index - currentFrame) <= 2 || loadedCount % 8 === 0) {
          dirty = true;
          wake();
        }
        resolve();
      };

      img.onload = () => {
        if (typeof img.decode === 'function') {
          img.decode().then(finish, finish);
        } else {
          finish();
        }
      };
      img.onerror = () => {
        if (!triedFallback && STEP > 1) {
          triedFallback = true;
          img.src = frameFallback(index);
        } else {
          resolve();
        }
      };
    });
  }

  async function preloadAll() {
    const queue = buildLoadOrder();
    await loadFrame(queue.shift());
    dirty = true;
    render();

    let cursor = 0;
    const worker = async () => {
      while (cursor < queue.length) {
        const idx = queue[cursor++];
        await loadFrame(idx);
      }
    };

    const workers = [];
    for (let i = 0; i < CONCURRENCY; i++) {
      workers.push(worker());
    }
    await Promise.all(workers);
    dirty = true;
    wake();
  }

  resize();
  computeTarget();
  currentFrame = targetFrame;

  let lastW = window.innerWidth;
  let lastH = window.innerHeight;
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    // ignora a barra de endereço do celular (só a altura muda um pouco)
    if (coarse && w === lastW && Math.abs(h - lastH) < 200) { computeTarget(); return; }
    lastW = w;
    lastH = h;
    resize();
    computeTarget();
    wake();
  }, { passive: true });

  window.addEventListener('scroll', () => {
    computeTarget();
    updateNavState();
    wake();
  }, { passive: true });

  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => computeTarget());
    ro.observe(document.body);
  }

  preloadAll();
  requestAnimationFrame(tick);
  } catch (err) {
    // se a animação falhar, o restante do site continua funcionando
    console.warn('Animação de fundo indisponível:', err);
  }

  /* =========================================================
     2. NAVBAR, SCROLLSPY E MENU MOBILE
     ========================================================= */
  const navbar = document.getElementById('navbar');
  const navLinks = document.getElementById('navLinks');
  const menuToggle = document.getElementById('menuToggle');
  const navAnchors = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));
  const observedSections = navAnchors
    .map((a) => document.querySelector(a.getAttribute('href')))
    .filter(Boolean);

  function updateNavState() {
    if (navbar) {
      navbar.classList.toggle('scrolled', window.scrollY > 40);
    }

    const atBottom =
      window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 6;
    const probeY = window.scrollY + window.innerHeight * 0.35;
    let activeId = observedSections[0]?.id || '';
    if (atBottom && observedSections.length) {
      activeId = observedSections[observedSections.length - 1].id;
    } else {
      for (const sec of observedSections) {
        if (sec.offsetTop <= probeY) {
          activeId = sec.id;
        }
      }
    }

    navAnchors.forEach((a) => {
      const target = a.getAttribute('href').slice(1);
      a.classList.toggle('active', target === activeId);
    });
  }

  if (menuToggle && navLinks) {
    const setMenu = (open) => {
      navLinks.classList.toggle('open', open);
      menuToggle.setAttribute('aria-expanded', String(open));
      menuToggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    };
    menuToggle.addEventListener('click', () => setMenu(!navLinks.classList.contains('open')));
    navAnchors.forEach((a) => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
    document.addEventListener('click', (e) => { if (!navbar.contains(e.target)) setMenu(false); });
  }

  updateNavState();

  /* =========================================================
     3. ANIMAÇÃO DE ENTRADA DAS SEÇÕES (REVEAL)
     ========================================================= */
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reducedMotion) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: '0px 0px -40px 0px' }
    );
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  /* =========================================================
     4. NOTIFICAÇÕES INTERATIVAS (TOAST)
     ========================================================= */
  const toastEl = document.getElementById('toast');
  let toastTimer = null;

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3200);
  }

  document.querySelectorAll('[data-toast]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (el.hasAttribute('data-checkout') && CHECKOUT_URL) {
        window.location.href = CHECKOUT_URL;
        return;
      }
      const href = el.getAttribute('href');
      if (!href || href === '#') e.preventDefault();
      showToast(el.dataset.toast);
    });
    if (el.getAttribute('role') === 'button') {
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); }
      });
    }
  });
})();
