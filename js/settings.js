/* 設定：バックアップ・休憩・メニュー・種目・版 */
window.K = window.K || {};
(() => {
  const C = K.coach, S = K.S, $ = K.$, esc = K.esc, I = K.I;
  let view = 'top', mid = null, imp = null; /* imp = 読み込み確認中のファイル */
  const chev = d => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  const UP = chev('M6 15l6-6 6 6'), DN = chev('M6 9l6 6 6-6');
  const RESTS =[30, 45, 60, 90, 120, 150, 180, 240, 300];
  const secJP = s => s < 60 ? s + '秒' : s % 60 ? `${Math.floor(s / 60)}分${s % 60}秒` : s / 60 + '分';
  const dayJP = t => { const d = new Date(t); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`; };

  function render() {
    if (view === 'menu' && K.menuOf(mid)) menuView(K.menuOf(mid));
    else if (view === 'imp' && imp) impView();
    else { view = 'top'; top(); }
  }

  function top() {
    const b = S.meta.backupAt, has = S.sessions.some(K.hasDone);
    const old = b ? C.dayDiff(C.ymd(new Date(b)), C.ymd()) : null;
    let h = `<header class="top g"><div class="date"><span></span></div><h1>設定</h1></header><div class="scr g">`;
    if (has && (!b || old >= 30)) h += `<div class="card warn"><div class="hh"><span class="wt">${I.warn}バックアップ</span></div><p>${b ? `最後のバックアップから${old}日たちました。` : 'まだバックアップしていません。'}iPhoneを替えたり、アプリを消したりすると記録が戻せません。</p><button class="go" data-exp>書き出す</button></div>`;
    h += `<div class="card"><div class="hh"><b>メニュー</b></div>${S.menus.map(m => `<button class="row lk" data-menu="${m.id}"><span>${esc(m.name)}</span><span>${m.ex.filter(id => { const e = S.ex.get(id); return e && !e.deleted; }).length}種目</span></button>`).join('')}<button class="row" data-newmenu><span>${I.plus.replace('<svg', '<svg width="18" height="18" style="vertical-align:-3px;color:var(--pri)"')} 新しいメニュー</span><span></span></button>${S.menus.length ? '' : `<button class="row" data-tpl><span>ひな形（${K.TEMPLATES.map(t => esc(t.name)).join('・')}）を作る</span><span></span></button>`}</div>`;
    h += `<div class="card"><div class="hh"><b>トレーニング</b></div><label class="row"><span>休憩の長さ</span><select class="sel" id="rest">${RESTS.map(s => `<option value="${s}"${s === S.meta.settings.restSec ? ' selected' : ''}>${secJP(s)}</option>`).join('')}</select></label><label class="row"><span>週の目標</span><select class="sel" id="wgoal">${[1, 2, 3, 4, 5, 6, 7].map(n => `<option value="${n}"${n === (S.meta.settings.weekGoal || 3) ? ' selected' : ''}>週${n}回</option>`).join('')}</select></label><button class="sw swr" role="switch" aria-checked="${!!S.meta.settings.bgSound}" data-bgs><span>画面が消えても音で知らせる（試し）</span><i></i></button><p class="note">休憩の終わりを、画面が消えていても音で知らせます。オンにすると、休憩のあいだ音楽アプリの曲が止まることがあります。iPhoneによっては鳴らないこともあります</p><button class="row lk" data-exm><span>種目（追加・消す・目標回数・刻み）</span><span></span></button></div>`;
    h += `<div class="card"><div class="hh"><b>バックアップ</b></div><button class="row lk" data-exp><span>書き出す（ファイルに保存）</span><span>${b ? '前回 ' + dayJP(b) : 'まだ'}</span></button><label class="row lk"><span>読み込む</span><span></span><input type="file" id="impf" accept=".json,application/json" hidden></label><p class="note">書き出したファイルは「ファイル」アプリやiCloud Driveに保存しておくと安心です。</p></div>`;
    h += `<p class="sub2">筋トレ 版 ${K.VER}　記録はこのiPhoneの中だけに保存されます</p></div>`;
    $('#s-set').innerHTML = h;
  }

  /* ---------- メニュー ---------- */
  function newMenu() {
    const m = { id: K.rid('m'), name: '新しいメニュー', part: 'chest', ex: [], at: Date.now() };
    S.menus.push(m); K.saveMenu(m); view = 'menu'; mid = m.id; render();
    const n = $('#mname'); if (n) { n.focus(); n.select(); }
  }
  function makeTemplates() {
    const now = Date.now();
    K.TEMPLATES.forEach((t, i) => { const m = { id: K.rid('m'), name: t.name, part: t.part, ex: t.ex.filter(x => S.ex.has(x)), at: now + i }; S.menus.push(m); K.saveMenu(m); });
    render(); K.toast('3つのメニューを作りました');
  }
  function menuView(m) {
    const live = m.ex.map((id, i) => [S.ex.get(id), i]).filter(([e]) => e && !e.deleted);
    let h = `<header class="top g"><div class="date"><button class="bk" data-back>‹ 設定</button><span></span></div><h1>${esc(m.name)}</h1></header><div class="scr g">`;
    h += `<div class="card"><label class="qh" for="mname">名前</label><input class="fld" id="mname" value="${esc(m.name)}" autocomplete="off" enterkeyhint="done"><div class="qh">部位（おすすめの判定と、種目を追加するときに最初に出る部位）</div><div class="chips wrap" id="mpart">${Object.keys(K.P).map(k => `<button class="chip" data-mp="${k}" aria-pressed="${k === m.part}">${K.P[k]}</button>`).join('')}</div></div>`;
    h += `<div class="card"><div class="hh"><b>種目と順番</b></div>${live.length ? live.map(([e, i], n) => `<div class="mrow"><span>${esc(e.name)}<small>${K.TY[e.type].n}</small></span><button class="ib" data-up="${i}"${n === 0 ? ' disabled' : ''} aria-label="上へ">${UP}</button><button class="ib" data-dn="${i}"${n === live.length - 1 ? ' disabled' : ''} aria-label="下へ">${DN}</button><button class="ib" data-out="${i}" aria-label="メニューから外す">${I.rm}</button></div>`).join('') : '<p class="note">まだ種目がありません</p>'}</div><button class="addex" data-addm>${I.plus}種目を追加</button>`;
    h += `<button class="danger" data-delmenu>このメニューを消す</button><p class="note" style="margin-top:8px">メニューを消しても、これまでの記録は消えません。</p></div>`;
    $('#s-set').innerHTML = h;
  }
  /* 見えている種目どうしで入れ替える（消した種目は飛ばす） */
  function move(m, i, d) {
    const vis = m.ex.map((id, k) => [id, k]).filter(([id]) => { const e = S.ex.get(id); return e && !e.deleted; }).map(([, k]) => k);
    const p = vis.indexOf(i), q = vis[p + d]; if (p < 0 || q == null) return;
    [m.ex[i], m.ex[q]] = [m.ex[q], m.ex[i]]; K.saveMenu(m); render();
  }

  /* ---------- バックアップ ---------- */
  async function exp() {
    const ok = await K.backup.save(K.backup.fileOf(K.backup.build()));
    if (!ok) return;
    if (ok === 'fail') { K.toast('書き出せませんでした。もう一度「書き出す」を押してください', null, 0); return; }
    S.meta.backupAt = Date.now(); K.saveMeta('backupAt'); render(); K.toast('書き出しました');
  }
  function pickFile(file) {
    const r = new FileReader();
    r.onload = () => {
      const c = K.backup.check(String(r.result));
      if (!c.ok) { K.toast(c.msg); return; }
      imp = c; view = 'imp'; render();
    };
    r.onerror = () => K.toast('ファイルが読めませんでした');
    r.readAsText(file);
  }
  function impView() {
    const c = imp, now = mine(), live = !!S.cur;
    let h = `<header class="top g"><div class="date"><button class="bk" data-back>‹ 設定</button><span></span></div><h1>読み込む</h1></header><div class="scr g"><div class="card"><div class="hh"><b>ファイルの中身</b></div><dl class="cnt"><dt>書き出した日</dt><dd>${c.at ? dayJP(c.at) : '不明'}</dd><dt>記録</dt><dd>${c.counts.days}日分</dd><dt>種目</dt><dd>${c.counts.ex}種</dd><dt>メニュー</dt><dd>${c.counts.menus}個</dd><dt>体重</dt><dd>${c.counts.bw}日分</dd></dl>`;
    if (c.older) h += `<p class="note" style="color:var(--ink);font-weight:700">${I.warn.replace('<svg', '<svg width="14" height="14" style="vertical-align:-2px"')} 今の記録より古いファイルです。新しい記録は消えます。</p>`;
    h += `<p class="note">今の記録はすべてこのファイルの中身に置き換わります。${now ? '置き換える前に、今の記録を自動で書き出します（保存先を選んでください）。' : ''}</p>${live ? '<p class="note" style="color:var(--ink);font-weight:700">記録中の回があります。先に「おわる」を押してください。</p>' : ''}<button class="go" data-repl${live ? ' disabled' : ''}>置き換える</button></div><button class="sec quiet" data-back>やめる</button></div>`;
    $('#s-set').innerHTML = h;
  }
  /* 置き換えで消えて困るもの（記録・体重・メニュー・自分で作った種目）があるか */
  const mine = () => S.sessions.some(K.hasDone) || (S.meta.bw || []).length > 0 || S.menus.length > 0
    || [...S.ex.values()].some(e => !K.CAT.some(c => c[0] === e.id));
  async function replace() {
    if (S.cur || !imp) return;
    /* 置き換える前に今の記録を書き出す（タップの直後に共有シートを開く必要があるので待たずに） */
    if (mine()) {
      const ok = await K.backup.save(K.backup.fileOf(K.backup.build(), 'kintore-before-import'));
      if (!ok) { K.toast('書き出しをやめたので、置き換えも中止しました'); return; }
      if (ok === 'fail') { K.toast('今の記録を書き出せなかったので、置き換えを中止しました。もう一度「置き換える」を押してください', null, 0); return; }
    }
    try { await K.db.replaceAll(imp.obj.data); }
    catch (e) { K.toast('置き換えできませんでした（今の記録はそのままです）'); return; }
    location.reload();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const root = $('#s-set');
    root.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      const m = view === 'menu' && K.menuOf(mid);
      if (b.dataset.back != null) { view = 'top'; imp = null; render(); return; }
      if (b.dataset.bgs != null) { const on = !S.meta.settings.bgSound; S.meta.settings.bgSound = on; K.saveMeta('settings'); b.setAttribute('aria-checked', on); K.toast(on ? '画面が消えても音を鳴らします（試し）' : '画面が消えた時の音をやめました'); return; }
      if (b.dataset.exp != null) { exp(); return; }
      if (b.dataset.newmenu != null) { newMenu(); return; }
      if (b.dataset.tpl != null) { makeTemplates(); return; }
      if (b.dataset.menu) { view = 'menu'; mid = b.dataset.menu; render(); root.querySelector('.scr').scrollTop = 0; return; }
      if (b.dataset.exm != null) { K.sheet.open({ mode: 'manage', onClose: () => { if (S.tab === 'set') render(); } }); return; }
      if (b.dataset.repl != null) { replace(); return; }
      if (!m) return;
      if (b.dataset.mp) { m.part = b.dataset.mp; K.saveMenu(m); root.querySelectorAll('[data-mp]').forEach(x => x.setAttribute('aria-pressed', x.dataset.mp === m.part)); return; }
      if (b.dataset.up) { move(m, +b.dataset.up, -1); return; }
      if (b.dataset.dn) { move(m, +b.dataset.dn, 1); return; }
      if (b.dataset.out) {
        const i = +b.dataset.out, id = m.ex.splice(i, 1)[0]; K.saveMenu(m); render();
        K.toast(`${(S.ex.get(id) || {}).name || '種目'}を外しました`, () => { m.ex.splice(i, 0, id); K.saveMenu(m); if (S.tab === 'set') render(); });
        return;
      }
      if (b.dataset.addm != null) {
        K.sheet.open({ mode: 'pick', part: m.part, have: new Set(m.ex), onPick: id => { if (!m.ex.includes(id)) { m.ex.push(id); K.saveMenu(m); } render(); K.toast(`${S.ex.get(id).name}を入れました`); } });
        return;
      }
      if (b.dataset.delmenu != null) {
        const at = S.menus.indexOf(m); S.menus.splice(at, 1); K.delMenu(m.id); view = 'top'; render();
        K.toast(`${m.name}を消しました`, () => { S.menus.splice(Math.min(at, S.menus.length), 0, m); K.saveMenu(m); if (S.tab === 'set') { view = 'menu'; mid = m.id; render(); } });
      }
    });
    root.addEventListener('change', ev => {
      const t = ev.target;
      if (t.id === 'rest') { S.meta.settings.restSec = +t.value; K.saveMeta('settings'); K.toast(`休憩を${secJP(+t.value)}にしました`); return; }
      if (t.id === 'wgoal') { S.meta.settings.weekGoal = +t.value; K.saveMeta('settings'); K.toast(`週の目標を週${+t.value}回にしました`); return; }
      if (t.id === 'impf') { const fl = t.files && t.files[0]; t.value = ''; if (fl) pickFile(fl); return; }
      if (t.id === 'mname') {
        const m = K.menuOf(mid), v = t.value.trim(); if (!m) return;
        if (v) { m.name = v; K.saveMenu(m); const h = root.querySelector('h1'); if (h) h.textContent = v; } else t.value = m.name;
      }
    });
    /* メニュー名は打つたびに（「完了」を押さずにほかを押しても消えない） */
    let nT = 0;
    root.addEventListener('input', ev => {
      if (ev.target.id !== 'mname') return;
      const m = K.menuOf(mid), v = ev.target.value.trim(); if (!m || !v) return;
      m.name = v; const h = root.querySelector('h1'); if (h) h.textContent = v;
      clearTimeout(nT); nT = setTimeout(() => K.saveMenu(m), 400);
    });
    root.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'mname') ev.target.blur(); });
  });

  /* 設定の最初の画面へ（カレンダーの「目標を変える」から） */
  const home = () => { view = 'top'; };
  K.settings = { render, newMenu, home, menu: id => { view = 'menu'; mid = id; render(); } };
})();
