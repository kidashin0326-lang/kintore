/* 部位・記録のしかた・定番の種目（idは固定。変えると記録とつながらなくなる） */
window.K = window.K || {};
(() => {
  K.P = { chest: '胸', back: '背中', leg: '脚', shoulder: '肩', arm: '腕', core: '体幹', cardio: '有酸素' };

  /* k: w=重さ×回数 / b=回数だけ / t=秒 / d=km。w は種目を作った時の重さの初期値 */
  K.TY = {
    bb: { n: 'バーベル', d: '2.5kg刻み', k: 'w', step: 2.5, w: 20 },
    db: { n: 'ダンベル', d: '2kg刻み', k: 'w', step: 2, w: 0 },
    mc: { n: 'マシン・ケーブル', d: '5kg刻み', k: 'w', step: 5, w: 0 },
    bw: { n: '自重', d: '回数を記録', k: 'b' },
    tm: { n: '時間', d: '秒を記録', k: 't' },
    ds: { n: '距離', d: 'kmを記録', k: 'd' }
  };

  /* [id, 名前, 部位, 記録のしかた, よみ（漢字の名前だけ）] */
  K.CAT = [
    ['bench', 'ベンチプレス', 'chest', 'bb'], ['incline_db', 'インクライン ダンベルプレス', 'chest', 'db'], ['db_fly', 'ダンベルフライ', 'chest', 'db'],
    ['cable_fly', 'ケーブルフライ', 'chest', 'mc'], ['chest_press', 'チェストプレス', 'chest', 'mc'], ['dips', 'ディップス', 'chest', 'bw'], ['pushup', '腕立て伏せ', 'chest', 'bw', 'うでたてふせ'],
    ['deadlift', 'デッドリフト', 'back', 'bb'], ['bent_row', 'ベントオーバーロウ', 'back', 'bb'], ['chinup', '懸垂', 'back', 'bw', 'けんすい'],
    ['lat_pd', 'ラットプルダウン', 'back', 'mc'], ['seated_row', 'シーテッドロウ', 'back', 'mc'], ['one_row', 'ワンハンドロウ', 'back', 'db'],
    ['squat', 'スクワット', 'leg', 'bb'], ['bulgarian', 'ブルガリアンスクワット', 'leg', 'db'], ['leg_press', 'レッグプレス', 'leg', 'mc'],
    ['leg_curl', 'レッグカール', 'leg', 'mc'], ['leg_ext', 'レッグエクステンション', 'leg', 'mc'], ['calf', 'カーフレイズ', 'leg', 'mc'],
    ['sh_press', 'ショルダープレス', 'shoulder', 'db'], ['side_raise', 'サイドレイズ', 'shoulder', 'db'], ['rear_raise', 'リアレイズ', 'shoulder', 'db'],
    ['arm_curl', 'アームカール', 'arm', 'db'], ['hammer_curl', 'ハンマーカール', 'arm', 'db'], ['pushdown', 'トライセプス プッシュダウン', 'arm', 'mc'],
    ['plank', 'プランク', 'core', 'tm'], ['crunch', 'クランチ', 'core', 'bw'], ['ab_roller', 'アブローラー', 'core', 'bw'],
    ['running', 'ランニング', 'cardio', 'ds'], ['walking', 'ウォーキング', 'cardio', 'ds'], ['bike', 'エアロバイク', 'cardio', 'tm']
  ];

  /* はじめてのメニューのひな形 */
  K.TEMPLATES = [
    { name: '胸の日', part: 'chest', ex: ['bench', 'incline_db', 'cable_fly', 'plank'] },
    { name: '背中の日', part: 'back', ex: ['chinup', 'lat_pd', 'seated_row'] },
    { name: '脚の日', part: 'leg', ex: ['squat', 'leg_press', 'leg_curl'] }
  ];

  K.exFromCat = c => ({ id: c[0], name: c[1], part: c[2], type: c[3], yomi: c[4] || '', step: K.TY[c[3]].step || null, target: null, deleted: false, custom: false });
})();
