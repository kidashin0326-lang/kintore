/* 線グラフ（体重・種目の伸びで共通）。P＝[{d:'2026-12-01', v:数}] 日付の古い順・2つ以上 */
window.K = window.K || {};
(() => {
  const C = K.coach, f = K.f;
  const shortJP = d => { const [, m, dd] = d.split('-').map(Number); return `${m}/${dd}`; };

  /* box に描く。o: { from, to:左端と右端の日付, q:目盛りの刻み, label:読み上げ用の説明, tip:k→押した点の説明(HTML) } */
  K.chart = (box, P, o) => {
    const W = Math.max(240, box.clientWidth), H = 160, l = 40, r = 8, t = 8, b = 22, q = o.q || 1;
    const d0 = C.dayNum(o.from), d1 = C.dayNum(o.to), span = Math.max(1, d1 - d0);
    let lo = Math.min(...P.map(x => x.v)), hi = Math.max(...P.map(x => x.v));
    const pad = Math.max(q, (hi - lo) * .15);
    lo = Math.max(0, C.r2(Math.floor((lo - pad) / q) * q)); hi = C.r2(Math.ceil((hi + pad) / q) * q);
    if (hi <= lo) hi = lo + q;
    const X = d => l + (C.dayNum(d) - d0) / span * (W - l - r), Y = v => t + (hi - v) / (hi - lo) * (H - t - b);
    const pts = P.map(x => [X(x.d), Y(x.v)]);
    const grid = [hi, (hi + lo) / 2, lo].map(v => `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${l - 6}" y="${Y(v) + 4}" text-anchor="end">${f(Math.round(v * 10) / 10)}</text>`).join('');
    const dots = P.length <= 31 ? pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="var(--pri)" stroke="var(--card)" stroke-width="2"/>`).join('') : '';
    const lp = pts[pts.length - 1];
    box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${K.esc(o.label || '')}">${grid}
      <text x="${l}" y="${H - 4}">${shortJP(o.from)}</text><text x="${W - r}" y="${H - 4}" text-anchor="end">${shortJP(o.to)}</text>
      <polyline points="${pts.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="var(--pri)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${dots}
      <circle cx="${lp[0]}" cy="${lp[1]}" r="5" fill="var(--pri)" stroke="var(--card)" stroke-width="2"/>
      <g class="cx" visibility="hidden"><line y1="${t}" y2="${H - b}" stroke="var(--edge)"/><circle r="5" fill="var(--pri)" stroke="var(--ink)" stroke-width="2"/></g></svg><div class="bwt" hidden></div>`;
    /* なぞる・押すと、いちばん近い日の数字を出す */
    const svg = box.querySelector('svg'), g = box.querySelector('.cx'), tip = box.querySelector('.bwt');
    const show = ev => {
      const rc = svg.getBoundingClientRect(), mx = ev.clientX - rc.left;
      let k = 0; pts.forEach((p, i) => { if (Math.abs(p[0] - mx) < Math.abs(pts[k][0] - mx)) k = i; });
      const [x, y] = pts[k];
      g.setAttribute('visibility', 'visible'); g.querySelector('line').setAttribute('x1', x); g.querySelector('line').setAttribute('x2', x);
      g.querySelector('circle').setAttribute('cx', x); g.querySelector('circle').setAttribute('cy', y);
      tip.innerHTML = o.tip(k); tip.hidden = false;
      tip.style.left = Math.min(Math.max(0, x - tip.offsetWidth / 2), W - tip.offsetWidth) + 'px';
    };
    /* 指で触った時は、離して2.5秒で数字を消す（マウスはグラフの外に出たら消す） */
    let down = false, ht = 0;
    const hide = () => { g.setAttribute('visibility', 'hidden'); tip.hidden = true; };
    svg.addEventListener('pointerdown', ev => { clearTimeout(ht); down = true; show(ev); });
    svg.addEventListener('pointermove', ev => { if (down || ev.pointerType === 'mouse') show(ev); });
    for (const n of ['pointerup', 'pointercancel']) svg.addEventListener(n, ev => { down = false; if (ev.pointerType !== 'mouse') { clearTimeout(ht); ht = setTimeout(hide, 2500); } });
    svg.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') hide(); });
  };
  /* グラフの期間（体重・種目で共通） */
  K.RANGES = [['1m', '1か月', 30], ['3m', '3か月', 91], ['1y', '1年', 365], ['all', '全部', 0]];
  K.rangeFrom = (key, first) => { const r = K.RANGES.find(x => x[0] === key) || K.RANGES[3]; return r[2] ? C.ymd(new Date(Date.now() - (r[2] - 1) * 864e5)) : first; };
  K.rangeSeg = (attr, sel) => `<div class="seg" role="group" aria-label="グラフの期間">${K.RANGES.map(([k, n]) => `<button data-${attr}="${k}"${k === sel ? ' aria-pressed="true"' : ''}>${n}</button>`).join('')}</div>`;
})();
