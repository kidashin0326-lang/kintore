/* 種目ごとの伸び：記録のある種目の一覧 → 押すと推移グラフ・自己ベスト・記録の一覧（履歴の画面の「種目ごと」） */
window.K = window.K || {};
(() => {
  const C = K.coach, S = K.S, $ = K.$, esc = K.esc, f = K.f;
  const o = { sel: null, range: 'all', more: false, top: 0, dtop: 0 }; /* sel＝開いている種目 / top＝一覧のスクロール位置 / dtop＝修正画面へ行く前の種目画面の位置 */

  const exOf = id => S.ex.get(id) || { id, name: '（消えた種目）', type: 'bw', part: 'core' };
  const sgn = (v, u) => (v > 0 ? '+' : v < 0 ? '−' : '±') + f(Math.abs(v)) + u;
  /* グラフにする数字：重さの種目＝その日の一番重いセット、ほか＝その日の一番いいセット */
  const val = (k, sets) => Math.max(...sets.map(s => C.metric(k, s)));
  const WHAT = { w: 'その日の一番重いセットの重さ', b: 'その日の一番多い回数', t: 'その日の一番長い秒数', d: 'その日の一番長い距離' };

  /* その種目の記録を日付ごとにまとめる（古い順）：[{d, v, sets, ids}] */
  function series(id) {
    const ex = exOf(id), k = C.kindOf(ex), m = new Map();
    C.histOf(id, S.sessions.filter(K.hasDone)).forEach(h => {
      const x = m.get(h.date) || { d: h.date, sets: [], ids: [] };
      x.sets.push(...h.sets); x.ids.push(h.id); m.set(h.date, x);
    });
    return [...m.values()].sort((a, b) => a.d < b.d ? -1 : 1).map(x => ({ ...x, v: val(k, x.sets) }));
  }
  /* 記録のある種目（最後にやった日の新しい順） */
  function exIds() {
    const last = new Map();
    S.sessions.filter(K.hasDone).forEach(s => s.items.forEach(it => {
      if (it.sets.some(x => x.done && !x.wu) && (!last.has(it.ex) || last.get(it.ex) < s.date)) last.set(it.ex, s.date);
    }));
    return [...last.entries()].sort((a, b) => a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : 0).map(e => e[0]);
  }

  /* ---------- 一覧 ---------- */
  function list(head) {
    const ids = exIds();
    let h = head(ids.length ? `${ids.length}種目` : '') + '<div class="scr g" id="hlist">';
    if (!ids.length) h += '<p class="lead">まだ記録がありません。セットを記録すると、種目ごとの伸びがここで見られます。</p>';
    else h += '<p class="note">種目を押すと、伸びのグラフと自己ベストが見られます</p>';
    h += ids.map(id => {
      const ex = exOf(id), k = C.kindOf(ex), P = series(id), a = P[0], z = P[P.length - 1], u = C.U[k];
      return `<button class="card mcard pgi" data-pe="${esc(id)}"><div class="hh"><b>${esc(ex.name)}</b><span class="pill">${K.P[ex.part] || ''}</span></div>
        <div class="pgv"><b>${f(z.v)}<small>${u}</small></b><span><span class="nw">前回 ${K.dateJP(z.d)}</span>・<span class="nw">${P.length}日分</span></span><i>${P.length > 1 ? `最初から ${sgn(C.r2(z.v - a.v), u)}` : ''}</i>${K.I.go}</div></button>`;
    }).join('');
    $('#s-hist').innerHTML = h + '</div>';
    const sc = $('#s-hist .scr'); if (sc) sc.scrollTop = o.top;
  }

  /* ---------- 1つの種目 ---------- */
  function detail() {
    const ex = exOf(o.sel), k = C.kindOf(ex), u = C.U[k], P = series(o.sel);
    if (!P.length) { o.sel = null; return false; }
    const z = P[P.length - 1], y = P[P.length - 2];
    let h = `<header class="top g"><div class="date"><button class="bk" data-pback>‹ 種目ごと</button><span>${K.P[ex.part] || ''}・${K.TY[ex.type].n}</span></div><h1>${esc(ex.name)}</h1></header><div class="scr g">`;
    h += `<div class="card"><div class="bwn"><b>${f(z.v)}<small>${u}</small></b><span>${K.dateJP(z.d)}${y ? `・前回から${sgn(C.r2(z.v - y.v), u)}` : ''}</span></div>
      <p class="note">線は${WHAT[k]}です</p>${K.rangeSeg('pgr', o.range)}<div class="bwg" id="pgg"></div><p class="note" id="pgsum"></p></div>`;
    h += best(ex, k, u, P);
    /* 記録の一覧（1回ごと・新しい順。押すとその回の記録を直せる。同じ日に2回あればメニュー名を添える） */
    const rows = C.histOf(o.sel, S.sessions.filter(K.hasDone)), shown = o.more ? rows : rows.slice(0, 5), cnt = {};
    rows.forEach(x => { cnt[x.date] = (cnt[x.date] || 0) + 1; });
    h += `<div class="card"><div class="hh"><b>記録</b></div><ul class="bwl pgl">` + shown.map(x => {
      const s = S.sessions.find(y => y.id === x.id), live = s && s.status === 'open';
      const sub = live ? '<small class="lv">記録中</small>' : cnt[x.date] > 1 && s ? `<small>${esc(s.name)}</small>` : '';
      return `<li><button data-ps="${esc(x.id)}" aria-label="${K.dateJP(x.date)}の記録を開く"><span>${K.dateJP(x.date)}${sub}</span><b>${esc(C.setsText(k, x.sets))}</b>${K.I.go}</button></li>`;
    }).join('') + '</ul>';
    if (rows.length > 5) h += `<button class="bwm" data-pmore>${o.more ? '閉じる' : `すべて見る（${rows.length}回分）`}</button>`;
    h += '</div></div>';
    $('#s-hist').innerHTML = h;
    draw();
    if (o.dtop) { const sc = $('#s-hist .scr'); if (sc) sc.scrollTop = o.dtop; o.dtop = 0; }
    return true;
  }
  /* 自己ベスト（日付つき） */
  function best(ex, k, u, P) {
    const row = (n, v, d, note) => `<li><span>${n}${note ? `<small>${note}</small>` : ''}</span><b>${f(v)}<small>${u}</small></b><span>${K.dateJP(d)}</span></li>`;
    let top = null, e = null;
    P.forEach(x => x.sets.forEach(s => {
      const v = C.metric(k, s); if (!top || v > top.v) top = { v, d: x.d };
      if (k === 'w' && s.w > 0 && s.r >= 1 && s.r <= 10) { const ev = Math.round(C.e1(s) * 10) / 10; if (!e || ev > e.v) e = { v: ev, d: x.d }; }
    }));
    const nm = { w: '最高重量', b: '最高回数', t: '最長時間', d: '最長距離' }[k];
    let h = `<div class="card"><div class="hh"><b>自己ベスト</b></div><ul class="pgb">${row(nm, top.v, top.d)}`;
    if (e) h += row('推定最大重量', e.v, e.d, '1回だけ挙げられる重さの目安（10回以下のセットから計算）');
    return h + '</ul></div>';
  }
  function draw() {
    const box = $('#pgg'); if (!box || !o.sel) return;
    const ex = exOf(o.sel), k = C.kindOf(ex), u = C.U[k], all = series(o.sel), today = C.ymd();
    const from = K.rangeFrom(o.range, all[0] && all[0].d), P = all.filter(x => x.d >= from), sum = $('#pgsum');
    if (P.length < 2) {
      box.innerHTML = `<p class="bwe">${P.length ? 'この期間の記録は1日だけです。2日分たまると線になります' : 'この期間の記録はありません'}</p>`;
      if (sum) sum.textContent = ''; return;
    }
    /* 押した日の説明：重さの種目は、一番重いセットの回数も出す */
    const detailOf = x => k === 'w' ? '× ' + x.sets.filter(s => s.w === x.v).map(s => s.r).join('・') + '回' : `${x.sets.length}セット`;
    K.chart(box, P, {
      from, to: today, q: { w: C.stepOf(ex), b: 1, t: 10, d: .5 }[k],
      label: `${ex.name}の推移 ${K.dateJP(P[0].d)} ${f(P[0].v)}${u} から ${K.dateJP(P[P.length - 1].d)} ${f(P[P.length - 1].v)}${u}`,
      tip: i => `${K.dateJP(P[i].d)}<b>${f(P[i].v)}${u}</b><span>${detailOf(P[i])}</span>`
    });
    if (sum) sum.textContent = `この期間：${f(P[0].v)}${u} → ${f(P[P.length - 1].v)}${u}（${sgn(C.r2(P[P.length - 1].v - P[0].v), u)}）。グラフを押すとその日の数字が出ます`;
  }

  /* 履歴の画面から呼ぶ。head＝一覧の見出し（日付ごと／種目ごとの切り替え付き） */
  function render(head) { if (o.sel && detail()) return; list(head); }
  function click(b) {
    if (b.dataset.pe) { const sc = $('#s-hist .scr'); o.top = sc ? sc.scrollTop : 0; o.sel = b.dataset.pe; o.more = false; K.render(); const s2 = $('#s-hist .scr'); if (s2) s2.scrollTop = 0; return true; }
    if (b.dataset.pback != null) { o.sel = null; K.render(); return true; }
    if (b.dataset.pgr) { o.range = b.dataset.pgr; const sc = $('#s-hist .scr'), t = sc ? sc.scrollTop : 0; K.render(); const s2 = $('#s-hist .scr'); if (s2) s2.scrollTop = t; return true; }
    if (b.dataset.pmore != null) { o.more = !o.more; const sc = $('#s-hist .scr'), t = sc ? sc.scrollTop : 0; K.render(); const s2 = $('#s-hist .scr'); if (s2) s2.scrollTop = t; return true; }
    if (b.dataset.ps) { const sc = $('#s-hist .scr'); o.dtop = sc ? sc.scrollTop : 0; K.hist.edit(b.dataset.ps, o.sel); return true; }
    return false;
  }
  addEventListener('resize', () => { if (S.tab === 'hist' && $('#pgg')) draw(); });

  K.prog = { render, click, series, reset() { o.sel = null; o.top = 0; } };
})();
