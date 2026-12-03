/* 画面が消えても休憩の終わりを音で知らせる（設定でオンにした時だけ・試し）
   iPhoneのホーム画面アプリは画面が消えるとプログラムが止まり、時間が来ても音を出せない。
   そこで「休憩の長さぶんの無音＋最後にピッピッ」の音声を、セット完了を押した時に流し始める。
   再生中の音声は画面が消えても続くことがあるため（iPhoneの版によっては止まる。確実ではない） */
window.K = window.K || {};
(() => {
  const SR = 8000;                                       /* 1秒あたりの点の数（小さくしてファイルを軽く） */
  const BEEP = [[0, .18], [.25, .43]];                   /* 鳴らす区間（秒）。今の音（K.beep）と同じ2回 */
  const TAIL = .45;                                      /* 音のあとに付ける長さ（秒） */

  /* 無音 ms ミリ秒＋ピッピッ の音声ファイル（WAV形式・8ビット）を作る */
  function wav(ms) {
    const n = Math.max(0, Math.round(ms / 1000 * SR)), len = n + Math.round(TAIL * SR);
    const buf = new ArrayBuffer(44 + len), v = new DataView(buf);
    const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); v.setUint32(4, 36 + len, true); str(8, 'WAVE');
    str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, SR, true); v.setUint32(28, SR, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
    str(36, 'data'); v.setUint32(40, len, true);
    const d = new Uint8Array(buf, 44); d.fill(128);       /* 128＝無音 */
    BEEP.forEach(([a, b]) => {
      const s0 = n + Math.round(a * SR), s1 = n + Math.round(b * SR), fade = Math.round(.01 * SR);
      for (let i = s0; i < s1 && i < len; i++) {
        const k = Math.min(1, (i - s0) / fade, (s1 - i) / fade);
        d[i] = 128 + Math.round(90 * k * Math.sin(2 * Math.PI * 880 * (i - s0) / SR));
      }
    });
    return buf;
  }

  let el = null, at = 0;                                 /* 流している音声・鳴る予定の時刻 */
  function stop() {
    if (!el) return; const a = el; el = null;
    try { a.pause(); URL.revokeObjectURL(a.src); } catch (_) { }
  }
  /* 休憩の残り ms で流し始める（押した時に呼ぶ。0なら止めるだけ） */
  function rest(ms) {
    stop(); at = 0;
    const S = K.S; if (!ms || ms <= 0 || !S || !S.meta.settings.bgSound) return;
    try {
      const a = new Audio(URL.createObjectURL(new Blob([wav(ms)], { type: 'audio/wav' })));
      a.addEventListener('ended', () => { if (el === a) stop(); });
      const p = a.play(); if (p && p.catch) p.catch(() => { if (el === a) { el = null; at = 0; } });
      el = a; at = Date.now() + ms;
      if (navigator.mediaSession && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: '休憩タイマー' });
    } catch (_) { el = null; at = 0; }
  }
  /* この音声が鳴らす（または鳴らした）ばかりなら、今の音（K.beep）は重ねない */
  const covers = () => !!at && Math.abs(Date.now() - at) < 3000;

  K.snd = { wav, rest, stop, covers, SR, TAIL };
})();
