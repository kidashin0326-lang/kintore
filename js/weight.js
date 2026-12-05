/* 体重：1日1つの記録（S.meta.bw＝[{d:'2026-12-02', kg:70.2}] 日付の古い順）・入力シート・推移グラフ */
window.K = window.K || {};
(() => {
  const C = K.coach, S = K.S, $ = K.$, f = K.f;
  const MIN = 20, MAX = 300;
  let range = '3m', more = false, sh = null; /* sh＝シートで開いている日付 */

  const list = () => (Array.isArray(S.meta.bw) ? S.meta.bw : (S.meta.bw = []));
  const get = d => list().find(x => x.d === d) || null;
  const kgOf = v => { const s = String(K.half(v)).trim(); if (!/^\d{1,3}(\.\d*)?$/.test(s)) return null; const n = +s; return isFinite(n) && n >= MIN && n <= MAX ? Math.round(n * 10) / 10 : null; };
  const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(Math.round(v * 10) / 10).toFixed(1);
  const k1 = v => (Math.round(v * 10) / 10).toFixed(1); /* 体重は 70.0 のように小数1桁で出す（桁をそろえる） */
  const after = () => { if (S.tab === 'cal') redraw(); else if (S.tab === 'today' && !S.cur) K.render(); };
  function redraw() { const c = document.querySelector('#s-cal .bwc'); if (!c) { K.render(); return; } c.outerHTML = card(); draw(); }

  function put(d, kg) {
    const L = list(), old = get(d);
    if (old) old.kg = kg; else { L.push({ d, kg }); L.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0); }
    K.saveMeta('bw');
  }
  function remove(d) {
    const L = list(), i = L.findIndex(x => x.d === d); if (i < 0) return;
    const x = L.splice(i, 1)[0]; K.saveMeta('bw'); after();
    K.toast(`${K.dateJP(d)}の体重を消しました`, () => { if (get(d)) return; put(x.d, x.kg); after(); });
  }

  /* ---------- 入力シート ---------- */
  function open(d) {
    close(); K.hideToast();
    const today = C.ymd(); sh = d || today;
    const cur = get(sh), prev = list().filter(x => x.d < sh).pop() || list()[list().length - 1];
    const v = cur ? k1(cur.kg) : prev ? k1(prev.kg) : '';
    const w = document.createElement('div'); w.className = 'shade'; w.id = 'bww';
    w.innerHTML = `<div class="sheet edsh g" role="dialog" aria-modal="true" aria-label="体重を記録">
      <div class="ph"><b>体重</b><label class="bwd"><span class="vh">日付</span><input type="date" id="bw-d" value="${sh}" max="${today}"></label></div>
      <div class="stp"><span class="stl">体重</span><button class="pm" data-bwd="-1" aria-label="0.1kg減らす">−</button><label class="num"><input id="bw-kg" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${v}" placeholder="—" aria-label="体重"><small>kg</small></label><button class="pm" data-bwd="1" aria-label="0.1kg増やす">+</button></div>
      <p class="note" id="bw-msg">${cur ? 'この日の記録を直します' : prev ? '前回の数字が入っています。＋−は0.1kgずつ' : '数字を押して入力してください'}</p>
      <div class="rb"><button class="sec" data-bwx>やめる</button><button class="go" data-bwok>${K.I.check}記録する</button></div><button class="bwm bwdel" data-bwdel${cur ? '' : ' hidden'}>この日の記録を消す</button></div>`;
    w.addEventListener('click', ev => { if (ev.target === w) close(); });
    document.body.appendChild(w);
  }
  function close() { sh = null; const w = $('#bww'); if (!w) return; const a = document.activeElement; if (a && w.contains(a)) a.blur(); w.remove(); }
  /* 日付を変えたら、その日の記録があればその数字に */
  const dateOf = v => { const today = C.ymd(); return /^\d{4}-\d{2}-\d{2}$/.test(v) && v <= today ? v : today; };
  function dateChanged(t) {
    if (!t.value) { t.value = sh || C.ymd(); return; }
    const d = dateOf(t.value), fut = /^\d{4}-\d{2}-\d{2}$/.test(t.value) && t.value !== d;
    t.value = d; const was = sh; sh = d; if (was === d && !fut) return;
    const cur = get(d); if (cur) $('#bw-kg').value = k1(cur.kg);
    $('#bw-msg').textContent = fut ? '先の日付は選べないので今日にしました' : cur ? 'この日の記録を直します' : `${K.dateJP(d)}の分を記録します`;
    $('#bww [data-bwdel]').hidden = !cur;
  }
  function bump(dir) {
    const i = $('#bw-kg'); if (!i) return; const n = kgOf(i.value), base = n == null ? (list().length ? list()[list().length - 1].kg : null) : n;
    if (base == null) { i.focus(); return; }
    i.value = k1(Math.min(MAX, Math.max(MIN, Math.round((base + dir * .1) * 10) / 10)));
  }
  function ok() {
    const kg = kgOf($('#bw-kg').value);
    if (kg == null) { $('#bw-msg').textContent = `${MIN}〜${MAX}kgの数字を入れてください`; $('#bw-kg').focus(); return; }
    const di = $('#bw-d'), d = di && di.value ? dateOf(di.value) : sh || C.ymd(), old = get(d), was = old && old.kg;
    put(d, kg); close(); after();
    const prev = list().filter(x => x.d < d).pop();
    K.toast(`${d === C.ymd() ? '今日' : K.dateJP(d)}の体重 ${k1(kg)}kg を記録しました${prev ? `（前回から${sgn(kg - prev.kg)}kg）` : ''}`, () => {
      if (old) put(d, was); else { const L = list(), i = L.findIndex(x => x.d === d); if (i >= 0) { L.splice(i, 1); K.saveMeta('bw'); } }
      after();
    });
  }

  document.addEventListener('click', ev => {
    const w = $('#bww'); if (!w) return;
    const b = ev.target.closest('button'); if (!b || !w.contains(b)) return;
    if (b.dataset.bwd) { if (ev.detail === 0) bump(+b.dataset.bwd); return; } /* 指で押した時は下の pointerdown で数える */
    if (b.dataset.bwok != null) { ok(); return; }
    if (b.dataset.bwx != null) { close(); return; }
    if (b.dataset.bwdel != null) { const di = $('#bw-d'), d = di && di.value ? dateOf(di.value) : sh || C.ymd(); close(); if (get(d)) remove(d); }
  });
  /* ±：押すと1回、長押しで連続（今日の画面と同じ） */
  let rT = 0, rI = 0; const stopR = () => { clearTimeout(rT); clearInterval(rI); rT = rI = 0; };
  document.addEventListener('pointerdown', ev => {
    const b = ev.target.closest('#bww [data-bwd]'); if (!b) return; ev.preventDefault(); stopR();
    const d = +b.dataset.bwd; bump(d); rT = setTimeout(() => { rI = setInterval(() => bump(d), 90); }, 450);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => document.addEventListener(t, stopR));
  document.addEventListener('change', ev => { if (ev.target.id === 'bw-d') dateChanged(ev.target); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'bw-kg') { ev.preventDefault(); ok(); } });
  document.addEventListener('focusin', ev => { const t = ev.target; if (t.id === 'bw-kg') setTimeout(() => { try { t.select(); t.setSelectionRange(0, t.value.length); } catch (_) {} }, 0); });
  addEventListener('resize', () => { if (S.tab === 'cal') draw(); });

  /* ---------- 今日の画面の小さな行 ---------- */
  function quick() {
    const t = get(C.ymd()), L = list(), last = L[L.length - 1];
    return `<button class="card bwq" data-bw><span>今日の体重</span>${t ? `<b>${k1(t.kg)}<small>kg</small></b>` : `<span class="stb">${last ? `前回 ${k1(last.kg)}kg・` : ''}記録する${K.I.go}</span>`}</button>`;
  }

  /* ---------- カレンダー画面のカード ---------- */
  function card() {
    const L = list();
    let h = `<div class="card bwc"><div class="hh"><b>体重</b><button class="mg" data-bw>記録する</button></div>`;
    if (!L.length) return h + '<p class="note">朝起きてトイレの後など、毎回同じ時間に測ると推移が分かりやすくなります。記録するとここにグラフが出ます</p></div>';
    const last = L[L.length - 1], prev = L[L.length - 2];
    h += `<div class="bwn"><b>${k1(last.kg)}<small>kg</small></b><span>${K.dateJP(last.d)}${prev ? `・前回から${sgn(last.kg - prev.kg)}kg` : ''}</span></div>`;
    h += K.rangeSeg('bwr', range);
    h += '<div class="bwg" id="bwg"></div><p class="note" id="bwsum"></p>';
    const rows = L.slice().reverse(), shown = more ? rows : rows.slice(0, 5);
    h += '<ul class="bwl">' + shown.map(x => {
      const i = L.indexOf(x), p = L[i - 1];
      return `<li><button data-bwe="${x.d}" aria-label="${K.dateJP(x.d)} ${k1(x.kg)}kgを直す"><span>${K.dateJP(x.d)}</span><b>${k1(x.kg)}<small>kg</small></b><i>${p ? sgn(x.kg - p.kg) : ''}</i>${K.I.pen}</button></li>`;
    }).join('') + '</ul>';
    if (rows.length > 5) h += `<button class="bwm" data-bwmore>${more ? '閉じる' : `すべて見る（${rows.length}日分）`}</button>`;
    return h + '</div>';
  }

  /* グラフ（線1本。押すとその日の数字） */
  function draw() {
    const box = $('#bwg'); if (!box) return;
    const L = list(), today = C.ymd(), from = K.rangeFrom(range, L[0] && L[0].d);
    const P = L.filter(x => x.d >= from), sum = $('#bwsum');
    if (P.length < 2) {
      box.innerHTML = `<p class="bwe">${P.length ? 'この期間の記録は1日だけです。2日分たまると線になります' : 'この期間の記録はありません'}</p>`;
      if (sum) sum.textContent = ''; return;
    }
    K.chart(box, P.map(x => ({ d: x.d, v: x.kg })), {
      from, to: today, q: .5,
      label: `体重の推移 ${K.dateJP(P[0].d)} ${f(P[0].kg)}kg から ${K.dateJP(P[P.length - 1].d)} ${f(P[P.length - 1].kg)}kg`,
      tip: k => `${K.dateJP(P[k].d)}<b>${k1(P[k].kg)}kg</b>${P[k - 1] ? `<span>${sgn(P[k].kg - P[k - 1].kg)}kg</span>` : ''}`
    });
    if (sum) sum.textContent = `この期間：${k1(Math.min(...P.map(x => x.kg)))}〜${k1(Math.max(...P.map(x => x.kg)))}kg・最初の記録から${sgn(P[P.length - 1].kg - P[0].kg)}kg。グラフを押すとその日の数字が出ます`;
  }

  /* カレンダー画面のボタン（history.js のカレンダーが描いた後に呼ぶ） */
  function click(b) {
    if (b.dataset.bw != null) { open(); return true; }
    if (b.dataset.bwe) { open(b.dataset.bwe); return true; }
    if (b.dataset.bwr) { range = b.dataset.bwr; redraw(); return true; }
    if (b.dataset.bwmore != null) { more = !more; redraw(); return true; }
    return false;
  }

  K.bw = { list, open, close, quick, card, draw, click };
})();
