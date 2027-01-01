/**
 * DHARTI - PWA & Android Installation Controller
 * Manages Service Worker registration, deferred installation prompts,
 * and seamless "Install App" triggers for mobile & desktop evaluators.
 */

(function () {
  let deferredPrompt = null;

  // 1. Service Worker Management (not on localhost, where it hides changes, nor in the Android app, which
  // already carries these files)
  const isLocalhost = (location.hostname === 'localhost' || location.hostname === '127.0.0.1');
  const isNativeApp = navigator.userAgent.includes('DHARTI_NATIVE_APP');
  if ('serviceWorker' in navigator) {
    if (isLocalhost || isNativeApp) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const reg of registrations) {
          reg.unregister();
        }
      });
      if ('caches' in window) {
        caches.keys().then((keys) => {
          for (const key of keys) {
            caches.delete(key);
          }
        });
      }
    } else {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./service-worker.js')
          .then((reg) => {
            console.log('[DHARTI PWA] Service Worker successfully registered. Scope:', reg.scope);
            reg.update();
          })
          .catch((err) => {
            console.warn('[DHARTI PWA] Service Worker registration failed:', err);
          });
      });
    }
  }

  // 2. Intercept BeforeInstallPrompt Event
  window.addEventListener('beforeinstallprompt', (e) => {
    // Prevent standard mini-infobar
    e.preventDefault();
    deferredPrompt = e;
    console.log('[DHARTI PWA] Captured beforeinstallprompt event.');

    // Reveal Install Button in UI
    const installBtn = document.getElementById('pwa-install-btn');
    if (installBtn) {
      installBtn.style.display = 'inline-flex';
    }

    // Also show mobile installation banner if on small screen
    const mobileBanner = document.getElementById('pwa-mobile-banner');
    if (mobileBanner && !sessionStorage.getItem('dharti_pwa_dismissed') && window.innerWidth <= 768) {
      mobileBanner.style.display = 'flex';
    }
  });

  // 3. User Clicks "Install Mobile App"
  window.triggerPwaInstall = async function () {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      console.log('[DHARTI PWA] User installation choice:', outcome);
      if (outcome === 'accepted') {
        const installBtn = document.getElementById('pwa-install-btn');
        if (installBtn) installBtn.style.display = 'none';
        const mobileBanner = document.getElementById('pwa-mobile-banner');
        if (mobileBanner) mobileBanner.style.display = 'none';
      }
      deferredPrompt = null;
    } else {
      // Show informational modal for manual installation or iOS
      showManualInstallModal();
    }
  };

  // 4. Handle Successful Installation
  window.addEventListener('appinstalled', () => {
    console.log('[DHARTI PWA] Application installed successfully on device!');
    const installBtn = document.getElementById('pwa-install-btn');
    if (installBtn) installBtn.style.display = 'none';
    const mobileBanner = document.getElementById('pwa-mobile-banner');
    if (mobileBanner) mobileBanner.style.display = 'none';

    // Show toast
    if (window.showToast) {
      window.showToast('DHARTI Mobile App installed! Launch it from your home screen.', 'success');
    }
  });

  // 5. Dismiss Mobile Banner
  window.dismissPwaBanner = function () {
    const mobileBanner = document.getElementById('pwa-mobile-banner');
    if (mobileBanner) {
      mobileBanner.style.display = 'none';
      sessionStorage.setItem('dharti_pwa_dismissed', 'true');
    }
  };

  // 6. Manual Install / QR Modal
  function showManualInstallModal() {
    let modal = document.getElementById('pwa-instructions-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'pwa-instructions-modal';
      modal.className = 'modal-backdrop';
      modal.innerHTML = `
        <div class="modal-dialog" style="max-width: 480px; text-align: center;">
          <div class="modal-header">
            <h3 style="display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 1.1rem; color: #002147;">
              <span>📲</span> Install DHARTI Mobile App
            </h3>
            <button class="modal-close-btn" onclick="document.getElementById('pwa-instructions-modal').style.display='none'">&times;</button>
          </div>
          <div class="modal-body" style="padding: 20px; font-size: 0.9rem; color: #334155; line-height: 1.5;">
            <img src="assets/icons/icon-192.png" alt="DHARTI App Icon" style="width: 72px; height: 72px; border-radius: 16px; margin: 0 auto 14px; display: block; box-shadow: 0 4px 12px rgba(0,33,71,0.15);">
            <p style="font-weight: 700; color: #002147; margin-bottom: 8px;">
              National Land Acquisition Evidentiary Vault
            </p>
            <p style="margin-bottom: 14px; font-size: 0.82rem; color: #64748b;">
              Department of Land Resources (DoLR), Ministry of Rural Development | PM GatiShakti
            </p>
            <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; text-align: left; font-size: 0.82rem; margin-bottom: 16px;">
              <strong>On Android (Chrome / Edge):</strong><br>
              Tap the browser menu <strong>⋮</strong> and select <strong>"Add to Home screen"</strong> or <strong>"Install app"</strong>.<br><br>
              <strong>On iOS (Safari):</strong><br>
              Tap the Share button <strong>⎋</strong> and select <strong>"Add to Home Screen" [+]</strong>.<br><br>
              <strong>Native Android APK:</strong><br>
              Open the <code>android/</code> directory to build or deploy the native Android APK package directly to your phone.
            </div>
            <button class="btn-gov-primary" style="width: 100%; justify-content: center;" onclick="document.getElementById('pwa-instructions-modal').style.display='none'">
              Got It / समझ गया
            </button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }
    modal.style.display = 'flex';
  }
})();
