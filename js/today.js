/* 今日の画面：メニューを選ぶ → 記録（見本B） */
window.K = window.K || {};
(() => {
  const C = K.coach, S = K.S, $ = K.$, esc = K.esc, I = K.I, f = K.f;
  const CT = { up: '上げる', keep: '同じ重さ', down: '下げる', new: '初回' };
  const CA = { up: '↑', keep: '＝', down: '↓', new: '＋' };
  const U = C.U, LIM = C.LIM;
  let tmr = 0, ticking = false, swOpen = null, swJust = 0, swS = null, rep = 0, repT = 0, saveT = 0;
  let goAt = 0;   /* 最後に「完了」系を押した時刻（2度押しよけ） */
  let shown = '', jump = false; /* 画面に合わせた種目（変わったらそこまで送る） */
  let tabT = 0, tw = 0; /* 他のタブにいる間の休憩表示。tw＝0:見ていない 1:休憩中 2:音を鳴らした */
  let tgU = null; /* 目標回数の「元に戻す」用 */
  let sumId = null; /* まとめを出している回のid */
  let fxNext = null; /* 次にまとめを出す時に完了の演出を出す（演出のあとに呼ぶ処理） */
  let ed = null;    /* 直しているセット { it, x }（番号でなく物で持つ。消えたら閉じる） */
  let vw = '';      /* 今出している画面（start / ses / sum）。メニュー選びを描き直す時に、スクロールの位置を残すため */
  let endArm = 0, endT = 0; /* 上の「おわる」の1回目を押した時刻（残りがある時は2回押しで終わる） */
  const quick = () => { if (Date.now() - goAt < 700) return true; goAt = Date.now(); return false; }; /* 画面が変わるボタンの2度押しよけ */
  const SM = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

  const ses = () => S.cur;
  const exOf = it => S.ex.get(it.ex) || { id: it.ex, name: '（消えた種目）', type: 'bw', part: 'core' };
  const kOf = it => C.kindOf(exOf(it));
  const act = it => it.sets.findIndex(s => !s.done);
  const no = (it, j) => it.sets.slice(0, j + 1).filter(x => !x.wu).length;
  const lbl = (it, j) => it.sets[j].wu ? 'ウォームアップ' : no(it, j) + 'セット目';
  const lblN = (it, j) => it.sets[j].wu ? 'ウォームアップ' : no(it, j) + ' / ' + it.sets.filter(x => !x.wu).length + 'セット目';
  const val = (k, s) => k === 'w' ? `${f(s.w)}<small>kg</small>× ${s.r}<small>回</small>` : k === 'b' ? `${s.r}<small>回</small>` : k === 'd' ? `${f(s.km)}<small>km</small>` : `${s.s}<small>秒</small>`;
  const live = s => s.items.filter(it => !it.off);
  const allDone = s => live(s).every(it => act(it) < 0);
  const nextIdx = s => s.items.findIndex(it => !it.off && act(it) >= 0);
  const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(() => { if (ses()) K.saveSes(ses()); }, 400); };
  const save = () => { clearTimeout(saveT); K.saveSes(ses()); };

  /* ---------- メニューを選ぶ ---------- */
  function renderStart() {
    stopTick(); K.wake(false);
    const old = vw === 'start' && $('#s-today .scr'), keep = old ? old.scrollTop : 0; vw = 'start';
    const today = C.ymd(), ms = S.menus;
    const doneToday = S.sessions.filter(s => s.date === today && s.status === 'done' && K.hasDone(s));
    const wk = K.week();
    const head = `<header class="top g"><div class="date"><span>${K.dateJP(today)}</span>${ms.length ? `<button class="wk" data-cal>${K.ring(wk.cnt, wk.goal, 20)}今週 <b>${wk.cnt}</b>/${wk.goal}回</button>` : ''}</div><h1>`;
    let h1 = 'まずメニューを作ろう', h = '';
    if (!ms.length) {
      h += `<p class="lead">「胸の日」のように、よくやる種目の組み合わせを保存しておくと、ワンタップで始められます。</p>
        <div class="card"><div class="hh"><b>ひな形から作る</b></div><p class="note">${K.TEMPLATES.map(t => esc(t.name)).join('・')}の3つ。種目はあとで自由に変えられます</p><button class="go" data-tpl>${I.check}3つまとめて作る</button></div>
        <button class="addex" data-mine>${I.plus}自分で作る</button>`;
    } else {
      /* 部位を前にやった日から空いた順。今日もう記録した時と、どれも昨日までにやった時は「おすすめ」を付けない */
      /* 種目が1つも無いメニューは後ろに回し、おすすめにしない */
      const ok = m => m.ex.some(id => { const e = S.ex.get(id); return e && !e.deleted; });
      const all = C.pick(ms, S.sessions, id => { const e = S.ex.get(id); return e ? e.part : ''; }, today);
      const list = all.filter(x => ok(x.m)).concat(all.filter(x => !ok(x.m)));
      const { rec, rest } = C.recOf(list, ok, doneToday.length);
      /* 今日まだ記録していなければ、一番上を「今日は◯◯」と大きく出す。
         どれも最近やったばかりで、休んでも連続が切れない時は「休んでもOK」とし、大きく勧めない */
      const ds = K.days(), canRest = rest && ds.n > 0 && ds.left > 0, hero = rec || (rest && !canRest);
      h += chainCard(ds);
      if (rest) h += `<p class="lead">どのメニューも最近やったばかりです。${canRest ? `今日は休んでも連続は途切れません（今週あと${ds.left}日）` : '今日は軽めにしておきましょう'}</p>`;
      h1 = canRest ? '今日は休んでもOK' : hero ? '今日は' + esc(list[0].m.name) : doneToday.length ? '今日もおつかれさま' : 'どれを始める？';
      h += list.map(({ m, md, pgap }, i) => {
        const names = m.ex.map(id => S.ex.get(id)).filter(e => e && !e.deleted).map(e => e.name);
        const pn = K.P[m.part] || '', ago = md ? C.dayDiff(md, today) : null, top = rec && i === 0;
        const when = C.whenText(pn, ago, pgap, top);
        if (hero && i === 0) return `<button class="card mcard hero" data-start="${esc(m.id)}"><div class="hh">${pn ? `<span class="pill">${pn}</span>` : ''}<span class="ml">${top ? 'おすすめ・' : ''}${when}</span></div><p class="mx">${esc(names.join('・'))}</p><span class="go">${I.check}始める</span></button>` + (list.length > 1 ? '<p class="oth">ほかのメニュー</p>' : '');
        return `<button class="card mcard" ${names.length ? 'data-start' : 'data-medit'}="${esc(m.id)}"><div class="hh"><b>${esc(m.name)}<span class="pill">${pn}</span></b><span class="stb">${names.length ? '始める' : '種目を足す'}${I.go}</span></div><p class="mx">${names.length ? esc(names.join('・')) : '種目がありません'}</p><p class="ml">${when}</p></button>`;
      }).join('');
      h += `<button class="sec aib" data-ai>AIトレーナーに相談${I.go}</button>` + K.bw.quick() + K.lv.card() + K.rd.card();
      if (doneToday.length) {
        /* 「おわる」を押し間違えた時のために、今日の最後の回を続けられるように */
        const last = doneToday.reduce((a, s) => (s.endedAt || 0) > (a.endedAt || 0) ? s : a);
        h += `<p class="sub2">今日は ${doneToday.map(s => esc(s.name)).join('・')} を記録しました。履歴から見直せます。</p><button class="sec quiet" data-cont="${esc(last.id)}">${esc(last.name)}の記録を続ける</button>`;
      }
    }
    $('#s-today').innerHTML = head + h1 + '</h1></header><div class="scr g">' + h + '</div>';
    if (keep) $('#s-today .scr').scrollTop = keep;
  }
  /* 毎日の連続カード：大きな日数・今週の月〜日の印・一言 */
  function chainCard(ds) {
    const [msg, sub] = C.chainText(ds), W = '月火水木金土日';
    const NM = { done: 'やった', rest: '休み', today: '今日・まだ', miss: 'やっていない', fut: 'これから' };
    const dots = ds.days.map((st, i) => `<li class="${st}" aria-label="${W[i]} ${NM[st]}"><i>${st === 'done' ? I.check : st === 'rest' ? '休' : st === 'miss' ? '−' : ''}</i><span>${W[i]}</span></li>`).join('');
    return `<div class="card chain"><div class="chh">${ds.n ? `<b class="chn">${ds.n}<small>日連続</small></b>` : ''}<span class="chm">${msg}</span></div><ol class="dots">${dots}</ol><p class="chs">${sub}</p></div>`;
  }

  function makeTemplates() {
    const now = Date.now();
    K.TEMPLATES.forEach((t, i) => {
      const m = { id: K.rid('m'), name: t.name, part: t.part, ex: t.ex.filter(x => S.ex.has(x)), at: now + i };
      S.menus.push(m); K.saveMenu(m);
    });
    render();
    K.toast('3つのメニューを作りました。設定からいつでも変えられます');
  }

  /* 1種目ぶんの今日の記録欄をつくる（コーチの提案入り） */
  function mkItem(exId, s) {
    const ex = S.ex.get(exId), hist = C.histOf(exId, S.sessions, s.id), sg = C.suggest(ex, hist, s.date), w = C.kindOf(ex) === 'w';
    return { ex: exId, off: false, coach: { t: sg.t, m: sg.m, s: sg.s, last: sg.last }, sets: sg.sets.map(x => ({ ...x, ...(w ? { tg: sg.tg } : {}), done: 0 })) };
  }
  function start(m) {
    if (ses()) return;
    const now = Date.now(), s = { id: 's' + now, date: C.ymd(), menuId: m.id, name: m.name, part: m.part, status: 'open', startedAt: now, endedAt: 0, lastAt: now, restEnd: 0, restTot: 0, cur: 0, items: [] };
    s.items = m.ex.filter(x => { const e = S.ex.get(x); return e && !e.deleted; }).map(x => mkItem(x, s));
    S.sessions.push(s); S.cur = s; K.saveSes(s); K.audio(); K.wake(true);
    render();
  }
  function finish() {
    const s = ses(); if (!s) return;
    clearTimeout(saveT); stopTick(); K.wake(false); K.snd.stop();
    s.restEnd = 0; S.cur = null;
    if (!K.hasDone(s)) {
      S.sessions.splice(S.sessions.indexOf(s), 1); K.delSes(s.id); render();
      K.toast('記録なしで閉じました', () => { if (S.cur) return; s.status = 'open'; S.sessions.push(s); S.cur = s; K.saveSes(s); K.wake(true); render(); });
      return;
    }
    s.status = 'done'; s.endedAt = Date.now(); K.saveSes(s); sumId = s.id; K.audio();
    /* 「元に戻す」は演出が終わってから出す（演出中に消えてしまわないように） */
    fxNext = () => K.toast('記録しました', () => { if (S.cur) return; sumId = null; s.status = 'open'; s.endedAt = 0; S.cur = s; K.saveSes(s); K.wake(true); if (S.tab === 'today') render(); });
    render();
    if (fxNext) { const fn = fxNext; fxNext = null; fn(); }
  }

  /* まとめから、終えた回の記録を続ける（「おわる」の押し間違い用） */
  function resume(id) {
    const s = (id || sumId) && S.sessions.find(x => x.id === (id || sumId)); if (!s || ses()) return;
    sumId = null; s.status = 'open'; s.endedAt = 0; s.lastAt = Date.now(); S.cur = s; K.saveSes(s); K.audio(); K.wake(true); render();
  }

  /* ---------- 終わった時のまとめ ---------- */
  function renderSum(s) {
    stopTick(); K.wake(false); vw = 'sum';
    const fx = fxNext; fxNext = null;
    let sets = 0, vol = 0, prs = 0, exN = 0;
    const rows = s.items.map(it => {
      const ex = exOf(it), k = C.kindOf(ex), w = C.work(it.sets); if (!w.length) return '';
      exN++; sets += w.length;
      const hist = C.histOf(it.ex, S.sessions, s.id);
      it.sets.forEach((x, j) => { if (x.done && !x.wu && C.prCheck(ex, hist, it.sets.slice(0, j), x)) prs++; });
      return `<li><span>${esc(ex.name)}</span><span>${esc(C.setsText(k, w))}</span></li>`;
    }).join('');
    vol = K.lv.volOf(s); /* ダンベルは2本分 */
    const ats = s.items.flatMap(it => it.sets.filter(x => x.done && x.at).map(x => x.at));
    const min = ats.length ? Math.max(1, Math.round((Math.max(...ats) - s.startedAt) / 60000)) : 0;
    const wk = K.week(), dn = K.days().n;
    const st = (v, u, l) => `<div><b>${v}<small>${u}</small></b><span>${l}</span></div>`;
    $('#s-today').innerHTML = `<header class="top g"><div class="date"><span>${K.dateJP(s.date)}・${esc(s.name)}</span></div><h1>おつかれさまでした</h1></header><div class="scr g${fx ? ' sumw' : ''}" id="sumscr">
      <div class="stats">${st(min, '分', 'かかった時間')}${st(exN, '種目', 'やった種目')}${st(sets, 'セット', '本番セット')}${vol ? st(f(Math.round(vol)), 'kg', '総重量') : ''}</div>
      ${K.lv.sumCard(s, vol)}
      ${prs ? `<div class="card prsum"><b>自己ベスト ${prs}回</b><span>記録を更新しました</span></div>` : ''}
      <div class="card wkc">${K.ring(wk.cnt, wk.goal, 44)}<span><b>今週 ${wk.cnt} / ${wk.goal}回</b>${wk.cnt >= wk.goal ? '今週の目標を達成しました' : `目標まであと${wk.goal - wk.cnt}回`}${dn > 1 ? `・<span class="nw">${dn}日連続</span>` : ''}</span></div>
      <div class="card"><ul class="hl">${rows}</ul></div>
      <button class="sec aib" data-ai="${esc(s.id)}">この回をAIトレーナーに見てもらう${I.go}</button>
      <button class="go" data-sumx>閉じる</button><button class="sec quiet" data-resum>記録を再開する</button></div>`;
    if (!fx) { K.lv.grow(s, vol); return; }
    celebrate({ vol, sets, prs, wk }, () => {
      const sc = $('#sumscr'); if (sc) { sc.classList.remove('sumw'); sc.classList.add('sumin'); }
      K.lv.grow(s, vol); fx();
    });
  }

  /* ---------- 完了の演出（約2.6秒・タップで閉じる） ---------- */
  function celebrate(d, cb) {
    const o = $('#fin'), red = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const big = d.vol ? { v: Math.round(d.vol), u: 'kg', l: '今日の総重量' } : { v: d.sets, u: 'セット', l: '今日の本番セット' };
    const subs = [d.wk.cnt === d.wk.goal ? '<b class="fg">今週の目標を達成！</b>' : `今週 ${d.wk.cnt} / ${d.wk.goal}回`];
    if (d.prs) subs.push(`<b class="fp">自己ベスト ${d.prs}回</b>`);
    /* 紙吹雪。自己ベストの日だけ自己ベストの色もまぜる */
    const cols = d.prs ? ['pri', 'prc', 'ink'] : ['pri', 'ink'];
    let cf = '';
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2, r = 90 + Math.random() * 130;
      cf += `<i class="c ${cols[i % cols.length]}" style="--x:${Math.round(Math.cos(a) * r)}px;--y:${Math.round(Math.sin(a) * r - 30)}px;--r:${Math.round(Math.random() * 720 - 360)}deg;--d:${(Math.random() * .15).toFixed(2)}s"></i>`;
    }
    o.innerHTML = `<div class="in"><div class="burst"><span class="rg"></span><span class="rg r2"></span>${cf}</div><svg class="ck" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29"/><path d="M19 33l9 9 17-19"/></svg><div class="k">トレーニング完了</div><div class="big"><span id="finv">${red ? f(big.v) : 0}</span><small>${big.u}</small></div><div class="l">${big.l}</div><div class="sub">${subs.join('<span class="dot">・</span>')}</div></div>`;
    o.hidden = false; o.classList.remove('play', 'out'); void o.offsetWidth; o.classList.add('play');
    K.fanfare();
    let done = false;
    /* 数字を0から数え上げる */
    if (!red) {
      const el = $('#finv'), t0 = performance.now() + 450;
      const step = now => { if (done) return; const p = Math.min(1, Math.max(0, (now - t0) / 900)), e = 1 - Math.pow(1 - p, 3); el.textContent = f(Math.round(big.v * e)); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
    const t0 = Date.now();
    const close = () => {
      if (done) return; done = true; clearTimeout(tm);
      o.classList.add('out'); setTimeout(() => { o.hidden = true; o.innerHTML = ''; o.classList.remove('play', 'out'); }, red ? 0 : 300);
      cb();
    };
    o.onclick = () => { if (Date.now() - t0 > 400) close(); };
    const tm = setTimeout(close, 2600);
  }

  /* ---------- 記録 ---------- */
  function renderSession() {
    const s = ses(); vw = 'ses'; endArm = 0;
    shown = ''; jump = true;
    $('#s-today').innerHTML = `<header class="top slim g"><div class="date"><span>${K.dateJP(s.date)}</span><button class="endb" id="endb">おわる</button></div><h1>${esc(s.name)}</h1><div class="prog"><div class="bar"><i id="pbar"></i></div><span id="prog"></span></div></header><div class="scr g" id="list"></div><div class="panel g" id="panel"></div>`;
    draw();
  }
  function draw() {
    const s = ses(); if (!s) return;
    closeEd();
    fixCur(s);
    const lv = live(s), fin = lv.filter(it => act(it) < 0).length;
    $('#prog').textContent = `${fin} / ${lv.length} 種目`;
    $('#pbar').style.width = (lv.length ? fin / lv.length * 100 : 0) + '%';
    drawList(); panel();
    const key = s.id + ':' + s.cur; if (key !== shown) { shown = key; showCur(s); }
  }
  /* 開いた種目のカードを上に出す（1つ目の種目なら一番上から） */
  function showCur(s) {
    const L = $('#list'), w = L && L.querySelector(`.exw[data-w="${s.cur}"]`), j = jump; jump = false; if (!w) return;
    const y = s.items.findIndex(x => !x.off) === s.cur ? 0 : L.scrollTop + w.getBoundingClientRect().top - L.getBoundingClientRect().top - 8;
    L.scrollTo({ top: Math.max(0, y), behavior: j ? 'auto' : SM() });
  }
  /* 今の種目が外れていたら、残りのある種目へ */
  function fixCur(s) {
    const it = s.items[s.cur];
    if (!it || it.off) { const n = nextIdx(s); s.cur = n >= 0 ? n : Math.max(0, s.items.findIndex(x => !x.off)); }
  }

  function card(it, i) {
    return `<div class="exw" data-w="${i}"><button class="swx" data-rm="${i}" tabindex="-1" aria-hidden="true">${I.rm}<span class="s1">外す</span><span class="s2">離すと外す</span></button>${cardIn(it, i)}</div>`;
  }
  function cardIn(it, i) {
    const s = ses(), ex = exOf(it), k = C.kindOf(ex), a = act(it), fin = a < 0, open = i === s.cur;
    const n = it.sets.filter(x => !x.wu), d = n.filter(x => x.done).length;
    let h = `<section class="ex${open ? ' open' : ''}${fin ? ' fin' : ''}"><button class="exh" data-i="${i}"><span class="exn">${esc(ex.name)}</span><span class="exs">${fin && n.length ? '完了' : d + ' / ' + n.length + ' セット'}${open ? '' : I.go}</span></button>`;
    const c = it.coach;
    if (!open) return h + (fin ? '' : `<p class="peek">${c.t === 'new' ? '初回' : `${CA[c.t]} ${CT[c.t]}　${esc(c.s)}`}</p>`) + '</section>';
    const hist = C.histOf(it.ex, S.sessions, s.id);
    const tg = k === 'w' ? (ex.target || (it.sets.find(x => x.tg) || {}).tg || null) : null;
    h += `<p class="coach c-${c.t}">${I[c.t]}<span><b>${CT[c.t]}</b>${esc(c.m)}</span></p>`;
    const tip = K.rd.tipOf(it.ex); if (tip) h += `<p class="rdtip"><b>やり方</b>${esc(tip)}</p>`; /* コラムから足した種目だけ */
    h += `<div class="lastr"><span>${c.last ? '前回 ' + c.last.split(' / ').map(g => `<span class="nw">${esc(g)}</span>`).join(' / ') : '前回の記録なし'}</span>${k === 'w' && tg ? `<span class="tgr">目標<button class="tgb" data-tg="-1" aria-label="目標回数を減らす">−</button><b>${tg}回</b><button class="tgb" data-tg="1" aria-label="目標回数を増やす">＋</button></span>` : ''}</div><ol class="sets">`;
    h += it.sets.map((x, j) => {
      let mark = '';
      if (x.done && !x.wu) {
        const pr = C.prCheck(ex, hist, it.sets.slice(0, j), x);
        mark = pr ? '<span class="prc">自己ベスト</span>' : (w => w ? `<span class="win">${w}</span>` : '')(C.win(ex, hist, x));
      }
      return `<li class="set${x.done ? ' done' : ''}${j === a ? ' now' : ''}"><span class="lab">${x.done ? I.check : x.wu ? 'W' : no(it, j)}</span><button class="val sv" data-ed="${j}" aria-label="${lbl(it, j)}の数字を直す">${val(k, x)}${x.wu ? '<span class="wu">ウォームアップ</span>' : ''}${I.pen}</button><span class="right">${mark}</span></li>`;
    }).join('');
    const canDel = it.sets.some(x => !x.done);
    return h + `</ol><div class="exf"><button class="rm out" data-rm="${i}">${I.rm}今日は外す</button><span class="exb">${k === 'w' ? `<button class="rm" data-act="wu">＋ウォームアップ</button>` : ''}<button class="rm" data-act="add">＋セット</button>${canDel ? '<button class="rm" data-act="del">−セット</button>' : ''}</span></div></section>`;
  }
  /* 初めての記録の時だけ出す使い方（「わかった」で以後は出さない） */
  const tipSeen = () => !!S.meta.settings.tip1;
  function tipCard() {
    if (tipSeen()) return '';
    return `<div class="card tip"><b>使い方</b><ul><li>数字は「−」「＋」か、数字を押して直接入力</li><li>下の「セット完了」で記録 → 休憩タイマーが始まります</li><li>セットの数字（鉛筆の印）を押すと、記録した後でも直せます</li><li>種目名を押すと、その種目に切り替え</li><li>種目を左にスワイプすると、今日は外せます</li></ul><button class="mg" data-tipok>わかった</button></div>`;
  }
  function drawList() {
    const s = ses(); swOpen = null;
    const m = K.menuOf(s.menuId);
    const offs = s.items.map((it, i) => [it, i]).filter(([it]) => it.off);
    const offH = offs.length ? `<div class="offs"><div class="offh">今日は外した種目</div>${offs.map(([it, i]) => {
      const d = it.sets.filter(x => x.done && !x.wu).length;
      const box = m ? `<button class="nxt" role="checkbox" aria-checked="${!!it.menuOff}" data-offmenu="${i}"><i>${it.menuOff ? I.check : ''}</i>次回の${esc(m.name)}からも外す</button>` : '';
      return `<div class="off${box ? '' : ' solo'}"><span class="offn">${esc(exOf(it).name)}${d ? `<small>${d}セット記録済み・記録は残ります</small>` : ''}${box}</span><button class="mg" data-back="${i}">戻す</button></div>`;
    }).join('')}</div>` : '';
    $('#list').innerHTML = tipCard() + s.items.map((it, i) => it.off ? '' : card(it, i)).join('') + `<button class="addex" id="addex">${I.plus}種目を追加</button>` + offH;
  }

  /* 下のパネル：入力 / 休憩 / 休憩おわり / 全部おわり */
  const W = v => (String(v).length || 1) + .2 + 'ch';
  /* 数字の入力欄。pre＝'in'（下のパネル）か 'ed'（セットを直すシート） */
  function inputs(x, k, pre, db) {
    const st = (q, v, u, name) => stepper(q, v, u, name, pre);
    return k === 'w' ? st('w', f(x.w), 'kg', db ? '1本' : '重さ') + st('r', x.r, '回', '回数') : k === 'b' ? st('r', x.r, '回', '回数') : k === 't' ? st('s', x.s, '秒', '秒数') : st('km', f(x.km), 'km', '距離');
  }
  function stepper(k, v, u, name, pre) {
    return `<div class="stp"><span class="stl">${name}</span><button class="pm" data-k="${k}" data-d="-1" aria-label="${name}を減らす">−</button><label class="num"><input id="${pre}-${k}" data-k="${k}" inputmode="${k === 'w' || k === 'km' ? 'decimal' : 'numeric'}" enterkeyhint="done" autocomplete="off" value="${v}" style="width:${W(v)}" aria-label="${name}"><small>${u}</small></label><button class="pm" data-k="${k}" data-d="1" aria-label="${name}を増やす">+</button></div>`;
  }
  function nextOf() {
    const s = ses(), it = s.items[s.cur], i = it && !it.off && act(it) >= 0 ? s.cur : nextIdx(s);
    if (i < 0) return null; const n = s.items[i], j = act(n); return { it: n, j, x: n.sets[j] };
  }
  function panel() {
    const s = ses(), p = $('#panel'); p.className = 'panel g';
    if (s.restEnd) {
      if (Date.now() < s.restEnd) { restPanel(); return; }
      overPanel(false); return;
    }
    stopTick();
    const it = s.items[s.cur];
    if (!it || it.off) { p.innerHTML = '<div class="alldone"><b>種目がありません</b><span>「＋ 種目を追加」から足せます</span></div><button class="go" data-fin>おわる</button>'; K.placeToast(); return; }
    const a = act(it);
    if (a < 0) {
      if (allDone(s)) p.innerHTML = `<div class="alldone"><b>全種目おわり</b><span>おつかれさまでした。記録は1セットごとに保存済みです</span></div><button class="go" data-fin>${I.check}おわる</button>`;
      else p.innerHTML = `<div class="alldone"><b>${esc(exOf(it).name)} 完了</b><span>セットを足すときは「＋セット」</span></div><button class="go" data-next>次の種目へ</button>`;
      K.placeToast(); return;
    }
    const x = it.sets[a], k = kOf(it);
    p.innerHTML = `<div class="ph"><b>${esc(exOf(it).name)}</b><span>${lblN(it, a)}</span></div>` + inputs(x, k, 'in', exOf(it).type === 'db') + `<button class="go" id="go">${I.check}セット完了</button>`;
    K.placeToast();
  }
  function nextDesc() {
    const n = nextOf();
    return n ? `次：${esc(exOf(n.it).name)}　${lbl(n.it, n.j)}　${val(kOf(n.it), n.x)}` : 'これで全種目おわり';
  }
  /* 休憩中も次のセットの数字を直せる（次のセット＝今の種目の次の未完了セット） */
  function nextEdit() {
    const { it, x, a } = cur(); if (!x) return '';
    return `<div class="nx">次：<b>${esc(exOf(it).name)}</b>・${lbl(it, a)}</div><div class="sm">${inputs(x, kOf(it), 'in', exOf(it).type === 'db')}</div>`;
  }
  /* 休憩中でも、次のセットをそのまま記録できるボタン */
  function goBtn() { const { it, x, a } = cur(); return x ? `<button class="go" id="go">${I.check}${lbl(it, a)} 完了</button>` : ''; }
  function restPanel() {
    const p = $('#panel'), ne = nextEdit(), g = goBtn();
    const top = g ? `<div class="rrow"><button class="sec" id="plus">+30秒</button><div class="rt" id="rt"></div><button class="sec" id="skip">休憩を終える</button></div>` : '<div class="rt" id="rt"></div>';
    p.innerHTML = `<div class="rest${ne ? ' wed' : ''}"><div class="rl">休憩中</div>${top}<div class="rbar"><i id="rbar"></i></div>${ne || `<div class="rn">${nextDesc()}</div>`}${g || '<div class="rb"><button class="sec" id="plus">+30秒</button><button class="sec" id="skip">休憩を終える</button></div>'}</div>`;
    ticking = true; clearInterval(tmr); tmr = setInterval(tick, 250); tick(); K.placeToast();
  }
  function overPanel(sound) {
    const p = $('#panel'); p.className = 'panel g over';
    p.innerHTML = `<div class="rest"><div class="rl">休憩おわり<span class="ot" id="ot"></span></div>${nextEdit()}${goBtn() || '<button class="go" id="resume">次のセットへ</button>'}</div>`;
    if (sound) K.beep();
    ticking = false; clearInterval(tmr); tmr = setInterval(tick, 500); tick(); K.placeToast();
  }
  const mmss = t => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  function tick() {
    const s = ses(); if (!s || !s.restEnd || S.tab !== 'today') { stopTick(); if (s && s.restEnd) tabGo(); return; }
    const left = s.restEnd - Date.now();
    if (left > 0) {
      const rt = $('#rt'), b = $('#rbar');
      if (!rt) { panel(); return; }
      rt.textContent = mmss(Math.ceil(left / 1000));
      if (b) b.style.width = Math.min(100, left / (s.restTot || 1) * 100) + '%';
      return;
    }
    /* 数字を打っている間は描き直さない（キーボードが閉じるため）。打ち終わったら切り替える */
    const ae = document.activeElement, typing = ae && ae.tagName === 'INPUT' && ae.dataset.k && $('#panel').contains(ae);
    /* 裏から戻った時など、終わってから3秒より後に気づいた時は鳴らさない（遅れて鳴る・2回鳴るのを防ぐ） */
    if (ticking) { if (typing) { const rt = $('#rt'); if (rt) rt.textContent = '0:00'; return; } overPanel(left > -3000); return; }
    const o = $('#ot'); if (o) o.textContent = '+' + mmss(Math.floor(-left / 1000));
    else overPanel(false);
  }
  function tabGo() { if (tabT) return; tw = 0; tabT = setInterval(tabTick, 500); tabTick(); }
  function tabTick() {
    const s = ses(), el = document.querySelector('.tab[data-t="today"]'), lab = el && el.querySelector('.tl'); if (!lab) return;
    const off = () => { clearInterval(tabT); tabT = 0; tw = 0; el.classList.remove('rst', 'rov'); lab.textContent = '今日'; };
    if (!s || !s.restEnd || S.tab === 'today') { off(); return; }
    const left = s.restEnd - Date.now();
    if (left > 0) { tw = 1; el.classList.add('rst'); el.classList.remove('rov'); lab.textContent = mmss(Math.ceil(left / 1000)); return; }
    if (!tw) { off(); return; } /* 休憩が終わってから他のタブへ行った時は出さない */
    if (tw === 1) { tw = 2; K.beep(); }
    el.classList.remove('rst'); el.classList.add('rov'); lab.textContent = '休憩おわり';
  }
  function stopTick() { clearInterval(tmr); tmr = 0; ticking = false; }
  function endRest() { const s = ses(); s.restEnd = 0; K.snd.stop(); stopTick(); save(); panel(); }

  /* 数字を変える */
  function cur() { const s = ses(), it = s && s.items[s.cur]; if (!it) return {}; const a = act(it); return { s, it, x: a >= 0 ? it.sets[a] : null, a }; }
  /* 数字を変える相手：直すシートの中ならそのセット、それ以外は今のセット */
  function tgt(inEd) { if (inEd) return edOk() ? { it: ed.it, x: ed.x, pre: 'ed' } : {}; const { it, x } = cur(); return { it, x, pre: 'in' }; }
  function setIn(k, t) {
    const { x, pre } = t, el = $('#' + pre + '-' + k); if (!x) return;
    const v = k === 'w' ? f(x.w) : k === 'km' ? f(x.km) : k === 'r' ? x.r : x.s;
    if (el) { el.value = v; el.style.width = W(v); }
    drawList();
  }
  /* 本番セットで重さを変えたら、残りの本番セットにも入れる。初回は回数なども同じに */
  function fwd(it, x, k) {
    if (x.wu || !(k === 'w' || it.coach.t === 'new')) return;
    it.sets.forEach(y => { if (!y.done && !y.wu && y !== x) y[k] = x[k]; });
  }
  function bump(k, d, inEd) {
    const t = tgt(inEd), { it, x } = t; if (!x) return;
    const step = C.stepOf(exOf(it));
    if (k === 'w') x.w = Math.min(LIM.w, Math.max(0, C.r2(x.w + d * step)));
    if (k === 'r') x.r = Math.min(LIM.r, Math.max(1, x.r + d));
    if (k === 's') x.s = Math.min(LIM.s, Math.max(5, x.s + d * 5));
    if (k === 'km') x.km = Math.min(LIM.km, Math.max(.1, C.r2(x.km + d * .5)));
    if (!inEd) fwd(it, x, k);
    setIn(k, t); saveSoon();
  }

  /* セット完了 */
  function complete() {
    K.audio();
    const s = ses(), ci = s.cur, it = s.items[ci]; if (!it) return;
    const a = act(it); if (a < 0) return;
    const el = document.activeElement; if (el && el.dataset && el.dataset.k) el.blur();
    const x = it.sets[a], ex = exOf(it), k = C.kindOf(ex);
    x.done = 1; x.at = Date.now(); s.lastAt = x.at;
    /* 初回：最初の本番セットの回数を、この種目の目標回数にする */
    let setTg = false, tgNew = [];
    if (k === 'w' && !x.wu && !ex.target && S.ex.has(ex.id)) {
      ex.target = x.r; setTg = true; tgNew = it.sets.filter(y => !y.tg); tgNew.forEach(y => { y.tg = x.r; }); K.saveEx(ex);
    }
    const hist = C.histOf(it.ex, S.sessions, s.id), pr = C.prCheck(ex, hist, it.sets.slice(0, a), x);
    if (act(it) < 0) { const n = nextIdx(s); if (n >= 0) s.cur = n; }
    const all = allDone(s);
    s.restTot = (S.meta.settings.restSec || 90) * 1000;
    s.restEnd = all ? 0 : Date.now() + s.restTot;
    K.snd.rest(all ? 0 : s.restTot);
    stopTick(); save();
    const after = () => {
      draw();
      const l = document.querySelector(`#list .exw[data-w="${ci}"] .sets > li:nth-child(${a + 1}) .lab`); if (l) l.classList.add('pop');
      K.toast(`${ex.name}の${lbl(it, a)}を記録`, () => {
        if (ses() !== s) return;
        x.done = 0; delete x.at; if (setTg) { ex.target = null; K.saveEx(ex); tgNew.forEach(y => { delete y.tg; }); }
        s.restEnd = 0; K.snd.stop(); s.cur = ci; save(); draw();
      });
    };
    drawList();
    if (pr && pr.label !== '推定最大重量') K.showPR(ex, pr, after); else after();
  }

  /* 種目を今日だけ外す／戻す */
  function removeToday(i) {
    const s = ses(), it = s.items[i]; if (!it || it.off) return;
    it.off = true; if (s.cur === i) { const n = nextIdx(s); s.cur = n >= 0 ? n : s.cur; }
    save(); draw();
    K.toast(`${exOf(it).name}を今日は外しました`, () => restore(i));
  }
  function restore(i) {
    const s = ses(), it = s && s.items[i]; if (!it || !it.off) return;
    it.off = false;
    if (it.menuOff) toggleMenuOff(i);
    const c = s.items[s.cur]; if (!c || c.off || act(c) < 0) s.cur = i;
    save(); draw();
    const w = document.querySelector(`#list .exw[data-w="${i}"]`);
    if (w) { w.classList.add('hi'); w.scrollIntoView({ block: 'nearest', behavior: SM() }); }
  }
  /* 「次回の〇〇からも外す」：メニューから抜く／元の位置へ戻す */
  function toggleMenuOff(i) {
    const s = ses(), it = s.items[i], m = K.menuOf(s.menuId); if (!m) return;
    if (!it.menuOff) {
      const at = m.ex.indexOf(it.ex); if (at >= 0) { m.ex.splice(at, 1); it.menuAt = at; }
      it.menuOff = true;
    } else {
      if (!m.ex.includes(it.ex)) m.ex.splice(Math.min(it.menuAt == null ? m.ex.length : it.menuAt, m.ex.length), 0, it.ex);
      it.menuOff = false;
    }
    K.saveMenu(m); save();
  }
  function slideOut(i, w) {
    if (!w) { removeToday(i); return; }
    if (w.dataset.bye) return; w.dataset.bye = 1;
    w.style.height = w.offsetHeight + 'px'; void w.offsetHeight; w.classList.add('bye');
    setTimeout(() => removeToday(i), 200);
  }

  /* 種目を足す（追加シートから） */
  function addEx(exId, keep) {
    const s = ses(); if (!s) return;
    const m = K.menuOf(s.menuId), pc = s.cur;
    let i = s.items.findIndex(x => x.ex === exId), made = false;
    if (i >= 0) { if (s.items[i].off) { s.items[i].off = false; } }
    else { s.items.push(mkItem(exId, s)); i = s.items.length - 1; made = true; }
    s.cur = i;
    let toMenu = false;
    if (keep && m && !m.ex.includes(exId)) { m.ex.push(exId); K.saveMenu(m); toMenu = true; }
    save(); draw();
    const w = document.querySelector(`#list .exw[data-w="${i}"]`); if (w) w.scrollIntoView({ block: 'nearest', behavior: SM() });
    const ex = S.ex.get(exId);
    K.toast(`${ex.name}を追加${toMenu ? `（次回も${m.name}に）` : ''}`, () => {
      if (ses() !== s) return;
      const k = s.items.findIndex(x => x.ex === exId);
      if (k >= 0) { if (made && !s.items[k].sets.some(x => x.done)) s.items.splice(k, 1); else s.items[k].off = true; }
      if (toMenu) { const j = m.ex.lastIndexOf(exId); if (j >= 0) m.ex.splice(j, 1); K.saveMenu(m); }
      s.cur = pc < s.items.length ? pc : 0; save(); draw();
    });
  }
  function openAdd() {
    const s = ses(), m = K.menuOf(s.menuId);
    K.sheet.open({
      mode: 'add', part: s.part || 'all', have: new Set(s.items.filter(x => !x.off).map(x => x.ex)),
      keepLabel: m ? `次回からも${m.name}に入れる` : null,
      onPick: (id, keep) => addEx(id, keep)
    });
  }

  /* セットを足す・減らす・ウォームアップ */
  function setOp(op) {
    const s = ses(), it = s.items[s.cur]; if (!it) return;
    const k = kOf(it), ex = exOf(it);
    if (op === 'add') {
      const src = [...it.sets].reverse().find(x => !x.wu) || it.sets[it.sets.length - 1] || C.blank(ex, ex.target);
      const y = { w: src.w, r: src.r, s: src.s, km: src.km, tg: src.tg, done: 0 };
      Object.keys(y).forEach(key => y[key] === undefined && delete y[key]);
      it.sets.push(y);
    } else if (op === 'del') {
      let j = -1; for (let q = it.sets.length - 1; q >= 0; q--) if (!it.sets[q].done) { j = q; break; }
      if (j < 0) return;
      const y = it.sets.splice(j, 1)[0];
      save(); draw();
      K.toast('セットを1つ減らしました', () => { if (ses() !== s) return; it.sets.splice(j, 0, y); save(); draw(); });
      return;
    } else if (op === 'wu' && k === 'w') {
      const a = act(it), at = a < 0 ? it.sets.length : a, ref = it.sets[at] || it.sets[it.sets.length - 1] || { w: 20, r: 10 };
      const step = C.stepOf(ex), w = Math.max(0, Math.round(ref.w * 0.5 / step) * step);
      it.sets.splice(at, 0, { w: C.r2(w), r: ref.r || 10, wu: 1, done: 0 });
    }
    if (s.restEnd && Date.now() >= s.restEnd) s.restEnd = 0;
    save(); draw();
  }
  /* 目標回数を変える（まだのセットの回数もそろえる） */
  function setTarget(d) {
    const s = ses(), it = s.items[s.cur], ex = exOf(it);
    const old = ex.target || (it.sets.find(x => x.tg) || {}).tg || 10, nv = Math.max(1, Math.min(50, old + d));
    if (nv === old) return;
    if (!tgU || tgU.it !== it || Date.now() - tgU.at > 5000) tgU = { it, t: ex.target || null, snap: new Map(it.sets.map(x => [x, [x.r, x.tg]])) };
    tgU.at = Date.now(); const u = tgU;
    ex.target = nv; K.saveEx(ex);
    it.sets.forEach(x => { if (!x.done && !x.wu) { if (x.r === old) x.r = nv; x.tg = nv; } });
    save(); draw();
    K.toast(`${ex.name}の目標を${nv}回にしました`, () => {
      if (ses() !== s) return; tgU = null; ex.target = u.t; K.saveEx(ex);
      u.snap.forEach(([r, tg], x) => { if (x.done) return; x.r = r; if (tg == null) delete x.tg; else x.tg = tg; });
      save(); draw();
    });
  }

  /* ---------- セットを直す（セットの数字を押すと開く） ---------- */
  const edOk = () => !!(ed && ses() && ses().items.includes(ed.it) && ed.it.sets.includes(ed.x));
  function openEd(j) {
    const s = ses(), it = s.items[s.cur], x = it && it.sets[j]; if (!x) return;
    K.hideToast(); /* 「元に戻す」がシートに重なって押し間違えないように */
    closeEd(); ed = { it, x };
    const w = document.createElement('div'); w.className = 'shade'; w.id = 'edw';
    w.innerHTML = `<div class="sheet edsh g" role="dialog" aria-modal="true" aria-label="セットを直す"><div class="ph"><b>${esc(exOf(it).name)}</b><span>${lbl(it, j)}${x.done ? '・記録済み' : ''}</span></div>${inputs(x, kOf(it), 'ed', exOf(it).type === 'db')}<div class="rb${x.done ? '' : ' one'}">${x.done ? '<button class="sec" data-edun>未完了に戻す</button>' : ''}<button class="sec" data-eddel${it.sets.length < 2 ? ' disabled' : ''}>このセットを消す</button></div><button class="go" data-edx>${I.check}OK</button></div>`;
    $('#s-today').appendChild(w);
  }
  function closeEd() { ed = null; const w = $('#edw'); if (w) w.remove(); }
  /* 閉じたら下のパネルの数字も新しくする */
  function doneEd() { closeEd(); if (ses()) panel(); }
  function delEd() {
    if (!edOk() || ed.it.sets.length < 2) { doneEd(); return; }
    const s = ses(), { it, x } = ed, j = it.sets.indexOf(x), name = lbl(it, j);
    it.sets.splice(j, 1); save(); draw();
    K.toast(`${exOf(it).name}の${name}を消しました`, () => { if (ses() !== s || it.sets.includes(x)) return; it.sets.splice(Math.min(j, it.sets.length), 0, x); save(); draw(); });
  }

  /* 記録したセットを未完了に戻す（休憩タイマーはそのまま） */
  function undoEd() {
    if (!edOk() || !ed.x.done) { doneEd(); return; }
    const s = ses(), { it, x } = ed, at = x.at, name = lbl(it, it.sets.indexOf(x));
    x.done = 0; delete x.at; s.cur = s.items.indexOf(it); save(); draw();
    K.toast(`${exOf(it).name}の${name}を未完了に戻しました`, () => { if (ses() !== s || !it.sets.includes(x)) return; x.done = 1; x.at = at; save(); draw(); });
  }

  /* 上の「おわる」：残りのセットがある時は、1回目で「残りnセット。おわる？」と聞き、3秒以内にもう1回押すと終わる */
  function endTap(b) {
    const s = ses(), left = live(s).reduce((n, it) => n + it.sets.filter(x => !x.done).length, 0);
    if (!left) { if (!quick()) finish(); return; }
    const t = Date.now() - endArm;
    if (t < 500) return; /* すばやい2度押しは聞き直しのまま */
    if (t < 3000) { endArm = 0; clearTimeout(endT); finish(); return; }
    endArm = Date.now(); b.classList.add('arm'); b.textContent = `残り${left}セット。おわる？`;
    clearTimeout(endT); endT = setTimeout(() => { endArm = 0; const e = $('#endb'); if (e) { e.classList.remove('arm'); e.textContent = 'おわる'; } }, 3000);
  }

  /* ---------- 操作 ---------- */
  function bind() {
    const root = $('#s-today');
    root.addEventListener('click', ev => {
      if (ev.target.id === 'edw') { doneEd(); return; }
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.tpl != null) { if (!quick()) makeTemplates(); return; }
      if (b.dataset.cal != null) { K.go('cal'); return; }
      if (b.dataset.lv != null) { K.lv.toggle(); return; }
      if (b.dataset.bw != null) { K.bw.open(); return; }
      if (b.dataset.ai != null) { K.ai.open(b.dataset.ai || null); return; }
      if (b.dataset.rd) { K.rd.open(b.dataset.rd); return; }
      if (b.dataset.sumx != null) { if (!quick()) { sumId = null; render(); } return; }
      if (b.dataset.resum != null) { if (!quick()) resume(); return; }
      if (b.dataset.cont) { if (!quick()) resume(b.dataset.cont); return; }
      if (b.dataset.medit) { K.go('set'); K.settings.menu(b.dataset.medit); return; }
      if (b.dataset.mine != null) { K.go('set'); K.settings.newMenu(); return; }
      if (b.dataset.start) { const m = K.menuOf(b.dataset.start); if (m && !quick()) start(m); return; }
      if (!ses()) return;
      const s = ses();
      if (b.dataset.rm != null) { swOpen = null; slideOut(+b.dataset.rm, b.closest('.exw')); return; }
      if (b.dataset.edx != null) { doneEd(); return; }
      if (b.dataset.eddel != null) { delEd(); return; }
      if (b.dataset.edun != null) { undoEd(); return; }
      if (Date.now() - swJust < 400 && b.closest('.exw')) return;
      if (b.dataset.ed != null) { openEd(+b.dataset.ed); return; }
      if (b.id === 'go' || b.dataset.fin != null || b.dataset.next != null) { if (quick()) return; }
      if (b.dataset.fin != null) { finish(); return; }
      if (b.id === 'endb') { endTap(b); return; }
      if (b.id === 'addex') { openAdd(); return; }
      if (b.dataset.tipok != null) { S.meta.settings.tip1 = 1; K.saveMeta('settings'); const t = b.closest('.tip'); if (t) t.remove(); return; }
      if (b.dataset.back != null) { restore(+b.dataset.back); return; }
      if (b.dataset.offmenu != null) { toggleMenuOff(+b.dataset.offmenu); drawList(); return; }
      if (b.classList.contains('pm')) { if (ev.detail === 0) bump(b.dataset.k, +b.dataset.d, !!b.closest('#edw')); return; }
      if (b.id === 'go') { complete(); return; }
      if (b.id === 'plus') { s.restEnd += 30000; s.restTot += 30000; K.snd.rest(s.restEnd - Date.now()); save(); tick(); return; }
      if (b.id === 'skip' || b.id === 'resume') { endRest(); return; }
      if (b.dataset.next != null) { const n = nextIdx(s); if (n >= 0) { s.cur = n; save(); draw(); } return; }
      if (b.dataset.tg) { setTarget(+b.dataset.tg); return; }
      if (b.dataset.act) { setOp(b.dataset.act); return; }
      if (b.classList.contains('exh')) { const i = +b.dataset.i; if (s.cur !== i) { s.cur = i; save(); draw(); } return; }
    });
    /* ±：押すと1回、長押しで連続 */
    const stopRep = () => { clearTimeout(repT); clearInterval(rep); repT = rep = 0; };
    root.addEventListener('pointerdown', ev => {
      const b = ev.target.closest('.pm'); if (!b) return; ev.preventDefault(); stopRep();
      const k = b.dataset.k, d = +b.dataset.d, e = !!b.closest('#edw'); bump(k, d, e);
      repT = setTimeout(() => { rep = setInterval(() => bump(k, d, e), 90); }, 450);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => document.addEventListener(t, stopRep));
    /* 数字をタップして直接入力（全角もOK） */
    root.addEventListener('input', ev => {
      const t = ev.target; if (!t.dataset || !t.dataset.k) return;
      t.style.width = W(t.value);
      const inEd = !!t.closest('#edw'), { it, x } = tgt(inEd); if (!x) return;
      const v = parseFloat(K.half(t.value)); if (!isFinite(v)) return;
      const k = t.dataset.k;
      const cl = (lo, n) => Math.min(LIM[k], Math.max(lo, n));
      if (k === 'w') x.w = cl(0, C.r2(v)); else if (k === 'km') x.km = cl(.01, C.r2(v)); else if (k === 'r') x.r = cl(1, Math.round(v)); else x.s = cl(1, Math.round(v));
      if (!inEd) fwd(it, x, k);
      drawList(); saveSoon();
    });
    /* 数字を押したら中身を全部選ぶ（消さずにそのまま打ち直せる） */
    root.addEventListener('focusin', ev => { const t = ev.target; if (t.dataset && t.dataset.k && t.select) setTimeout(() => { try { t.select(); t.setSelectionRange(0, t.value.length); } catch (_) {} }, 0); });
    root.addEventListener('change', ev => { const t = ev.target; if (t.dataset && t.dataset.k) setIn(t.dataset.k, tgt(!!t.closest('#edw'))); });
    root.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.dataset && ev.target.dataset.k) ev.target.blur(); });

    /* スワイプ：横にはっきり動いた時だけ反応（縦のスクロールと取り合わない） */
    const closeSwipe = () => { if (swOpen) { const x = swOpen.querySelector('.ex'); if (x) x.style.transform = ''; swOpen = null; } };
    root.addEventListener('pointerdown', ev => {
      if (ev.target.closest('.pm') || ev.target.closest('#edw')) return;
      const w = ev.target.closest('.exw');
      if (swOpen && !ev.target.closest('.swx')) { const same = swOpen === w; closeSwipe(); if (same) { swJust = Date.now(); return; } }
      if (!w || ev.target.closest('.swx')) return;
      swS = { w, x: ev.clientX, y: ev.clientY, dx: 0, on: false };
    });
    document.addEventListener('pointermove', ev => {
      if (!swS) return; const dx = ev.clientX - swS.x, dy = ev.clientY - swS.y;
      if (!swS.on) {
        if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5) { swS.on = true; swS.w.classList.add('drag'); }
        else { if (Math.abs(dy) > 10) swS = null; return; }
      }
      const wd = swS.w.offsetWidth;
      swS.dx = Math.min(0, Math.max(-wd, dx)); swS.w.querySelector('.ex').style.transform = `translateX(${swS.dx}px)`;
      /* 半分より先まで払うと、離しただけで外れる */
      swS.w.classList.toggle('arm', swS.dx < -wd * .5);
    });
    const swEnd = () => {
      if (!swS) return; const sw = swS; swS = null; if (!sw.on) return;
      sw.w.classList.remove('drag'); swJust = Date.now();
      const x = sw.w.querySelector('.ex');
      if (sw.w.classList.contains('arm')) { x.style.transform = `translateX(-${sw.w.offsetWidth}px)`; slideOut(+sw.w.dataset.w, sw.w); return; }
      if (sw.dx < -60) { x.style.transform = 'translateX(-104px)'; swOpen = sw.w; } else x.style.transform = '';
    };
    document.addEventListener('pointerup', swEnd); document.addEventListener('pointercancel', swEnd);
  }

  function render() {
    ed = null; tabTick();
    if (ses()) { sumId = null; renderSession(); return; }
    /* まとめは終えた日のうちだけ出す（翌日開いたらメニュー選びに戻る。0時をまたいだ回も出す） */
    const sm = sumId && S.sessions.find(x => x.id === sumId && C.ymd(new Date(x.endedAt || 0)) === C.ymd());
    if (sm) renderSum(sm); else { sumId = null; renderStart(); }
  }

  bind();
  const flush = () => { if (saveT && ses()) save(); };
  K.today = { render, start, finish, mkItem, flush };
})();
