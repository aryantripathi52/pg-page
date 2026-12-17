/* Scroll-driven animations, progress indicator, and infinite photo marquee for SAMPLE PG. */
(() => {
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const style = document.createElement('style');
  style.textContent = `
    html, body {
      overflow-x: clip;
      -webkit-tap-highlight-color: rgba(16, 52, 166, 0.12);
    }
    .pg-scroll-progress {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: 3px;
      z-index: 60;
      pointer-events: none;
      transform-origin: left center;
      transform: scaleX(0);
      background: linear-gradient(90deg, #1034A6 0%, #3457D5 60%, #60A5FA 100%);
      transition: transform 80ms linear;
    }
    header.pg-scrolled {
      box-shadow: 0 8px 24px -12px rgba(8, 37, 103, 0.16);
    }
    [data-pg-reveal] {
      opacity: 0;
      transform: translate3d(0, 22px, 0);
      transition: opacity 620ms cubic-bezier(0.22, 1, 0.36, 1), transform 620ms cubic-bezier(0.22, 1, 0.36, 1);
      will-change: opacity, transform;
    }
    [data-pg-reveal="left"] {
      transform: translate3d(-24px, 0, 0);
    }
    [data-pg-reveal="right"] {
      transform: translate3d(24px, 0, 0);
    }
    [data-pg-reveal].is-visible {
      opacity: 1;
      transform: translate3d(0, 0, 0);
    }
    .pg-interactive-card {
      transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 260ms ease, border-color 200ms ease;
    }
    .pg-interactive-card:hover {
      transform: translateY(-4px);
      box-shadow: 0 14px 30px -16px rgba(8, 37, 103, 0.22);
    }
    .pg-img-zoom {
      overflow: hidden;
    }
    .pg-img-zoom img {
      transition: transform 520ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .pg-interactive-card:hover .pg-img-zoom img,
    .pg-marquee-card:hover img {
      transform: scale(1.04);
    }
    .pg-marquee {
      position: relative;
      overflow: hidden;
      width: 100%;
      -webkit-mask-image: linear-gradient(to right, transparent 0%, #000 6%, #000 94%, transparent 100%);
      mask-image: linear-gradient(to right, transparent 0%, #000 6%, #000 94%, transparent 100%);
    }
    .pg-marquee-track {
      display: flex;
      gap: 20px;
      width: max-content;
      animation: pg-marquee-scroll 36s linear infinite;
      will-change: transform;
    }
    .pg-marquee-track.pg-marquee-reverse {
      animation-direction: reverse;
      animation-duration: 42s;
    }
    .pg-marquee:hover .pg-marquee-track {
      animation-play-state: paused;
    }
    .pg-marquee-card {
      transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1), border-color 200ms ease, box-shadow 260ms ease;
    }
    .pg-marquee-card:hover {
      transform: translateY(-4px);
      box-shadow: 0 14px 28px -16px rgba(8, 37, 103, 0.25);
    }
    .pg-marquee-card img {
      transition: transform 520ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    @keyframes pg-marquee-scroll {
      0% { transform: translate3d(0, 0, 0); }
      100% { transform: translate3d(-50%, 0, 0); }
    }
    @media (max-width: 767px) {
      [data-pg-reveal="left"],
      [data-pg-reveal="right"] {
        transform: translate3d(0, 18px, 0);
      }
      .pg-marquee {
        -webkit-mask-image: linear-gradient(to right, transparent 0%, #000 3%, #000 97%, transparent 100%);
        mask-image: linear-gradient(to right, transparent 0%, #000 3%, #000 97%, transparent 100%);
      }
      .pg-marquee-track {
        gap: 14px;
        animation-duration: 30s;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .pg-scroll-progress { display: none; }
      [data-pg-reveal] { opacity: 1 !important; transform: none !important; transition: none !important; }
      .pg-marquee-track { animation: none !important; }
      .pg-interactive-card:hover, .pg-marquee-card:hover { transform: none; }
    }
  `;
  document.head.appendChild(style);

  function init() {
    // 1. Scroll progress bar
    const progress = document.createElement('div');
    progress.className = 'pg-scroll-progress';
    progress.setAttribute('aria-hidden', 'true');
    document.body.appendChild(progress);

    // 2. Tag sections, headings, and cards across main for scroll reveal
    const revealTargets = [];
    document.querySelectorAll('main section').forEach((sec, secIdx) => {
      const heroSide = secIdx === 0 ? sec.querySelectorAll('.lg\\:col-span-6') : [];
      if (heroSide.length === 2) {
        heroSide[0].setAttribute('data-pg-reveal', 'left');
        heroSide[1].setAttribute('data-pg-reveal', 'right');
        heroSide[1].style.transitionDelay = '110ms';
        revealTargets.push(heroSide[0], heroSide[1]);
      }

      sec.querySelectorAll('h1, h2, article, figure, details, .grid > div').forEach((el) => {
        if (el.closest('#visit-modal') || el.closest('.pg-marquee') || el.hasAttribute('data-pg-reveal')) return;
        // Skip tiny inner flex wrappers inside hero right frame
        if (el.closest('.lg\\:col-span-6') && secIdx === 0) return;
        el.setAttribute('data-pg-reveal', 'up');
        revealTargets.push(el);
      });
    });

    // Stagger siblings inside grids
    document.querySelectorAll('main .grid').forEach((grid) => {
      const items = [...grid.children].filter((c) => c.hasAttribute('data-pg-reveal'));
      items.forEach((item, i) => {
        item.style.transitionDelay = Math.min(i * 75, 360) + 'ms';
      });
    });

    // Card hover lift + zoom wrappers
    document.querySelectorAll('main article, main figure').forEach((card) => {
      card.classList.add('pg-interactive-card');
      const img = card.querySelector('img');
      if (img && img.parentElement && !img.parentElement.classList.contains('pg-img-zoom')) {
        const wrap = document.createElement('div');
        wrap.className = 'pg-img-zoom rounded-sm';
        img.parentNode.insertBefore(wrap, img);
        wrap.appendChild(img);
      }
    });

    // Footer reveal + mobile sticky bottom CTA bar clearance
    const footer = document.querySelector('footer');
    if (footer) {
      footer.classList.add('pb-20', 'md:pb-0');
      footer.querySelectorAll('.md\\:col-span-4, .md\\:col-span-3, .md\\:col-span-2').forEach((col, i) => {
        col.setAttribute('data-pg-reveal', 'up');
        col.style.transitionDelay = (i * 70) + 'ms';
        revealTargets.push(col);
      });
    }

    // Sticky mobile quick-action bar (Call, WhatsApp, Book Visit) on phone screens
    if (!document.getElementById('pg-mobile-bar')) {
      const bar = document.createElement('div');
      bar.id = 'pg-mobile-bar';
      bar.className = 'md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/95 backdrop-blur border-t border-border-slate px-3 py-2 grid grid-cols-3 gap-2 shadow-[0_-6px_20px_-8px_rgba(8,37,103,0.18)]';
      bar.innerHTML =
        '<a href="tel:+919800000000" class="inline-flex items-center justify-center gap-1.5 min-h-[42px] rounded-sm border border-border-slate bg-surface-alt text-primary font-label text-label-sm active:scale-95 transition-transform">' +
          '<span class="material-symbols-outlined text-title-md text-accent" aria-hidden="true">call</span>' +
          '<span>Call</span>' +
        '</a>' +
        '<a href="https://wa.me/919800000000" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center gap-1.5 min-h-[42px] rounded-sm border border-emerald-200 bg-emerald-50 text-emerald-800 font-label text-label-sm active:scale-95 transition-transform">' +
          '<span class="material-symbols-outlined text-title-md text-emerald-700" aria-hidden="true">chat</span>' +
          '<span>WhatsApp</span>' +
        '</a>' +
        '<button type="button" id="pg-mobile-book-btn" class="inline-flex items-center justify-center gap-1.5 min-h-[42px] rounded-sm bg-secondary text-on-secondary font-label text-label-sm active:scale-95 transition-transform">' +
          '<span class="material-symbols-outlined text-title-md" aria-hidden="true">event_available</span>' +
          '<span>Book Visit</span>' +
        '</button>';
      document.body.appendChild(bar);
      const bookBtn = document.getElementById('pg-mobile-book-btn');
      if (bookBtn) {
        bookBtn.addEventListener('click', () => {
          if (typeof window.openVisitModal === 'function') window.openVisitModal();
        });
      }
    }

    // Duplicate marquee items once if a single track hasn't been cloned yet
    document.querySelectorAll('.pg-marquee-track[data-pg-clone="true"]').forEach((track) => {
      if (track.dataset.cloned) return;
      track.dataset.cloned = '1';
      const cloneChildren = [...track.children].map((n) => {
        const c = n.cloneNode(true);
        c.setAttribute('aria-hidden', 'true');
        return c;
      });
      cloneChildren.forEach((c) => track.appendChild(c));
    });

    if (reducedMotion) {
      revealTargets.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    // 3. IntersectionObserver for reveals + progress bars + counters
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        el.classList.add('is-visible');
        io.unobserve(el);
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -36px 0px' });

    revealTargets.forEach((el) => io.observe(el));

    document.addEventListener('click', (e) => {
      if (e.target.closest('[role="tab"]')) {
        requestAnimationFrame(() => {
          document.querySelectorAll('[role="tabpanel"]:not(.hidden) [data-pg-reveal], #reviews-grid [data-pg-reveal]').forEach((el) => {
            el.classList.add('is-visible');
          });
        });
      }
    });

    // Animate rating bars when scrolled into view
    document.querySelectorAll('[data-pg-bar]').forEach((bar) => {
      const targetW = bar.getAttribute('data-pg-bar');
      bar.style.width = '0%';
      bar.style.transition = 'width 900ms cubic-bezier(0.22, 1, 0.36, 1)';
      const barObs = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) {
          bar.style.width = targetW;
          barObs.disconnect();
        }
      }, { threshold: 0.2 });
      barObs.observe(bar);
    });

    // Animate numeric metrics cleanly
    document.querySelectorAll('[data-pg-count]').forEach((el) => {
      const finalTxt = el.textContent.trim();
      const m = finalTxt.match(/^(\d+(?:\.\d+)?)(.*)$/);
      if (!m) return;
      const target = parseFloat(m[1]);
      const suffix = m[2] || '';
      const decimals = m[1].includes('.') ? m[1].split('.')[1].length : 0;
      const cObs = new IntersectionObserver((entries) => {
        if (!entries[0].isIntersecting) return;
        cObs.disconnect();
        const start = performance.now();
        const dur = 850;
        const step = (now) => {
          const t = Math.min(1, (now - start) / dur);
          const eased = 1 - Math.pow(1 - t, 3);
          const val = (target * eased).toFixed(decimals);
          el.textContent = val + suffix;
          if (t < 1) requestAnimationFrame(step);
          else el.textContent = finalTxt;
        };
        requestAnimationFrame(step);
      }, { threshold: 0.3 });
      cObs.observe(el);
    });

    // 4. Scroll-linked progress, sticky header shadow, hero depth, & marquee velocity boost
    const header = document.querySelector('header');
    const parallaxEls = [...document.querySelectorAll('[data-pg-parallax]')];
    let lastY = window.scrollY;
    let boostTimer = null;
    let ticking = false;

    const setMarqueeRate = (rate) => {
      document.querySelectorAll('.pg-marquee-track').forEach((track) => {
        track.getAnimations().forEach((anim) => {
          try { anim.playbackRate = rate; } catch {}
        });
      });
    };

    const onScroll = () => {
      const y = window.scrollY;
      const delta = Math.abs(y - lastY);
      lastY = y;

      if (delta > 2) {
        const rate = Math.min(2.6, 1 + delta * 0.03);
        setMarqueeRate(rate);
        clearTimeout(boostTimer);
        boostTimer = setTimeout(() => setMarqueeRate(1), 140);
      }

      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        progress.style.transform = `scaleX(${Math.min(1, Math.max(0, window.scrollY / max))})`;
        if (header) header.classList.toggle('pg-scrolled', window.scrollY > 12);

        parallaxEls.forEach((el) => {
          const rect = el.getBoundingClientRect();
          const vh = window.innerHeight || 800;
          if (rect.bottom > 0 && rect.top < vh) {
            const center = (rect.top + rect.height / 2 - vh / 2) / vh;
            el.style.transform = `translate3d(0, ${(center * -18).toFixed(1)}px, 0)`;
          }
        });
        ticking = false;
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
