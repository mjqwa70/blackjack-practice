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
  const S17 = R;                                   // 기본값이 S17
  const H17 = { ...R, dealerHitsSoft17: true };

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
  test('소프트 17: S17(기본값)이면 스탠드, H17 규칙이면 히트', () => {
    assertEqual(BJ.dealerShouldHit(hand('A', '6'), S17), false);
    assertEqual(BJ.dealerShouldHit(hand('A', '6'), H17), true);
    assertEqual(BJ.dealerShouldHit(hand('A', '2', '4'), S17), false);   // 세 장 소프트 17도 같음
    assertEqual(BJ.dealerShouldHit(hand('A', '2', '4'), H17), true);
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
    assertEqual(BJ.betProblem(1600, 2000, R), 'Maximum bet is $1500');
    assertEqual(BJ.betProblem(100, 50, R), 'Not enough bankroll');
    assertEqual(BJ.betProblem(15, 300, R), null);
    assertEqual(BJ.betProblem(1500, 1500, R), null);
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
    assertEqual(BJ.availableActions(H(hand('6', '5')), 1, 275, R), { hit: true, stand: true, double: true, split: false, surrender: false });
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
    assertEqual(BJ.availableActions(h, 2, 275, R), { hit: false, stand: true, double: false, split: false, surrender: false });
  });
  test('에이스 스플릿 후 또 에이스: 재스플릿 허용이면 가능, 아니면 불가', () => {
    const h = H(hand('A', 'A'), 25, { fromSplit: true, splitAces: true });
    assertEqual(BJ.availableActions(h, 2, 275, R).split, true);
    assertEqual(BJ.availableActions(h, 2, 275, { ...R, resplitAces: false }).split, false);
  });

  test('서렌더: 규칙이 허용할 때 스플릿 안 한 처음 두 장에서만 가능', () => {
    const SUR = { ...R, surrender: true };
    assertEqual(BJ.availableActions(H(hand('10', '6')), 1, 275, SUR).surrender, true);
    assertEqual(BJ.availableActions(H(hand('10', '6')), 1, 275, R).surrender, false);
    assertEqual(BJ.availableActions(H(hand('10', '6', '2')), 1, 275, SUR).surrender, false);
    assertEqual(BJ.availableActions(H(hand('10', '6'), 25, { fromSplit: true }), 2, 275, SUR).surrender, false);
  });

  test('서렌더하면 베팅의 절반을 돌려받음', () => {
    assertEqual(BJ.surrenderRefund(20), 10);
    assertEqual(BJ.surrenderRefund(25), 12.5);
  });
  test('스플릿 최대 횟수 설정: 1번이면 두 손에서 더 못 나눔', () => {
    const ONE = { ...R, maxSplits: 1 };
    assertEqual(BJ.availableActions(H(hand('8', '8')), 1, 275, ONE).split, true);
    assertEqual(BJ.availableActions(H(hand('8', '8'), 25, { fromSplit: true }), 2, 275, ONE).split, false);
  });
  test('설정값 검사: 덱 수, 최소/최대 베팅, 시작 자금, 스플릿 횟수', () => {
    assertEqual(BJ.rulesProblem(R), null);
    assertEqual(BJ.rulesProblem({ ...R, decks: 3 }), 'Decks must be 1, 2, 4, 6 or 8');
    assertEqual(BJ.rulesProblem({ ...R, minBet: 0 }), 'Minimum bet must be at least $1');
    assertEqual(BJ.rulesProblem({ ...R, minBet: 50, maxBet: 25 }), 'Maximum bet must be at least the minimum bet');
    assertEqual(BJ.rulesProblem({ ...R, startingBankroll: 10 }), 'Starting bankroll must cover the minimum bet');
    assertEqual(BJ.rulesProblem({ ...R, maxSplits: 0 }), 'Max splits must be 1 to 3');
    assertEqual(BJ.rulesProblem({ ...R, decks: 8, dealerHitsSoft17: true, blackjackPayout: 1.2 }), null);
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

  // =====================================================================
  // 기본 전략 (strategy.js)
  // =====================================================================
  // 추천 행동만 짧게 얻는 도우미. rec('10','6', '6') → 하드 16 vs 딜러 6 의 추천
  const rec = (c1, c2, up, rulesOverride = {}, extra = {}, more = []) => {
    const rules = { ...R, ...rulesOverride };
    const cards = hand(c1, c2, ...more);
    const h = H(cards, 25, extra);
    return STRATEGY.recommend(h, c(up), extra.handCount || 1, 275, rules).action;
  };
  const code = (c1, c2, up, rulesOverride = {}) => STRATEGY.lookupCode(hand(c1, c2), c(up), { ...R, ...rulesOverride });

  test('전략표: 규칙에 따라 다른 표를 고름 (6덱 S17 기본값)', () => {
    assertEqual(STRATEGY.chartFor(R).deckKey, 'multi');
    assertEqual(STRATEGY.chartFor(R).s17Key, 's17');
    assertEqual(STRATEGY.chartFor({ ...R, decks: 8, dealerHitsSoft17: true }).s17Key, 'h17');
    assertEqual(STRATEGY.chartFor({ ...R, decks: 2 }).deckKey, 'double');
    assertEqual(STRATEGY.chartFor({ ...R, decks: 1 }).deckKey, 'single');
  });
  test('전략표: 모든 줄에 칸이 10개씩 있고 하드 4~21, 소프트 13~21, 페어 10종이 모두 있음', () => {
    for (const decks of [1, 2, 6, 8]) for (const h17 of [false, true]) {
      const chart = STRATEGY.chartFor({ ...R, decks, dealerHitsSoft17: h17 });
      for (let t = 4; t <= 21; t++) assertEqual(chart.hard[t].length, 10, `hard ${t}`);
      for (let t = 13; t <= 21; t++) assertEqual(chart.soft[t].length, 10, `soft ${t}`);
      for (const p of STRATEGY.UP) assertEqual(chart.pairs[p].length, 10, `pair ${p}`);
    }
  });
  test('손 분류: 페어 / 소프트 / 하드', () => {
    assertEqual(STRATEGY.classify(hand('8', '8')).label, '8,8');
    assertEqual(STRATEGY.classify(hand('K', '10')).label, '10,10');
    assertEqual(STRATEGY.classify(hand('A', '7')).label, 'Soft 18');
    assertEqual(STRATEGY.classify(hand('10', '6')).label, 'Hard 16');
    assertEqual(STRATEGY.classify(hand('A', '6', '10')).label, 'Hard 17');
  });

  // ----- 하드 -----
  test('하드 12: 딜러 4~6이면 스탠드, 2·3·7 이상이면 히트', () => {
    assertEqual(rec('10', '2', '4'), 'stand');
    assertEqual(rec('10', '2', '6'), 'stand');
    assertEqual(rec('10', '2', '2'), 'hit');
    assertEqual(rec('10', '2', '3'), 'hit');
    assertEqual(rec('10', '2', '7'), 'hit');
  });
  test('하드 13~16: 딜러 2~6이면 스탠드, 7 이상이면 히트', () => {
    assertEqual(rec('10', '3', '2'), 'stand');
    assertEqual(rec('10', '6', '6'), 'stand');
    assertEqual(rec('10', '6', '7'), 'hit');
    assertEqual(rec('10', '6', 'A'), 'hit');
    assertEqual(rec('9', '4', '10'), 'hit');
  });
  test('하드 17 이상은 항상 스탠드', () => {
    assertEqual(rec('10', '7', 'A'), 'stand');
    assertEqual(rec('10', '9', '6'), 'stand');
  });
  test('하드 11: 딜러 2~10이면 더블, A면 S17은 히트 / H17은 더블', () => {
    assertEqual(rec('6', '5', '2'), 'double');
    assertEqual(rec('6', '5', '10'), 'double');
    assertEqual(rec('6', '5', 'A'), 'hit');
    assertEqual(rec('6', '5', 'A', { dealerHitsSoft17: true }), 'double');
  });
  test('하드 10: 딜러 2~9면 더블, 10·A면 히트', () => {
    assertEqual(rec('6', '4', '9'), 'double');
    assertEqual(rec('6', '4', '10'), 'hit');
    assertEqual(rec('6', '4', 'A'), 'hit');
  });
  test('하드 9: 딜러 3~6이면 더블, 2는 히트 (6덱)', () => {
    assertEqual(rec('5', '4', '3'), 'double');
    assertEqual(rec('5', '4', '6'), 'double');
    assertEqual(rec('5', '4', '2'), 'hit');
    assertEqual(rec('5', '4', '7'), 'hit');
  });
  test('하드 8 이하는 항상 히트 (6덱)', () => {
    assertEqual(rec('5', '3', '5'), 'hit');
    assertEqual(rec('2', '3', '6'), 'hit');
  });
  test('더블이 안 되는 상황(세 장)에서는 표의 Dh는 히트, Ds는 스탠드로', () => {
    assertEqual(rec('6', '3', '6', {}, {}, ['2']), 'hit');        // 하드 11 세 장 → 히트
    assertEqual(rec('A', '3', '6', {}, {}, ['4']), 'stand');      // 소프트 18 세 장 (A+3+4) → 스탠드
  });

  // ----- 소프트 -----
  test('소프트 13·14: 딜러 5·6이면 더블, 아니면 히트', () => {
    assertEqual(rec('A', '2', '5'), 'double');
    assertEqual(rec('A', '3', '6'), 'double');
    assertEqual(rec('A', '2', '4'), 'hit');
    assertEqual(rec('A', '3', '7'), 'hit');
  });
  test('소프트 15·16: 딜러 4~6이면 더블', () => {
    assertEqual(rec('A', '4', '4'), 'double');
    assertEqual(rec('A', '5', '6'), 'double');
    assertEqual(rec('A', '5', '3'), 'hit');
  });
  test('소프트 17: 딜러 3~6이면 더블, 2는 히트', () => {
    assertEqual(rec('A', '6', '3'), 'double');
    assertEqual(rec('A', '6', '2'), 'hit');
    assertEqual(rec('A', '6', '7'), 'hit');
  });
  test('소프트 18: 3~6 더블, 2·7·8 스탠드, 9·10·A 히트 (S17)', () => {
    assertEqual(rec('A', '7', '3'), 'double');
    assertEqual(rec('A', '7', '6'), 'double');
    assertEqual(rec('A', '7', '2'), 'stand');
    assertEqual(rec('A', '7', '7'), 'stand');
    assertEqual(rec('A', '7', '8'), 'stand');
    assertEqual(rec('A', '7', '9'), 'hit');
    assertEqual(rec('A', '7', '10'), 'hit');
    assertEqual(rec('A', '7', 'A'), 'hit');
  });
  test('H17이면 소프트 18 vs 2 더블, 소프트 19 vs 6 더블', () => {
    const H17 = { dealerHitsSoft17: true };
    assertEqual(rec('A', '7', '2', H17), 'double');
    assertEqual(rec('A', '8', '6', H17), 'double');
    assertEqual(rec('A', '8', '6'), 'stand');
  });
  test('소프트 19 이상은 스탠드 (S17)', () => {
    assertEqual(rec('A', '8', '6'), 'stand');
    assertEqual(rec('A', '9', '10'), 'stand');
  });

  // ----- 페어 -----
  test('A,A와 8,8은 항상 스플릿', () => {
    for (const up of STRATEGY.UP) {
      assertEqual(rec('A', 'A', up), 'split', `A,A vs ${up}`);
      assertEqual(rec('8', '8', up), 'split', `8,8 vs ${up}`);
    }
  });
  test('10,10은 절대 스플릿하지 않고 스탠드, 5,5는 10으로 보고 더블', () => {
    assertEqual(rec('10', 'K', '6'), 'stand');
    assertEqual(rec('5', '5', '6'), 'double');
    assertEqual(rec('5', '5', '10'), 'hit');
  });
  test('9,9: 2~6·8·9 스플릿, 7·10·A 스탠드', () => {
    assertEqual(rec('9', '9', '6'), 'split');
    assertEqual(rec('9', '9', '8'), 'split');
    assertEqual(rec('9', '9', '7'), 'stand');
    assertEqual(rec('9', '9', '10'), 'stand');
    assertEqual(rec('9', '9', 'A'), 'stand');
  });
  test('7,7: 2~7 스플릿, 8 이상 히트', () => {
    assertEqual(rec('7', '7', '7'), 'split');
    assertEqual(rec('7', '7', '8'), 'hit');
  });
  test('6,6: DAS면 2~6 스플릿, DAS 아니면 3~6 스플릿 (2는 히트)', () => {
    assertEqual(rec('6', '6', '2'), 'split');
    assertEqual(rec('6', '6', '2', { doubleAfterSplit: false }), 'hit');
    assertEqual(rec('6', '6', '3', { doubleAfterSplit: false }), 'split');
    assertEqual(rec('6', '6', '7'), 'hit');
  });
  test('2,2·3,3: DAS면 2~7 스플릿, DAS 아니면 4~7 스플릿', () => {
    assertEqual(rec('2', '2', '2'), 'split');
    assertEqual(rec('3', '3', '3', { doubleAfterSplit: false }), 'hit');
    assertEqual(rec('3', '3', '4', { doubleAfterSplit: false }), 'split');
    assertEqual(rec('2', '2', '8'), 'hit');
  });
  test('4,4: DAS일 때만 5·6 스플릿, 아니면 히트', () => {
    assertEqual(rec('4', '4', '5'), 'split');
    assertEqual(rec('4', '4', '5', { doubleAfterSplit: false }), 'hit');
    assertEqual(rec('4', '4', '4'), 'hit');
  });
  test('스플릿을 할 수 없으면(최대 손 수, 잔고) 두 장의 합계로 판단', () => {
    // 8,8 vs 10: 스플릿이 맞지만 이미 4손이면 하드 16 → 히트
    assertEqual(rec('8', '8', '10', {}, { fromSplit: true, handCount: 4 }), 'hit');
    // 8,8 vs 6: 4손이면 하드 16 vs 6 → 스탠드
    assertEqual(rec('8', '8', '6', {}, { fromSplit: true, handCount: 4 }), 'stand');
    // A,A를 못 나누면 소프트 12 → 히트
    assertEqual(rec('A', 'A', '6', { resplitAces: false }, { fromSplit: true, splitAces: true, handCount: 2 }), 'stand'); // 에이스 한 장 규칙으론 스탠드만 가능
    const noMoney = STRATEGY.recommend(H(hand('A', 'A')), c('6'), 1, 0, R);
    assertEqual(noMoney.action, 'hit');
  });

  // ----- 서렌더 -----
  test('서렌더 허용 시: 하드 16 vs 9·10·A, 하드 15 vs 10은 서렌더. 허용 안 되면 히트', () => {
    const SUR = { surrender: true };
    assertEqual(rec('10', '6', '9', SUR), 'surrender');
    assertEqual(rec('10', '6', '10', SUR), 'surrender');
    assertEqual(rec('10', '6', 'A', SUR), 'surrender');
    assertEqual(rec('10', '5', '10', SUR), 'surrender');
    assertEqual(rec('10', '5', '9', SUR), 'hit');
    assertEqual(rec('10', '6', '10'), 'hit');
    assertEqual(rec('8', '8', '10', SUR), 'split');   // 8,8은 서렌더 대신 스플릿 (S17)
  });
  test('H17 + 서렌더: 하드 17 vs A 서렌더, 15 vs A 서렌더, 8,8 vs A 서렌더', () => {
    const X = { surrender: true, dealerHitsSoft17: true };
    assertEqual(rec('10', '7', 'A', X), 'surrender');
    assertEqual(rec('10', '5', 'A', X), 'surrender');
    assertEqual(rec('8', '8', 'A', X), 'surrender');
    assertEqual(rec('10', '7', 'A', { dealerHitsSoft17: true }), 'stand');   // 서렌더 불가면 스탠드
  });

  // ----- 덱 수에 따른 차이 -----
  test('2덱: 하드 9 vs 2 더블, 하드 11 vs A 더블, 소프트 18 vs A 스탠드(S17)', () => {
    const D2 = { decks: 2 };
    assertEqual(rec('5', '4', '2', D2), 'double');
    assertEqual(rec('6', '5', 'A', D2), 'double');
    assertEqual(rec('A', '7', 'A', D2), 'stand');
    assertEqual(rec('A', '7', 'A', { decks: 2, dealerHitsSoft17: true }), 'hit');
  });
  test('1덱: 하드 8 vs 5·6 더블, 소프트 13 vs 4 더블, 7,7 vs 10은 서렌더 아니면 스탠드', () => {
    const D1 = { decks: 1 };
    assertEqual(rec('5', '3', '5', D1), 'double');
    assertEqual(rec('5', '3', '4', D1), 'hit');
    assertEqual(rec('A', '2', '4', D1), 'double');
    assertEqual(rec('7', '7', '10', D1), 'stand');
    assertEqual(rec('7', '7', '10', { decks: 1, surrender: true }), 'surrender');
  });

  // ----- 설명과 안내 -----
  test('추천에는 상황 이름과 이유가 들어 있음', () => {
    const r = STRATEGY.recommend(H(hand('10', '6')), c('6'), 1, 275, R);
    assertEqual(r.action, 'stand');
    assertEqual(r.situation, 'Hard 16 vs 6');
    assertEqual(r.reason.includes('bust card'), true);
    const r2 = STRATEGY.recommend(H(hand('8', '8')), c('A'), 1, 275, R);
    assertEqual(r2.situation, '8,8 vs Ace');
  });
  test('인슈어런스와 이븐머니는 항상 거절을 권함', () => {
    assertEqual(STRATEGY.insuranceAdvice(false, R).startsWith('Decline insurance'), true);
    assertEqual(STRATEGY.insuranceAdvice(true, R).startsWith('Decline even money'), true);
  });
  test('전략표 화면 표기: 규칙에 따라 Ph → P/H, Rh → Rh/H 로 풀어 보여줌', () => {
    assertEqual(STRATEGY.displayCode('Ph', R), 'P');
    assertEqual(STRATEGY.displayCode('Ph', { ...R, doubleAfterSplit: false }), 'H');
    assertEqual(STRATEGY.displayCode('Rh', R), 'H');
    assertEqual(STRATEGY.displayCode('Rh', { ...R, surrender: true }), 'Rh');
    assertEqual(STRATEGY.displayCode('Dh', R), 'Dh');
    assertEqual(STRATEGY.describeRules(R), '6 decks · dealer stands on soft 17 · double after split');
  });

  // =====================================================================
  // 기록과 통계 (stats.js)
  // =====================================================================
  test('빈 기록은 모두 0', () => {
    const s = Stats.empty();
    assertEqual([s.rounds, s.hands, s.won, s.lost, s.pushed, s.blackjacks, s.net, s.decisions, s.correct], [0, 0, 0, 0, 0, 0, 0, 0, 0]);
    assertEqual(Stats.accuracy(s), null);
    assertEqual(Stats.winRate(s), null);
    assertEqual(Stats.topMistakes(s), []);
  });
  test('한 판 기록: 승리 +$25, 선택 2개 중 1개 맞음', () => {
    const s = Stats.recordRound(Stats.empty(), {
      hands: [{ result: 'win', blackjack: false }],
      net: 25,
      decisions: [
        { situation: 'Hard 16 vs 10', recommended: 'hit', chosen: 'stand', correct: false },
        { situation: 'Hard 12 vs 6', recommended: 'stand', chosen: 'stand', correct: true },
      ],
    });
    assertEqual([s.rounds, s.hands, s.won, s.lost, s.pushed, s.net], [1, 1, 1, 0, 0, 25]);
    assertEqual([s.decisions, s.correct], [2, 1]);
    assertEqual(Stats.accuracy(s), 50);
    assertEqual(Stats.topMistakes(s), [{ situation: 'Hard 16 vs 10', count: 1, recommended: 'hit', usual: 'stand' }]);
  });
  test('스플릿한 판은 손마다 따로 셈 (한 판, 두 손: 승 1 패 1)', () => {
    const s = Stats.recordRound(Stats.empty(), { hands: [{ result: 'win' }, { result: 'lose' }], net: 0, decisions: [] });
    assertEqual([s.rounds, s.hands, s.won, s.lost], [1, 2, 1, 1]);
  });
  test('블랙잭은 승리이면서 블랙잭 횟수에도 들어감', () => {
    const s = Stats.recordRound(Stats.empty(), { hands: [{ result: 'blackjack', blackjack: true }], net: 37.5, decisions: [] });
    assertEqual([s.won, s.blackjacks, s.net], [1, 1, 37.5]);
  });
  test('이븐머니(결과는 win)도 블랙잭 횟수에 들어감', () => {
    const s = Stats.recordRound(Stats.empty(), { hands: [{ result: 'win', blackjack: true }], net: 25, decisions: [] });
    assertEqual([s.won, s.blackjacks], [1, 1]);
  });
  test('여러 판을 쌓으면 손익이 합산되고 원본 기록은 바뀌지 않음', () => {
    const a = Stats.empty();
    const b = Stats.recordRound(a, { hands: [{ result: 'lose' }], net: -25, decisions: [] });
    const c = Stats.recordRound(b, { hands: [{ result: 'push' }], net: 0, decisions: [] });
    const d = Stats.recordRound(c, { hands: [{ result: 'win' }], net: 50, decisions: [] });
    assertEqual([d.rounds, d.won, d.lost, d.pushed, d.net], [3, 1, 1, 1, 25]);
    assertEqual(a.rounds, 0);
    assertEqual(b.rounds, 1);
    assertEqual(Stats.winRate(d), 50);   // 푸시는 제외: 1승 1패
  });
  test('자주 틀리는 상황은 많이 틀린 순서로, 가장 자주 고른 틀린 행동과 함께', () => {
    let s = Stats.empty();
    const wrong = (situation, chosen, recommended = 'hit') => ({ situation, recommended, chosen, correct: false });
    s = Stats.recordRound(s, { hands: [], net: 0, decisions: [wrong('Soft 18 vs 9', 'stand'), wrong('Hard 16 vs 10', 'stand')] });
    s = Stats.recordRound(s, { hands: [], net: 0, decisions: [wrong('Soft 18 vs 9', 'stand'), wrong('Soft 18 vs 9', 'double')] });
    s = Stats.recordRound(s, { hands: [], net: 0, decisions: [wrong('8,8 vs 10', 'hit', 'split')] });
    const top = Stats.topMistakes(s);
    assertEqual(top.length, 3);
    assertEqual(top[0], { situation: 'Soft 18 vs 9', count: 3, recommended: 'hit', usual: 'stand' });
    assertEqual(top[1].count, 1);
    assertEqual(Stats.topMistakes(s, 1).length, 1);
    assertEqual(Stats.accuracy(s), 0);
  });
  test('깨진 저장값을 불러와도 안전하게 빈 기록으로 채움', () => {
    assertEqual(Stats.normalize(null).rounds, 0);
    assertEqual(Stats.normalize({ rounds: 'abc', net: 10 }).rounds, 0);
    assertEqual(Stats.normalize({ rounds: 'abc', net: 10 }).net, 10);
    assertEqual(Stats.normalize({ mistakes: 'bad' }).mistakes, {});
  });
  test('인슈어런스 선택도 정확도에 포함됨', () => {
    const s = Stats.recordRound(Stats.empty(), { hands: [{ result: 'push' }], net: 0, decisions: [
      { situation: 'Insurance offer', recommended: 'decline', chosen: 'take', correct: false },
    ] });
    assertEqual(Stats.accuracy(s), 0);
    assertEqual(Stats.topMistakes(s)[0].situation, 'Insurance offer');
  });

  // ---------- 기록 백업 ----------
  test('기록을 백업 글자열로 내보냈다가 다시 가져오면 같은 기록', () => {
    const s = Stats.recordRound(Stats.empty(), { hands: [{ result: 'win' }, { result: 'lose' }], net: 12.5, decisions: [
      { situation: 'Hard 16 vs 10', recommended: 'hit', chosen: 'stand', correct: false },
      { situation: 'Hard 11 vs 6', recommended: 'double', chosen: 'double', correct: true },
    ] });
    const text = Stats.toBackup(s, new Date(2026, 11, 19, 21, 0));   // 기기 시간 기준 2026-12-19 저녁
    assertEqual(JSON.parse(text).app, 'blackjack-practice');
    assertEqual(JSON.parse(text).exported, '2026-12-19');
    assertEqual(Stats.fromBackup(text), s);
  });
  test('기록 객체를 그대로 붙여 넣어도 가져올 수 있음', () => {
    assertEqual(Stats.fromBackup('{"rounds": 3, "won": 2, "net": 40}').won, 2);
    assertEqual(Stats.fromBackup('  {"rounds": 3}  ').rounds, 3);
  });
  test('백업이 아닌 글자는 거부함', () => {
    assertEqual(Stats.fromBackup('hello'), null);
    assertEqual(Stats.fromBackup(''), null);
    assertEqual(Stats.fromBackup('{"a":1}'), null);
    assertEqual(Stats.fromBackup('{"app":"other-app","type":"stats","stats":{"rounds":1}}'), null);
    assertEqual(Stats.fromBackup('{"app":"blackjack-practice","type":"rules","stats":{"rounds":1}}'), null);
    assertEqual(Stats.fromBackup(null), null);
  });

  // ---------- 첫 실행 테이블 설정 (BJ.tableSetup) ----------
  test('테이블 설정: 미니멈 $15, 자금 $500이면 기본 규칙 그대로 (최대 $1,500 유지)', () => {
    const r = BJ.tableSetup(15, 500, BJ.DEFAULT_RULES);
    assertEqual(r.issue, undefined);
    assertEqual([r.rules.minBet, r.rules.maxBet, r.rules.startingBankroll], [15, 1500, 500]);
    assertEqual(r.rules.decks, 6, '다른 규칙은 그대로');
  });
  test('테이블 설정: 미니멈이 크면 최대 베팅을 100배로 올린다 ($50 → $5,000, $1,000 → $100,000)', () => {
    assertEqual(BJ.tableSetup(50, 5000, BJ.DEFAULT_RULES).rules.maxBet, 5000);
    assertEqual(BJ.tableSetup(1000, 20000, BJ.DEFAULT_RULES).rules.maxBet, 100000);
    assertEqual(BJ.tableSetup(5, 500, BJ.DEFAULT_RULES).rules.maxBet, 1500, '작은 미니멈은 최대를 내리지 않음');
  });
  test('테이블 설정: 자금이 미니멈보다 적거나 값이 이상하면 issue를 돌려준다', () => {
    assertEqual(BJ.tableSetup(25, 20, BJ.DEFAULT_RULES).issue, 'bankroll');
    assertEqual(BJ.tableSetup(0, 500, BJ.DEFAULT_RULES).issue, 'minBet');
    assertEqual(BJ.tableSetup(NaN, 500, BJ.DEFAULT_RULES).issue, 'minBet');
  });
  test('테이블 설정: 결과는 저장해도 되는 규칙이다 (rulesProblem 없음)', () => {
    for (const [m, b] of [[15, 500], [25, 1000], [50, 2000], [100, 3000], [200, 5000], [500, 10000], [1000, 20000]]) {
      assertEqual(BJ.rulesProblem(BJ.tableSetup(m, b, BJ.DEFAULT_RULES).rules), null, `${m}/${b}`);
    }
  });
  test('첫 실행 설정 글자(setup.*)가 영어·한국어에 다 있다', () => {
    for (const key of ['setup.summary']) {
      assertEqual(typeof I18N.STRINGS.en[key], 'string', 'en ' + key);
      assertEqual(typeof I18N.STRINGS.ko[key], 'string', 'ko ' + key);
    }
    for (const key of ['setup.title', 'setup.sub', 'setup.min', 'setup.bankroll', 'setup.other', 'setup.start']) {
      assertEqual(typeof I18N.STRINGS.ko[key], 'string', 'ko ' + key);
    }
    I18N.setLang('ko');
    assertEqual(I18N.t('tour.1.text', { min: '$25' }).includes('최소 $25'), true, '투어 1번에 고른 미니멈이 들어감');
    I18N.setLang('en');
  });

  // ---------- 칩 종류 (BJ.chipSet) ----------
  test('칩 종류: 미니멈에 따라 바뀐다 ($15 → 1/5/25/100, $50 → 5/25/100/500, $200 → 25/100/500/1000, $1000 → 100/500/1000/5000)', () => {
    assertEqual(BJ.chipSet(15), [1, 5, 25, 100]);
    assertEqual(BJ.chipSet(25), [1, 5, 25, 100]);
    assertEqual(BJ.chipSet(50), [5, 25, 100, 500]);
    assertEqual(BJ.chipSet(100), [5, 25, 100, 500]);
    assertEqual(BJ.chipSet(200), [25, 100, 500, 1000]);
    assertEqual(BJ.chipSet(500), [25, 100, 500, 1000]);
    assertEqual(BJ.chipSet(1000), [100, 500, 1000, 5000]);
  });
  test('칩 종류: 어떤 미니멈이든 칩으로 정확히 미니멈을 만들 수 있다', () => {
    for (const m of [15, 25, 50, 100, 200, 500, 1000]) {
      const smallest = Math.min(...BJ.chipSet(m));
      assertEqual(m % smallest, 0, `$${m} 테이블의 가장 작은 칩 $${smallest}`);
    }
  });

  // ---------- 다국어 (i18n.js) ----------
  const EN = I18N.STRINGS.en, KO = I18N.STRINGS.ko;

  test('t()는 {변수}를 채우고, 없는 키는 영어 → 대체 글 → 키 순서로 찾는다', () => {
    I18N.setLang('ko');
    assertEqual(I18N.t('shoe.info', { decks: 6, n: 312 }), '6덱 슈 · 312장 남음');
    assertEqual(I18N.t('없는키'), '없는키');
    assertEqual(I18N.t('없는키', {}, '대체'), '대체');
    assertEqual(I18N.t('reason.hit.low', { total: 9 }), '9은 버스트할 수 없습니다. 한 장 받으세요.');
    I18N.setLang('en');
    assertEqual(I18N.t('shoe.info', { decks: 6, n: 312 }), '6-deck shoe · 312 left');
    assertEqual(I18N.t('reason.hit.low', { total: 9 }, STRATEGY.REASONS['hit.low']), "9 can't bust. Take a card.");
    assertEqual(I18N.getLang(), 'en');
    I18N.setLang('xx');
    assertEqual(I18N.getLang(), 'en', '모르는 언어는 영어로');
  });

  test('영어에 있는 진행 중 글자는 모두 한국어에도 있다', () => {
    const missing = Object.keys(EN).filter((k) => !(k in KO));
    assertEqual(missing, []);
  });

  test('기본 전략 설명(REASONS)마다 한국어 번역이 있고, 영어 원문과 같은 변수를 쓴다', () => {
    const vars = (text) => (text.match(/\{[a-z]+\}/g) || []).sort();
    for (const [key, en] of Object.entries(STRATEGY.REASONS)) {
      const ko = KO['reason.' + key];
      assertEqual(typeof ko, 'string', key);
      // 영어에 있는 변수는 한국어에도 다 있어야 함 (한국어가 안 쓰는 변수는 있어도 됨)
      for (const v of vars(en)) assertEqual(ko.includes(v), true, `${key} ${v}`);
    }
  });

  test('recommend()는 설명 키와 변수를 함께 준다', () => {
    const r = STRATEGY.recommend(BJ.makeHand(hand('10', '6'), 15), c('6'), 1, 300, R);
    assertEqual(r.reasonKey, 'stand.bustCard');
    assertEqual(r.reasonVars, { total: 16, up: '6', action: 'Stand' });
    assertEqual(r.reasonNotes, []);
    assertEqual(r.reason, STRATEGY.REASONS['stand.bustCard'].replace('{up}', '6'));
    // 세 장짜리 11은 더블이 안 되니 히트 + 덧붙임
    const r2 = STRATEGY.recommend(BJ.makeHand(hand('3', '4', '4'), 15), c('6'), 1, 300, R);
    assertEqual(r2.action, 'hit');
    assertEqual(r2.reasonNotes, ['note.doubleFirstTwo']);
    assertEqual(r2.reason.endsWith('(Double is only allowed on the first two cards.)'), true);
  });

  test('betIssue / rulesIssue 코드는 영어 문장과 짝이 맞는다', () => {
    assertEqual(BJ.betIssue(0, 300, R), { code: 'none' });
    assertEqual(BJ.betIssue(10, 300, R), { code: 'min', amount: 15 });
    assertEqual(BJ.betIssue(1600, 2000, R), { code: 'max', amount: 1500 });
    assertEqual(BJ.betIssue(100, 50, R), { code: 'bankroll' });
    assertEqual(BJ.betIssue(15, 300, R), null);
    for (const code of ['none', 'min', 'max', 'bankroll']) assertEqual(typeof KO['bet.' + code], 'string', code);
    assertEqual(BJ.rulesIssue(R), null);
    assertEqual(BJ.rulesIssue({ ...R, decks: 3 }), 'decks');
    assertEqual(BJ.rulesIssue({ ...R, maxSplits: 0 }), 'splits');
    for (const code of ['decks', 'minBet', 'maxBet', 'bankroll', 'splits']) {
      assertEqual(typeof EN['rule.' + code], 'string', code);
      assertEqual(typeof KO['rule.' + code], 'string', code);
    }
  });

  test('자리표시자 없이 쓰는 키 묶음이 두 언어에 다 있다', () => {
    const keys = [
      ...['hit', 'stand', 'double', 'split', 'surrender', 'decline', 'take'].map((a) => 'action.' + a),
      ...['H', 'S', 'Dh', 'Ds', 'P', 'Rh', 'Rs', 'Rp'].map((c) => 'legend.' + c),
      ...['on', 'hint', 'off'].map((m) => 'coach.' + m),
      ...['blackjack', 'win', 'lose', 'push', 'youWin', 'youLose', 'breakEven', 'surrender', 'evenMoney'].map((r) => 'result.' + r),
      ...[1, 2, 3, 4, 5, 6].flatMap((i) => [`tour.${i}.title`, `tour.${i}.text`]),
    ];
    for (const k of keys) { assertEqual(typeof EN[k], 'string', k); assertEqual(typeof KO[k], 'string', k); }
  });

  test('봇의 선택: 실수 확률 0이면 항상 기본 전략, 실수하면 흔한 반대 선택', () => {
    const all = { hit: true, stand: true, double: true, split: true, surrender: false };
    const never = () => 0.99, always = () => 0;
    assertEqual(STRATEGY.botAction('hit', all, 12, 0, always), 'hit', '확률 0');
    assertEqual(STRATEGY.botAction('hit', all, 12, 0.15, never), 'hit', '난수가 확률보다 크면 그대로');
    assertEqual(STRATEGY.botAction('hit', all, 12, 0.15, always), 'stand');
    assertEqual(STRATEGY.botAction('stand', all, 17, 0.15, always), 'hit');
    assertEqual(STRATEGY.botAction('double', all, 11, 0.15, always), 'hit');
    assertEqual(STRATEGY.botAction('split', all, 16, 0.15, always), 'hit', '8,8은 16 → 히트');
    assertEqual(STRATEGY.botAction('split', all, 18, 0.15, always), 'stand', '9,9는 18 → 스탠드');
    assertEqual(STRATEGY.botAction('surrender', all, 16, 0.15, always), 'hit');
    // 대신 할 행동이 불가능하면 기본 전략대로
    assertEqual(STRATEGY.botAction('hit', { hit: true, stand: false }, 12, 1, always), 'hit');
  });

  test('봇과 자리 안내 글자가 두 언어에 다 있다', () => {
    const keys = [
      ...['playing', 'hit', 'stand', 'double', 'split', 'surrender', 'bust', 'blackjack'].map((a) => 'bot.' + a),
      'seat.n', 'seat.you',
    ];
    for (const k of keys) { assertEqual(typeof EN[k], 'string', k); assertEqual(typeof KO[k], 'string', k); }
  });

  // ---------- 약점 집중 연습 (드릴) ----------
  const DRILL_RULES = BJ.DEFAULT_RULES;
  const sitOf = (c) => STRATEGY.recommend(BJ.makeHand(c.player, 15), c.up, 1, 300, DRILL_RULES).situation;
  test('드릴: Hard 16 vs 10 → 에이스 없는 두 장 합 16, 페어 아님, 딜러 10, 딜러는 블랙잭 아님', () => {
    for (let i = 0; i < 40; i++) {
      const c = STRATEGY.drillCards('Hard 16 vs 10');
      assertEqual(sitOf(c), 'Hard 16 vs 10');
      assertEqual(BJ.isPair(c.player), false);
      assertEqual(BJ.cardValue(c.up), 10);
      assertEqual(BJ.isBlackjack([c.up, c.hole]), false);
    }
  });
  test('드릴: Soft 18 vs 9 → A+7, 딜러 9', () => {
    const c = STRATEGY.drillCards('Soft 18 vs 9');
    assertEqual(sitOf(c), 'Soft 18 vs 9');
    assertEqual(c.player.some((x) => x.rank === 'A'), true);
    assertEqual(c.up.rank, '9');
  });
  test('드릴: 8,8 vs 6 → 8 두 장, 딜러 6', () => {
    const c = STRATEGY.drillCards('8,8 vs 6');
    assertEqual(sitOf(c), '8,8 vs 6');
    assertEqual([c.player[0].rank, c.player[1].rank, c.up.rank], ['8', '8', '6']);
  });
  test('드릴: 딜러 A를 보이는 상황은 엎은 카드가 10이 아님 (블랙잭으로 끝나지 않게)', () => {
    for (let i = 0; i < 40; i++) {
      for (const sit of ['Hard 11 vs Ace', 'A,A vs Ace', 'Insurance offer', 'Even money offer']) {
        const c = STRATEGY.drillCards(sit);
        assertEqual(c.up.rank, 'A', sit);
        assertEqual(BJ.isBlackjack([c.up, c.hole]), false, sit);
      }
    }
  });
  test('드릴: 인슈어런스 제안은 내 손이 블랙잭이 아니고, 이븐 머니 제안은 블랙잭', () => {
    for (let i = 0; i < 40; i++) {
      assertEqual(BJ.isBlackjack(STRATEGY.drillCards('Insurance offer').player), false);
      assertEqual(BJ.isBlackjack(STRATEGY.drillCards('Even money offer').player), true);
    }
  });
  test('드릴: 만들 수 없는 상황은 null (Hard 4, Hard 20, Soft 21, 엉뚱한 글자)', () => {
    for (const sit of ['Hard 4 vs 6', 'Hard 20 vs 6', 'Soft 21 vs 6', 'Soft 12 vs 6', 'banana']) assertEqual(STRATEGY.drillCards(sit), null, sit);
  });
  test('드릴: 대표 상황 목록은 전부 만들 수 있고 상황 이름이 그대로 다시 나온다', () => {
    for (const sit of STRATEGY.DRILL_CLASSICS) {
      const c = STRATEGY.drillCards(sit);
      assertEqual(c !== null, true, sit);
      assertEqual(sitOf(c), sit);
    }
  });
  test('드릴 판은 승패·손익 기록에 안 들어가고 선택만 기록된다', () => {
    const s = Stats.recordRound(Stats.empty(), {
      hands: [{ result: 'lose' }], net: -15, drill: true,
      decisions: [{ situation: 'Hard 16 vs 10', recommended: 'hit', chosen: 'stand', correct: false }],
    });
    assertEqual([s.rounds, s.hands, s.lost, s.net], [0, 0, 0, 0]);
    assertEqual([s.decisions, s.correct], [1, 0]);
    assertEqual(Stats.topMistakes(s).length, 1);
  });
  test('드릴 안내 글자가 두 언어에 다 있다', () => {
    for (const k of ['drill.yourMistakes', 'drill.classic', 'drill.noMistakes', 'drill.start', 'drill.startEmpty', 'drill.fromStats', 'drill.bar', 'drill.score', 'drill.next',
      'drill.pickMine', 'drill.pickMineSub', 'drill.pickClassic', 'drill.pickClassicSub', 'drill.pickCustom',
      'sitp.hard', 'sitp.soft', 'sitp.pair', 'sitp.pairOf', 'sitp.pairAces', 'sitp.insurance', 'sitp.evenMoney', 'result.nudge', 'result.nudgeBtn']) {
      assertEqual(typeof EN[k], 'string', k); assertEqual(typeof KO[k], 'string', k);
    }
  });

  test('기기 언어가 없으면 영어', () => {
    // Node(터미널)에서는 navigator가 없음. 브라우저에서는 그 기기 언어가 en/ko 중 하나로 나옴
    assertEqual(I18N.LANGS.includes(I18N.detect()), true);
  });

  // 파일 내용은 터미널 실행기(run_tests.js)만 넘겨줌. 브라우저에서는 이 묶음을 건너뜀
  if (typeof __files !== 'undefined') {
    test('index.html의 data-i18n 키마다 한국어 번역이 있다', () => {
      const html = __files['index.html'];
      const keys = [...html.matchAll(/data-i18n(?:-aria|-placeholder)?="([A-Za-z0-9.]+)"/g)].map((m) => m[1]);
      assertEqual(keys.length > 100, true, '키 개수');
      const missing = [...new Set(keys)].filter((k) => !(k in KO));
      assertEqual(missing, []);
    });
    test('app.js가 쓰는 t(\'키\')는 영어와 한국어에 다 있다', () => {
      const js = __files['app.js'];
      // t('bet.' + code)처럼 뒤를 붙여 만드는 키는 위의 묶음 테스트에서 따로 확인
      const keys = [...js.matchAll(/\bt\('([^']+)'/g)].map((m) => m[1]).filter((k) => !k.endsWith('.'));
      assertEqual(keys.length > 60, true, '키 개수');
      const missing = [...new Set(keys)].filter((k) => !(k in EN) || !(k in KO));
      assertEqual(missing, []);
      // tf('ins.…')는 영어 원문을 넘기므로 한국어만 있으면 됨
      const tfKeys = [...js.matchAll(/\btf\('([^']+)'/g)].map((m) => m[1]);
      assertEqual(tfKeys.filter((k) => !k.endsWith('.') && !(k in KO)), []);
    });
    test('한국어 고정 글자는 영어 원문과 같은 HTML 태그를 쓴다 (<b>, <strong>, <em>, <small>)', () => {
      const html = __files['index.html'];
      const tags = (text) => (text.match(/<\/?(b|strong|em|small)>/g) || []).sort();
      let count = 0;
      for (const m of html.matchAll(/<(\w+)[^>]*data-i18n="([A-Za-z0-9.]+)"[^>]*>([\s\S]*?)<\/\1>/g)) {
        const key = m[2], en = m[3];
        count += 1;
        if (!(key in KO)) continue;
        assertEqual(tags(KO[key]), tags(en), key);
      }
      assertEqual(count > 100, true, '검사한 요소 수');
    });
  }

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
