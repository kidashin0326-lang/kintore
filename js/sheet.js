/* 種目シート：add=記録中に追加 / pick=メニューに入れる / manage=設定の種目一覧 */
window.K = window.K || {};
(() => {
  const S = K.S, $ = K.$, esc = K.esc, I = K.I;
  let o = null; /* 開いている間の状態 */
  let nmT = 0;  /* 種目名の保存待ち */

  /* ひらがな→カタカナ、空白・中黒を無視 */
  const norm = s => String(s || '').replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 96)).replace(/[\s・　]/g, '').toLowerCase();
  const guess = n => /ダンベル/.test(n) ? 'db' : /バーベル/.test(n) ? 'bb' : /マシン|ケーブル/.test(n) ? 'mc' : /ラン|ウォーク|ウォーキング|スイム/.test(n) ? 'ds' : /プランク|バイク/.test(n) ? 'tm' : /自重|腕立て|懸垂/.test(n) ? 'bw' : '';
  /* 記録がある種目と、記録中の回に入っている種目は、記録のしかたを変えられない */
  const locked = id => K.hasRec(id) || !!(S.cur && S.cur.items.some(it => it.ex === id));
  const STEPS =[0.5, 1, 1.25, 2, 2.5, 5, 10];
  const all = () => [...S.ex.values()];
  const hit = (e, q) => norm(e.name).includes(q) || (e.yomi && norm(e.yomi).includes(q));

  function chips(sel, attr, withAll) {
    return (withAll ? ['all'] : []).concat(Object.keys(K.P)).map(k => `<button class="chip" data-${attr}="${k}" aria-pressed="${k === sel}">${k === 'all' ? 'すべて' : K.P[k]}</button>`).join('');
  }
  const pressed = (box, attr, v) => document.querySelectorAll(`#${box} [data-${attr}]`).forEach(x => x.setAttribute('aria-pressed', x.dataset[attr] === v));

  function open(opt) {
    o = Object.assign({ mode: 'add', part: 'all', have: new Set(), keepLabel: null, onPick: null, keep: false }, opt);
    o.view = 'list'; o.q = ''; o.basePart = o.part; if (!K.P[o.part]) o.part = 'all';
    draw(); $('#shade').hidden = false; K.hideToast();
  }
  function close() { $('#shade').hidden = true; $('#sheet').innerHTML = ''; const fn = o && o.onClose; o = null; if (fn) fn(); }

  function draw() {
    const v = o.view, mg = o.mode === 'manage';
    const title = v === 'new' ? '新しい種目' : v === 'edit' ? '種目の設定' : mg ? '種目' : o.mode === 'pick' ? 'メニューに入れる' : '種目を追加';
    const head = `<div class="shh">${v !== 'list' ? '<button data-sh="back">‹ 戻る</button>' : '<span></span>'}<b>${title}</b><button data-sh="close">閉じる</button></div>`;
    const sw = o.mode === 'add' && o.keepLabel ? `<button class="sw" role="switch" aria-checked="${o.keep}" data-sh="keep"><span>${esc(o.keepLabel)}</span><i></i></button>` : '';
    if (v === 'list') {
      $('#sheet').innerHTML = head + `<input class="fld" id="shq" type="search" placeholder="種目名で探す（ひらがなでもOK）" autocomplete="off" enterkeyhint="search" value="${esc(o.q)}"><div class="chips" id="pchips">${chips(o.part, 'part', true)}</div>${mg ? '<p class="note">消しても、これまでの記録は消えません。名前をタップで目標回数・刻みを変更</p>' : ''}<ul class="shl" id="shl"></ul>` + (sw ? `<div class="shf">${sw}</div>` : '');
      list();
    } else if (v === 'new') {
      $('#sheet').innerHTML = head + `<div class="shl"><label class="qh" for="nn">種目名</label><input class="fld" id="nn" value="${esc(o.name)}" placeholder="例：ペックフライ" autocomplete="off" enterkeyhint="done">${types(o.ty, false)}<div class="qh">部位</div><div class="chips wrap" id="npchips">${chips(o.np, 'np')}</div></div><div class="shf">${sw}<button class="go" id="create" data-sh="create">${I.check}${mg ? '作る' : o.mode === 'pick' ? '作ってメニューに入れる' : '追加して始める'}</button></div>`;
      updCreate();
    } else editView();
  }
  function types(sel, lock) {
    return `<div class="qh">記録のしかた${lock ? '（記録があるか記録中なので変えられません）' : ''}</div><div class="types" id="types">${Object.entries(K.TY).map(([k, t]) => `<button class="ty" data-ty="${k}" aria-pressed="${sel === k}"${lock && sel !== k ? ' disabled' : ''}><span><b>${t.n}</b><small>${t.d}</small></span>${I.check}</button>`).join('')}</div>`;
  }

  function list() {
    const q = norm(o.q.trim()), mg = o.mode === 'manage';
    const rows = all().filter(e => (mg || !e.deleted) && (q ? hit(e, q) : (o.part === 'all' || e.part === o.part)));
    const PO = Object.keys(K.P), CO = K.CAT.map(c => c[0]), ci = e => { const i = CO.indexOf(e.id); return i < 0 ? 999 : i; };
    rows.sort((a, b) => (a.deleted - b.deleted) || (PO.indexOf(a.part) - PO.indexOf(b.part)) || (ci(a) - ci(b)) || a.name.localeCompare(b.name, 'ja'));
    if (mg) {
      $('#shl').innerHTML = rows.map(e => `<li class="it${e.deleted ? ' gone' : ''}"><button class="nm" data-edit="${esc(e.id)}">${esc(e.name)}<small>${K.P[e.part] || ''}・${K.TY[e.type].n}${e.deleted ? '・消しました（記録は残ります）' : ''}</small></button><button class="mg" data-hide="${esc(e.id)}">${e.deleted ? '戻す' : '消す'}</button></li>`).join('')
        + `<li><button class="it new" data-sh="new">＋ 新しい種目を作る</button></li>`;
      return;
    }
    const exact = all().some(e => !e.deleted && norm(e.name) === q);
    let h = '';
    if (q && !exact) h += `<li><button class="it new" data-sh="new">＋「${esc(o.q.trim())}」を新しく作る</button></li>`;
    h += rows.map(e => { const has = o.have.has(e.id); return `<li><button class="it" data-add="${esc(e.id)}"${has ? ' disabled' : ''}><span>${esc(e.name)}<small>${K.P[e.part] || ''}・${K.TY[e.type].n}</small></span>${has ? '<small>追加済み</small>' : I.plus}</button></li>`; }).join('');
    if (!rows.length && !q) h += '<li class="empty">この部位の種目はまだありません</li>';
    if (!q) h += `<li><button class="it new" data-sh="new">＋ 一覧にない種目を作る</button></li>`;
    $('#shl').innerHTML = h;
  }
  function updCreate() { const b = $('#create'); if (b) b.disabled = !((o.name || '').trim() && o.ty); }

  /* 種目の設定（設定 → 種目 → 名前をタップ） */
  function editView() {
    const e = S.ex.get(o.id); if (!e) { o.view = 'list'; draw(); return; }
    const lock = locked(e.id), w = K.TY[e.type].k === 'w';
    const head = `<div class="shh"><button data-sh="back">‹ 戻る</button><b>種目の設定</b><button data-sh="close">閉じる</button></div>`;
    $('#sheet').innerHTML = head + `<div class="shl"><label class="qh" for="en">種目名</label><input class="fld" id="en" value="${esc(e.name)}" autocomplete="off" enterkeyhint="done">${types(e.type, lock)}<div class="qh">部位</div><div class="chips wrap" id="epchips">${chips(e.part, 'ep')}</div>${w ? `<div class="qh">目標回数（全セットでできたら、次回コーチが重さを上げます）</div><div class="stpm"><button class="mg" data-et="-1" aria-label="目標回数を減らす">−</button><b>${e.target || '未設定'}</b><small>${e.target ? '回' : '（初回の回数が入ります）'}</small><button class="mg" data-et="1" aria-label="目標回数を増やす">＋</button></div><div class="qh">増やす刻み</div><div class="chips wrap" id="stchips">${STEPS.map(s => `<button class="chip" data-st="${s}" aria-pressed="${s === e.step}">${s}kg</button>`).join('')}</div>` : ''}</div>`;
  }

  function create() {
    const name = (o.name || '').trim(); if (!name || !o.ty) return;
    let e = all().find(x => norm(x.name) === norm(name)), revived = false;
    if (e && e.deleted) { e.deleted = false; K.saveEx(e); revived = true; }
    if (!e) {
      const t = K.TY[o.ty];
      e = { id: K.rid('c'), name, part: o.np, type: o.ty, yomi: '', step: t.step || null, target: null, deleted: false, custom: true };
      S.ex.set(e.id, e); K.saveEx(e);
    }
    if (o.mode === 'manage') { o.view = 'list'; o.q = ''; o.part = 'all'; draw(); K.toast(`${e.name}を${revived ? '戻しました' : '作りました'}`); return; }
    if (o.have.has(e.id)) { K.toast(`${e.name}はもう入っています`); return; }
    pick(e.id);
  }
  function pick(id) { const fn = o.onPick, keep = o.keep; o.onPick = null; close(); if (fn) fn(id, keep); }

  function toggleHide(id) {
    const e = S.ex.get(id); if (!e) return;
    e.deleted = !e.deleted; K.saveEx(e); list();
    if (e.deleted) K.toast(`${e.name}を消しました`, () => { e.deleted = false; K.saveEx(e); if (o && o.view === 'list') list(); });
  }

  function onClick(ev) {
    if (!o) return;
    /* 新しい種目の名前を打ちかけの時は、暗い所を押しても閉じない */
    if (ev.target === $('#shade')) { if (!(o.view === 'new' && (o.name || '').trim())) close(); return; }
    const b = ev.target.closest('button'); if (!b || !$('#sheet').contains(b)) return;
    const a = b.dataset.sh;
    if (a === 'close') { close(); return; }
    if (a === 'keep') { o.keep = !o.keep; b.setAttribute('aria-checked', o.keep); return; }
    if (a === 'new') { o.view = 'new'; o.name = o.q.trim(); o.ty = guess(o.name); o.tyT = false; o.np = o.part === 'all' ? (K.P[o.basePart] ? o.basePart : 'chest') : o.part; draw(); if (!o.name) $('#nn').focus(); return; }
    if (a === 'back') { o.view = 'list'; draw(); return; }
    if (a === 'create') { create(); return; }
    if (b.dataset.add) { pick(b.dataset.add); return; }
    if (b.dataset.hide) { toggleHide(b.dataset.hide); return; }
    if (b.dataset.edit) { o.view = 'edit'; o.id = b.dataset.edit; draw(); return; }
    if (b.dataset.part) { o.part = b.dataset.part; o.q = ''; $('#shq').value = ''; pressed('pchips', 'part', o.part); list(); return; }
    if (b.dataset.np) { o.np = b.dataset.np; pressed('npchips', 'np', o.np); return; }
    if (b.dataset.ty && o.view === 'new') { o.ty = b.dataset.ty; o.tyT = true; pressed('types', 'ty', o.ty); updCreate(); return; }
    /* 種目の設定 */
    const e = o.view === 'edit' && S.ex.get(o.id); if (!e) return;
    if (b.dataset.ty) {
      if (locked(e.id) || e.type === b.dataset.ty) return;
      e.type = b.dataset.ty; e.step = K.TY[e.type].step || null; K.saveEx(e); editView(); return;
    }
    if (b.dataset.ep) { e.part = b.dataset.ep; K.saveEx(e); pressed('epchips', 'ep', e.part); return; }
    if (b.dataset.et) { e.target = Math.max(1, Math.min(50, (e.target || 10) + (e.target ? +b.dataset.et : 0))); K.saveEx(e); editView(); return; }
    if (b.dataset.st) { e.step = +b.dataset.st; K.saveEx(e); pressed('stchips', 'st', b.dataset.st); }
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('#shade').addEventListener('click', onClick);
    $('#shade').addEventListener('input', ev => {
      if (!o) return; const t = ev.target;
      if (t.id === 'shq') { o.q = t.value; list(); return; }
      if (t.id === 'en') { const e = S.ex.get(o.id), v = t.value.trim(); if (e && v && v !== e.name) { e.name = v; clearTimeout(nmT); nmT = setTimeout(() => K.saveEx(e), 400); } return; } /* 打つたびに（閉じても消えない） */
      if (t.id === 'nn') { o.name = t.value; if (!o.tyT) { o.ty = guess(t.value); pressed('types', 'ty', o.ty); } updCreate(); return; }
    });
    $('#shade').addEventListener('change', ev => {
      if (!o || ev.target.id !== 'en') return;
      const e = S.ex.get(o.id), v = ev.target.value.trim();
      clearTimeout(nmT); if (e && v) { e.name = v; K.saveEx(e); } else if (e) ev.target.value = e.name;
    });
    document.addEventListener('keydown', ev => {
      if (ev.key === 'Escape' && o) close();
      if (ev.key === 'Enter' && o && (ev.target.id === 'en' || ev.target.id === 'nn')) ev.target.blur();
    });
  });

  K.sheet = { open, close, isOpen: () => !!o };
})();
