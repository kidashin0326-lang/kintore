/* レベル・称号：重さの種目（バーベル・ダンベル・マシン）で持ち上げた重さの合計（重さ×回数・累計）が経験値 */
window.K = window.K || {};
(() => {
  const C = K.coach, S = K.S, $ = K.$, f = C.f;
  const BASE = 2500;                                   /* Lv n になる累計＝2500kg×(n−1)²（Lv2＝2.5トン・Lv5＝40トン・Lv10＝202.5トン） */
  const need = n => BASE * (n - 1) ** 2;
  const lvOf = kg => Math.floor(Math.sqrt(Math.max(0, kg) / BASE) + 1e-9) + 1;
  const TITLES = [[1, '見習い'], [3, '駆け出し'], [5, '常連'], [10, '鍛錬者'], [15, '鉄人'], [20, '怪力'], [30, '伝説']];
  const titleOf = lv => TITLES.reduce((t, x) => lv >= x[0] ? x[1] : t, '');
  const MS = [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000]; /* 累計の節目（トン） */
  const seen = new Set();                              /* まとめの演出を出し終えた回のid（開き直した時は出さない） */
  let open = false;                                    /* 今日の画面で称号の一覧を開いているか */

  /* 1回分の総重量（ウォームアップ・自重・時間・距離は入らない。数字でない値は0として足す） */
  const kOf = id => { const ex = S.ex.get(id); return ex ? C.kindOf(ex) : ''; };
  /* ダンベルは1本分の重さで記録するので、持ち上げた重さは2本分（×2） */
  const pairOf = id => { const ex = K.S && K.S.ex.get(id); return ex && ex.type === 'db' ? 2 : 1; };
  const volOf = (s, k = kOf, m = pairOf) => s.items.reduce((t, it) => k(it.ex) === 'w' ? C.r2(t + C.work(it.sets).reduce((a, x) => a + (+x.w || 0) * (+x.r || 0), 0) * m(it.ex)) : t, 0);
  /* 累計（excludeId の回は除く） */
  const total = excludeId => S.sessions.reduce((t, s) => s.id !== excludeId && K.hasDone(s) ? C.r2(t + volOf(s)) : t, 0);
  /* 重さの書き方：先に丸めてから、1トン未満は kg、それ以上はトン（小数1桁） */
  const unit = kg => { const k = Math.round(kg); return k < 1000 ? [f(k), 'kg'] : [f(Math.round(kg / 100) / 10), 'トン']; };
  const amt = kg => { const [v, u] = unit(kg); return `${v}<small>${u}</small>`; };
  const txt = kg => unit(kg).join('');
  const left = kg => txt(Math.ceil(C.r2(kg)));         /* 「あと○」は切り上げ（あと0kg と出さない） */
  const msCross = (kg0, kg) => MS.filter(t => kg0 < t * 1000 && kg >= t * 1000).pop();
  const pct = kg => { const lv = lvOf(kg); return Math.max(0, Math.min(100, (kg - need(lv)) / (need(lv + 1) - need(lv)) * 100)); };
  const head = (lv, b, sm, extra) => `<div class="lvh"><b class="lvn">Lv<em>${lv}</em></b><span class="lvt"><b>${b}</b><small>${sm}</small></span>${extra || ''}</div>`;
  const bar = (w, id) => `<div class="lvbar"><i${id ? ` id="${id}"` : ''} style="width:${w.toFixed(1)}%"></i></div>`;
  const foot = kg => { const lv = lvOf(kg), t = MS.find(x => x * 1000 > kg); return `<div class="lvf"><span>次のLv${lv + 1}まで あと${left(need(lv + 1) - kg)}</span>${t ? `<span>節目 ${f(t)}トン</span>` : ''}</div>`; };

  /* 今日の画面（メニューを選ぶ所）の小さなカード。押すと次のレベルまでと称号の一覧 */
  function card() {
    open = false;
    const kg = total(), lv = lvOf(kg);
    const ladder = TITLES.map(([n, t], i) => {
      const to = TITLES[i + 1] ? `〜${TITLES[i + 1][0] - 1}` : '〜', on = titleOf(lv) === t;
      return `<li class="${on ? 'on' : lv >= n ? 'got' : ''}"><span>Lv${n}${to}</span><b>${t}</b><span>${on ? '今ここ' : lv >= n ? '達成' : `あと${left(need(n) - kg)}`}</span></li>`;
    }).join('');
    return `<div class="card lvc"><button class="lvb" data-lv aria-expanded="false" aria-controls="lvx">${head(lv, titleOf(lv), kg ? `累計 ${amt(kg)}` : 'バーベル・ダンベル・マシンの種目を記録すると経験値がたまります', K.I.go)}${bar(pct(kg))}</button>
      <div id="lvx" hidden>${foot(kg)}<ul class="lvx">${ladder}</ul>
      <p class="note">経験値は、バーベル・ダンベル・マシンの種目で持ち上げた重さの合計（重さ×回数。ダンベルは2本分）です。ウォームアップと、自重・時間・距離の種目は入りません。</p></div></div>`;
  }
  function toggle() {
    open = !open; const x = $('#lvx'), b = document.querySelector('[data-lv]');
    if (x) x.hidden = !open; if (b) b.setAttribute('aria-expanded', open);
  }

  /* 終わった時のまとめのカード：レベルアップ・新しい称号・節目（この回の重さは上の「総重量」に出ている） */
  function sumCard(s, vol) {
    if (!vol) return '';
    const kg0 = total(s.id), kg = C.r2(kg0 + vol), lv0 = lvOf(kg0), lv = lvOf(kg), up = lv > lv0, first = !seen.has(s.id), ms = msCross(kg0, kg);
    seen.add(s.id);
    const lines = [];
    if (up && titleOf(lv) !== titleOf(lv0)) lines.push(`新しい称号「${titleOf(lv)}」になりました`);
    if (ms) lines.push(`累計${f(ms)}トンを超えました`);
    return `<div class="card lvs${up ? ' up' : ''}${up && first ? ' anim' : ''}">${head(lv, up ? 'レベルアップ！' : titleOf(lv), `${up ? `Lv${lv0} → Lv${lv}・` : ''}累計 ${amt(kg)}`)}
      ${bar(first ? (up ? 0 : pct(kg0)) : pct(kg), 'lvsb')}${foot(kg)}${lines.length ? `<p class="lvm">${lines.join('<br>')}</p>` : ''}</div>`;
  }
  /* まとめを出した直後に、バーを今の位置まで伸ばす */
  function grow(s, vol) {
    const i = $('#lvsb'); if (!i) return;
    const w = pct(C.r2(total(s.id) + vol));
    requestAnimationFrame(() => requestAnimationFrame(() => { i.style.width = w.toFixed(1) + '%'; }));
  }

  K.lv = { card, toggle, sumCard, grow, lvOf, titleOf, need, total, volOf, txt, left, msCross };
})();
