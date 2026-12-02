/* 読みもの：筋トレのコラムと話題の種目（調べた内容を自分の言葉で短く。出典つき）。話題の種目はワンタップで種目一覧に足せる */
window.K = window.K || {};
(() => {
  const C = K.coach, $ = K.$, esc = K.esc;

  /* 記事。d＝調べた年月（'2026-12'）。ex＝足せる種目 [id, 名前, 部位, 記録のしかた, よみ, ひと言]（id は tr_ で始める。K.CAT と重ねない。
     一度出した id は変えない・使い回さない＝変えると記録とのつながりが切れる） */
  K.RD = [
    {
      id: 'hyrox', d: '2026-12', t: 'いま話題のHYROX（ハイロックス）の種目', s: '走る＋8つの種目で競う大会。ジムで練習できる種目を足せます',
      p: [
        'HYROXは、1kmのランニングと種目を交互に8回くり返す大会です。',
        '参加した人は、2023〜24年の約17万5千人から、2024〜25年には65万人以上に増えたそうです。',
        '大会では、ローイング1,000m・ファーマーズキャリー200m・サンドバッグランジ100m・ウォールボール100回などを行います。重さは部門で変わります。',
        '下の種目はふだんのジムでも練習できます。「＋種目に足す」を押すと種目一覧に入ります。トレーニング中の「＋種目を追加」や、設定でメニューを開いて「種目を入れる」から選べます。'
      ],
      ex: [
        ['tr_farmers', 'ファーマーズキャリー', 'core', 'db', '', '重いダンベルを両手に下げて歩く。重さは片手分、回数の欄には往復の数（1往復の距離は毎回同じに）'],
        ['tr_lunge', 'ウォーキングランジ', 'leg', 'db', '', '大会のサンドバッグの代わりにダンベルを持つ。大きく1歩ずつ踏み出して進み、回数の欄には左右合わせた歩数'],
        ['tr_wallball', 'ウォールボール', 'leg', 'bw', '', 'ボールを持ってしゃがみ、立ち上がる勢いで壁の高い所へ投げる。ボールの重さは毎回同じに'],
        ['tr_bbj', 'バーピー ブロードジャンプ', 'cardio', 'bw', '', 'バーピー（伏せて立つ）のあと、前へ大きく跳ぶ'],
        ['tr_row', 'ローイング（マシン）', 'cardio', 'ds', '', 'ボートこぎのマシン。時間を決めて（例：5分）こいだ距離をkmで記録（1,000m＝1km）']
      ],
      src: [['レズミルズ「2026年のフィットネスを形づくる7つのトレンド」', 'https://www.lesmills.com/jp/articles/7-key-trends-shaping-fitness-in-2026-jp'], ['Red Bull「What is HYROX」（英語）', 'https://www.redbull.com/int-en/what-is-hyrox-guide']]
    },
    {
      id: 'acsm', d: '2026-12', t: '世界の運動の流行（2026〜2027年）', s: '2026年も2027年も1位はウェアラブル。記録アプリも上位です',
      p: [
        'アメリカスポーツ医学会（ACSM）が毎年出している予測で、2026年の1位はウェアラブル（腕時計のように身につける機械）でした。',
        '2位からは、高齢の人向けの運動・体重管理のための運動・運動の記録アプリ・バランスと体幹、と続きます。心の健康のための運動は6位です。',
        '2027年版も出ています。1位はウェアラブル、2位は記録アプリ、昔ながらの筋トレは5位でした。'
      ],
      src: [['ACSM「Top Fitness Trends 2026」（英語）', 'https://acsm.org/top-fitness-trends-2026/'], ['ACSM「2027 Fitness Trends」（英語）', 'https://www.acsm.org/2027-fitness-trends/']]
    },
    {
      id: 'freq', d: '2026-12', t: '筋トレは週2〜3日が目安', s: '体全体で週2〜3日が国のガイドの目安',
      p: [
        '厚生労働省の「健康づくりのための身体活動・運動ガイド2023」は、大人に体全体で週2〜3日の筋トレをすすめています。',
        '目安の元になった研究の多くが、週2〜3日の運動だったためです。',
        '（ここからはアプリからのひと言）毎日ジムに行く時は、同じ部位を続けない方が休ませやすいです。今日の画面のおすすめは、空いた部位から順に並んでいます。'
      ],
      src: [['厚生労働省 情報シート「筋力トレーニングについて」', 'https://kennet.mhlw.go.jp/information/information/exercise/s-00-005']]
    },
    {
      id: 'rest', d: '2026-12', t: 'セット間の休憩は短すぎない方がいい？', s: '短くても長くても効果あり。長めが良かった小さな研究も',
      p: [
        '筋肉を大きくする目的なら、休憩が60秒以下でも、60秒より長くても効果はある、という研究のまとめがあります（2017年）。',
        '一方で、鍛えている男性21人を比べ、3分休んだ組の方が1分休んだ組より、8週間で力も筋肉も伸びたという研究もあります（2016年）。人数は少なめです。',
        'このアプリの休憩タイマーは設定で変えられます。重い種目で息が上がったままなら、少し長めにしてみてください。'
      ],
      src: [['セット間の休憩の長さと筋肥大のまとめ（英語）', 'https://pubmed.ncbi.nlm.nih.gov/28641044/'], ['休憩を長くすると力と筋肉が伸びた研究（英語）', 'https://pubmed.ncbi.nlm.nih.gov/26605807/']]
    },
    {
      id: 'once', d: '2026-12', t: '部位ごとに週1回でも大丈夫？', s: '週の合計の量がそろえば、差は小さいという研究のまとめ',
      p: [
        '同じ部位を週1回やるのと、週2〜3回に分けるのとで、週の合計の量がそろっていれば、筋肉の大きくなり方は近い、という研究のまとめがあります。',
        '「胸の日」「背中の日」のように分けて部位ごとに週1回ずつでも、週の合計セット数が同じになるようにすれば大丈夫そうです。'
      ],
      src: [['筋トレの頻度と筋肥大のまとめ（英語）', 'https://pubmed.ncbi.nlm.nih.gov/30236847/']]
    }
  ];

  const byId = id => K.RD.find(a => a.id === id) || null;
  /* 今日のコラム：日ごとに順番に替わる */
  const todayOf = ymd => K.RD[C.dayNum(ymd) % K.RD.length];
  /* まだ読んでいないコラムを先に出す。seen＝{記事id: 読んだ日}。今日読んだ記事は今日のうちは替えない。全部読んだら順番どおり */
  function pick(ymd, seen) {
    const n = C.dayNum(ymd), L = K.RD.length;
    for (let i = 0; i < L; i++) { const a = K.RD[(n + i) % L], d = seen && seen[a.id]; if (!d || d === ymd) return a; }
    return todayOf(ymd);
  }
  const seenOf = () => (K.S && K.S.meta.rdSeen) || {};
  const isNew = a => !seenOf()[a.id];
  function markSeen(id) {
    const S = K.S; if (!S) return;
    const m = Object.assign({}, seenOf()); if (m[id]) return;
    m[id] = C.ymd(); S.meta.rdSeen = m; K.saveMeta('rdSeen');
  }
  const asOf = a => { const p = String(a.d || '').split('-'); return p.length === 2 ? `${+p[0]}年${+p[1]}月時点の情報` : ''; };
  /* 足した話題の種目のやり方（トレーニング中のカードに出す） */
  function tipOf(id) { let t = ''; K.RD.forEach(a => (a.ex || []).forEach(y => { if (y[0] === id) t = y[5]; })); return t; }
  const live = e => !!(e && !e.deleted);
  const nm = s => String(s).replace(/\s|　/g, '');
  const has = (id, name) => { const S = K.S; if (!S) return false; if (live(S.ex.get(id))) return true; return !!name && [...S.ex.values()].some(e => live(e) && nm(e.name) === nm(name)); };
  let added = new Set(); /* 開いている間に足した種目（取り消せる） */

  /* 今日の画面の小さなカード */
  function card() {
    const a = pick(C.ymd(), seenOf());
    return `<button class="card rdq" data-rd="${esc(a.id)}"><span class="rdk">今日のコラム${isNew(a) ? '<span class="rdnew">まだ読んでいない</span>' : ''}</span><b>${esc(a.t)}</b><span class="mx">${esc(a.s)}</span></button>`;
  }

  const exRow = x => {
    const ty = K.TY[x[3]].n;
    return `<div class="rdx"><div><b>${esc(x[1])}</b><span class="pill">${esc(K.P[x[2]])}・${esc(ty)}</span><p class="mx">${esc(x[5])}</p></div>`
      + (!has(x[0], x[1]) ? `<button class="sec" data-rdadd="${esc(x[0])}">＋種目に足す</button>`
        : added.has(x[0]) ? `<span class="rdin">${K.I.check}足しました<button class="rdun" data-rdun="${esc(x[0])}">取り消す</button></span>` : `<span class="rdin">${K.I.check}入っています</span>`) + '</div>';
  };
  function html(a) {
    return `<div class="sheet edsh g rds" role="dialog" aria-modal="true" aria-label="${esc(a.t)}">
      <div class="ph"><b>${esc(a.t)}</b><button class="rdc" data-rdx>閉じる</button></div>
      <p class="note">${asOf(a)}</p>
      ${a.p.map(x => `<p class="rdp">${esc(x)}</p>`).join('')}
      ${a.ex ? `<span class="qh">練習できる種目</span>${a.ex.map(exRow).join('')}` : ''}
      <span class="qh">出典</span>
      <ul class="rdsrc">${a.src.map(s => `<li><a href="${esc(s[1])}" target="_blank" rel="noopener noreferrer">${esc(s[0])}</a></li>`).join('')}</ul>
      <span class="qh">ほかのコラム</span>
      <div class="chips wrap">${K.RD.filter(b => b !== a).map(b => `<button class="chip${isNew(b) ? '' : ' rdrd'}" data-rdgo="${esc(b.id)}">${esc(b.t)}${isNew(b) ? '' : `<span class="rdok">${K.I.check}読んだ</span>`}</button>`).join('')}</div>
      <div class="rb"><button class="go" data-rdx>閉じる</button></div></div>`;
  }

  function open(id) {
    const a = byId(id); if (!a) return;
    close(); K.hideToast(); added = new Set(); markSeen(a.id);
    const w = document.createElement('div'); w.className = 'shade'; w.id = 'rdw'; w.dataset.id = a.id;
    w.innerHTML = html(a);
    w.addEventListener('click', ev => { if (ev.target === w) { close(); K.render(); } });
    document.body.appendChild(w);
  }
  function close() { const w = $('#rdw'); if (!w) return; const a = document.activeElement; if (a && w.contains(a)) a.blur(); w.remove(); }
  function redraw() { const w = $('#rdw'); if (!w) return; const sc = w.querySelector('.sheet').scrollTop; w.innerHTML = html(byId(w.dataset.id)); const s = w.querySelector('.sheet'); s.style.animation = 'none'; s.scrollTop = sc; } /* 作り直しても下から出る動きはしない */

  /* 種目一覧に足す（前に消した同じ種目なら戻す）。メニューには入れない */
  function add(id) {
    let x = null; K.RD.forEach(a => (a.ex || []).forEach(y => { if (y[0] === id) x = y; }));
    if (!x || has(id, x[1])) return;
    const S = K.S, old = S.ex.get(id), e = old || K.exFromCat(x);
    e.deleted = false; S.ex.set(id, e); K.saveEx(e); added.add(id);
    redraw(); K.render();
  }
  /* 足したのを取り消す（ふつうの「消す」と同じ印） */
  function undo(id) {
    const e = K.S.ex.get(id); if (!e || !added.has(id)) return;
    e.deleted = true; K.saveEx(e); added.delete(id);
    redraw(); K.render();
  }

  document.addEventListener('click', ev => {
    const w = $('#rdw'); if (!w) return;
    const b = ev.target.closest('button'); if (!b || !w.contains(b)) return;
    if (b.dataset.rdadd) { add(b.dataset.rdadd); return; }
    if (b.dataset.rdun) { undo(b.dataset.rdun); return; }
    if (b.dataset.rdgo) { w.dataset.id = b.dataset.rdgo; markSeen(b.dataset.rdgo); redraw(); w.querySelector('.sheet').scrollTop = 0; return; }
    if (b.dataset.rdx != null) { close(); K.render(); return; } /* 読んだ印を今日の画面にも反映 */
  });

  K.rd = { card, open, close, todayOf, pick, tipOf, asOf, byId };
})();
