/* 履歴（日付ごと・修正と削除）とカレンダー（第1弾は案内だけ） */
window.K = window.K || {};
(() => {
  const C = K.coach, S = K.S, $ = K.$, esc = K.esc, I = K.I, f = K.f;
  let view = null; /* 修正中の回のid */

  const exOf = id => S.ex.get(id) || { id, name: '（消えた種目）', type: 'bw', part: 'core' };
  const kOf = id => C.kindOf(exOf(id));
  const doneItems = s => s.items.filter(it => it.sets.some(x => x.done));
  const vol = s => s.items.reduce((t, it) => kOf(it.ex) === 'w' ? t + C.work(it.sets).reduce((a, x) => a + x.w * x.r, 0) : t, 0);
  const list = () => S.sessions.filter(s => s.status === 'open' || K.hasDone(s)).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.startedAt - a.startedAt);

  function render() {
    const s = view && S.sessions.find(x => x.id === view);
    if (s && s.status !== 'open') edit(s); else { view = null; listView(); }
  }

  function listView() {
    const L = list();
    let h = `<header class="top g"><div class="date"><span>${L.length ? `${new Set(L.map(s => s.date)).size}日分の記録` : ''}</span></div><h1>履歴</h1></header><div class="scr g" id="hlist">`;
    if (!L.length) h += '<p class="lead">まだ記録がありません。今日の画面からメニューを始めると、ここに日付ごとに並びます。</p>';
    h += L.map(s => {
      const live = s.status === 'open', its = doneItems(s), v = vol(s);
      const rows = its.map(it => { const w = C.work(it.sets), k = kOf(it.ex); return `<li><span>${esc(exOf(it.ex).name)}</span><span>${w.length ? esc(C.setsText(k, w)) : 'ウォームアップのみ'}</span></li>`; }).join('');
      return `<button class="card mcard" data-s="${s.id}"><div class="hh"><b>${K.dateJP(s.date)}</b><span class="pill${live ? ' live' : ''}">${live ? '記録中' : esc(s.name)}</span></div>${rows ? `<ul class="hl">${rows}</ul>` : '<p class="mx">まだセットを記録していません</p>'}${v ? `<div class="tot">合計 <b>${f(Math.round(v * 10) / 10)}</b> kg</div>` : ''}</button>`;
    }).join('');
    $('#s-hist').innerHTML = h + '</div>';
  }

  function inp(i, j, k, v, u) {
    return `<input class="hin" data-i="${i}" data-j="${j}" data-k="${k}" inputmode="${k === 'w' || k === 'km' ? 'decimal' : 'numeric'}" enterkeyhint="done" autocomplete="off" value="${v}" aria-label="${u}"><span>${u}</span>`;
  }
  function edit(s) {
    let h = `<header class="top g"><div class="date"><button class="bk" data-back>‹ 履歴</button><span>${esc(s.name)}</span></div><h1>${K.dateJP(s.date)}</h1></header><div class="scr g">`;
    h += '<p class="note">数字をタップして直せます。直した内容はすぐ保存されます</p>';
    s.items.forEach((it, i) => {
      if (!it.sets.some(x => x.done)) return;
      const k = kOf(it.ex); let n = 0;
      h += `<div class="card"><div class="hh"><b>${esc(exOf(it.ex).name)}</b></div>` + it.sets.map((x, j) => {
        if (!x.done) return '';
        const lab = x.wu ? 'W' : ++n;
        const body = k === 'w' ? inp(i, j, 'w', f(x.w), 'kg') + '×' + inp(i, j, 'r', x.r, '回') : k === 'b' ? inp(i, j, 'r', x.r, '回') : k === 't' ? inp(i, j, 's', x.s, '秒') : inp(i, j, 'km', f(x.km), 'km');
        return `<div class="erow"><span class="lab">${lab}</span><span class="ein">${body}</span><button class="ib" data-del="${i}:${j}" aria-label="このセットを消す">${I.rm}</button></div>`;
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
      if (b.dataset.s) {
        const s = S.sessions.find(x => x.id === b.dataset.s); if (!s) return;
        if (s.status === 'open') { K.go('today'); return; }
        view = s.id; render(); $('#s-hist .scr').scrollTop = 0; return;
      }
      if (b.dataset.back != null) { view = null; render(); return; }
      const s = view && S.sessions.find(x => x.id === view); if (!s) return;
      if (b.dataset.del) { const [i, j] = b.dataset.del.split(':').map(Number); delSet(s, i, j); return; }
      if (b.dataset.delday != null) delDay(s);
    });
    root.addEventListener('change', ev => {
      const t = ev.target; if (!t.classList.contains('hin')) return;
      const s = view && S.sessions.find(x => x.id === view); if (!s) return;
      const x = s.items[+t.dataset.i] && s.items[+t.dataset.i].sets[+t.dataset.j]; if (!x) return;
      const k = t.dataset.k, v = parseFloat(K.half(t.value));
      if (isFinite(v) && v >= 0) {
        if (k === 'w') x.w = C.r2(v); else if (k === 'km') x.km = Math.max(.01, C.r2(v)); else if (k === 'r') x.r = Math.max(1, Math.round(v)); else x.s = Math.max(1, Math.round(v));
        K.saveSes(s);
      }
      t.value = k === 'w' ? f(x.w) : k === 'km' ? f(x.km) : x[k];
    });
    root.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.classList.contains('hin')) ev.target.blur(); });
  });

  K.hist = { render };

  /* カレンダー：週の目標・連続は第1弾の後半で足す */
  K.cal = {
    render() {
      const days = new Set(S.sessions.filter(K.hasDone).map(s => s.date)).size;
      $('#s-cal').innerHTML = `<header class="top g"><div class="date"><span></span></div><h1>カレンダー</h1></header><div class="scr g"><div class="card"><div class="hh"><b>準備中</b></div><p class="note">記録がたまったら、筋トレした日に部位の色で印が付き、週の目標と連続記録が出るようになります（次の更新で追加）。</p><p class="note">いまの記録：${days}日分</p></div></div>`;
    }
  };
})();
