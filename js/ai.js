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
  let st = null; /* 開いている間 { kind, sesId, text } */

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
      <div class="rb" id="ai-btn"><button class="sec" data-aix>やめる</button><button class="go" data-aicp>${K.I.check}コピーする</button></div></div>`;
    w.addEventListener('click', ev => { if (ev.target === w && !$('#ai-q').value.trim()) close(); }); /* 書きかけの時は暗い所を押しても閉じない */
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

  document.addEventListener('click', ev => {
    const w = $('#aiw'); if (!w || !st) return;
    const b = ev.target.closest('button'); if (!b || !w.contains(b)) return;
    if (b.dataset.aik) { st.kind = b.dataset.aik; w.querySelectorAll('[data-aik]').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
    if (b.dataset.aicp != null) { copy(); return; }
    if (b.dataset.aix != null) { close(); return; }
  });

  K.ai = { open, close, build };
})();
