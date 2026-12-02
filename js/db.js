/* 保存庫（IndexedDB＝ブラウザ内の保存庫）。起動時に全部読み、変更は1件ずつ書き込む */
window.K = window.K || {};
(() => {
  const NAME = 'kintore', VER = 1;
  const STORES = ['meta', 'exercises', 'menus', 'sessions'];
  let db = null;

  function open() {
    return new Promise((ok, ng) => {
      const r = indexedDB.open(NAME, VER);
      r.onupgradeneeded = e => {
        const d = r.result;
        /* 版1：最初の形。版を上げる時はここに「oldVersion < 2 なら…」を足して移し替える */
        if (e.oldVersion < 1) {
          d.createObjectStore('meta', { keyPath: 'k' });
          d.createObjectStore('exercises', { keyPath: 'id' });
          d.createObjectStore('menus', { keyPath: 'id' });
          d.createObjectStore('sessions', { keyPath: 'id' });
        }
      };
      r.onsuccess = () => {
        db = r.result;
        /* 新しい版が開かれたら、古い画面は閉じて読み直す */
        db.onversionchange = () => { db.close(); location.reload(); };
        ok(db);
      };
      r.onerror = () => ng(r.error);
      r.onblocked = () => ng(new Error('ほかの画面が保存庫を使っています。アプリを閉じて開き直してください'));
    });
  }
  const done = t => new Promise((ok, ng) => {
    t.oncomplete = () => ok();
    t.onerror = () => ng(t.error);
    t.onabort = () => ng(t.error || new Error('保存が中断されました'));
  });
  /* 処理を始める。iPhoneで長く裏に回すと接続が切れていることがあるので、始められない時は開き直す（まだ何もしていないので安全） */
  async function begin(stores, mode) {
    try { return db.transaction(stores, mode); }
    catch (e) { try { db.close(); } catch (_) { } await open(); return db.transaction(stores, mode); }
  }
  async function all(store) {
    const t = await begin(store, 'readonly'), r = t.objectStore(store).getAll();
    await done(t); return r.result;
  }
  /* 書き込み。iPhoneで長く裏に回すと接続が切れることがあるので、失敗したら開き直して1回だけやり直す */
  async function write(store, fn) {
    try { const t = db.transaction(store, 'readwrite'); fn(t.objectStore(store)); return await done(t); }
    catch (e) {
      try { db.close(); } catch (_) { }
      await open();
      const t = db.transaction(store, 'readwrite'); fn(t.objectStore(store)); return done(t);
    }
  }
  /* 書き込み中のもの（読み直す前に終わるのを待つ） */
  const pend = new Set();
  const track = p => { pend.add(p); const off = () => pend.delete(p); p.then(off, off); return p; };
  const idle = () => Promise.all([...pend].map(p => p.catch(() => { })));
  const put = (store, v) => track(write(store, os => os.put(v)));
  const del = (store, id) => track(write(store, os => os.delete(id)));
  /* 全部を1回の処理で入れ替える。途中で失敗したら何も変わらない（接続が切れていたら開き直してから始める） */
  async function replaceAll(data) {
    const t = await begin(STORES, 'readwrite');
    /* put がその場でエラーを投げても、先に予約した全消しが残らないよう取り消す */
    try { STORES.forEach(s => { const os = t.objectStore(s); os.clear(); (data[s] || []).forEach(v => os.put(v)); }); }
    catch (e) { try { t.abort(); } catch (_) { } throw e; }
    return done(t);
  }
  async function dump() { const o = {}; for (const s of STORES) o[s] = await all(s); return o; }

  K.db = { open, all, put, del, idle, replaceAll, dump, STORES, SCHEMA: VER };
})();
