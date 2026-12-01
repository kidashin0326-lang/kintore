/* バックアップの書き出し・読み込み（中身の確認まで。置き換えは設定画面から） */
window.K = window.K || {};
(() => {
  /* 今の記録を1つのまとまりに（画面の状態から作るので待ち時間なし＝共有シートをすぐ開ける） */
  function build() {
    const S = K.S;
    return {
      app: 'kintore', schema: K.db.SCHEMA, ver: K.VER, exportedAt: new Date().toISOString(),
      data: {
        meta: [{ k: 'settings', v: S.meta.settings }, { k: 'backupAt', v: S.meta.backupAt }],
        exercises: [...S.ex.values()], menus: S.menus, sessions: S.sessions
      }
    };
  }
  function fileOf(obj, prefix = 'kintore-backup') {
    const name = `${prefix}-${K.coach.ymd()}.json`;
    return new File([JSON.stringify(obj)], name, { type: 'application/json' });
  }
  /* 共有シート（iPhoneは「ファイルに保存」）。使えない端末（PC）はダウンロード。
     返す値 'share'=共有で保存 / 'download'=ダウンロードで保存 / 'fail'=共有が失敗（保存されたか分からない） / false=やめた */
  async function save(file) {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return 'share'; }
      catch (e) { if (e && e.name === 'AbortError') return false; return 'fail'; }
    }
    const a = document.createElement('a'), u = URL.createObjectURL(file);
    a.href = u; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 10000);
    return 'download';
  }

  /* 読み込んだファイルの中身を確かめる。返す値 { ok, msg } か { ok, obj, counts, at, older } */
  function check(text) {
    let o;
    try { o = JSON.parse(text); } catch (_) { return { ok: false, msg: 'ファイルが読めませんでした（壊れているか、バックアップのファイルではありません）' }; }
    if (!o || o.app !== 'kintore' || !o.data) return { ok: false, msg: 'このアプリのバックアップではありません' };
    if (typeof o.schema !== 'number' || o.schema > K.db.SCHEMA) return { ok: false, msg: '新しい版のアプリで作られたファイルです。アプリを更新してから読み込んでください' };
    for (const s of K.db.STORES) if (!Array.isArray(o.data[s])) return { ok: false, msg: 'ファイルの中身が足りません' };
    const bad = o.data.sessions.some(s => !s || !s.id || !/^\d{4}-\d{2}-\d{2}$/.test(s.date || '') || !Array.isArray(s.items) || s.items.some(it => !it || !it.ex || !Array.isArray(it.sets) || it.sets.some(x => !x || typeof x !== 'object')))
      || o.data.exercises.some(e => !e || !e.id || typeof e.name !== 'string' || !e.name || !K.TY[e.type]) || o.data.menus.some(m => !m || !m.id || !Array.isArray(m.ex));
    if (bad) return { ok: false, msg: 'ファイルの中身に読めない部分があります' };
    const days = new Set(o.data.sessions.filter(s => (s.items || []).some(it => (it.sets || []).some(x => x.done))).map(s => s.date)).size;
    const newest = Math.max(0, ...K.S.sessions.map(s => s.lastAt || 0));
    const at = Date.parse(o.exportedAt) || 0;
    return {
      ok: true, obj: o, at,
      counts: { days, ex: o.data.exercises.filter(e => !e.deleted).length, menus: o.data.menus.length },
      older: newest > at
    };
  }

  K.backup = { build, fileOf, save, check };
})();
