import { describe, it, expect } from 'vitest';
import { createWakeLock, isWakeLockSupported } from './wakeLock.js';

function makeSentinel(type = 'screen') {
  const listeners = [];
  const sentinel = {
    type,
    released: false,
    addEventListener(name, fn) {
      listeners.push([name, fn]);
    },
    async release() {
      sentinel.released = true;
      for (const [name, fn] of listeners) if (name === 'release') fn();
    },
    // De browser laat de lock los zonder dat wij erom vroegen (pagina verborgen).
    fireSystemRelease() {
      for (const [name, fn] of listeners) if (name === 'release') fn();
    },
  };
  return sentinel;
}

function makeNav({ fail = false } = {}) {
  const sentinels = [];
  return {
    sentinels,
    requests: 0,
    wakeLock: {
      async request(type) {
        this.owner.requests += 1;
        if (fail) throw new Error('NotAllowedError');
        const s = makeSentinel(type);
        sentinels.push(s);
        return s;
      },
    },
  };
}

function makeDoc(state = 'visible') {
  const listeners = [];
  return {
    visibilityState: state,
    addEventListener(name, fn) {
      listeners.push([name, fn]);
    },
    removeEventListener(name, fn) {
      const i = listeners.findIndex(([n, f]) => n === name && f === fn);
      if (i >= 0) listeners.splice(i, 1);
    },
    listenerCount: () => listeners.length,
    setVisibility(next) {
      this.visibilityState = next;
      for (const [name, fn] of listeners) if (name === 'visibilitychange') fn();
    },
  };
}

function setup(opts) {
  const nav = makeNav(opts);
  nav.wakeLock.owner = nav;
  const doc = makeDoc(opts?.visibilityState);
  const lock = createWakeLock({ nav, doc });
  return { nav, doc, lock };
}

describe('isWakeLockSupported', () => {
  it('herkent een browser met wakeLock', () => {
    expect(isWakeLockSupported({ wakeLock: { request() {} } })).toBe(true);
  });

  it('is false zonder navigator of zonder wakeLock', () => {
    expect(isWakeLockSupported(null)).toBe(false);
    expect(isWakeLockSupported({})).toBe(false);
    expect(isWakeLockSupported({ wakeLock: {} })).toBe(false);
  });
});

describe('createWakeLock', () => {
  it('vraagt de lock aan bij enable en geeft hem vrij bij disable', async () => {
    const { nav, lock } = setup();
    expect(await lock.enable()).toBe(true);
    expect(nav.requests).toBe(1);
    expect(nav.sentinels[0].released).toBe(false);

    await lock.disable();
    expect(nav.sentinels[0].released).toBe(true);
  });

  it('vraagt niet twee keer aan als hij al aan staat', async () => {
    const { nav, lock } = setup();
    await lock.enable();
    await lock.enable();
    expect(nav.requests).toBe(1);
  });

  it('vraagt opnieuw aan als de pagina terugkomt', async () => {
    const { nav, doc, lock } = setup();
    await lock.enable();
    doc.setVisibility('hidden');
    nav.sentinels[0].fireSystemRelease();
    doc.setVisibility('visible');
    expect(nav.requests).toBe(2);
  });

  it('vraagt niets aan zolang de pagina verborgen is', async () => {
    const { nav, doc, lock } = setup({ visibilityState: 'hidden' });
    expect(await lock.enable()).toBe(false);
    expect(nav.requests).toBe(0);
    doc.setVisibility('visible');
    expect(nav.requests).toBe(1);
    expect(lock.isOn()).toBe(true);
  });

  it('blijft uit na disable, ook bij een visibility-wissel', async () => {
    const { nav, doc, lock } = setup();
    await lock.enable();
    await lock.disable();
    const before = nav.requests;
    doc.setVisibility('hidden');
    doc.setVisibility('visible');
    expect(nav.requests).toBe(before);
    expect(doc.listenerCount()).toBe(0);
  });

  it('laat de app werken als de browser weigert', async () => {
    const { nav, lock } = setup({ fail: true });
    expect(await lock.enable()).toBe(false);
    expect(nav.requests).toBe(1);
    await expect(lock.disable()).resolves.toBeUndefined();
  });

  it('zegt supported=false en doet niets zonder API', async () => {
    const lock = createWakeLock({ nav: {}, doc: makeDoc() });
    expect(lock.supported).toBe(false);
    expect(await lock.enable()).toBe(false);
  });

  it('geeft de lock meteen vrij als hij tijdens het wachten wordt uitgezet', async () => {
    let resolveRequest;
    const sentinel = makeSentinel();
    const nav = {
      wakeLock: {
        request: () =>
          new Promise((res) => {
            resolveRequest = () => res(sentinel);
          }),
      },
    };
    const lock = createWakeLock({ nav, doc: makeDoc() });
    const pending = lock.enable();
    await lock.disable();
    resolveRequest();
    await pending;
    expect(sentinel.released).toBe(true);
  });
});
