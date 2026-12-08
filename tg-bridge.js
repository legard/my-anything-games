// Lightweight Telegram Mini App bridge for my-anything-games (safe no-op in regular browsers).
// Supports asynchronous loading of telegram-web-app.js without blocking game startup (F1).
(() => {
  let initialized = false;

  const initBridge = () => {
    if (initialized) return;
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initBridge, { once: true });
      return;
    }

    const tg = window.Telegram && window.Telegram.WebApp;
    const inTelegram = Boolean(tg && (tg.initData || (tg.platform && tg.platform !== 'unknown')));
    if (!inTelegram) {
      if (tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.language_code) {
        if (typeof window.__GA_SYNC_TG_LOCALE__ === 'function') window.__GA_SYNC_TG_LOCALE__();
      }
      return;
    }
    initialized = true;

    document.documentElement.classList.add('tg-mini-app');
    if (document.body) document.body.classList.add('tg-mini-app');

    try {
      tg.ready();
      tg.expand();
      if (typeof tg.disableVerticalSwipes === 'function') tg.disableVerticalSwipes();
      if (typeof tg.setHeaderColor === 'function') tg.setHeaderColor('#e3a94b');
      if (typeof tg.setBackgroundColor === 'function') tg.setBackgroundColor('#e3a94b');
    } catch (_) { /* ignore unsupported client versions */ }

    const syncViewport = () => {
      const h = tg.viewportStableHeight || tg.viewportHeight || window.innerHeight;
      if (h) document.documentElement.style.setProperty('--tg-vh', `${Math.round(h)}px`);
      const safeBottom = (tg.contentSafeAreaInset && tg.contentSafeAreaInset.bottom)
        || (tg.safeAreaInset && tg.safeAreaInset.bottom)
        || 0;
      document.documentElement.style.setProperty('--tg-safe-bottom', `${Math.round(safeBottom)}px`);
      window.dispatchEvent(new Event('resize'));
    };
    syncViewport();
    if (typeof tg.onEvent === 'function') {
      tg.onEvent('viewportChanged', syncViewport);
      tg.onEvent('safeAreaChanged', syncViewport);
      tg.onEvent('contentSafeAreaChanged', syncViewport);
    }

    // Deep-link routing from ?startapp=<param> on the hub page
    const isGamePage = /\/(skill-grill|smart-zone-sprint)\/?/.test(location.pathname);
    const searchParams = new URLSearchParams(location.search);
    const rawLang = (searchParams.get('lang') || '').trim().toLowerCase();
    const validLang = rawLang === 'ru' || rawLang === 'en' ? rawLang : '';
    const startParam = (tg.initDataUnsafe && tg.initDataUnsafe.start_param)
      || searchParams.get('tgWebAppStartParam')
      || '';

    if (!isGamePage && startParam) {
      const lvlMatch = startParam.match(/^level[-_]?(\d{1,2})$/i);
      if (lvlMatch) {
        location.replace(`./skill-grill/?level=${lvlMatch[1]}${validLang ? `&lang=${validLang}` : ''}`);
        return;
      }
      if (startParam === 'skill-grill' || startParam === 'smart-zone-sprint') {
        location.replace(`./skill-grill/${validLang ? `?lang=${validLang}` : ''}`);
        return;
      }
    }

    if (typeof window.__GA_SYNC_TG_LOCALE__ === 'function') {
      window.__GA_SYNC_TG_LOCALE__();
    }

    // Native Telegram BackButton: return from game to hub
    if (tg.BackButton) {
      if (isGamePage) {
        tg.BackButton.show();
        tg.BackButton.onClick(() => {
          location.href = '../';
        });
      } else {
        tg.BackButton.hide();
      }
    }

    // Subtle haptic feedback on button presses and real move outcomes (ignores initial render and hints)
    const haptic = tg.HapticFeedback;
    if (haptic) {
      document.addEventListener('click', (e) => {
        if (e.target && e.target.closest('button, a.btn')) {
          try { haptic.impactOccurred('light'); } catch (_) {}
        }
      }, { passive: true });

      const newsEl = document.getElementById('news');
      if (newsEl && typeof MutationObserver !== 'undefined') {
        let lastKey = '';
        new MutationObserver(() => {
          const confirmed = newsEl.getAttribute('data-ga-confirmed') || '';
          const tone = newsEl.getAttribute('data-tone') || '';
          const text = newsEl.textContent || '';
          if (!confirmed || tone === 'hint' || !text) return;
          const key = `${confirmed}|${tone}|${text}`;
          if (key === lastKey) return;
          lastKey = key;
          try {
            if (tone === 'danger') haptic.notificationOccurred('error');
            else if (tone === 'success') haptic.notificationOccurred('success');
          } catch (_) {}
        }).observe(newsEl, { childList: true, subtree: true, characterData: true, attributes: true });
      }
    }
  };

  window.__TG_BRIDGE_INIT__ = initBridge;
  initBridge();

  // If telegram-web-app.js is still loading asynchronously, attach to its load event too
  const sdkScript = document.querySelector('script[src*="telegram-web-app.js"]');
  if (sdkScript && !initialized) {
    sdkScript.addEventListener('load', initBridge, { once: true });
  }
})();
