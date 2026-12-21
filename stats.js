// =====================================================================
// stats.js — 기록과 통계 계산 (화면과 무관한 순수 로직)
// 판 수, 손별 승/패/푸시/블랙잭, 총 손익, 기본 전략 정확도, 자주 틀리는 상황을 셉니다.
// 저장은 app.js가 localStorage에 합니다.
// =====================================================================
const Stats = (() => {
  // 비어 있는 기록
  function empty() {
    return {
      rounds: 0,                 // 플레이한 판 수
      hands: 0,                  // 손 수 (스플릿하면 한 판에 여러 손)
      won: 0, lost: 0, pushed: 0,
      blackjacks: 0,             // 블랙잭을 받은 횟수
      net: 0,                    // 총 손익 (+면 딴 것)
      decisions: 0,              // 기본 전략과 비교한 선택 수
      correct: 0,                // 그중 맞은 선택 수
      mistakes: {},              // 상황별 틀린 기록: { 'Hard 16 vs 10': { count, recommended, chosen: { stand: 2 } } }
    };
  }

  // 저장된 값이 깨졌거나 예전 형식이어도 안전하게 불러옴
  function normalize(raw) {
    const s = empty();
    if (!raw || typeof raw !== 'object') return s;
    for (const key of Object.keys(s)) {
      if (key === 'mistakes') { if (raw.mistakes && typeof raw.mistakes === 'object') s.mistakes = raw.mistakes; }
      else if (typeof raw[key] === 'number' && Number.isFinite(raw[key])) s[key] = raw[key];
    }
    return s;
  }

  // 한 판이 끝났을 때 기록을 더한 새 기록을 돌려줌 (원본은 바꾸지 않음)
  // round = {
  //   hands: [{ result: 'win'|'lose'|'push'|'blackjack', blackjack: true/false }],
  //   net: 이번 판 손익 (인슈어런스 포함),
  //   decisions: [{ situation, recommended, chosen, correct }],
  // }
  function recordRound(stats, round) {
    const s = { ...normalize(stats), mistakes: JSON.parse(JSON.stringify(normalize(stats).mistakes)) };
    // 드릴(약점 연습) 판은 일부러 어려운 손만 나오므로 승패·손익에는 넣지 않고 전략 선택만 기록
    if (!round.drill) {
      s.rounds += 1;
      s.net += round.net || 0;
      for (const hand of round.hands || []) {
        s.hands += 1;
        if (hand.result === 'win' || hand.result === 'blackjack') s.won += 1;
        else if (hand.result === 'lose') s.lost += 1;
        else if (hand.result === 'push') s.pushed += 1;
        if (hand.blackjack || hand.result === 'blackjack') s.blackjacks += 1;
      }
    }

    for (const d of round.decisions || []) {
      s.decisions += 1;
      if (d.correct) { s.correct += 1; continue; }
      const m = s.mistakes[d.situation] || { count: 0, recommended: d.recommended, chosen: {} };
      m.count += 1;
      m.recommended = d.recommended;
      m.chosen[d.chosen] = (m.chosen[d.chosen] || 0) + 1;
      s.mistakes[d.situation] = m;
    }
    return s;
  }

  // 기본 전략 정확도 (0~100, 선택이 없으면 null)
  function accuracy(stats) {
    const s = normalize(stats);
    if (s.decisions === 0) return null;
    return Math.round((s.correct / s.decisions) * 100);
  }

  // 자주 틀리는 상황, 많이 틀린 순서. [{ situation, count, recommended, usual }]
  // usual = 그 상황에서 가장 자주 고른 (틀린) 행동
  function topMistakes(stats, limit = 5) {
    const s = normalize(stats);
    return Object.entries(s.mistakes)
      .map(([situation, m]) => {
        const usual = Object.entries(m.chosen).sort((a, b) => b[1] - a[1])[0];
        return { situation, count: m.count, recommended: m.recommended, usual: usual ? usual[0] : null };
      })
      .sort((a, b) => b.count - a.count || a.situation.localeCompare(b.situation))
      .slice(0, limit);
  }

  // 이긴 손 비율 (푸시 제외, 0~100, 없으면 null)
  function winRate(stats) {
    const s = normalize(stats);
    const decided = s.won + s.lost;
    return decided === 0 ? null : Math.round((s.won / decided) * 100);
  }

  // ---------- 백업 (내보내기 / 가져오기) ----------
  const BACKUP_APP = 'blackjack-practice';

  // 기록을 복사해 둘 수 있는 글자열로 바꿈
  function toBackup(stats, date = new Date()) {
    return JSON.stringify({
      app: BACKUP_APP,
      type: 'stats',
      version: 1,
      exported: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,  // 기기의 날짜 기준
      stats: normalize(stats),
    });
  }

  // 백업 글자열을 기록으로 되돌림. 알아볼 수 없으면 null
  // (toBackup이 만든 형식과, 기록 객체를 그대로 붙여 넣은 경우 둘 다 받아들임)
  function fromBackup(text) {
    if (typeof text !== 'string') return null;
    let raw;
    try { raw = JSON.parse(text.trim()); } catch { return null; }
    if (!raw || typeof raw !== 'object') return null;
    if (raw.app !== undefined) {
      if (raw.app !== BACKUP_APP || raw.type !== 'stats') return null;
      raw = raw.stats;
    }
    if (!raw || typeof raw !== 'object' || typeof raw.rounds !== 'number') return null;
    return normalize(raw);
  }

  return { empty, normalize, recordRound, accuracy, topMistakes, winRate, toBackup, fromBackup };
})();
