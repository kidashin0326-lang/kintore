/* 履歴（日付ごと・修正と削除）とカレンダー（週の目標・連続・月の印） */
window.K = window.K || {};
(() => {
  const C = K.coach, S = K.S, $ = K.$, esc = K.esc, I = K.I, f = K.f;
  let view = null, mode = 'day', from = null, ltop = 0, dayArm = 0; /* view＝修正中の回のid / mode＝一覧の並べ方（day＝日付ごと・ex＝種目ごと） / from＝種目ごとの画面から開いた時の種目id */

  const exOf = id => S.ex.get(id) || { id, name: '（消えた種目）', type: 'bw', part: 'core' };
  const kOf = id => C.kindOf(exOf(id));
  /* 打っている途中の保存（0.4秒待つ）。消した回は保存し直さない */
  let hT = 0, hS = null;
  const flush = () => { clearTimeout(hT); hT = 0; const s = hS; hS = null; if (s && S.sessions.includes(s)) K.saveSes(s); };
  const put = (x, k, v) => { const cl = (lo, n) => Math.min(C.LIM[k], Math.max(lo, n)); if (k === 'w') x.w = cl(0, C.r2(v)); else if (k === 'km') x.km = cl(.01, C.r2(v)); else if (k === 'r') x.r = cl(1, Math.round(v)); else x.s = cl(1, Math.round(v)); };
  const doneItems = s => s.items.filter(it => it.sets.some(x => x.done));
  const vol = s => s.items.reduce((t, it) => kOf(it.ex) === 'w' ? t + C.work(it.sets).reduce((a, x) => a + x.w * x.r, 0) : t, 0);
  const list = () => S.sessions.filter(s => s.status === 'open' || K.hasDone(s)).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.startedAt - a.startedAt);

  function render() {
    const s = view && S.sessions.find(x => x.id === view);
    if (s && s.status !== 'open') edit(s); else { view = null; if (mode === 'ex') K.prog.render(head); else listView(); }
  }
  /* 一覧の見出し（日付ごと／種目ごとの切り替え付き） */
  const head = sub => `<header class="top g"><div class="date"><span>${sub}</span></div><h1>履歴</h1><div class="seg s2" role="group" aria-label="一覧の並べ方">${[['day', '日付ごと'], ['ex', '種目ごと']].map(([k, n]) => `<button data-hm="${k}" aria-pressed="${k === mode}">${n}</button>`).join('')}</div></header>`;

  function listView() {
    const L = list();
    let h = head(L.length ? `${new Set(L.map(s => s.date)).size}日分の記録` : '') + '<div class="scr g" id="hlist">';
    if (!L.length) h += '<p class="lead">まだ記録がありません。今日の画面からメニューを始めると、ここに日付ごとに並びます。</p>';
    h += L.map(s => {
      const live = s.status === 'open', its = doneItems(s), v = vol(s);
      const rows = its.map(it => { const w = C.work(it.sets), k = kOf(it.ex); return `<li><span>${esc(exOf(it.ex).name)}</span><span>${w.length ? esc(C.setsText(k, w)) : 'ウォームアップのみ'}</span></li>`; }).join('');
      return `<button class="card mcard" data-s="${s.id}"><div class="hh"><b>${K.dateJP(s.date)}</b><span class="pill${live ? ' live' : ''}">${live ? '記録中' : esc(s.name)}</span></div>${rows ? `<ul class="hl">${rows}</ul>` : '<p class="mx">まだセットを記録していません</p>'}${v ? `<div class="tot">合計 <b>${f(Math.round(v * 10) / 10)}</b> kg</div>` : ''}</button>`;
    }).join('');
    $('#s-hist').innerHTML = h + '</div>';
    if (ltop) { $('#s-hist .scr').scrollTop = ltop; ltop = 0; } /* 修正画面から戻った時は、元の位置へ */
  }

  function inp(i, j, k, v, u) {
    return `<input class="hin" data-i="${i}" data-j="${j}" data-k="${k}" inputmode="${k === 'w' || k === 'km' ? 'decimal' : 'numeric'}" enterkeyhint="done" autocomplete="off" value="${v}" aria-label="${u}"><span>${u}</span>`;
  }
  function edit(s) {
    let h = `<header class="top g"><div class="date"><button class="bk" data-back>‹ ${mode === 'ex' && from ? esc(exOf(from).name) : '履歴'}</button><span>${esc(s.name)}</span></div><h1>${K.dateJP(s.date)}</h1></header><div class="scr g">`;
    h += '<p class="note">数字をタップして直せます。直した内容はすぐ保存されます</p>';
    s.items.forEach((it, i) => {
      if (!it.sets.some(x => x.done)) return;
      const k = kOf(it.ex); let n = 0;
      h += `<div class="card" data-x="${esc(it.ex)}"><div class="hh"><b>${esc(exOf(it.ex).name)}</b></div>` + it.sets.map((x, j) => {
        if (!x.done) return '';
        const lab = x.wu ? 'W' : ++n;
        const body = k === 'w' ? inp(i, j, 'w', f(x.w), 'kg') + '×' + inp(i, j, 'r', x.r, '回') : k === 'b' ? inp(i, j, 'r', x.r, '回') : k === 't' ? inp(i, j, 's', x.s, '秒') : inp(i, j, 'km', f(x.km), 'km');
        return `<div class="erow"><span class="lab">${lab}</span><span class="ein">${body}</span><button class="ib" data-del="${i}:${j}" aria-label="このセットを消す">${I.trash}</button></div>`;
      }).join('') + '</div>';
    });
    h += `<button class="danger" data-delday>この日の記録を消す</button></div>`;
    $('#s-hist').innerHTML = h;
  }

  function delSet(s, i, j) {
    const it = s.items[i], x = it.sets.splice(j, 1)[0];
    const gone = !K.hasDone(s);
    if (gone) { S.sessions.splice(S.sessions.indexOf(s), 1); K.delSes(s.id); view = null; } else K.saveSes(s);
    render();
    K.toast(`${exOf(it.ex).name}のセットを消しました`, () => {
      it.sets.splice(j, 0, x);
      if (gone) { S.sessions.push(s); view = s.id; }
      K.saveSes(s); if (S.tab === 'hist') render();
    });
  }
  function delDay(s) {
    S.sessions.splice(S.sessions.indexOf(s), 1); K.delSes(s.id); view = null; render();
    K.toast(`${K.dateJP(s.date)}の記録を消しました`, () => { S.sessions.push(s); K.saveSes(s); if (S.tab === 'hist') render(); });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const root = $('#s-hist');
    root.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.hm) { if (mode !== b.dataset.hm) { mode = b.dataset.hm; K.prog.reset(); render(); const sc = $('#s-hist .scr'); if (sc) sc.scrollTop = 0; } return; }
      if (!view && mode === 'ex' && K.prog.click(b)) return;
      if (b.dataset.s) {
        const s = S.sessions.find(x => x.id === b.dataset.s); if (!s) return;
        if (s.status === 'open') { K.go('today'); return; }
        const sc0 = $('#s-hist .scr'), top0 = sc0 ? sc0.scrollTop : 0;
        view = s.id; from = null; render(); $('#s-hist .scr').scrollTop = 0; ltop = top0; return;
      }
      if (b.dataset.back != null) { view = null; if (from || mode !== 'day') ltop = 0; render(); return; }
      const s = view && S.sessions.find(x => x.id === view); if (!s) return;
      if (b.dataset.del) { const [i, j] = b.dataset.del.split(':').map(Number); delSet(s, i, j); return; }
      if (b.dataset.delday != null) {
        /* 1日分は戻せる時間が短いので、2回押しで消す */
        const t = Date.now() - dayArm;
        if (t > 500 && t < 3000) { dayArm = 0; delDay(s); return; }
        if (t <= 500) return;
        dayArm = Date.now(); b.classList.add('arm'); b.textContent = 'もう一度押すと、この日の記録を消します';
        setTimeout(() => { if (b.isConnected) { b.classList.remove('arm'); b.textContent = 'この日の記録を消す'; } }, 3000);
      }
    });
    const cell = t => {
      if (!t.classList.contains('hin')) return null;
      const s = view && S.sessions.find(x => x.id === view); if (!s) return null;
      const x = s.items[+t.dataset.i] && s.items[+t.dataset.i].sets[+t.dataset.j];
      return x ? { s, x } : null;
    };
    root.addEventListener('input', ev => {
      const t = ev.target, c = cell(t); if (!c) return;
      const v = parseFloat(K.half(t.value)); if (!isFinite(v) || v < 0) return;
      put(c.x, t.dataset.k, v); hS = c.s; clearTimeout(hT); hT = setTimeout(flush, 400);
    });
    root.addEventListener('change', ev => {
      const t = ev.target, c = cell(t); if (!c) return;
      const { s, x } = c, k = t.dataset.k, v = parseFloat(K.half(t.value));
      if (isFinite(v) && v >= 0) { put(x, k, v); hS = s; }
      flush();
      t.value = k === 'w' ? f(x.w) : k === 'km' ? f(x.km) : x[k];
    });
    root.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.classList.contains('hin')) ev.target.blur(); });
  });

  /* カレンダーなどから、その日の記録を開く。
     記録中の回だけ → 今日の画面／同じ日に2回以上 → 履歴の一覧のその日へ／1回 → その回の修正画面 */
  function openDay(d) {
    const ss = list().filter(s => s.date === d); if (!ss.length) return;
    if (ss.length === 1 && ss[0].status === 'open') { K.go('today'); return; }
    view = ss.length === 1 ? ss[0].id : null; mode = 'day'; from = null; ltop = 0;
    K.go('hist');
    const sc = $('#s-hist .scr'), el = !view && document.querySelector(`#s-hist [data-s="${ss[0].id}"]`);
    if (el) el.scrollIntoView({ block: 'start' }); else if (sc) sc.scrollTop = 0;
  }

  /* 種目ごとの画面から、その回の修正画面へ（その種目のカードまで送る。戻ると種目の画面） */
  function editFrom(id, ex) {
    const s = S.sessions.find(x => x.id === id); if (!s) return;
    if (s.status === 'open') { K.go('today'); return; }
    view = id; from = ex || null; ltop = 0; render();
    const sc = $('#s-hist .scr'), el = ex && document.querySelector(`#s-hist [data-x="${CSS.escape(ex)}"]`);
    if (sc) sc.scrollTop = 0; if (el) el.scrollIntoView({ block: 'start' });
  }

  K.hist = { render, open: openDay, edit: editFrom, flush };

  /* ---------- カレンダー：今週の目標・連続・月の印 ---------- */
  let calY = 0, calM = -1; /* 表示中の年・月（月は0始まり） */
  function calRender() {
    const now = new Date(), today = C.ymd(now);
    if (calM < 0) { calY = now.getFullYear(); calM = now.getMonth(); }
    const isNow = calY === now.getFullYear() && calM === now.getMonth();
    /* 日付ごとの部位（記録のある回だけ） */
    const byDay = new Map();
    S.sessions.filter(K.hasDone).forEach(s => { if (!byDay.has(s.date)) byDay.set(s.date, []); const p = byDay.get(s.date); if (!p.includes(s.part)) p.push(s.part); });
    const wk = K.week();
    const off = (new Date(calY, calM, 1).getDay() + 6) % 7, nd = new Date(calY, calM + 1, 0).getDate();
    let cells = '', inMonth = 0;
    for (let i = 0; i < off; i++) cells += '<span class="cd"></span>';
    for (let d = 1; d <= nd; d++) {
      const ds = C.ymd(new Date(calY, calM, d)), ps = byDay.get(ds), t = ds === today ? ' td' : '';
      if (ps) {
        inMonth++;
        const tag = (K.P[ps[0]] || '').charAt(0) + (ps.length > 1 ? '+' : ''); /* 1文字（狭い画面ではみ出さないように） */
        cells += `<button class="cd on${t}" data-day="${ds}" aria-label="${K.dateJP(ds)} ${ps.map(p => K.P[p] || '').join('・')}"><b>${d}</b><i>${esc(tag)}</i></button>`;
      } else cells += `<span class="cd${t}"><b>${d}</b></span>`;
    }
    const goal = wk.cnt >= wk.goal ? '今週の目標を達成しました' : `目標まであと${wk.goal - wk.cnt}回`;
    $('#s-cal').innerHTML = `<header class="top g"><div class="date"><span></span></div><h1>カレンダー</h1></header><div class="scr g">
      <div class="card wkc">${K.ring(wk.cnt, wk.goal, 44)}<span><b>今週 ${wk.cnt} / ${wk.goal}回</b>${goal}${wk.streak ? `・<span class="nw">目標達成 ${wk.streak}週連続</span>` : ''}</span><button class="mg" data-goset>目標を変える</button></div>
      <div class="card cal"><div class="calh"><button class="ib" data-mv="-1" aria-label="前の月">‹</button><b>${calY}年${calM + 1}月</b><button class="ib" data-mv="1" aria-label="次の月"${isNow ? ' disabled' : ''}>›</button></div>
      <div class="cg cw">${'月火水木金土日'.split('').map(w => `<span>${w}</span>`).join('')}</div><div class="cg">${cells}</div>
      <p class="note">${inMonth ? `この月は${inMonth}日。印の文字は部位、押すとその日の記録が開きます` : 'この月の記録はまだありません'}</p></div>
      ${K.bw.card()}
      <p class="sub2">週は月曜始まり。週の目標を何週続けて達成したかを「連続」で数えます（今週はまだ途中なので、達成するまで連続は途切れません）。</p></div>`;
    K.bw.draw();
  }
  document.addEventListener('DOMContentLoaded', () => {
    $('#s-cal').addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b || b.disabled) return;
      if (K.bw.click(b)) return;
      if (b.dataset.day) { openDay(b.dataset.day); return; }
      if (b.dataset.goset != null) { K.settings.home(); K.go('set'); const g = $('#wgoal'); if (g) { g.scrollIntoView({ block: 'center' }); g.focus(); } return; }
      if (b.dataset.mv) { calM += +b.dataset.mv; if (calM < 0) { calM = 11; calY--; } else if (calM > 11) { calM = 0; calY++; } calRender(); }
    });
  });
  /* 開くたび（アプリに戻った時も）今月から */
  K.cal = { render() { calM = -1; calRender(); } };
})();
