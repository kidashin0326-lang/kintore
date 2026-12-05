/* 起動・保存・タブ・元に戻す・自己ベスト演出・音・画面点灯 */
window.K = window.K || {};
(() => {
  /* 版番号。上げる時は index.html の ?v= と sw.js の VER も同じにする */
  K.VER = '1.0.26';

  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  K.$ = $; K.esc = esc;
  K.f = n => K.coach.f(n);

  K.I = {
    rm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    new: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
    keep: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 9h14M5 15h14"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
    go: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/></svg>'
  };

  /* 画面の状態。保存庫の中身を起動時に全部読んでここに持つ */
  const S = K.S = {
    meta: { settings: { restSec: 90, weekGoal: 3, bgSound: false }, backupAt: null },
    ex: new Map(), menus: [], sessions: [], cur: null, tab: 'today'
  };

  /* 保存（1件ずつ） */
  /* やり直しても保存できない時は、消えない知らせを出す */
  const fail = e => K.toast('保存できませんでした。アプリを閉じて開き直してください（' + ((e && e.message) || e) + '）', null, 0);
  K.saveEx = e => K.db.put('exercises', e).catch(fail);
  K.saveMenu = m => K.db.put('menus', m).catch(fail);
  K.delMenu = id => K.db.del('menus', id).catch(fail);
  K.saveSes = s => K.db.put('sessions', s).catch(fail);
  K.delSes = id => K.db.del('sessions', id).catch(fail);
  K.saveMeta = k => K.db.put('meta', { k, v: S.meta[k] }).catch(fail);

  /* 小さな道具 */
  K.rid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  K.dateJP = d => { const [y, m, dd] = d.split('-').map(Number); return `${m}月${dd}日（${'日月火水木金土'[new Date(y, m - 1, dd).getDay()]}）`; };
  K.half = v => String(v).replace(/[０-９．，]/g, c => c === '，' ? '.' : String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(',', '.');
  K.menuOf = id => S.menus.find(m => m.id === id) || null;
  K.hasDone = s => s.items.some(it => it.sets.some(x => x.done));
  K.hasRec = exId => S.sessions.some(s => s.items.some(it => it.ex === exId && it.sets.some(x => x.done)));
  /* 週の目標：今週の日数と連続週数 */
  K.week = () => K.coach.weekStats(S.sessions.filter(K.hasDone).map(s => s.date), S.meta.settings.weekGoal || 3, K.coach.ymd());
  /* 毎日の連続（休みは週1日まで途切れない） */
  K.days = () => K.coach.dayStreak(S.sessions.filter(K.hasDone).map(s => s.date), K.coach.ymd());
  /* 達成リング（c＝回数、g＝目標、px＝大きさ） */
  K.ring = (c, g, px) => {
    const r = 15.5, L = 2 * Math.PI * r, p = Math.min(1, g ? c / g : 0);
    return `<svg class="ring${c >= g ? ' full' : ''}" width="${px}" height="${px}" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="${r}" fill="none" stroke="var(--line)" stroke-width="4"/><circle cx="18" cy="18" r="${r}" fill="none" stroke="var(--pri)" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(L * p).toFixed(2)} ${L.toFixed(2)}" transform="rotate(-90 18 18)"/></svg>`;
  };
  /* そのメニューを最後にやった日（無ければ null） */
  K.lastDate = menuId => S.sessions.filter(s => s.menuId === menuId && K.hasDone(s)).reduce((m, s) => !m || s.date > m ? s.date : m, null);

  /* 元に戻す */
  let undoFn = null, undoT = 0;
  /* ms=0 なら自動で消えない（タップで閉じる） */
  K.toast = (msg, fn, ms) => {
    const t = $('#toast');
    t.innerHTML = `<span>${esc(msg)}</span>${fn ? '<button id="undo">元に戻す</button>' : ms === 0 ? '<button id="undo">閉じる</button>' : ''}`;
    t.hidden = false; K.placeToast(); requestAnimationFrame(K.placeToast);
    undoFn = fn || null; clearTimeout(undoT);
    if (ms !== 0) undoT = setTimeout(() => { t.hidden = true; undoFn = null; }, ms || (fn ? 5000 : 3000));
  };
  K.hideToast = () => { $('#toast').hidden = true; undoFn = null; };
  K.placeToast = () => {
    const t = $('#toast'); if (t.hidden) return;
    const p = $('#panel'), ref = S.tab === 'today' && p && !p.hidden && p.offsetParent ? p : $('.tabs');
    t.style.bottom = ($('.app').getBoundingClientRect().bottom - ref.getBoundingClientRect().top + 8) + 'px';
  };

  /* 音（マナーモードでは鳴らない。画面の色が主） */
  let ac = null;
  K.audio = () => { try { if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (C) ac = new C(); } if (ac && ac.state !== 'running') ac.resume(); } catch (_) { } };
  K.beep = () => {
    try {
      if (!ac || (K.snd && K.snd.covers())) return;
      if (ac.state !== 'running') ac.resume(); /* 裏から戻った直後は止まっていることがある */
      const t = ac.currentTime;
      [0, .25].forEach(d => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ac.destination); g.gain.setValueAtTime(.0001, t + d); g.gain.exponentialRampToValueAtTime(.3, t + d + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d + .18); o.start(t + d); o.stop(t + d + .2); });
    } catch (_) { }
  };

  /* 完了の音（ド・ミ・ソ・高いド） */
  K.fanfare = () => {
    try {
      if (!ac) return; const t = ac.currentTime + .05;
      [523.25, 659.25, 783.99, 1046.5].forEach((fq, i) => {
        const d = i * .11, len = i === 3 ? .5 : .16, o = ac.createOscillator(), g = ac.createGain();
        o.type = 'triangle'; o.frequency.value = fq; o.connect(g); g.connect(ac.destination);
        g.gain.setValueAtTime(.0001, t + d); g.gain.exponentialRampToValueAtTime(.25, t + d + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d + len);
        o.start(t + d); o.stop(t + d + len + .05);
      });
    } catch (_) { }
  };

  /* 画面を消さない（トレーニング中だけ） */
  let wl = null;
  K.wake = async on => {
    try {
      if (on && !wl && document.visibilityState === 'visible' && navigator.wakeLock) {
        wl = await navigator.wakeLock.request('screen');
        wl.addEventListener('release', () => { wl = null; });
      } else if (!on && wl) { const w = wl; wl = null; await w.release(); }
    } catch (_) { }
  };

  /* 読み直す。保存中のものが終わるまで待つ（最長1.5秒） */
  K.reload = () => { const go = () => location.reload(); Promise.race([K.db.idle(), new Promise(ok => setTimeout(ok, 1500))]).then(go, go); };

  /* 自己ベストの演出（1.5秒・タップで閉じる） */
  K.showPR = (ex, pr, cb) => {
    const o = $('#pr'), f = K.f;
    $('#prk').textContent = '自己ベスト更新・' + pr.label;
    $('#prv').innerHTML = `${f(pr.v)}<small>${pr.u}</small>`;
    $('#prs').textContent = `${ex.name}　${f(pr.old)}${pr.u} → ${f(pr.v)}${pr.u}（+${f(pr.v - pr.old)}${pr.u}）`;
    o.hidden = false; o.classList.remove('play'); void o.offsetWidth; o.classList.add('play');
    const t0 = Date.now(); let done = false;
    const close = () => { if (done) return; done = true; o.hidden = true; cb(); };
    o.onclick = () => { if (Date.now() - t0 > 300) close(); };
    setTimeout(close, 1500);
  };

  /* タブ */
  const SCR = { today: 's-today', hist: 's-hist', cal: 's-cal', set: 's-set' };
  const MOD = { today: () => K.today, hist: () => K.hist, cal: () => K.cal, set: () => K.settings };
  K.go = tab => {
    S.tab = tab;
    document.querySelectorAll('.tab').forEach(t => t.toggleAttribute('aria-current', t.dataset.t === tab));
    document.querySelectorAll('.tab[aria-current]').forEach(t => t.setAttribute('aria-current', 'page'));
    Object.entries(SCR).forEach(([k, id]) => { $('#' + id).hidden = k !== tab; });
    K.render();
  };
  K.render = () => { const m = MOD[S.tab](); if (m) m.render(); K.placeToast(); };

  /* 途中のまま6時間たった回を締める。何も記録していない回は消す */
  function closeStale() {
    const now = Date.now(), shut = s => {
      if (K.hasDone(s)) { s.status = 'done'; s.endedAt = s.lastAt || now; s.restEnd = 0; K.saveSes(s); }
      else { S.sessions.splice(S.sessions.indexOf(s), 1); K.delSes(s.id); }
    };
    S.sessions.filter(s => K.coach.isStale(s, now)).forEach(shut);
    const open = S.sessions.filter(s => s.status === 'open').sort((a, b) => b.startedAt - a.startedAt);
    open.slice(1).forEach(shut);
    S.cur = open[0] || null;
  }

  async function boot() {
    try { await K.db.open(); }
    catch (e) { document.body.innerHTML = `<p style="padding:24px">保存庫を開けませんでした。<br>${esc(e.message || e)}</p>`; return; }
    let meta, exs, menus, sessions;
    try { [meta, exs, menus, sessions] = await Promise.all(K.db.STORES.map(s => K.db.all(s))); }
    catch (e) { document.body.innerHTML = `<p style="padding:24px">記録を読み込めませんでした。アプリを閉じて開き直してください。<br>${esc((e && e.message) || e)}</p>`; return; }
    meta.forEach(r => { if (r.k === 'settings') Object.assign(S.meta.settings, r.v); else S.meta[r.k] = r.v; });
    exs.forEach(e => S.ex.set(e.id, e));
    /* 定番の種目で、まだ入っていないものを足す（はじめての起動・定番が増えた時） */
    K.CAT.filter(c => !S.ex.has(c[0])).forEach(c => { const e = K.exFromCat(c); S.ex.set(e.id, e); K.saveEx(e); });
    S.menus = menus.sort((a, b) => (a.at || 0) - (b.at || 0));
    S.sessions = sessions;
    closeStale();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });

    let rays = ''; for (let i = 0; i < 18; i++) rays += `<path d="M0 0L-7 -100L7 -100Z" transform="rotate(${i * 20})"/>`;
    $('#rays').innerHTML = rays;

    document.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.id === 'undo') { const fn = undoFn; K.hideToast(); if (fn) fn(); return; }
      if (b.classList.contains('tab')) { K.hideToast(); K.go(b.dataset.t); }
    });
    window.addEventListener('resize', K.placeToast);
    document.addEventListener('touchstart', () => { }, { passive: true }); /* iPhoneで押した瞬間の見た目（:active）を効かせる */
    /* キーボードが出たら、その高さを --kb に入れる（シートを持ち上げて「記録する」が隠れないように） */
    const vv = window.visualViewport;
    if (vv) {
      const kb = () => { const h = Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)); const on = h > 80, r = document.documentElement; r.style.setProperty('--kb', (on ? h : 0) + 'px'); r.classList.toggle('kbo', on); };
      vv.addEventListener('resize', kb); vv.addEventListener('scroll', kb);
      document.addEventListener('focusin', () => setTimeout(kb, 300)); document.addEventListener('focusout', () => setTimeout(kb, 300));
    }
    document.addEventListener('visibilitychange', () => {
      /* 裏に回る時は、待たせている保存をすぐ書く */
      if (document.visibilityState !== 'visible') { if (K.today && K.today.flush) K.today.flush(); if (K.hist && K.hist.flush) K.hist.flush(); return; }
      /* 記録中に届いた新しい版は、記録していない時に戻ってきたら入れる */
      if (K.updPending && !S.cur) { K.reload(); return; }
      const had = S.cur; closeStale();
      if (S.cur) K.wake(true);
      if (K.reg) K.reg.update().catch(() => { });
      if (had !== S.cur || S.tab === 'today' || S.tab === 'cal') K.render();
    });

    /* 画面を出したまま終わり忘れた回も、最後のセットから6時間たったら締めて、画面の点灯をやめる（1分ごとに確認） */
    setInterval(() => {
      if (document.visibilityState !== 'visible' || !S.cur || !K.coach.isStale(S.cur, Date.now())) return;
      if (K.today && K.today.flush) K.today.flush();
      closeStale(); if (S.cur) return;
      K.wake(false);
      if (K.updPending) { K.reload(); return; }
      K.render();
    }, 60e3);

    K.go('today');
    if (S.cur) K.wake(true);

    if ('serviceWorker' in navigator) {
      const had = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register('sw.js').then(r => { K.reg = r; }).catch(() => { });
      /* 新しい版が入ったら、トレーニング中でなければ読み直す */
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had) return; if (!S.cur) { if (K.hist && K.hist.flush) K.hist.flush(); K.reload(); } else K.updPending = true; });
    }
  }
  document.addEventListener('DOMContentLoaded', boot);
})();
