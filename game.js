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
    dealerHitsSoft17: true,   // 딜러가 소프트 17에서 히트
    blackjackPayout: 1.5,     // 3:2 지급
    minBet: 15,
    maxBet: 500,
    startingBankroll: 300,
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

  function isBlackjack(cards) {
    return cards.length === 2 && handValue(cards).total === 21;
  }

  function isBust(cards) {
    return handValue(cards).total > 21;
  }

  // 화면 표시용 문구. 예: "17", "Soft 17 (A+6)", "25 Bust", "Blackjack!"
  function describeHand(cards) {
    if (cards.length === 0) return '';
    const { total, soft } = handValue(cards);
    if (total > 21) return `${total} Bust`;
    if (isBlackjack(cards)) return 'Blackjack!';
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
  function settle(playerCards, dealerCards, bet, rules) {
    const playerBJ = isBlackjack(playerCards);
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

  // ---------- 베팅 검사 ----------
  // 베팅할 수 있으면 null, 아니면 이유 문자열을 돌려줌
  function betProblem(bet, bankroll, rules) {
    if (bet <= 0) return 'Tap chips to place your bet';
    if (bet < rules.minBet) return `Minimum bet is $${rules.minBet}`;
    if (bet > rules.maxBet) return `Maximum bet is $${rules.maxBet}`;
    if (bet > bankroll) return 'Not enough bankroll';
    return null;
  }

  return {
    SUITS, RANKS, DEFAULT_RULES,
    cardValue, isTenValue,
    createShoe, drawCard, cardsRemaining, needsShuffle,
    handValue, isBlackjack, isBust, describeHand,
    dealerShouldHit, playDealer, dealerShouldPeek,
    settle, betProblem,
  };
})();
