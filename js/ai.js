/* AIトレーナーに相談：記録を相談文にまとめてコピーし、Claude アプリに貼ってもらう（アプリからは何も送らない） */
window.K = window.K || {};
(() => {
  const C = K.coach, S = K.S, $ = K.$, esc = K.esc;
  const URL_CLAUDE = 'https://claude.ai/new';
  const DAYS = 14; /* 何日分の記録を入れるか */
  const WD = '日月火水木金土';
  const md = d => { const [y, m, dd] = d.split('-').map(Number); return `${m}/${dd}（${WD[new Date(y, m - 1, dd).getDay()]}）`; };
  const k1 = n => String(Math.round(n * 10) / 10);
  const sgn = n => (n > 0 ? '+' : n < 0 ? '−' : '±') + k1(Math.abs(n));
  let st = null; /* 開いている間 { kind, sesId, items } */
  const HEAD = 'アプリに入れる種目';

  const ASK = {
    today: () => '今日のトレーニングを相談したいです。どのメニューを、どの種目で、何kg×何回×何セットやるとよいか提案してください。',
    look: () => `最近${DAYS}日の記録を見て、伸びている所と直した方がいい所を教えてください。次の1週間の進め方も提案してください。`,
    ses: s => `${md(s.date)}の「${s.name}」の回について、良かった所と、次回どうするとよいかを教えてください。`
  };
  const sesOf = id => S.sessions.find(s => s.id === id) || null;
  const exOf = id => S.ex.get(id) || null;

  /* 相談文を作る。kind＝today/look/ses、q＝自由に書いた質問、sesId＝「この回」の回 */
  function build(kind, q, sesId) {
    const today = C.ymd(), L = [], one = sesId ? sesOf(sesId) : null;
    L.push('あなたは私専属の筋トレトレーナーです。下の記録を読んで、日本語で短く具体的に答えてください。重さ・回数・セット数は数字で示してください。記録から分からないことは、仮定を1行書いてから答え、最後に確認したいことを1〜2個聞いてください。');
    const k = kind === 'ses' && !one ? 'look' : kind; /* 元の回が見つからない時は振り返りにする */
    L.push('', '【相談したいこと】', (k === 'ses' ? ASK.ses(one) : (ASK[k] || ASK.today)()) + (q ? '\n' + q : ''));

    const ds = K.days(), wk = K.week();
    L.push('', `【今の状況】${K.dateJP(today)}時点`);
    L.push(`・今日のトレーニング：${ds.done ? '記録済み' : 'まだ記録していない'}`);
    L.push(`・週の目標：週${wk.goal}回（今週は${wk.cnt}回）`);
    const bw = K.bw.list();
    if (bw.length) {
      const last = bw[bw.length - 1], first = bw.find(x => C.dayDiff(x.d, today) <= 30);
      L.push(`・体重：${k1(last.kg)}kg（${md(last.d)}）` + (first && first !== last ? `。${md(first.d)}の${k1(first.kg)}kgから${sgn(last.kg - first.kg)}kg` : ''));
    }
    const ms = S.menus.map(m => { const n = m.ex.map(exOf).filter(e => e && !e.deleted).map(e => e.name); return `${m.name}（${n.join('・') || '種目なし'}）`; });
    if (ms.length) L.push('・保存しているメニュー：' + ms.join('、'));

    /* 最近の記録（古い順）。「この回」は日付が古くても入れる */
    const rec = S.sessions.filter(s => K.hasDone(s) && s.date <= today && (C.dayDiff(s.date, today) < DAYS || s.id === sesId))
      .sort((a, b) => a.date.localeCompare(b.date) || (a.startedAt || 0) - (b.startedAt || 0));
    L.push('', '【記録の読み方】', '・「60kg × 8・8・8」は、60kgで8回を3セット', '・マシン・ケーブルの重さは機械の目盛り', '・ダンベルの重さが1本分か2本の合計かは決めていません（答えに関わる時は仮定を書いてください）');
    L.push('', `【最近${DAYS}日の記録】（ウォームアップは除く）`);
    const seen = [];
    rec.forEach(s => {
      const rows = s.items.map(it => {
        const ex = exOf(it.ex), w = C.work(it.sets); if (!ex || !w.length) return '';
        if (seen.indexOf(ex.id) < 0) seen.push(ex.id);
        const k = C.kindOf(ex);
        return `・${ex.name}${k === 'w' ? `（${K.TY[ex.type].n}）` : ''}：${C.setsText(k, w)}`;
      }).filter(x => x);
      if (rows.length) L.push(`${md(s.date)} ${s.name}${s.id === sesId ? '（この回）' : ''}`, ...rows);
    });
    if (!seen.length) L.push('（まだ記録がありません）');

    /* 種目ごとの最高（全期間） */
    const best = seen.map(id => {
      const ex = exOf(id), k = C.kindOf(ex), sets = [];
      C.histOf(id, S.sessions).forEach(h => h.sets.forEach(x => sets.push(x)));
      if (!sets.length) return '';
      const top = sets.reduce((a, x) => C.metric(k, x) > C.metric(k, a) || (k === 'w' && x.w === a.w && x.r > a.r) ? x : a);
      return `・${ex.name}：${k === 'w' ? `${C.f(top.w)}kg×${top.r}回` : C.f(C.metric(k, top)) + C.U[k]}`;
    }).filter(x => x);
    if (best.length) L.push('', '【種目ごとの最高記録】（全期間。重さの種目は一番重いセット）', ...best);
    if (S.menus.length) L.push('', '【答え方のお願い】', '次回からメニューに入れるとよい種目があれば、答えの一番最後に下の形で書いてください（無ければ書かない）。この形の部分を筋トレアプリに貼り戻して、メニューに入れます。',
      `【${HEAD}】`, '・メニュー名｜種目名｜記録のしかた', '（メニュー名は保存しているメニューから選ぶ。記録のしかたは バーベル・ダンベル・マシン・自重・時間・距離 のどれか。今そのメニューに入っている種目は書かない）');
    return L.join('\n');
  }

  /* ---------- シート ---------- */
  function open(sesId) {
    close(); K.hideToast();
    const today = C.ymd(), doneToday = S.sessions.some(s => s.date === today && K.hasDone(s));
    st = { sesId: sesId || null, kind: sesId ? 'ses' : doneToday ? 'look' : 'today' };
    const chip = (k, t) => `<button class="chip" data-aik="${k}" aria-pressed="${st.kind === k}">${t}</button>`;
    const w = document.createElement('div'); w.className = 'shade'; w.id = 'aiw';
    w.innerHTML = `<div class="sheet edsh g" role="dialog" aria-modal="true" aria-label="AIトレーナーに相談">
      <div class="ph"><b>AIトレーナーに相談</b></div>
      <p class="note">記録をまとめた相談文をコピーします。Claudeアプリ（またはサイト）に貼って送ると、AIが答えてくれます。このアプリからはどこにも送りません。貼って送った内容（体重・記録）はClaudeに届くので、送る前に中身を確かめてください。</p>
      <span class="qh">相談したいこと</span>
      <div class="chips wrap">${sesId ? chip('ses', 'この回の感想') : ''}${chip('today', '今日のメニュー')}${chip('look', '最近の振り返り')}</div>
      <textarea class="fld ait" id="ai-q" rows="3" maxlength="500" placeholder="ほかに聞きたいこと（なくてもOK）&#10;例：肩が痛い日はどうする？" aria-label="ほかに聞きたいこと"></textarea>
      <p class="note aim" id="ai-msg" aria-live="polite"></p>
      <textarea class="fld ait aiout" id="ai-out" readonly hidden aria-label="相談文"></textarea>
      <div class="rb" id="ai-btn"><button class="sec" data-aix>やめる</button><button class="go" data-aicp>${K.I.check}コピーする</button></div>
      ${S.menus.length ? '<button class="sec quiet aiin" data-aiin>AIの答えから種目を入れる</button>' : ''}</div>`;
    /* 書きかけの時は暗い所を押しても閉じない */
    w.addEventListener('click', ev => { const q = $('#ai-q'), t = $('#ai-in'); if (ev.target === w && !(q && q.value.trim()) && !(t && t.value.trim())) close(); });
    document.body.appendChild(w);
  }
  function close() { st = null; const w = $('#aiw'); if (!w) return; const a = document.activeElement; if (a && w.contains(a)) a.blur(); w.remove(); }

  function copy() {
    const q = $('#ai-q').value.trim().slice(0, 500), text = build(st.kind, q, st.sesId);
    const done = () => {
      $('#ai-msg').textContent = 'コピーしました。Claudeを開いて、入力欄を長押し →「ペースト」で貼り、中身を確かめて送ってください';
      $('#ai-out').hidden = true;
      $('#ai-btn').innerHTML = `<button class="sec" data-aicp>もう一度コピー</button><a class="go" href="${URL_CLAUDE}" target="_blank" rel="noopener">Claudeを開く${K.I.go}</a>`;
    };
    /* コピーできない時は、文を見せて手でコピーしてもらう */
    const manual = () => {
      const o = $('#ai-out'); o.value = text; o.hidden = false; o.focus(); o.select(); o.setSelectionRange(0, o.value.length);
      $('#ai-msg').textContent = '自動でコピーできませんでした。下の文を長押し →「すべてを選択」→「コピー」してください';
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, manual);
    else manual();
  }

  /* ---------- AIの答えから種目を入れる ---------- */
  /* ひらがな→カタカナ、空白・中黒・かっこを無視して比べる */
  const nm = s => String(s || '').replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 96)).replace(/[\s・　()（）]/g, '').toLowerCase();
  const TYW = [['bb', /バーベル/], ['db', /ダンベル/], ['mc', /マシン|ケーブル/], ['bw', /自重/], ['tm', /時間|秒/], ['ds', /距離|km|ｋｍ/i]];
  const tyOf = s => { const h = TYW.find(t => t[1].test(s || '')); return h ? h[0] : null; };

  /* 答えの文から種目を読み取る（画面に触らない＝テストできる）。menus＝メニュー、exs＝今ある種目、rd＝コラムの種目 [id,名前,部位,記録のしかた…] */
  function parse(text, menus, exs, rd) {
    /* 行の頭が「【アプリに入れる種目】」の見出しの、最後の1つから読む。見出しが無ければ何も読まない（表や重さを種目と取り違えないように） */
    const lines = String(text || '').split(/\r?\n/), clean = l => l.replace(/[*`#>]/g, '').trim();
    let at = -1; lines.forEach((l, i) => { if (clean(l).indexOf('【' + HEAD + '】') === 0) at = i; });
    const out = [], seen = {};
    if (at < 0) return out;
    for (const raw of lines.slice(at + 1)) {
      const l = clean(raw);
      if (/^【/.test(l)) break;                                      /* 次の見出しで終わり */
      const p = l.replace(/^([・\-•●]|\d+[.)．、])\s*/, '').split(/[｜|]/).map(x => x.trim()).filter(x => x);
      if (p.length < 2 || p.some(x => /^[-:：ー－]+$/.test(x))) continue;  /* 表の区切り線 */
      const three = p.length >= 3, mn = three ? p[0] : '', name = three ? p[1] : p[0], tw = three ? p[2] : p[1];
      if (/^種目(名)?$/.test(name) || /^メニュー(名)?$/.test(mn)) continue; /* 表の見出し・お願いの見本 */
      let e = exs.find(x => !x.deleted && (nm(x.name) === nm(name) || (x.yomi && nm(x.yomi) === nm(name)))) || exs.find(x => nm(x.name) === nm(name)) || null;
      let c = e ? null : rd.find(y => nm(y[1]) === nm(name)) || null;
      if (c) { const o = exs.find(x => x.id === c[0]); if (o) { e = o; c = null; } } /* コラムから足して名前を変えた種目は、今の種目のまま使う */
      if (!e && !c && !tyOf(tw)) continue;                           /* 知らない名前で、記録のしかたも読めない行は種目と見なさない */
      const part = e ? e.part : c ? c[2] : '';
      const m = menus.find(x => nm(x.name) === nm(mn)) || (mn ? menus.find(x => nm(x.name).indexOf(nm(mn)) >= 0 || nm(mn).indexOf(nm(x.name)) >= 0) : null)
        || (part ? menus.find(x => x.part === part) : null) || menus[0] || null;
      const it = { name: e ? e.name : c ? c[1] : name, ty: e ? e.type : c ? c[3] : tyOf(tw) || tyOf(name) || 'mc', exId: e ? e.id : null, cand: c, src: e ? (e.deleted ? 'back' : 'have') : c ? 'rd' : 'new', menuId: m ? m.id : null, on: true };
      const key = nm(it.name) + '|' + it.menuId; if (seen[key]) continue; seen[key] = 1;
      out.push(it);
    }
    return out;
  }

  const inMenu = x => { const m = K.menuOf(x.menuId); return !!(m && x.exId && m.ex.indexOf(x.exId) >= 0); };
  function inView() {
    const sh = $('#aiw .sheet'); if (!sh) return; st.items = null;
    const canPaste = !!(navigator.clipboard && navigator.clipboard.readText);
    sh.innerHTML = `<div class="ph"><b>AIの答えから種目を入れる</b></div>
      <p class="note">Claudeの答えをコピーして、下に貼ってください。答えの最後の「【${HEAD}】」を読み取って、メニューに入れます。次にそのメニューを始めると入っています。</p>
      ${canPaste ? '<div class="chips"><button class="chip" data-aipaste>コピーした文を貼る</button></div>' : ''}
      <textarea class="fld ait" id="ai-in" rows="5" placeholder="ここを長押し →「ペースト」" aria-label="AIの答え"></textarea>
      <p class="note aim" id="ai-msg" aria-live="polite"></p>
      <div id="ai-list"></div>
      <div class="rb" id="ai-btn"><button class="sec" data-aix>やめる</button><button class="go" data-aird>読み取る</button></div>`;
  }
  function readIn() {
    const S = K.S, rd = []; K.RD.forEach(a => (a.ex || []).forEach(y => rd.push(y)));
    const items = parse($('#ai-in').value, S.menus, [...S.ex.values()], rd);
    if (!items.length) { $('#ai-msg').textContent = `種目が見つかりませんでした。答えの最後に「【${HEAD}】」があるか確かめてください。無い時は、Claudeに「アプリに入れる種目の形で書いて」と頼んでください`; $('#ai-list').innerHTML = ''; return; }
    items.forEach(x => { if (inMenu(x)) x.on = false; });
    st.items = items; $('#ai-msg').textContent = ''; drawItems();
  }
  function drawItems() {
    const S = K.S, it = st.items;
    $('#ai-list').innerHTML = '<span class="qh">入れる種目（✓を押すと外せます）</span>' + it.map((x, i) => {
      const has = inMenu(x), tag = has ? 'このメニューにもう入っています' : K.TY[x.ty].n + (x.src === 'new' ? '・新しく作ります' : x.src === 'back' ? '・消した種目を戻します' : '');
      return `<div class="aii"><button class="aick" data-aii="${i}" aria-pressed="${x.on && !has}"${has ? ' disabled' : ''} aria-label="${esc(x.name)}を入れる">${K.I.check}</button><div><b>${esc(x.name)}</b><span>${tag}</span></div><select class="sel" data-aim="${i}" aria-label="${esc(x.name)}を入れるメニュー">${S.menus.map(m => `<option value="${esc(m.id)}"${m.id === x.menuId ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}</select></div>`;
    }).join('');
    const n = it.filter(x => x.on && !inMenu(x)).length;
    $('#ai-btn').innerHTML = `<button class="sec" data-aix>やめる</button><button class="go" data-aiok${n ? '' : ' disabled'}>${K.I.check}${n}種目を入れる</button>`;
  }
  function apply() {
    const S = K.S, made = [], pushed = [];
    st.items.forEach(x => {
      const m = K.menuOf(x.menuId); if (!x.on || inMenu(x) || !m) return;
      let e = x.exId ? S.ex.get(x.exId) : null;
      if (!e) e = [...S.ex.values()].find(y => nm(y.name) === nm(x.name)) || null; /* 同じ回で先に作った種目 */
      if (!e && x.cand) e = S.ex.get(x.cand[0]) || null;               /* 同じidの種目が既にあれば上書きしない */
      if (!e && x.cand) { e = K.exFromCat(x.cand); e.deleted = true; S.ex.set(e.id, e); }
      if (!e) { const t = K.TY[x.ty]; e = { id: K.rid('c'), name: x.name, part: K.P[m.part] ? m.part : 'chest', type: x.ty, yomi: '', step: t.step || null, target: null, deleted: true, custom: true }; S.ex.set(e.id, e); }
      if (e.deleted) { e.deleted = false; K.saveEx(e); made.push(e); }
      if (m.ex.indexOf(e.id) < 0) { m.ex.push(e.id); K.saveMenu(m); pushed.push([m, e.id]); }
    });
    close(); K.render();
    if (!pushed.length) return;
    const ms = []; pushed.forEach(([m]) => { if (ms.indexOf(m.name) < 0) ms.push(m.name); });
    K.toast(`${ms.join('・')}に${pushed.length}種目を入れました`, () => {
      pushed.forEach(([m, id]) => { const i = m.ex.indexOf(id); if (i >= 0) { m.ex.splice(i, 1); K.saveMenu(m); } });
      made.forEach(e => { e.deleted = true; K.saveEx(e); });
      K.render();
    });
  }
  function pasteIn() {
    navigator.clipboard.readText().then(t => { const a = $('#ai-in'); if (!a) return; a.value = t; readIn(); }, () => { const a = $('#ai-in'); if (a) a.focus(); });
  }

  document.addEventListener('change', ev => {
    const t = ev.target, w = $('#aiw'); if (!w || !st || !st.items || !t.dataset || t.dataset.aim == null || !w.contains(t)) return;
    const x = st.items[+t.dataset.aim]; if (!x) return; x.menuId = t.value; if (!inMenu(x)) x.on = true; drawItems();
  });
  document.addEventListener('click', ev => {
    const w = $('#aiw'); if (!w || !st) return;
    const b = ev.target.closest('button'); if (!b || !w.contains(b)) return;
    if (b.dataset.aik) { st.kind = b.dataset.aik; w.querySelectorAll('[data-aik]').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
    if (b.dataset.aicp != null) { copy(); return; }
    if (b.dataset.aiin != null) { inView(); return; }
    if (b.dataset.aipaste != null) { pasteIn(); return; }
    if (b.dataset.aird != null) { readIn(); return; }
    if (b.dataset.aii != null) { const x = st.items && st.items[+b.dataset.aii]; if (x) { x.on = !x.on; drawItems(); } return; }
    if (b.dataset.aiok != null) { apply(); return; }
    if (b.dataset.aix != null) { close(); return; }
  });

  K.ai = { open, close, build, parse };
})();
