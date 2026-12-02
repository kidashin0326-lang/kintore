/* コーチの提案と自己ベストの計算だけ。画面には触らない（tests.html で確かめる） */
window.K = window.K || {};
(() => {
  const r2 = x => Math.round(x * 100) / 100;
  const f = n => String(r2(+n || 0));
  const pad = n => String(n).padStart(2, '0');
  /* 端末の時刻で "2026-12-01" */
  const ymd = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const dayNum = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
  /* a から b まで何日（暦の日数） */
  const dayDiff = (a, b) => dayNum(b) - dayNum(a);
  /* 週（月曜始まり）。日付が入っている週の月曜を日数で返す（1970-01-01は木曜） */
  const monOf = s => { const n = dayNum(s); return n - ((n % 7 + 7 + 3) % 7); };
  /* dates＝筋トレした日（重複可）。今週の日数と、目標を達成した週が何週続いたか（今週は達成していれば数える） */
  function weekStats(dates, goal, today) {
    const per = new Map();
    new Set(dates).forEach(d => { const w = monOf(d); per.set(w, (per.get(w) || 0) + 1); });
    const w0 = monOf(today), cnt = per.get(w0) || 0, ok = w => (per.get(w) || 0) >= goal;
    let streak = ok(w0) ? 1 : 0;
    for (let w = w0 - 7; ok(w); w -= 7) streak++;
    return { cnt, streak, goal };
  }
  /* 毎日の連続：筋トレした日が何日続いたか。休みは週（月曜始まり）に REST 日まで途切れない（休んだ日も数に入れる）。
     今日まだなら昨日までで数え、今日は「まだ」とする。連続の一番古い端の休みは数えない。
     返す：n＝連続日数・done＝今日やったか・left＝今週の休みの残り・days＝今週（月〜日）の状態 done/rest/today/miss/fut */
  const REST = 1;
  const ymdOf = n => { const d = new Date(n * 864e5); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };
  function dayStreak(dates, today) {
    const t = dayNum(today), set = new Set(dates.filter(d => d <= today).map(dayNum)), done = set.has(t);
    const ch = [], used = {};
    for (let x = done ? t : t - 1; ; x--) {
      if (set.has(x)) { ch.push(0); continue; }
      const w = monOf(ymdOf(x));
      if ((used[w] || 0) >= REST) break;
      used[w] = (used[w] || 0) + 1; ch.push(x);
    }
    while (ch.length && ch[ch.length - 1]) ch.pop();
    const rest = new Set(ch.filter(x => x)), w0 = monOf(today);
    let usedNow = 0; rest.forEach(x => { if (x >= w0) usedNow++; });
    const days = [0, 1, 2, 3, 4, 5, 6].map(i => { const x = w0 + i; return x > t ? 'fut' : set.has(x) ? 'done' : rest.has(x) ? 'rest' : x === t ? 'today' : 'miss'; });
    return { n: ch.length, done, left: Math.max(0, REST - usedNow), days };
  }
  /* 連続カードの文。[大きな一言, 下の小さな説明] */
  const chainText = st => {
    if (st.done) return [st.n > 1 ? '今日もやりました' : '今日やりました', `明日も続けると${st.n + 1}日連続`];
    const sub = st.left ? `休みは週${REST}日まで途切れません。今週はあと${st.left}日休めます` : '今週の休みは使いました。今日やらないと途切れます';
    if (st.n) return [`今日やると${st.n + 1}日に`, sub];
    return ['今日から連続を始めよう', `休みは週${REST}日まで途切れません`];
  };
  const kindOf = ex => K.TY[ex.type].k;
  const stepOf = ex => ex.step || K.TY[ex.type].step || 2.5;
  /* 本番セット＝終わっていて、ウォームアップでないもの */
  const work = sets => sets.filter(s => s.done && !s.wu);
  const metric = (k, s) => k === 'w' ? s.w : k === 'b' ? s.r : k === 't' ? s.s : s.km;
  const U = { w: 'kg', b: '回', t: '秒', d: 'km' };
  /* 入れられる数の上限（打ち間違いでレベル・グラフ・提案が狂わないように） */
  const LIM = { w: 1000, r: 999, s: 86400, km: 1000 };
  const e1 = s => s.r <= 1 ? s.w : s.w * (1 + s.r / 30); /* 1回だけのセットは重さそのもの */
  const maxW = sets => Math.max(...sets.map(s => s.w));

  /* その種目の過去：新しい順 [{id, date, at, sets}]（本番セットが1つ以上ある回だけ。excludeId の回は除く） */
  function histOf(exId, sessions, excludeId) {
    const out = [];
    for (const s of sessions) {
      if (s.id === excludeId) continue;
      const sets = [];
      for (const it of s.items || []) if (it.ex === exId) sets.push(...work(it.sets || []));
      if (sets.length) out.push({ id: s.id, date: s.date, at: s.startedAt || 0, sets });
    }
    return out.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.at - a.at);
  }

  /* 目標回数：種目に決めてあればそれ。無ければ初回の最初の本番セットの回数。それも無ければ10 */
  function targetOf(ex, hist) {
    if (ex.target) return ex.target;
    const first = hist.length && hist[hist.length - 1].sets[0];
    return (first && first.r) || 10;
  }
  /* その日の重さ（一番重いセット）のセットが、全部目標回数に届いたか */
  function hit(sets, tg) {
    const top = maxW(sets);
    return sets.filter(s => s.w === top).every(s => s.r >= (s.tg || tg));
  }

  /* 前回の記録を短い文に（例：60kg × 8・8・8） */
  function setsText(k, sets) {
    if (!sets || !sets.length) return '';
    if (k === 'w') {
      const g = [];
      sets.forEach(s => { const l = g[g.length - 1]; if (l && l.w === s.w) l.r.push(s.r); else g.push({ w: s.w, r: [s.r] }); });
      return g.map(x => `${f(x.w)}kg × ${x.r.join('・')}`).join(' / ');
    }
    return sets.map(s => f(metric(k, s))).join('・') + U[k];
  }

  const FIRST = {
    w: '初めての種目です。重さを決めて記録すると、次回から重さを提案します',
    b: '初めての種目です。できた回数を記録すると、次回から回数を提案します',
    t: '初めての種目です。記録した秒数をもとに、次回から提案します',
    d: '初めての種目です。記録した距離をもとに、次回から提案します'
  };
  /* 初回の入力の初期値 */
  function blank(ex, tg) {
    const k = kindOf(ex);
    return k === 'w' ? { w: K.TY[ex.type].w || 0, r: tg || 10 } : k === 'b' ? { r: 10 } : k === 't' ? { s: 30 } : { km: 1 };
  }

  /* 今日の提案。t: new=初回 / up=上げる / keep=据え置き / down=下げる
     返す値 { t, m:説明, s:一言(例 62.5kg), sets:[入力の初期値], last:前回の文, tg:目標回数 } */
  function suggest(ex, hist, today) {
    hist = hist.filter(h => h.date < today); /* 前回＝今日より前の日。同じ日の別の回は数えない */
    const k = kindOf(ex), step = stepOf(ex), tg = targetOf(ex, hist);
    if (!hist.length) {
      const b = blank(ex, tg);
      return { t: 'new', m: FIRST[k], s: K.TY[ex.type].n, sets: [b, { ...b }, { ...b }], last: '', tg: ex.target || null };
    }
    const L = hist[0], n = L.sets.length, gap = dayDiff(L.date, today), last = setsText(k, L.sets);
    const out = (t, m, s, sets) => ({ t, m, s, sets, last, tg });

    if (gap >= 14) {
      const sets = k === 'w' ? L.sets.map(x => ({ w: x.w, r: x.r })) : L.sets.map(x => ({ [k === 'b' ? 'r' : k === 't' ? 's' : 'km']: metric(k, x) }));
      const s = k === 'w' ? f(maxW(L.sets)) + 'kg' : f(Math.max(...L.sets.map(x => metric(k, x)))) + U[k];
      return out('keep', `前回から${gap}日空きました。今日は前回と同じで様子見`, s, sets);
    }
    if (k === 'w') {
      const top = maxW(L.sets);
      if (hit(L.sets, tg)) {
        const w = r2(top + step);
        return out('up', `前回は全セット${tg}回できました。今日は +${f(step)}kg の ${f(w)}kg`, f(w) + 'kg', Array.from({ length: n }, () => ({ w, r: tg })));
      }
      const h3 = hist.slice(0, 3);
      if (h3.length === 3 && h3.every(h => maxW(h.sets) === top && !hit(h.sets, tg))) {
        const dec = Math.max(step, Math.floor(r2(top * 0.1 / step)) * step), w = Math.max(0, r2(top - dec));
        return out('down', `${f(top)}kgで3回続けて伸び悩み。1割下げて${f(w)}kgで立て直そう`, f(w) + 'kg', Array.from({ length: n }, () => ({ w, r: tg })));
      }
      return out('keep', `前回は目標の${tg}回に届かず。同じ${f(top)}kgでもう一度`, f(top) + 'kg', Array.from({ length: n }, () => ({ w: top, r: tg })));
    }
    if (k === 'b') {
      const sets = L.sets.map(x => ({ r: x.r + 1 }));
      return out('up', '前回より各セット +1回 に挑戦', Math.max(...sets.map(x => x.r)) + '回', sets);
    }
    if (k === 't') {
      const sets = L.sets.map(x => ({ s: x.s + 10 }));
      const mx = Math.max(...L.sets.map(x => x.s));
      return out('up', `前回は${mx}秒。今日は +10秒 の${mx + 10}秒`, (mx + 10) + '秒', sets);
    }
    const sets = L.sets.map(x => ({ km: r2(x.km + 0.5) }));
    const mx = Math.max(...L.sets.map(x => x.km));
    return out('up', `前回は${f(mx)}km。今日は +0.5km の${f(mx + 0.5)}km`, f(mx + 0.5) + 'km', sets);
  }

  /* 自己ベスト：今回のセットが、過去（hist）＋今日それより前に終えたセット（before）を超えたか。
     過去が無い（初回）なら出さない。返す値 { label, v, old, u } か null */
  function prCheck(ex, hist, before, set) {
    if (!hist.length || set.wu) return null;
    const k = kindOf(ex), all = hist.flatMap(h => h.sets).concat(work(before || []));
    const mx = fn => all.reduce((m, s) => { const v = fn(s); return v != null && v > m ? v : m; }, -Infinity);
    if (k === 'w') {
      const bw = mx(s => s.w);
      if (set.w > bw && bw > 0) return { label: '最高重量', v: set.w, old: bw, u: 'kg' };
      if (set.r <= 10 && set.r >= 1 && set.w > 0) {
        const be = mx(s => s.r <= 10 && s.r >= 1 && s.w > 0 ? e1(s) : null), v = e1(set);
        if (be > 0 && Math.round(v * 10) > Math.round(be * 10)) return { label: '推定最大重量', v: Math.round(v * 10) / 10, old: Math.round(be * 10) / 10, u: 'kg' };
      }
      return null;
    }
    const b = mx(s => metric(k, s)), v = metric(k, set);
    if (b > 0 && v > b) return { label: k === 'b' ? '最高回数' : k === 't' ? '最長時間' : '最長距離', v, old: b, u: U[k] };
    return null;
  }

  /* 小さな勝ち：前回の一番いい数字より上なら「前回比 +2.5kg」 */
  function win(ex, hist, set) {
    if (!hist.length || set.wu) return '';
    const k = kindOf(ex), p = Math.max(...hist[0].sets.map(s => metric(k, s))), v = metric(k, set);
    return v > p ? `前回比 +${f(v - p)}${U[k]}` : '';
  }

  /* 最後のセットから6時間たった「途中」の回は締める */
  const STALE = 6 * 3600e3;
  const isStale = (s, now) => s.status === 'open' && now - (s.lastAt || s.startedAt || 0) >= STALE;

  /* 今日のおすすめ：メニューの部位を最後にやった日（どのメニューでも、その部位の種目を1セット以上）か、そのメニュー自体を最後にやった日の新しい方から、空いた日数が長い順。
     まだ一度もやっていない部位が先頭。同じなら、そのメニューを前にやった日が古い方 → 元の並び。
     ただし OLD 日を超えて空いたメニュー（一度もやっていないメニューは、最初の記録から OLD 日を超えた後）は、使っていないものとして後ろに回す */
  const OLD = 30;
  const pick = (menus, sessions, partOf, today) => {
    const pl = {}, ml = {}, up = (o, k, d) => { if (k && !(o[k] >= d)) o[k] = d; };
    let first = null;
    sessions.forEach(s => {
      if (s.date > today) return;
      let any = false;
      s.items.forEach(it => { if (it.sets.some(x => x.done)) { any = true; up(pl, partOf(it.ex), s.date); } });
      if (any) { up(ml, s.menuId, s.date); if (!first || s.date < first) first = s.date; }
    });
    const big = x => x == null ? 1e9 : x, since = first ? dayDiff(first, today) : 0;
    return menus.map((m, i) => {
      const pd = pl[m.part] || null, md = ml[m.id] || null, d = pd && md ? (pd > md ? pd : md) : pd || md, gap = d ? dayDiff(d, today) : null;
      return { m, i, md, pgap: pd ? dayDiff(pd, today) : null, gap, old: (gap == null ? since : gap) > OLD };
    }).sort((a, b) => a.old - b.old || big(b.gap) - big(a.gap) || (a.md || '').localeCompare(b.md || '') || a.i - b.i);
  };

  /* 一番上を「おすすめ」にするか（rec）と、休みの案内を出すか（rest）。list＝pick の結果を種目のあるメニューが先になるよう並べたもの */
  const recOf = (list, ok, doneToday) => {
    const t = list[0], g = !!t && ok(t.m), tired = g && t.gap != null && t.gap <= 1;
    return { rec: !doneToday && g && !tired, rest: !doneToday && tired };
  };
  /* メニューの下に出す「いつやったか」の文。pn＝部位名・ago＝そのメニューを最後にやってからの日数・pgap＝その部位・top＝おすすめの一番上 */
  const whenText = (pn, ago, pgap, top) => {
    let w = ago == null ? 'まだやっていません' : ago === 0 ? '今日やりました' : ago === 1 ? '昨日やりました' : `前回 ${ago}日前`;
    if (pn && pgap != null && pgap <= 1 && (ago == null || pgap < ago)) w = `${pn}は${pgap ? '昨日' : '今日'}やりました`;
    if (top && pn && (pgap != null || ago == null)) w = pgap == null ? `${pn}はまだ記録がありません` : `${pn}は${pgap}日前が最後`;
    return w;
  };

  K.coach = { r2, f, ymd, dayNum, dayDiff, monOf, weekStats, dayStreak, chainText, REST, kindOf, stepOf, work, metric, U, LIM, e1, histOf, targetOf, hit, setsText, suggest, prCheck, win, isStale, blank, pick, recOf, whenText };
})();
