// =====================================================================
// game.js — 블랙잭 규칙 계산 (화면과 무관한 순수 로직)
// 카드, 슈(shoe), 손의 합계, 딜러 규칙, 승패 판정과 지급액을 담당합니다.
// 화면(DOM)을 전혀 건드리지 않으므로 tests.html에서 그대로 검증할 수 있습니다.
// =====================================================================
const BJ = (() => {
  const SUITS = ['♠', '♥', '♦', '♣'];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  // 기본 규칙 (기획서의 기본값). 나중에 설정 화면에서 바꿀 수 있게 한곳에 모아둠.
  const DEFAULT_RULES = {
    decks: 6,
    penetration: 0.75,        // 슈의 75%를 쓰면 다시 섞기
    dealerHitsSoft17: false,  // 딜러가 소프트 17에서 스탠드 (S17, 기본값). true면 히트(H17)
    blackjackPayout: 1.5,     // 3:2 지급
    minBet: 15,
    maxBet: 1500,            // 미니멈의 100배 (요즘 $15 테이블의 흔한 맥시멈)
    startingBankroll: 500,
    doubleAfterSplit: true,   // 스플릿 후 더블다운 허용
    maxSplits: 3,             // 최대 3번 스플릿 = 최대 4손
    splitAcesOneCard: true,   // 에이스 스플릿 후 카드 한 장만
    resplitAces: true,        // 에이스를 다시 스플릿할 수 있는지
    surrender: false,         // 서렌더(처음 두 장에서 베팅 절반만 잃고 포기) 허용 여부
  };

  // ---------- 카드 ----------
  function cardValue(card) {
    if (card.rank === 'A') return 11;
    if (card.rank === 'J' || card.rank === 'Q' || card.rank === 'K') return 10;
    return parseInt(card.rank, 10);
  }

  function isTenValue(card) {
    return cardValue(card) === 10;
  }

  // ---------- 슈 ----------
  function shuffle(cards, rng) {
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
  }

  function createShoe(rules, rng = Math.random) {
    const cards = [];
    for (let d = 0; d < rules.decks; d++) {
      for (const suit of SUITS) {
        for (const rank of RANKS) cards.push({ rank, suit });
      }
    }
    shuffle(cards, rng);
    return {
      cards,
      next: 0,                                              // 다음에 나갈 카드 위치
      cutCard: Math.floor(cards.length * rules.penetration), // 여기까지 쓰면 다시 섞기
    };
  }

  function drawCard(shoe) {
    if (shoe.next >= shoe.cards.length) throw new Error('The shoe is empty');
    return shoe.cards[shoe.next++];
  }

  function cardsRemaining(shoe) {
    return shoe.cards.length - shoe.next;
  }

  function needsShuffle(shoe) {
    return shoe.next >= shoe.cutCard;
  }

  // ---------- 손(hand) ----------
  // 에이스는 11로 세다가 21을 넘으면 1로 바꿔 셉니다.
  // soft = 에이스 하나가 아직 11로 계산되고 있는 상태
  function handValue(cards) {
    let total = 0;
    let aces = 0;
    for (const c of cards) {
      total += cardValue(c);
      if (c.rank === 'A') aces++;
    }
    while (total > 21 && aces > 0) {
      total -= 10;
      aces--;
    }
    return { total, soft: aces > 0 };
  }

  function isBlackjack(cards, fromSplit = false) {
    return !fromSplit && cards.length === 2 && handValue(cards).total === 21;
  }

  // 같은 값 두 장인지 (10, J, Q, K는 모두 10으로 봐서 서로 스플릿 가능)
  function isPair(cards) {
    return cards.length === 2 && cardValue(cards[0]) === cardValue(cards[1]);
  }

  function isBust(cards) {
    return handValue(cards).total > 21;
  }

  // 화면 표시용 문구. 예: "17", "Soft 17 (A+6)", "25 Bust", "Blackjack!"
  function describeHand(cards, fromSplit = false) {
    if (cards.length === 0) return '';
    const { total, soft } = handValue(cards);
    if (total > 21) return `${total} Bust`;
    if (isBlackjack(cards, fromSplit)) return 'Blackjack!';
    if (!soft) return `${total}`;
    if (cards.length === 2) {
      const other = cards.find((c) => c.rank !== 'A');
      return `Soft ${total} (A+${other ? other.rank : 'A'})`;
    }
    return `Soft ${total}`;
  }

  // ---------- 딜러 ----------
  function dealerShouldHit(cards, rules) {
    const { total, soft } = handValue(cards);
    if (total < 17) return true;
    if (total === 17 && soft && rules.dealerHitsSoft17) return true;
    return false;
  }

  // 딜러가 규칙대로 끝까지 카드를 받음 (테스트용. 화면에서는 한 장씩 애니메이션으로 진행)
  function playDealer(dealerCards, shoe, rules) {
    while (dealerShouldHit(dealerCards, rules)) dealerCards.push(drawCard(shoe));
    return dealerCards;
  }

  // 딜러가 A나 10을 보이면 홀카드를 확인(peek)해야 함
  function dealerShouldPeek(upCard) {
    return cardValue(upCard) >= 10;
  }

  // ---------- 승패와 지급 ----------
  // payout = 플레이어에게 돌아오는 총액 (원금 포함). 졌으면 0.
  // 예: $20 베팅으로 블랙잭 → 20 + 30 = 50 돌려받음
  function settle(playerCards, dealerCards, bet, rules, fromSplit = false) {
    const playerBJ = isBlackjack(playerCards, fromSplit);
    const dealerBJ = isBlackjack(dealerCards);

    if (playerBJ && dealerBJ) return { result: 'push', payout: bet };
    if (playerBJ) return { result: 'blackjack', payout: bet + bet * rules.blackjackPayout };
    if (dealerBJ) return { result: 'lose', payout: 0 };

    const p = handValue(playerCards).total;
    const d = handValue(dealerCards).total;
    if (p > 21) return { result: 'lose', payout: 0 };
    if (d > 21) return { result: 'win', payout: bet * 2 };
    if (p > d) return { result: 'win', payout: bet * 2 };
    if (p < d) return { result: 'lose', payout: 0 };
    return { result: 'push', payout: bet };
  }

  // ---------- 플레이어 손(hand) 객체 ----------
  // cards: 카드들, bet: 이 손의 베팅, fromSplit: 스플릿으로 생긴 손인지,
  // splitAces: 에이스를 나눠서 생긴 손인지, doubled: 더블다운 했는지, done: 더 행동할 수 없는지
  function makeHand(cards, bet, extra = {}) {
    return { cards, bet, fromSplit: false, splitAces: false, doubled: false, done: false, ...extra };
  }

  // 지금 이 손에서 할 수 있는 행동. bankroll = 베팅이 빠진 뒤 남은 잔고
  function availableActions(hand, handCount, bankroll, rules) {
    const twoCards = hand.cards.length === 2;
    const afford = bankroll >= hand.bet;
    const oneCardOnly = hand.splitAces && rules.splitAcesOneCard;

    const split = twoCards && isPair(hand.cards) && afford
      && handCount < rules.maxSplits + 1
      && (!hand.splitAces || rules.resplitAces);

    if (oneCardOnly) {
      // 에이스 스플릿 후에는 카드 한 장만: 다시 스플릿하거나 스탠드만 가능
      return { hit: false, stand: true, double: false, split, surrender: false };
    }
    const double = twoCards && afford && (!hand.fromSplit || rules.doubleAfterSplit);
    // 서렌더는 규칙이 허용할 때, 스플릿하지 않은 처음 두 장에서만
    const surrender = !!rules.surrender && twoCards && !hand.fromSplit && handCount === 1;
    return { hit: true, stand: true, double, split, surrender };
  }

  // 인슈어런스 최대 금액 = 베팅의 절반
  function maxInsurance(bet) {
    return bet / 2;
  }

  // 인슈어런스 지급: 딜러 블랙잭이면 2:1 (원금 포함 3배 돌려받음), 아니면 0
  function insurancePayout(insuranceBet, dealerHasBlackjack) {
    return dealerHasBlackjack ? insuranceBet * 3 : 0;
  }

  // 서렌더: 베팅의 절반을 돌려받고 그 손을 포기
  function surrenderRefund(bet) {
    return bet / 2;
  }

  // 설정값이 말이 되는지 검사. 문제가 없으면 null, 있으면 문제 코드 (화면은 코드를 언어에 맞게 바꿔 보여줌)
  function rulesIssue(rules) {
    if (![1, 2, 4, 6, 8].includes(rules.decks)) return 'decks';
    if (!(rules.minBet >= 1)) return 'minBet';
    if (!(rules.maxBet >= rules.minBet)) return 'maxBet';
    if (!(rules.startingBankroll >= rules.minBet)) return 'bankroll';
    if (!(rules.maxSplits >= 1 && rules.maxSplits <= 3)) return 'splits';
    return null;
  }
  const RULE_PROBLEMS = {
    decks: 'Decks must be 1, 2, 4, 6 or 8',
    minBet: 'Minimum bet must be at least $1',
    maxBet: 'Maximum bet must be at least the minimum bet',
    bankroll: 'Starting bankroll must cover the minimum bet',
    splits: 'Max splits must be 1 to 3',
  };
  // 같은 검사, 영어 문장으로
  function rulesProblem(rules) {
    const code = rulesIssue(rules);
    return code ? RULE_PROBLEMS[code] : null;
  }

  // ---------- 첫 실행: 테이블 미니멈과 시작 자금 고르기 ----------
  // 고른 값으로 새 규칙을 만듦. 최대 베팅은 미니멈의 100배보다 작아지지 않게 올려줌
  // (예: 미니멈 $50이면 최대 $5,000). 값이 이상하면 { issue } (rulesIssue의 코드)
  function tableSetup(minBet, bankroll, rules) {
    const next = { ...rules, minBet, startingBankroll: bankroll, maxBet: Math.max(rules.maxBet, minBet * 100) };
    const issue = rulesIssue(next);
    return issue ? { issue } : { rules: next };
  }

  // ---------- 칩 종류 ----------
  // 테이블 미니멈에 맞는 칩 4가지 (실제 카지노 관례: $15~$25 테이블은 빨강/초록, 고액은 검정/보라/주황)
  function chipSet(minBet) {
    if (minBet < 50) return [1, 5, 25, 100];
    if (minBet < 200) return [5, 25, 100, 500];
    if (minBet < 1000) return [25, 100, 500, 1000];
    return [100, 500, 1000, 5000];
  }

  // ---------- 베팅 검사 ----------
  // 베팅할 수 있으면 null, 아니면 { code, amount } (code: none | min | max | bankroll)
  function betIssue(bet, bankroll, rules) {
    if (bet <= 0) return { code: 'none' };
    if (bet < rules.minBet) return { code: 'min', amount: rules.minBet };
    if (bet > rules.maxBet) return { code: 'max', amount: rules.maxBet };
    if (bet > bankroll) return { code: 'bankroll' };
    return null;
  }
  // 같은 검사, 영어 문장으로
  function betProblem(bet, bankroll, rules) {
    const issue = betIssue(bet, bankroll, rules);
    if (!issue) return null;
    return {
      none: 'Tap chips to place your bet',
      min: `Minimum bet is $${issue.amount}`,
      max: `Maximum bet is $${issue.amount}`,
      bankroll: 'Not enough bankroll',
    }[issue.code];
  }

  return {
    SUITS, RANKS, DEFAULT_RULES,
    cardValue, isTenValue,
    createShoe, drawCard, cardsRemaining, needsShuffle,
    handValue, isBlackjack, isPair, isBust, describeHand,
    makeHand, availableActions, maxInsurance, insurancePayout, surrenderRefund,
    dealerShouldHit, playDealer, dealerShouldPeek,
    settle, betProblem, betIssue, rulesProblem, rulesIssue, tableSetup, chipSet,
  };
})();
