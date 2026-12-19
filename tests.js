// =====================================================================
// tests.js — game.js의 규칙 계산이 정확한지 확인하는 테스트
// tests.html을 브라우저에서 열면 결과가 표시됩니다.
// =====================================================================
(() => {
  const results = [];

  function test(name, fn) {
    try { fn(); results.push({ name, ok: true }); }
    catch (e) { results.push({ name, ok: false, error: e.message }); }
  }
  function assertEqual(actual, expected, label = '') {
    const a = JSON.stringify(actual), b = JSON.stringify(expected);
    if (a !== b) throw new Error(`${label} 기대값 ${b}, 실제값 ${a}`);
  }

  // 카드를 짧게 쓰기 위한 도우미. c('A') → {rank:'A', suit:'♠'}
  const c = (rank, suit = '♠') => ({ rank, suit });
  const hand = (...ranks) => ranks.map((r) => c(r));
  const R = BJ.DEFAULT_RULES;
  const S17 = { ...R, dealerHitsSoft17: false };

  // ---------- 카드 값 ----------
  test('에이스는 11, 그림 카드는 10, 숫자 카드는 숫자 그대로', () => {
    assertEqual(BJ.cardValue(c('A')), 11);
    assertEqual(BJ.cardValue(c('K')), 10);
    assertEqual(BJ.cardValue(c('Q')), 10);
    assertEqual(BJ.cardValue(c('J')), 10);
    assertEqual(BJ.cardValue(c('10')), 10);
    assertEqual(BJ.cardValue(c('7')), 7);
    assertEqual(BJ.cardValue(c('2')), 2);
  });

  // ---------- 손 합계 ----------
  test('A+6 은 소프트 17', () => assertEqual(BJ.handValue(hand('A', '6')), { total: 17, soft: true }));
  test('A+6+10 은 하드 17 (에이스가 1로 바뀜)', () => assertEqual(BJ.handValue(hand('A', '6', '10')), { total: 17, soft: false }));
  test('A+A 는 소프트 12', () => assertEqual(BJ.handValue(hand('A', 'A')), { total: 12, soft: true }));
  test('A+A+9 는 소프트 21', () => assertEqual(BJ.handValue(hand('A', 'A', '9')), { total: 21, soft: true }));
  test('10+9 는 하드 19', () => assertEqual(BJ.handValue(hand('10', '9')), { total: 19, soft: false }));
  test('10+10+5 는 25 버스트', () => {
    assertEqual(BJ.handValue(hand('10', '10', '5')), { total: 25, soft: false });
    assertEqual(BJ.isBust(hand('10', '10', '5')), true);
  });
  test('A+5+5+K 는 하드 21', () => assertEqual(BJ.handValue(hand('A', '5', '5', 'K')), { total: 21, soft: false }));

  // ---------- 블랙잭 판정 ----------
  test('A+K 두 장은 블랙잭', () => assertEqual(BJ.isBlackjack(hand('A', 'K')), true));
  test('세 장으로 만든 21은 블랙잭이 아님', () => assertEqual(BJ.isBlackjack(hand('A', '5', '5')), false));
  test('10+10 은 블랙잭이 아님', () => assertEqual(BJ.isBlackjack(hand('10', '10')), false));

  // ---------- 표시 문구 ----------
  test('표시 문구: 소프트/하드/버스트/블랙잭', () => {
    assertEqual(BJ.describeHand(hand('A', '6')), 'Soft 17 (A+6)');
    assertEqual(BJ.describeHand(hand('A', '6', '2')), 'Soft 19');
    assertEqual(BJ.describeHand(hand('10', '7')), '17');
    assertEqual(BJ.describeHand(hand('10', '10', '5')), '25 Bust');
    assertEqual(BJ.describeHand(hand('A', 'K')), 'Blackjack!');
    assertEqual(BJ.describeHand([]), '');
    assertEqual(BJ.describeHand(hand('A', 'K'), true), 'Soft 21 (A+K)');   // 스플릿한 손은 블랙잭이 아님
  });

  // ---------- 딜러 규칙 ----------
  test('딜러는 16 이하에서 히트', () => {
    assertEqual(BJ.dealerShouldHit(hand('10', '6'), R), true);
    assertEqual(BJ.dealerShouldHit(hand('2', '3'), R), true);
  });
  test('딜러는 하드 17 이상에서 스탠드', () => {
    assertEqual(BJ.dealerShouldHit(hand('10', '7'), R), false);
    assertEqual(BJ.dealerShouldHit(hand('10', '10'), R), false);
  });
  test('소프트 17: H17 규칙이면 히트, S17 규칙이면 스탠드', () => {
    assertEqual(BJ.dealerShouldHit(hand('A', '6'), R), true);
    assertEqual(BJ.dealerShouldHit(hand('A', '6'), S17), false);
  });
  test('딜러는 소프트 18에서 스탠드', () => assertEqual(BJ.dealerShouldHit(hand('A', '7'), R), false));
  test('딜러가 정해진 순서의 카드를 받아 21에서 멈춤', () => {
    const shoe = { cards: hand('5', '9', '2'), next: 0, cutCard: 3 };
    const dealer = BJ.playDealer(hand('10', '6'), shoe, R);   // 16 → +5 = 21 에서 멈춤
    assertEqual(dealer.length, 3);
    assertEqual(BJ.handValue(dealer).total, 21);
    assertEqual(shoe.next, 1);
  });
  test('딜러는 A 또는 10 카드를 보일 때만 홀카드를 확인', () => {
    assertEqual(BJ.dealerShouldPeek(c('A')), true);
    assertEqual(BJ.dealerShouldPeek(c('K')), true);
    assertEqual(BJ.dealerShouldPeek(c('10')), true);
    assertEqual(BJ.dealerShouldPeek(c('9')), false);
  });

  // ---------- 지급 ----------
  test('블랙잭은 3:2 — $20 베팅이면 총 $50 돌려받음 (원금 20 + 30)', () =>
    assertEqual(BJ.settle(hand('A', 'K'), hand('10', '9'), 20, R), { result: 'blackjack', payout: 50 }));
  test('블랙잭 $15 베팅이면 총 $37.5', () =>
    assertEqual(BJ.settle(hand('A', 'K'), hand('10', '9'), 15, R), { result: 'blackjack', payout: 37.5 }));
  test('6:5 규칙이면 $20 베팅 블랙잭은 총 $44', () =>
    assertEqual(BJ.settle(hand('A', 'K'), hand('10', '9'), 20, { ...R, blackjackPayout: 1.2 }), { result: 'blackjack', payout: 44 }));
  test('둘 다 블랙잭이면 푸시', () =>
    assertEqual(BJ.settle(hand('A', 'K'), hand('A', 'Q'), 20, R), { result: 'push', payout: 20 }));
  test('딜러 블랙잭 vs 플레이어 세 장 21 → 패배', () =>
    assertEqual(BJ.settle(hand('7', '7', '7'), hand('A', 'K'), 20, R), { result: 'lose', payout: 0 }));
  test('일반 승리는 1:1 — $20 베팅이면 총 $40', () =>
    assertEqual(BJ.settle(hand('10', '10'), hand('10', '8'), 20, R), { result: 'win', payout: 40 }));
  test('딜러 버스트면 승리', () =>
    assertEqual(BJ.settle(hand('10', '5'), hand('10', '6', '9'), 20, R), { result: 'win', payout: 40 }));
  test('플레이어 버스트면 딜러도 버스트여도 패배', () =>
    assertEqual(BJ.settle(hand('10', '6', '9'), hand('10', '6', '9'), 20, R), { result: 'lose', payout: 0 }));
  test('합계가 낮으면 패배', () =>
    assertEqual(BJ.settle(hand('10', '7'), hand('10', '9'), 20, R), { result: 'lose', payout: 0 }));
  test('같은 합계는 푸시, 원금만 돌려받음', () =>
    assertEqual(BJ.settle(hand('10', '8'), hand('9', '9'), 20, R), { result: 'push', payout: 20 }));

  // ---------- 슈 ----------
  test('6덱 슈는 312장, 컷카드는 75% 지점(234)', () => {
    const shoe = BJ.createShoe(R);
    assertEqual(shoe.cards.length, 312);
    assertEqual(shoe.cutCard, 234);
    assertEqual(BJ.cardsRemaining(shoe), 312);
  });
  test('슈에는 각 카드가 덱 수만큼 들어 있음', () => {
    const shoe = BJ.createShoe(R);
    const count = {};
    for (const card of shoe.cards) {
      const key = card.rank + card.suit;
      count[key] = (count[key] || 0) + 1;
    }
    assertEqual(Object.keys(count).length, 52);
    assertEqual(Object.values(count).every((n) => n === 6), true);
  });
  test('컷카드에 도달하면 다시 섞어야 함', () => {
    const shoe = BJ.createShoe(R);
    assertEqual(BJ.needsShuffle(shoe), false);
    for (let i = 0; i < 233; i++) BJ.drawCard(shoe);
    assertEqual(BJ.needsShuffle(shoe), false);
    BJ.drawCard(shoe);
    assertEqual(BJ.needsShuffle(shoe), true);
    assertEqual(BJ.cardsRemaining(shoe), 78);
  });
  test('1덱 슈는 52장', () => assertEqual(BJ.createShoe({ ...R, decks: 1 }).cards.length, 52));

  // ---------- 베팅 검사 ----------
  test('베팅 검사: 최소/최대/잔고', () => {
    assertEqual(BJ.betProblem(0, 300, R), 'Tap chips to place your bet');
    assertEqual(BJ.betProblem(10, 300, R), 'Minimum bet is $15');
    assertEqual(BJ.betProblem(600, 1000, R), 'Maximum bet is $500');
    assertEqual(BJ.betProblem(100, 50, R), 'Not enough bankroll');
    assertEqual(BJ.betProblem(15, 300, R), null);
    assertEqual(BJ.betProblem(500, 500, R), null);
  });

  // ---------- 페어 / 스플릿 ----------
  test('같은 숫자 두 장은 페어, 10과 K도 페어', () => {
    assertEqual(BJ.isPair(hand('8', '8')), true);
    assertEqual(BJ.isPair(hand('10', 'K')), true);
    assertEqual(BJ.isPair(hand('A', 'A')), true);
    assertEqual(BJ.isPair(hand('8', '9')), false);
    assertEqual(BJ.isPair(hand('8', '8', '8')), false);
  });
  test('스플릿한 손의 A+10은 블랙잭이 아니라 그냥 21 (1:1 지급)', () => {
    assertEqual(BJ.isBlackjack(hand('A', 'K'), true), false);
    assertEqual(BJ.settle(hand('A', 'K'), hand('10', '9'), 20, R, true), { result: 'win', payout: 40 });
  });

  // ---------- 할 수 있는 행동 ----------
  const H = (cards, bet = 25, extra = {}) => BJ.makeHand(cards, bet, extra);
  test('처음 두 장: 히트/스탠드/더블 가능, 페어가 아니면 스플릿 불가', () => {
    assertEqual(BJ.availableActions(H(hand('6', '5')), 1, 275, R), { hit: true, stand: true, double: true, split: false });
  });
  test('페어면 스플릿 가능', () => {
    assertEqual(BJ.availableActions(H(hand('8', '8')), 1, 275, R).split, true);
  });
  test('잔고가 부족하면 더블/스플릿 불가', () => {
    const a = BJ.availableActions(H(hand('8', '8')), 1, 20, R);
    assertEqual(a.double, false);
    assertEqual(a.split, false);
    assertEqual(a.hit, true);
  });
  test('세 장 이상이면 더블/스플릿 불가', () => {
    const a = BJ.availableActions(H(hand('2', '3', '4')), 1, 275, R);
    assertEqual(a.double, false);
    assertEqual(a.split, false);
  });
  test('스플릿은 최대 3번(4손)까지', () => {
    assertEqual(BJ.availableActions(H(hand('8', '8'), 25, { fromSplit: true }), 3, 275, R).split, true);
    assertEqual(BJ.availableActions(H(hand('8', '8'), 25, { fromSplit: true }), 4, 275, R).split, false);
  });
  test('스플릿 후 더블: 규칙이 허용하면 가능, 아니면 불가', () => {
    const h = H(hand('6', '5'), 25, { fromSplit: true });
    assertEqual(BJ.availableActions(h, 2, 275, R).double, true);
    assertEqual(BJ.availableActions(h, 2, 275, { ...R, doubleAfterSplit: false }).double, false);
  });
  test('에이스 스플릿 후에는 카드 한 장만: 히트/더블 불가, 스탠드만', () => {
    const h = H(hand('A', '7'), 25, { fromSplit: true, splitAces: true });
    assertEqual(BJ.availableActions(h, 2, 275, R), { hit: false, stand: true, double: false, split: false });
  });
  test('에이스 스플릿 후 또 에이스: 재스플릿 허용이면 가능, 아니면 불가', () => {
    const h = H(hand('A', 'A'), 25, { fromSplit: true, splitAces: true });
    assertEqual(BJ.availableActions(h, 2, 275, R).split, true);
    assertEqual(BJ.availableActions(h, 2, 275, { ...R, resplitAces: false }).split, false);
  });

  // ---------- 인슈어런스 ----------
  test('인슈어런스 최대 금액은 베팅의 절반', () => {
    assertEqual(BJ.maxInsurance(20), 10);
    assertEqual(BJ.maxInsurance(25), 12.5);
  });
  test('인슈어런스 2:1 — $10 걸고 딜러 블랙잭이면 $30 돌려받음, 아니면 0', () => {
    assertEqual(BJ.insurancePayout(10, true), 30);
    assertEqual(BJ.insurancePayout(10, false), 0);
  });
  test('인슈어런스 걸고 딜러 블랙잭: 본 베팅 $20 잃고 보험 $10으로 $30 받아 결과는 본전', () => {
    const main = BJ.settle(hand('10', '9'), hand('A', 'K'), 20, R);
    const ins = BJ.insurancePayout(10, true);
    assertEqual(main.payout + ins - 20 - 10, 0);
  });

  // ---------- 결과 표시 ----------
  const passed = results.filter((r) => r.ok).length;
  const failed = results.length - passed;
  const summary = document.getElementById('summary');
  summary.textContent = failed === 0
    ? `✅ 모두 통과 (${passed}개)`
    : `❌ ${failed}개 실패, ${passed}개 통과`;
  summary.className = failed === 0 ? 'pass' : 'fail';

  const ul = document.getElementById('results');
  for (const r of results) {
    const li = document.createElement('li');
    li.className = r.ok ? 'pass' : 'fail';
    li.textContent = `${r.ok ? '✔' : '✘'} ${r.name}`;
    if (!r.ok) {
      const small = document.createElement('small');
      small.textContent = r.error;
      li.appendChild(small);
    }
    ul.appendChild(li);
  }
  window.__testResults = { passed, failed, results };
})();
