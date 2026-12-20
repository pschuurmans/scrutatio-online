// Scherm wakker houden tijdens het lezen (Screen Wake Lock API).
//
// Staat altijd aan: zolang de app in het zicht is blijft het scherm wakker,
// zoals bij een videospeler. Geen instelling, geen knop.
//
// De browser geeft de lock zelf vrij zodra de pagina naar de achtergrond gaat
// (tabwissel, vergrendeld scherm, app naar achteren), dus bij terugkomst vragen
// we hem opnieuw aan.
//
// Alles is injecteerbaar (navigator/document) zodat de logica in vitest te
// testen is zonder echte browser.

export function isWakeLockSupported(nav) {
  const n = nav === undefined ? (typeof navigator !== 'undefined' ? navigator : null) : nav;
  return !!(n && n.wakeLock && typeof n.wakeLock.request === 'function');
}

// Maakt de bediening van één wake lock. enable()/disable() mogen vaak na elkaar
// worden aangeroepen; er loopt er nooit meer dan één tegelijk.
export function createWakeLock({ nav, doc } = {}) {
  const n = nav === undefined ? (typeof navigator !== 'undefined' ? navigator : null) : nav;
  const d = doc === undefined ? (typeof document !== 'undefined' ? document : null) : doc;
  const supported = isWakeLockSupported(n);

  let sentinel = null;
  let wanted = false;
  let listening = false;

  function visible() {
    return !d || d.visibilityState === 'visible';
  }

  async function acquire() {
    if (!supported || !wanted || sentinel || !visible()) return;
    try {
      const s = await n.wakeLock.request('screen');
      // Tijdens het wachten uitgezet? Dan meteen weer vrijgeven.
      if (!wanted) {
        try {
          await s.release();
        } catch {
          // al vrijgegeven
        }
        return;
      }
      sentinel = s;
      // De browser laat de lock los bij naar-de-achtergrond; de volgende
      // visibility-wissel vraagt hem opnieuw aan.
      if (typeof s.addEventListener === 'function') {
        s.addEventListener('release', () => {
          sentinel = null;
        });
      }
    } catch {
      // NotAllowedError e.d.: geen lock, maar de app blijft gewoon werken.
      sentinel = null;
    }
  }

  function onVisibilityChange() {
    if (visible()) acquire();
  }

  function startListening() {
    if (listening || !d || typeof d.addEventListener !== 'function') return;
    d.addEventListener('visibilitychange', onVisibilityChange);
    listening = true;
  }

  function stopListening() {
    if (!listening || !d || typeof d.removeEventListener !== 'function') return;
    d.removeEventListener('visibilitychange', onVisibilityChange);
    listening = false;
  }

  return {
    supported,
    isOn: () => wanted,

    async enable() {
      if (!supported) return false;
      wanted = true;
      startListening();
      await acquire();
      return !!sentinel;
    },

    async disable() {
      wanted = false;
      stopListening();
      const s = sentinel;
      sentinel = null;
      if (s) {
        try {
          await s.release();
        } catch {
          // al vrijgegeven
        }
      }
    },
  };
}
