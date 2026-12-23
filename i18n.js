// =====================================================================
// i18n.js — 다국어 (영어 / 한국어)
//
// 두 종류의 글자가 있습니다.
//  1) 화면에 고정된 글자 (index.html): 요소에 data-i18n="키"를 붙여 둡니다.
//     영어는 HTML에 적힌 그대로 쓰고, 다른 언어는 아래 STRINGS에서 같은 키로 찾아 바꿉니다.
//  2) 진행 중에 만들어지는 글자 (app.js): t('키', {변수})로 가져옵니다.
//     영어와 한국어 둘 다 STRINGS에 있습니다. {amount}처럼 중괄호 자리에 변수가 들어갑니다.
//
// 기본 전략 설명(strategy.js의 REASONS)은 영어 원문이 strategy.js에 있고,
// 여기에는 'reason.키'로 한국어만 둡니다. app.js가 tf()로 영어 원문을 대체 텍스트로 넘깁니다.
// =====================================================================
const I18N = (() => {
  const LANGS = ['en', 'ko'];
  const NAMES = { en: 'English', ko: '한국어' };

  const STRINGS = {
    // ------------------------------------------------------------------
    // 영어: 진행 중에 만들어지는 글자만 (고정 글자는 index.html에 있음)
    // ------------------------------------------------------------------
    en: {
      'app.title': 'Ace Blackjack Trainer',
      'coach.on': 'Coach: On', 'coach.hint': 'Coach: Hints', 'coach.off': 'Coach: Off',
      'card.ace': 'Ace',

      'shoe.info': '{decks}-deck shoe · {n} left',
      'bet.refill': 'Refill Bankroll ({amount})',
      'bet.rebet': 'Rebet {amount}', 'bet.rebetPlain': 'Rebet',
      'bet.minBtn': 'Min {amount}',
      'bet.broke': 'Bankroll is below the table minimum ({min})',
      'bet.betting': 'Betting {amount}. Tap Deal',
      'bet.none': 'Tap chips to place your bet',
      'bet.min': 'Minimum bet is {amount}',
      'bet.max': 'Maximum bet is {amount}',
      'bet.bankroll': 'Not enough bankroll',

      'msg.newShoe': 'New shoe…', 'msg.shuffling': 'Shuffling the shoe…', 'msg.dealing': 'Dealing…',
      'msg.yourMove': 'Your move', 'msg.handMove': 'Hand {n}: your move',
      'msg.bust': 'Bust!', 'msg.double': 'Double down. One card only',
      'msg.surrender': 'Surrender. Half the bet ({amount}) comes back',
      'msg.splitAces': 'Split aces. One card each', 'msg.split': 'Split',
      'msg.dealerTurn': "Dealer's turn",
      'msg.peek': 'Dealer checks for blackjack…', 'msg.dealerBJ': 'Dealer has blackjack!',
      'msg.noDealerBJ': 'No dealer blackjack. ', 'msg.noDealerBJIns': 'No dealer blackjack. Insurance {amount} lost. ',

      'ins.titleEven': 'Dealer shows an Ace. Even money?', 'ins.titleIns': 'Dealer shows an Ace. Insurance?',
      'ins.btnEven': 'Even Money ({amount})', 'ins.btnIns': 'Insurance ({amount})',
      'ins.noEven': 'No, Thanks', 'ins.noIns': 'No Insurance',
      'ins.msgEven': 'You have blackjack. Take even money?', 'ins.msgIns': 'Insurance pays 2 to 1',
      'ins.badEven': 'Basic strategy: decline even money', 'ins.badIns': 'Basic strategy: decline insurance',
      'ins.hintEven': 'Decline even money', 'ins.hintIns': 'Decline insurance',
      'ins.taken': 'Even money taken', 'ins.placed': 'Insurance {amount} placed',
      'ins.declinedEven': 'Even money declined', 'ins.declinedIns': 'No insurance',

      'action.hit': 'Hit', 'action.stand': 'Stand', 'action.double': 'Double', 'action.split': 'Split',
      'action.surrender': 'Surrender', 'action.decline': 'Decline', 'action.take': 'Take',
      'coach.badTitle': 'Basic strategy: {action} ({situation})',
      'coach.hintTitle': '{action} — {situation}',
      'sit.hard': 'Hard {total} vs {up}', 'sit.soft': 'Soft {total} vs {up}', 'sit.pair': '{rank},{rank} vs {up}',
      'sit.insurance': 'Insurance offer', 'sit.evenMoney': 'Even money offer',

      'hand.bust': '{total} Bust', 'hand.blackjack': 'Blackjack!', 'hand.soft': 'Soft {total}', 'hand.softPair': 'Soft {total} (A+{other})',
      'hand.doubled': ' (doubled)', 'hand.bustShort': 'Bust',

      'result.surrender': 'Surrender', 'result.evenMoney': 'Even Money', 'result.blackjack': 'Blackjack!',
      'result.win': 'Win', 'result.lose': 'Lose', 'result.push': 'Push',
      'result.youWin': 'You Win', 'result.youLose': 'You Lose', 'result.breakEven': 'Break Even',
      'result.betReturned': 'Bet returned', 'result.net0': 'Net $0',
      'result.handLine': 'Hand {n}: {label} {amount}',
      'result.insLine': 'Insurance: {outcome} {amount}', 'result.insWins': 'wins', 'result.insLoses': 'loses',
      'result.coachLine': 'Coach: {situation} → {rec}, not {chosen}',

      'chart.hard': 'Hard totals', 'chart.soft': 'Soft totals (ace counted as 11)', 'chart.pairs': 'Pairs',
      'legend.H': 'Hit', 'legend.S': 'Stand', 'legend.Dh': 'Double, else hit', 'legend.Ds': 'Double, else stand', 'legend.P': 'Split',
      'legend.Rh': 'Surrender, else hit', 'legend.Rs': 'Surrender, else stand', 'legend.Rp': 'Surrender, else split',
      'rules.deck': '1 deck', 'rules.decks': '{n} decks', 'rules.s17': 'dealer stands on soft 17', 'rules.h17': 'dealer hits soft 17',
      'rules.das': 'double after split', 'rules.noDas': 'no double after split', 'rules.surrender': 'late surrender',

      'stats.rounds': 'Rounds played', 'stats.handsNote': '{hands} hands (splits counted separately)',
      'stats.net': 'Net result', 'stats.won': 'Won', 'stats.wonNote': '{rate}% of decided hands',
      'stats.lost': 'Lost', 'stats.pushed': 'Pushed', 'stats.blackjacks': 'Blackjacks',
      'stats.accuracy': 'Basic strategy accuracy', 'stats.accEmpty': 'Play a few hands to see your accuracy',
      'stats.accNote': '{correct} of {decisions} decisions matched basic strategy',
      'stats.mistakes': 'Most common mistakes', 'stats.noMistakes': 'No mistakes recorded yet.',
      'stats.mistakeLine': 'Should: {rec} · You usually: {usual}',
      'btn.nextHand': 'Next Hand',
      'drill.yourMistakes': 'Hands you get wrong', 'drill.classic': 'Hands most players get wrong', 'drill.noMistakes': 'No mistakes recorded yet. Pick from the hands most players get wrong, below.',
      'drill.classicNote': 'Most players get this one wrong', 'drill.start': 'Start practice ({n})', 'drill.startEmpty': 'Pick at least one hand',
      'drill.fromStats': 'Practice these hands', 'drill.bar': 'Practicing: {sit}', 'drill.barIdle': 'Practice ready', 'drill.score': '{hands} hands · {acc}% right', 'drill.scoreEmpty': 'first hand',
      'drill.next': 'Next practice hand',
      'drill.pickMine': 'Practice my weak spots ({n})', 'drill.pickMineSub': 'The hands you get wrong most: {list}',
      'drill.pickClassic': 'Practice the {n} hands most players get wrong', 'drill.pickClassicSub': 'Good even if you have no mistakes recorded yet',
      'drill.pickCustom': 'Choose hands myself',
      'sitp.hard': 'You have {total} (no ace), dealer shows {up}', 'sitp.soft': 'You have {total} with an ace (soft), dealer shows {up}',
      'sitp.pair': 'You have {pair}, dealer shows {up}', 'sitp.pairOf': 'two {rank}s', 'sitp.pairAces': 'two aces',
      'sitp.insurance': 'Dealer shows an ace and offers insurance', 'sitp.evenMoney': 'You have blackjack, dealer shows an ace (even money offer)',
      'result.nudge': 'You have gotten this wrong {n} times: {sit}', 'result.nudgeBtn': 'Practice this hand',
      'stats.copied': 'Backup copied ({rounds} rounds). Paste it into Notes or a message to keep it.',
      'stats.copyFail': 'Could not copy automatically. Select the text below and copy it.',
      'stats.pasteFirst': 'Paste a backup into the box first.',
      'stats.invalid': 'That is not a valid backup. Copy the whole text, starting with { and ending with }.',
      'stats.confirmReplace': 'Replace your current stats ({current} rounds) with this backup ({restored} rounds)?',
      'stats.restored': 'Restored: {rounds} rounds, {decisions} decisions.',
      'stats.resetConfirm': 'Reset all stats? This cannot be undone.',

      'set.saved': 'Saved', 'set.savedNext': 'Saved. Applies from the next hand',
      'set.finishHand': 'Finish the current hand first', 'set.bankrollSet': 'Bankroll set to {amount}',
      'set.defaults': 'Default rules restored (standard 6-deck table)',
      'rule.decks': 'Decks must be 1, 2, 4, 6 or 8', 'rule.minBet': 'Minimum bet must be at least $1',
      'rule.maxBet': 'Maximum bet must be at least the minimum bet', 'rule.bankroll': 'Starting bankroll must cover the minimum bet',
      'rule.splits': 'Max splits must be 1 to 3',

      'setup.summary': 'Table {min}–{max} · your {bankroll} is {hands} minimum bets',

      'tour.step': '{i} of {n}', 'tour.next': 'Next', 'tour.start': 'Start playing',
      'tour.1.title': 'Welcome to the table',
      'tour.1.text': 'Practice blackjack under standard US casino rules: 6 decks, {min} minimum, dealer stands on soft 17. Tap chips to bet, tap Deal, then Hit, Stand, Double or Split.',
      'tour.2.title': 'Basic strategy chart',
      'tour.2.text': 'The full chart for the current rules. Open it during a hand and your exact situation is outlined.',
      'tour.3.title': 'Your record',
      'tour.3.text': 'Rounds, wins, net result, how often you match basic strategy, and the mistakes you make most. Copy a backup there so the record survives.',
      'tour.4.title': 'Coach',
      'tour.4.text': 'The coach knows the best move for every hand. On: tells you when you made a wrong move. Hints: shows the best move before you move. Off: says nothing. Tap the button to choose.',
      'tour.5.title': 'Real table guide',
      'tour.5.text': 'What this app cannot teach: buying in, hand signals, etiquette and the words you will hear from the dealer.',
      'tour.6.title': 'Settings',
      'tour.6.text': 'Rules (decks, soft 17, splits, surrender), table limits, dealing speed, coach mode, language, and other players at the table. Defaults match a typical US 6-deck table.',

      'seat.n': 'Seat {n}', 'seat.you': 'You',
      'bot.playing': 'Seat {n} is playing…',
      'bot.hit': 'Seat {n}: hit', 'bot.stand': 'Seat {n}: stand', 'bot.double': 'Seat {n}: double',
      'bot.split': 'Seat {n}: split', 'bot.surrender': 'Seat {n}: surrender',
      'bot.bust': 'Seat {n}: bust', 'bot.blackjack': 'Seat {n}: blackjack',
    },

    // ------------------------------------------------------------------
    // 한국어
    // ------------------------------------------------------------------
    ko: {
      // ---- 진행 중 글자 ----
      'app.title': 'Ace Blackjack Trainer',
      'coach.on': '코치: 켬', 'coach.hint': '코치: 힌트', 'coach.off': '코치: 끔',
      'card.ace': 'A',

      'shoe.info': '{decks}덱 슈 · {n}장 남음',
      'bet.refill': '잔고 채우기 ({amount})',
      'bet.rebet': '다시 걸기 {amount}', 'bet.rebetPlain': '다시 걸기',
      'bet.minBtn': '미니멈 {amount}',
      'bet.broke': '잔고가 최소 베팅({min})보다 적습니다',
      'bet.betting': '{amount} 베팅 중. 딜을 누르세요',
      'bet.none': '칩을 눌러 베팅하세요',
      'bet.min': '최소 베팅은 {amount}입니다',
      'bet.max': '최대 베팅은 {amount}입니다',
      'bet.bankroll': '잔고가 부족합니다',

      'msg.newShoe': '새 슈…', 'msg.shuffling': '슈를 섞는 중…', 'msg.dealing': '카드 나누는 중…',
      'msg.yourMove': '내 차례', 'msg.handMove': '{n}번 손: 내 차례',
      'msg.bust': '버스트!', 'msg.double': '더블 다운. 한 장만 받습니다',
      'msg.surrender': '서렌더. 베팅의 절반({amount})을 돌려받습니다',
      'msg.splitAces': '에이스 스플릿. 각각 한 장씩', 'msg.split': '스플릿',
      'msg.dealerTurn': '딜러 차례',
      'msg.peek': '딜러가 블랙잭인지 확인하는 중…', 'msg.dealerBJ': '딜러 블랙잭!',
      'msg.noDealerBJ': '딜러 블랙잭 아님. ', 'msg.noDealerBJIns': '딜러 블랙잭 아님. 인슈어런스 {amount} 잃음. ',

      'ins.titleEven': '딜러가 A를 보입니다. 이븐 머니?', 'ins.titleIns': '딜러가 A를 보입니다. 인슈어런스?',
      'ins.btnEven': '이븐 머니 ({amount})', 'ins.btnIns': '인슈어런스 ({amount})',
      'ins.noEven': '아니요', 'ins.noIns': '안 함',
      'ins.msgEven': '블랙잭입니다. 이븐 머니를 받을까요?', 'ins.msgIns': '인슈어런스는 2 대 1로 지급',
      'ins.badEven': '기본 전략: 이븐 머니 거절', 'ins.badIns': '기본 전략: 인슈어런스 거절',
      'ins.hintEven': '이븐 머니 거절', 'ins.hintIns': '인슈어런스 거절',
      'ins.taken': '이븐 머니 받음', 'ins.placed': '인슈어런스 {amount} 걸음',
      'ins.declinedEven': '이븐 머니 거절함', 'ins.declinedIns': '인슈어런스 안 함',
      'ins.evenMoney': '이븐 머니는 거절하세요. 이름만 다른 인슈어런스입니다. 딜러가 블랙잭일 확률은 3분의 1이 안 되므로, 그냥 승부를 보는 쪽이 길게 보면 더 많이 법니다.',
      'ins.insurance': '인슈어런스는 거절하세요. {decks}덱에서 딜러가 블랙잭일 확률은 3분의 1이 안 되므로, 인슈어런스는 길게 보면 돈을 잃습니다.',

      'action.hit': '히트', 'action.stand': '스탠드', 'action.double': '더블', 'action.split': '스플릿',
      'action.surrender': '서렌더', 'action.decline': '거절', 'action.take': '받기',
      'coach.badTitle': '기본 전략: {action} ({situation})',
      'coach.hintTitle': '{action} — {situation}',
      'sit.hard': '하드 {total} vs 딜러 {up}', 'sit.soft': '소프트 {total} vs 딜러 {up}', 'sit.pair': '{rank},{rank} vs 딜러 {up}',
      'sit.insurance': '인슈어런스 제안', 'sit.evenMoney': '이븐 머니 제안',

      'hand.bust': '{total} 버스트', 'hand.blackjack': '블랙잭!', 'hand.soft': '소프트 {total}', 'hand.softPair': '소프트 {total} (A+{other})',
      'hand.doubled': ' (더블)', 'hand.bustShort': '버스트',

      'result.surrender': '서렌더', 'result.evenMoney': '이븐 머니', 'result.blackjack': '블랙잭!',
      'result.win': '승', 'result.lose': '패', 'result.push': '푸시',
      'result.youWin': '이겼습니다', 'result.youLose': '졌습니다', 'result.breakEven': '본전',
      'result.betReturned': '베팅 돌려받음', 'result.net0': '손익 $0',
      'result.handLine': '{n}번 손: {label} {amount}',
      'result.insLine': '인슈어런스: {outcome} {amount}', 'result.insWins': '적중', 'result.insLoses': '실패',
      'result.coachLine': '코치: {situation} → {rec} (내 선택: {chosen})',

      'chart.hard': '하드 합계', 'chart.soft': '소프트 합계 (에이스를 11로 셈)', 'chart.pairs': '페어',
      'legend.H': '히트', 'legend.S': '스탠드', 'legend.Dh': '더블, 안 되면 히트', 'legend.Ds': '더블, 안 되면 스탠드', 'legend.P': '스플릿',
      'legend.Rh': '서렌더, 안 되면 히트', 'legend.Rs': '서렌더, 안 되면 스탠드', 'legend.Rp': '서렌더, 안 되면 스플릿',
      'rules.deck': '1덱', 'rules.decks': '{n}덱', 'rules.s17': '딜러 소프트 17 스탠드', 'rules.h17': '딜러 소프트 17 히트',
      'rules.das': '스플릿 후 더블 가능', 'rules.noDas': '스플릿 후 더블 불가', 'rules.surrender': '레이트 서렌더',

      'stats.rounds': '플레이한 판', 'stats.handsNote': '{hands}개 손 (스플릿은 따로 셈)',
      'stats.net': '손익', 'stats.won': '이김', 'stats.wonNote': '승부가 난 손의 {rate}%',
      'stats.lost': '짐', 'stats.pushed': '푸시', 'stats.blackjacks': '블랙잭',
      'stats.accuracy': '기본 전략 정확도', 'stats.accEmpty': '몇 판 하면 정확도가 나옵니다',
      'stats.accNote': '{decisions}번 중 {correct}번이 기본 전략과 일치',
      'stats.mistakes': '자주 틀리는 상황', 'stats.noMistakes': '아직 틀린 기록이 없습니다.',
      'stats.mistakeLine': '정답: {rec} · 내 선택: {usual}',
      'drill.yourMistakes': '내가 틀리는 패', 'drill.classic': '많이들 틀리는 패', 'drill.noMistakes': '아직 틀린 기록이 없습니다. 아래의 많이들 틀리는 패에서 고르세요.',
      'drill.classicNote': '대부분이 헷갈리는 패', 'drill.start': '연습 시작 ({n}개)', 'drill.startEmpty': '하나 이상 고르세요',
      'drill.fromStats': '이 패들 연습하기', 'drill.bar': '연습 중: {sit}', 'drill.barIdle': '연습 준비', 'drill.score': '{hands}판 · 정답 {acc}%', 'drill.scoreEmpty': '첫 판',
      'drill.next': '다음 연습 패',
      'drill.pickMine': '내가 틀린 패 연습하기 ({n}개)', 'drill.pickMineSub': '가장 자주 틀린 패: {list}',
      'drill.pickClassic': '많이들 틀리는 패 {n}개 연습하기', 'drill.pickClassicSub': '아직 틀린 기록이 없어도 좋습니다',
      'drill.pickCustom': '직접 고르기',
      'sitp.hard': '내 패 {total} (A 없음), 딜러 {up}', 'sitp.soft': '내 패 소프트 {total} (A 포함), 딜러 {up}',
      'sitp.pair': '내 패 {pair}, 딜러 {up}', 'sitp.pairOf': '{rank} 두 장', 'sitp.pairAces': 'A 두 장',
      'sitp.insurance': '딜러 A, 인슈어런스 제안', 'sitp.evenMoney': '내 블랙잭, 딜러 A (이븐 머니 제안)',
      'result.nudge': '이 패를 {n}번 틀렸습니다: {sit}', 'result.nudgeBtn': '이 패 연습하기',
      'btn.drill': '어려운 패 연습', 'drill.title': '어려운 패 연습', 'drill.sub': '같은 어려운 패가 계속 나와서, 정답이 몸에 익을 때까지 연습합니다', 'drill.exit': '끝내기',
      'btn.drillHint': '자주 틀리는 패만 계속 나옵니다. 승패 기록에는 들어가지 않습니다.',
      'drill.note': '무엇을 연습할지 고르세요. 베팅은 자동이고, 이 판들은 승패 기록에 들어가지 않습니다. 맞는 선택을 했는지만 셉니다.',
      'drill.introTitle': '연습은 이렇게 됩니다',
      'drill.introText': '고른 패만 계속 이어서 나옵니다. 베팅은 자동으로 걸립니다. 여기서는 이기고 지는 것이 기록에 들어가지 않고, 맞는 선택을 했는지만 셉니다. 위쪽 노란 띠에 지금 연습 중인 패가 보이고, 거기의 끝내기를 누르면 보통 플레이로 돌아갑니다.',
      'drill.introOk': '알겠어요, 시작',
      'guide.drill.h': '이 앱에 대하여: 어려운 패 연습',
      'guide.drill.text': '딜 버튼 아래의 어려운 패 연습 버튼은 어려운 패만 계속 나눠 줘서 정답이 몸에 익게 합니다. 내가 자주 틀리는 패(기록 화면 기준)나, 많이들 틀리는 패 20개 중에서 고를 수 있습니다. 베팅은 자동이고 이 판들은 승패 기록에 들어가지 않습니다. 노란 띠의 끝내기를 누르면 보통 플레이로 돌아갑니다.',
      'stats.copied': '백업을 복사했습니다 ({rounds}판). 메모장이나 메시지에 붙여 넣어 보관하세요.',
      'stats.copyFail': '자동 복사가 안 됐습니다. 아래 글을 선택해서 복사하세요.',
      'stats.pasteFirst': '먼저 상자에 백업을 붙여 넣으세요.',
      'stats.invalid': '올바른 백업이 아닙니다. 중괄호로 시작해서 중괄호로 끝나는 글 전체를 복사하세요.',
      'stats.confirmReplace': '지금 기록({current}판)을 이 백업({restored}판)으로 바꿀까요?',
      'stats.restored': '복원됨: {rounds}판, {decisions}번의 선택.',
      'stats.resetConfirm': '모든 기록을 지울까요? 되돌릴 수 없습니다.',

      'set.saved': '저장됨', 'set.savedNext': '저장됨. 다음 판부터 적용',
      'set.finishHand': '지금 판을 먼저 끝내세요', 'set.bankrollSet': '잔고를 {amount}로 맞췄습니다',
      'set.defaults': '기본 규칙으로 되돌렸습니다 (일반 6덱 테이블)',
      'rule.decks': '덱 수는 1, 2, 4, 6, 8 중 하나여야 합니다', 'rule.minBet': '최소 베팅은 $1 이상이어야 합니다',
      'rule.maxBet': '최대 베팅은 최소 베팅 이상이어야 합니다', 'rule.bankroll': '시작 잔고는 최소 베팅 이상이어야 합니다',
      'rule.splits': '최대 스플릿은 1~3이어야 합니다',

      'setup.summary': '테이블 {min}~{max} · 가져온 {bankroll}은 최소 베팅 {hands}번 분량',

      'tour.step': '{i} / {n}', 'tour.next': '다음', 'tour.start': '시작하기',
      'tour.1.title': '테이블에 오신 것을 환영합니다',
      'tour.1.text': '미국 카지노의 일반적인 규칙으로 블랙잭을 연습합니다: 6덱, 최소 {min}, 딜러는 소프트 17에서 스탠드. 칩을 눌러 베팅하고 딜을 누른 뒤 히트, 스탠드, 더블, 스플릿을 고르세요.',
      'tour.2.title': '기본 전략표',
      'tour.2.text': '지금 규칙에 맞는 전체 전략표입니다. 플레이 중에 열면 지금 내 상황 칸에 테두리가 표시됩니다.',
      'tour.3.title': '내 기록',
      'tour.3.text': '판 수, 승패, 손익, 기본 전략과 얼마나 일치했는지, 자주 틀리는 상황을 보여줍니다. 기록이 사라지지 않게 거기서 백업을 복사해 두세요.',
      'tour.4.title': '코치',
      'tour.4.text': '코치는 모든 패의 가장 좋은 수를 알고 있습니다. 켬: 틀린 선택을 하면 알려줍니다. 힌트: 선택하기 전에 가장 좋은 수를 보여줍니다. 끔: 아무 말도 하지 않습니다. 버튼을 눌러 고르세요.',
      'tour.5.title': '실제 테이블 안내',
      'tour.5.text': '이 앱으로 배울 수 없는 것들: 칩 사기, 손 신호, 테이블 예절, 딜러가 하는 말.',
      'tour.6.title': '설정',
      'tour.6.text': '규칙(덱 수, 소프트 17, 스플릿, 서렌더), 테이블 한도, 카드 나누는 속도, 코치 모드, 언어, 테이블의 다른 플레이어. 기본값은 미국의 일반적인 6덱 테이블과 같습니다.',

      'seat.n': '{n}번 자리', 'seat.you': '나',
      'bot.playing': '{n}번 자리 플레이 중…',
      'bot.hit': '{n}번 자리: 히트', 'bot.stand': '{n}번 자리: 스탠드', 'bot.double': '{n}번 자리: 더블',
      'bot.split': '{n}번 자리: 스플릿', 'bot.surrender': '{n}번 자리: 서렌더',
      'bot.bust': '{n}번 자리: 버스트', 'bot.blackjack': '{n}번 자리: 블랙잭',

      // ---- 기본 전략 설명 (strategy.js REASONS의 한국어) ----
      'reason.split.A': 'A 두 장을 12로 치면 약하지만, A로 시작하는 두 손은 강합니다. 에이스는 항상 스플릿.',
      'reason.split.8': '16은 블랙잭에서 가장 나쁜 합계입니다. 8로 시작하는 두 손이 훨씬 낫습니다. 8은 항상 스플릿.',
      'reason.split.9': '딜러 {up} 상대로 9 두 장은 강한 두 손이 됩니다. 18에서 스탠드하는 것보다 낫습니다.',
      'reason.split.4': '4 페어는 스플릿 후 더블이 될 때, 딜러가 5나 6일 때만 스플릿합니다.',
      'reason.split.small': '작은 페어는 한 손으로는 약합니다. 딜러 {up} 상대로는 두 손으로 나누는 편이 이득입니다.',
      'reason.pair.tens': '20은 아주 좋은 패입니다. 10은 절대 스플릿하지 마세요.',
      'reason.pair.fives.double': '5 두 장은 10입니다. 스플릿하지 말고 딜러 {up} 상대로 더블하세요.',
      'reason.pair.fives.hit': '5 두 장은 10입니다. 스플릿하지 마세요. 딜러 {up} 상대로는 그냥 히트.',
      'reason.pair.nines.stand': '딜러가 7이면 17이 나올 가능성이 커서 내 18이 이미 이깁니다. 18은 딜러 {up} 상대로 강한 패입니다.',
      'reason.surrender': '하드 {total}은 딜러 {up} 상대로 절반 넘게 집니다. 베팅의 절반을 포기하는 쪽이 손해가 적습니다.',
      'reason.double.soft': '소프트 패는 한 장 더 받아도 버스트가 없고, 딜러 {up}은 약한 카드입니다. 유리할 때 베팅을 키우세요.',
      'reason.double.high.weak': '{total}은 한 장으로 강한 합계가 될 가능성이 크고, 딜러 {up}은 약한 카드입니다. 더블.',
      'reason.double.high': '{total}은 한 장으로 강한 합계가 될 가능성이 큽니다. 더블.',
      'reason.double.low': '약한 딜러 {up} 상대의 {total}: 한 장으로 강한 패가 될 때가 많아 더블할 만합니다.',
      'reason.stand.soft19': '소프트 {total}은 이미 강한 패입니다. 스탠드.',
      'reason.stand.soft18': '소프트 18은 딜러 {up} 상대로 버틸 만합니다. 스탠드.',
      'reason.stand.17': '{total} 이상이면 절대 카드를 더 받지 않습니다.',
      'reason.stand.bustCard': '딜러 {up}은 버스트가 잘 나는 카드입니다. 내가 버스트할 위험을 지지 말고 딜러에게 위험을 넘기세요.',
      'reason.stand.weak': '딜러 {up}은 버스트가 꽤 자주 나므로 {total}에서 스탠드하는 편이 낫습니다.',
      'reason.hit.soft18': '딜러 {up} 상대로 18은 부족합니다. 소프트 패는 버스트가 없으니 한 장 받으세요.',
      'reason.hit.soft': '소프트 {total}은 다음 카드로 버스트하지 않습니다. 한 장 받아 패를 키우세요.',
      'reason.hit.low': '{total}은 버스트할 수 없습니다. 한 장 받으세요.',
      'reason.hit.12vs23': '딜러 2나 3은 생각보다 버스트가 적고, 12는 10이 나올 때만 버스트합니다. 히트.',
      'reason.hit.strong': '딜러 {up}은 강한 카드입니다. {total}은 그대로는 거의 못 이기니 히트.',
      'reason.default': '기본 전략: {action}.',
      'reason.note.doubleFirstTwo': '(더블은 처음 두 장에서만 할 수 있습니다.)',
      'reason.note.doubleUnavailable': '(지금은 더블을 할 수 없습니다.)',
      'reason.note.splitUnavailable': '(지금은 스플릿을 할 수 없으니 한 손으로 플레이합니다.)',

      // ---- 고정 글자 (index.html의 data-i18n) ----
      'top.bankroll': '잔고',
      'top.chart': '전략표', 'top.stats': '기록',
      'top.guideAria': '실제 테이블 안내', 'top.settingsAria': '설정',
      'coachMenu.title': '코치',
      'coachMenu.on': '켬', 'coachMenu.hint': '힌트', 'coachMenu.off': '끔',
      'coachMenu.onDesc': '내 마음대로 플레이하세요. 틀린 선택을 하면 코치가 바로 알려줍니다.',
      'coachMenu.hintDesc': '선택하기 전에 코치가 가장 좋은 수를 먼저 보여줍니다.',
      'coachMenu.offDesc': '코치가 아무 말도 하지 않습니다. 실제 카지노처럼.',
      'update.bar': '새 버전이 준비됐습니다 — 눌러서 업데이트',

      'table.dealer': '딜러', 'table.you': '나', 'table.bet': '베팅',
      'btn.clear': '지우기', 'btn.deal': '딜 (시작)',
      'btn.hit': '히트', 'btn.stand': '스탠드', 'btn.double': '더블', 'btn.split': '스플릿', 'btn.surrender': '서렌더',
      'btn.insurance': '인슈어런스', 'btn.noInsurance': '안 함', 'btn.nextHand': '다음 판',
      'btn.close': '닫기',

      'chart.title': '기본 전략표',
      'chart.note': '위쪽 가로줄은 딜러의 보이는 카드, 세로줄은 내 패입니다. 출처: wizardofodds.com 기본 전략표(이 규칙 기준).',

      'guide.title': '실제 테이블에서', 'guide.sub': '이 앱으로는 연습할 수 없는 것들',
      'guide.before.h': '자리에 앉기 전에',
      'guide.before.1': '<strong>안내판을 읽으세요.</strong> 최소·최대 베팅과 블랙잭 배당이 적혀 있습니다. <em>"Blackjack pays 3 to 2"</em>를 찾으세요. 6 to 5로 주는 테이블은 피하세요.',
      'guide.before.2': '<strong>소프트 17 규칙을 확인하세요.</strong> 테이블 천에 <em>"Dealer must stand on all 17s"</em>(S17) 또는 <em>"Dealer must hit soft 17"</em>(H17)이라고 적혀 있습니다. 그에 맞춰 ⚙ 설정을 바꾸면 연습 조건이 같아집니다.',
      'guide.before.3': '<strong>칩을 사세요(바이인).</strong> 현금을 베팅 원 바깥의 테이블 천 위에 펼쳐 놓으세요. 딜러에게 직접 건네지 마세요. 딜러가 카메라 앞에서 세고 칩을 밀어줍니다.',
      'guide.before.4': '<strong>다음 판을 기다리세요.</strong> 딜러가 카드를 나누기 전에 베팅 원 안에 칩을 놓습니다. 첫 카드가 나오면 베팅은 바꿀 수 없습니다.',
      'guide.signals.h': '손 신호',
      'guide.signals.intro': '카드가 보이게 나오는 슈 게임에서는 카드를 절대 만지지 않습니다. 카메라가 내 신호를 봐야 하므로 말만 하지 말고 손으로 신호하세요.',
      'guide.sig.1.t': '히트', 'guide.sig.1.d': '카드 뒤쪽 테이블 천을 손가락 하나로 톡톡 두드립니다.',
      'guide.sig.2.t': '스탠드', 'guide.sig.2.d': '손바닥을 아래로 펴고 카드 위에서 옆으로 흔듭니다.',
      'guide.sig.3.t': '더블', 'guide.sig.3.d': '같은 금액의 칩을 베팅 <em>옆에</em>(위가 아니라) 놓고 손가락 하나를 듭니다.',
      'guide.sig.4.t': '스플릿', 'guide.sig.4.d': '같은 금액의 칩을 베팅 옆에 놓고 손가락 두 개로 V자를 만듭니다.',
      'guide.sig.5.t': '인슈어런스', 'guide.sig.5.d': '딜러가 물으면 베팅의 절반까지를 "Insurance pays 2 to 1" 선 위에 올립니다. 기본 전략: 하지 마세요.',
      'guide.sig.6.t': '서렌더', 'guide.sig.6.d': '허용되는 곳에서만. "surrender"라고 말하고 베팅 뒤쪽에 손가락으로 짧게 선을 긋습니다.',
      'guide.etiq.h': '테이블 예절',
      'guide.etiq.1': '첫 카드가 나온 뒤에는 베팅 원 안의 칩을 만지지 마세요.',
      'guide.etiq.2': '카드가 보이게 나오는 게임에서는 카드를 만지지 마세요. 손에 쥐고 하는 1덱·2덱 게임에서는 한 손으로만 잡을 수 있습니다.',
      'guide.etiq.3': '돈을 주고 칩을 쌓는 일은 딜러가 합니다. 딜러가 모두에게 지급을 마친 뒤에 딴 칩을 가져오세요.',
      'guide.etiq.4': '음료, 휴대폰, 가방은 테이블 천 위에 올리지 마세요. 대부분의 카지노는 판이 진행 중일 때 테이블에서 휴대폰 사용을 금지합니다.',
      'guide.etiq.5': '팁("토크")은 선택입니다. 내 베팅 앞에 딜러 몫 칩을 놓거나 "This is for you."라고 말하세요.',
      'guide.etiq.6': '자리를 뜰 때는 작은 칩들을 앞으로 밀며 "Color up, please."라고 말하세요. 딜러가 큰 칩으로 바꿔 주고, 그것을 케이지(환전소)에서 현금으로 바꿉니다.',
      'guide.phrases.h': '쓸모 있는 영어 표현',
      'guide.ph.1.q': '"What\'s the minimum here?"', 'guide.ph.1.a': '앉기 전에 최소 베팅을 물을 때.',
      'guide.ph.2.q': '"Does the dealer hit or stand on soft 17?"', 'guide.ph.2.a': '전략표가 달라지는 단 하나의 규칙.',
      'guide.ph.3.q': '"Change, please."', 'guide.ph.3.a': '현금을 내려놓고 칩을 살 때.',
      'guide.ph.4.q': '"No thanks, I\'ll play it out."', 'guide.ph.4.a': '이븐 머니를 거절할 때.',
      'guide.ph.5.q': '"Color up, please."', 'guide.ph.5.a': '테이블을 떠날 때.',
      'guide.gloss.h': '용어',
      'guide.gl.1.t': '버스트 (Bust)', 'guide.gl.1.d': '21을 넘은 패. 딜러가 나중에 버스트해도 바로 집니다.',
      'guide.gl.2.t': '푸시 (Push)', 'guide.gl.2.d': '딜러와 비김. 베팅을 돌려받습니다.',
      'guide.gl.3.t': '소프트 핸드 (Soft hand)', 'guide.gl.3.d': 'A를 11로 세는 패. 예: A+6 = 소프트 17. 다음 카드로 버스트하지 않습니다.',
      'guide.gl.4.t': '하드 핸드 (Hard hand)', 'guide.gl.4.d': 'A가 없거나 A를 1로 셀 수밖에 없는 패. 예: 10+7, A+6+10 = 하드 17.',
      'guide.gl.5.t': '블랙잭 / 내추럴', 'guide.gl.5.d': '처음 두 장이 A와 10짜리 카드. 3 대 2로 지급. 스플릿 후에 만든 21은 블랙잭이 아닙니다.',
      'guide.gl.6.t': '슈 (Shoe)', 'guide.gl.6.d': '딜러가 카드를 꺼내는 상자. 보통 6덱이 들어 있습니다.',
      'guide.gl.7.t': '컷 카드 (Cut card)', 'guide.gl.7.d': '슈에 꽂아 둔 색깔 카드. 이 카드가 나오면 딜러가 그 판을 마치고 카드를 섞습니다.',
      'guide.gl.8.t': '업 카드 (Up card)', 'guide.gl.8.d': '딜러의 보이는 카드. 기본 전략은 이 카드를 기준으로 합니다.',
      'guide.gl.9.t': '홀 카드 (Hole card)', 'guide.gl.9.d': '딜러의 엎어 둔 카드. 딜러가 A나 10을 보일 때 이 카드를 몰래 확인합니다.',
      'guide.gl.10.t': '이븐 머니 (Even money)', 'guide.gl.10.d': '딜러가 A를 보일 때 내 블랙잭을 푸시 위험 대신 1 대 1로 받는 것. 인슈어런스와 같은 것입니다.',
      'guide.gl.11.t': '토크 (Toke)', 'guide.gl.11.d': '딜러에게 주는 팁.',
      'guide.gl.12.t': '컬러 업 (Color up)', 'guide.gl.12.d': '떠나기 전에 작은 칩 여러 개를 큰 칩 몇 개로 바꾸는 것.',
      'guide.gl.13.t': '핏 보스 / 플로어', 'guide.gl.13.d': '딜러 뒤에 있는 감독자. 규칙이나 분쟁은 이 사람에게 물으세요.',
      'guide.coach.h': '이 앱에 대하여: 코치',
      'guide.coach.intro': '코치는 모든 패의 가장 좋은 수(기본 전략)를 알고 있습니다. 세 가지 방식으로 도와줍니다:',
      'help.on': '<b>켬</b> — 내 마음대로 플레이하세요. 틀린 선택을 하면 코치가 바로 알려줍니다.',
      'help.hint': '<b>힌트</b> — 선택하기 전에 코치가 가장 좋은 수를 먼저 보여줍니다.',
      'help.off': '<b>끔</b> — 코치가 아무 말도 하지 않습니다. 실제 카지노처럼.',
      'help.tip': '아직 배우는 중이라면 <b>힌트</b>. 스스로 시험해 보려면 <b>켬</b>. 위쪽 <b>코치</b> 버튼과 같은 설정입니다.',
      'guide.tourAgain': '처음 안내 다시 보기',

      'tour.skip': '건너뛰기',

      'setup.title': '테이블을 정하세요',
      'setup.sub': '테이블 미니멈(최소 베팅)과 가져갈 돈을 고르세요. 둘 다 나중에 설정 ⚙에서 바꿀 수 있습니다.',
      'setup.min': '테이블 미니멈', 'setup.bankroll': '가져갈 돈 (시작 자금)', 'setup.other': '직접 입력',
      'setup.start': '자리에 앉기',

      'set.title': '설정', 'set.sub': '규칙 변경은 다음 판부터 적용됩니다',
      'set.language': '언어',
      'set.practice': '연습', 'set.coach': '코치',
      'set.coachOn': '켬', 'set.coachHint': '힌트', 'set.coachOff': '끔',
      'set.speed': '카드 나누는 속도', 'set.slow': '느리게', 'set.normal': '보통', 'set.fast': '빠르게',
      'set.showTotals': '플레이 중 합계 보여주기<small>끄면 직접 더하는 연습이 됩니다</small>',
      'set.players': '다른 플레이어',
      'set.bots': '테이블의 봇<small>0 = 혼자 플레이</small>',
      'set.bots0': '없음', 'set.bots1': '1명', 'set.bots2': '2명', 'set.bots3': '3명', 'set.bots4': '4명',
      'set.seat': '내 자리', 'set.seatFirst': '첫 자리 (먼저 플레이)', 'set.seatMiddle': '가운데', 'set.seatLast': '마지막 자리 (가장 나중에)',
      'set.botStyle': '봇의 플레이 방식<small>봇의 결과는 내 기록에 들어가지 않습니다</small>',
      'set.botPerfect': '기본 전략 그대로', 'set.botMostly': '대체로 맞게 (가끔 실수)', 'set.botLoose': '엉성하게 (실수 많음)',
      'set.rules': '테이블 규칙',
      'set.decks': '슈의 덱 수', 'set.decks1': '1덱', 'set.decks2': '2덱', 'set.decks4': '4덱', 'set.decks6': '6덱', 'set.decks8': '8덱',
      'set.soft17': '딜러 소프트 17<small>기본값: 스탠드</small>', 'set.s17': '스탠드 (S17)', 'set.h17': '히트 (H17)',
      'set.payout': '블랙잭 배당<small>6:5 테이블은 피하세요</small>', 'set.pay32': '3 대 2', 'set.pay65': '6 대 5',
      'set.das': '스플릿 후 더블',
      'set.maxSplits': '최대 스플릿 횟수<small>3번 = 최대 4개 손</small>', 'set.splits1': '1번 (2개 손)', 'set.splits2': '2번 (3개 손)', 'set.splits3': '3번 (4개 손)',
      'set.splitAcesOne': '에이스 스플릿 후 한 장만', 'set.resplitAces': '에이스 다시 스플릿',
      'set.surrender': '레이트 서렌더<small>처음 두 장에서 베팅의 절반을 포기</small>',
      'set.money': '돈', 'set.minBet': '최소 베팅', 'set.maxBet': '최대 베팅',
      'set.startBankroll': '시작 잔고<small>잔고 채우기 버튼에 쓰임</small>',
      'set.resetBankroll': '잔고 초기화', 'set.defaultRules': '기본 규칙', 'set.privacy': '개인정보 처리방침',
      'set.startOver': '처음부터 다시 시작 (테이블 다시 고르기)',
      'set.startOverNote': '테이블 고르기 화면이 다시 열립니다. 미니멈과 가져갈 돈을 고르면 잔고가 그 금액으로 다시 시작합니다. 거기서 기록도 지울 수 있습니다.',
      'setup.clearStats': '기록(통계)도 지우기<small>판 수, 승패, 정확도, 자주 틀리는 상황</small>',
      'setup.cancel': '취소',

      'stats.title': '기록', 'stats.sub': '이 기기에 저장됨',
      'stats.backup': '백업',
      'stats.backupNote': '기록은 이 기기, 이 브라우저에만 저장됩니다. 백업을 복사해서 메모장이나 메시지에 보관하세요. 복원하려면(다른 폰에서, 또는 기록이 사라진 뒤) 아래에 백업을 붙여 넣고 복원을 누르세요.',
      'stats.copy': '백업 복사', 'stats.restore': '복원',
      'stats.placeholder': '백업 복사를 누르면 여기에 백업 글이 나타납니다. 복원하려면 여기에 백업을 붙여 넣고 복원을 누르세요.',
      'stats.reset': '기록 지우기',
    },
  };

  let lang = 'en';

  // 기기 언어로 기본값 정하기 (한국어 기기면 한국어, 아니면 영어)
  function detect() {
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    const tags = nav ? [...(nav.languages || []), nav.language || ''] : [];
    for (const tag of tags) {
      const code = String(tag).toLowerCase().slice(0, 2);
      if (LANGS.includes(code)) return code;
    }
    return 'en';
  }

  function fill(template, vars) {
    let s = template;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
    return s;
  }

  // 진행 중 글자: 지금 언어 → 영어 → 대체 텍스트 → 키 순서로 찾음
  function t(key, vars, fallback) {
    let s = STRINGS[lang] && STRINGS[lang][key];
    if (s === undefined) s = STRINGS.en[key];
    if (s === undefined) s = fallback !== undefined ? fallback : key;
    return fill(s, vars);
  }
  // 영어 원문이 다른 파일에 있는 글자용 (예: 기본 전략 설명). 영어면 원문, 아니면 번역
  function tf(key, vars, fallback) { return t(key, vars, fallback); }

  function setLang(l) { lang = LANGS.includes(l) ? l : 'en'; }
  function getLang() { return lang; }

  // 고정 글자 바꾸기. 처음 한 번 영어 원문을 기억해 두고, 언어에 따라 원문 또는 번역을 넣음
  const originals = new Map();
  function applyStatic(root) {
    const doc = root || (typeof document !== 'undefined' ? document : null);
    if (!doc) return;
    const dict = STRINGS[lang] || {};
    for (const node of doc.querySelectorAll('[data-i18n]')) {
      if (!originals.has(node)) originals.set(node, node.innerHTML);
      const s = dict[node.dataset.i18n];
      node.innerHTML = lang !== 'en' && s !== undefined ? s : originals.get(node);
    }
    for (const [attr, dataKey] of [['aria-label', 'i18nAria'], ['placeholder', 'i18nPlaceholder']]) {
      for (const node of doc.querySelectorAll(`[data-${dataKey === 'i18nAria' ? 'i18n-aria' : 'i18n-placeholder'}]`)) {
        const mapKey = `${attr}@${node.dataset[dataKey]}`;
        if (!originals.has(mapKey)) originals.set(mapKey, node.getAttribute(attr));
        const s = dict[node.dataset[dataKey]];
        node.setAttribute(attr, lang !== 'en' && s !== undefined ? s : originals.get(mapKey));
      }
    }
    if (doc.documentElement) doc.documentElement.lang = lang;
  }

  return { LANGS, NAMES, STRINGS, detect, fill, t, tf, setLang, getLang, applyStatic };
})();
