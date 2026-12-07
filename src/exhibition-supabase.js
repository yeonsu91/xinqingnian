import { exhibitionPayload, publicationUUID, restoreExhibitionPublication } from './exhibition-publication.js';

const consent = 'room05-consent-v1';
const visitInterval = 15000;
const locallyRestricted = new Set(['22023', '42501', 'PT429', '429', 'captcha_failed', 'over_request_rate_limit']);
const serverStates = new Set(['published', 'withdrawn', 'hidden']);

function readConfig() {
  const review = location.hostname === '127.0.0.1' && location.port === '4332';
  const configFile = review ? '/room05-qa-supabase.json' : '/room05-supabase.json';
  return fetch(configFile, { cache: 'no-store' })
    .then(response => response.ok ? response.json() : null);
}

function defaultSdk() {
  return new Promise((resolve, reject) => {
    if (window.supabase?.createClient) return resolve(window.supabase.createClient);
    const script = document.createElement('script');
    script.src = '/vendor/supabase-2.120.0.js';
    script.onload = () => window.supabase?.createClient ? resolve(window.supabase.createClient) : reject(Error('SDK'));
    script.onerror = () => reject(Error('SDK'));
    document.head.append(script);
  });
}

export function createRoom05Service({ configure = readConfig, loadSdk = defaultSdk, interval = visitInterval } = {}) {
  let config;
  let client;
  const refreshers = new Set();

  function configuration() {
    config ??= Promise.resolve().then(configure).then(value => {
      if (!/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/i.test(value?.url)
        || !/^sb_publishable_[a-z0-9_-]+$/i.test(value?.publishableKey)) return null;
      return value;
    }).catch(() => null);
    return config;
  }

  async function connect() {
    const settings = await configuration();
    if (!settings) throw Error('ROOM 05 공개 연결을 준비 중입니다.');
    client ??= Promise.resolve().then(loadSdk).then(createClient => createClient(settings.url, settings.publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'room05-supabase-auth' },
    })).catch(error => { client = undefined; throw error; });
    return client;
  }

  async function rpc(name, data, signal) {
    const supabase = await connect();
    signal?.throwIfAborted();
    let call = supabase.rpc(name, data);
    if (signal) call = call.abortSignal(signal);
    const result = await call;
    if (result.error) throw result.error;
    return result.data;
  }

  async function session({ create = false, signal } = {}) {
    const supabase = await connect();
    const signIn = async () => {
      signal?.throwIfAborted();
      const found = await supabase.auth.getSession();
      if (found.error) throw found.error;
      if (found.data.session?.user?.is_anonymous === true) return found.data.session;
      if (found.data.session || !create) return null;
      const signup = await supabase.auth.signInAnonymously();
      if (signup.error) throw signup.error;
      return signup.data.session?.user?.is_anonymous === true ? signup.data.session : null;
    };
    if (create && globalThis.navigator?.locks) {
      return navigator.locks.request('room05-create-anonymous', { signal }, signIn);
    }
    return signIn();
  }

  async function mine(id, signal) {
    return rpc('room05_mine', { target_id: id }, signal);
  }

  async function status(id, { known = false, signal } = {}) {
    if (!await configuration()) return { status: 'unavailable' };
    try {
      if (!await session({ signal })) return { status: known ? 'lost' : 'missing', version: 0 };
      const current = await mine(id, signal);
      if (!current) return { status: known ? 'lost' : 'missing', version: 0 };
      return current;
    } catch { return { status: 'unavailable' }; }
  }

  async function apply(id, operation, version, { edition, requestId, signal } = {}) {
    const value = await rpc('room05_change', {
      target_id: id, expected: version, request_id: requestId ?? crypto.randomUUID(), operation,
      ...(operation === 'withdraw' ? {} : { consent }),
      ...(edition ? { edition } : {}),
    }, signal);
    if (value?.publicationId === id && serverStates.has(value.status)) {
      for (const refresh of refreshers) refresh();
    }
    return value;
  }

  function failure(error) {
    const code = String(error?.code ?? error?.status ?? '');
    return { status: locallyRestricted.has(code) ? 'rejected' : 'unconfirmed', code };
  }

  async function register(publication, { requestId, signal } = {}) {
    let edition;
    try { edition = exhibitionPayload(publication); }
    catch { return { status: 'rejected', code: 'edition' }; }

    try {
      if (!await session({ create: true, signal })) return { status: 'rejected', code: 'ownership' };
      const current = await mine(publication.id, signal);
      if (current) return current;
      return await apply(publication.id, 'register', 0, { edition, requestId, signal });
    } catch (error) { return failure(error); }
  }

  async function change(publication, operation, version, { signal } = {}) {
    if (operation === 'register') return register(publication, { signal });
    try {
      if (!await session({ signal })) return { status: 'lost' };
      return await apply(publication.id, operation, version, { signal });
    } catch (error) { return failure(error); }
  }

  async function list(signal) {
    const result = [];
    let cursor = null;
    for (;;) {
      const rows = await rpc('room05_list', { after_id: cursor }, signal);
      if (!Array.isArray(rows)) throw Error('전시 목록');
      result.push(...rows);
      if (rows.length < 100) return result;
      const last = rows.at(-1)?.id;
      if (!publicationUUID.test(last) || last === cursor) throw Error('전시 목록 페이지');
      cursor = last;
    }
  }

  function subscribe({ onSnapshot, onError, signal }) {
    let timer;
    let revision = 0;
    let busy = false;
    let again = false;
    let retry = interval;
    const hidden = () => typeof document !== 'undefined' && document.hidden;
    async function poll() {
      if (signal.aborted || hidden()) return;
      clearTimeout(timer);
      if (busy) { again = true; return; }
      busy = true;
      let connected = false;
      try {
        if (!await configuration()) { if (!signal.aborted) onError({ revision: ++revision }); return; }
        connected = true;
        const issues = await list(AbortSignal.any([signal, AbortSignal.timeout(7000)]));
        if (!signal.aborted) onSnapshot({ revision: ++revision, issues });
        retry = interval;
      } catch {
        if (!signal.aborted) onError({ revision: ++revision });
        retry = Math.min(retry * 2, 60000);
      } finally {
        busy = false;
        if (connected && !signal.aborted && !hidden()) {
          timer = setTimeout(poll, again ? 0 : retry);
          again = false;
        }
      }
    }
    const wake = () => { if (!hidden()) void poll(); else clearTimeout(timer); };
    const refresh = () => { void poll(); };
    refreshers.add(refresh);
    globalThis.document?.addEventListener('visibilitychange', wake);
    globalThis.window?.addEventListener('online', wake);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      refreshers.delete(refresh);
      globalThis.document?.removeEventListener('visibilitychange', wake);
      globalThis.window?.removeEventListener('online', wake);
    }, { once: true });
    void poll();
  }

  async function read(id, { signal }) {
    if (!publicationUUID.test(id)) return null;
    const edition = await rpc('room05_read', { target_id: id }, AbortSignal.any([signal, AbortSignal.timeout(7000)]));
    return edition ? restoreExhibitionPublication(id, edition) : null;
  }

  return { configured: async () => Boolean(await configuration()), register, status, change, catalog: { subscribe, read } };
}
