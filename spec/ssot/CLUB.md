# CLUB Squad and growth
> r85 | Define the browser-demo rules for squad and growth.

## decisions
- CLUB-1 [o] The owner's club starts as it stands at the takeover (→ECON-38): its squad (→WORLD-16) becomes its own players, each as the player he was with his contract, filled to 20 with players generated at its level when it holds fewer (→CLUB-40); its manager stays; the other staff posts are filled as a new club's; its facilities stand at the stage its division and stature set (CLUB_TAKEOVER.facilities); its supporters follow its reputation (→ECON-23). ← the owner buys a club, not a blank page
  - the 20 cover the manager's formation (→STAFF-22): every slot has a player at 최상 or 준수 there, with two goalkeepers.
- CLUB-2 [o] Every player carries his birth year, wage, contract term and reputation beside the player model (→PLAYER-1).
- CLUB-3 [o] Players age using the game calendar, develop and decline by attribute (→PLAYER-15, →PLAYER-17) and are replaced by generated youth. On 1 April each veteran decides from his own stream whether the season is his last; announced players play on and retire at the close unless an accepted playing-coach deferral applies (→STAFF-34). At 41 everyone stops playing, including playing coaches.
  - chance by age at the season's end: 33 8%, 34 18%, 35 35%, 36 60%, 37 80%, 38+ 95%; keepers count a year younger; ×0.6 for a starter rated 60+, ×1.4 under 900 season minutes.
  - the announcement is an inbox item, an event and news; an announced player cannot be listed. Retiring from play does not erase the person: coaching and later management are →STAFF-23/24, linked by →HIST-14.
  - at the close the squad is topped up to 20 players (→CLUB-40) with a goalkeeper: with academy promotion delegated by call-ups in →CLUB-43's order, then by free agents (→CLUB-49) of the line the formation lacks most rated at most the average strength of the division the club will play in, the ablest first, on that division's market wage (→CLUB-25); only when no free agent of that line fits, by generated 18-year-olds of that line rated five below that average, youngsters entering the game. ← youths rated against an XI that had outgrown its division arrived on star wages and were sold on as unhappy players

- CLUB-4 [o] Recruitment signs another club's player — a transfer or a short-term loan, a negotiated bid (→CLUB-18) — or a free agent (→!CLUB-49), who signs instantly at any time; there is no third kind (→=CLUB-50). A player leaves only when another club's offer is accepted (→CLUB-22); there is no instant sale. ← a sale needs a buyer
- CLUB-5 [o] Transfer price, recurring wage, and term are shown before acceptance. Keep at least 14 players and one goalkeeper; the maximum is the league's registration limit (→CLUB-44).
- CLUB-6 [o] The starting lineup is always the manager's automatic one: it fills his formation (→STAFF-22) slot by slot with the available player of the highest 실효 OVR there (→PLAYER-6) less his fatigue load and the manager's selection trait (→STAFF-12); the owner sets no lineup. Substitutions pick by level at the slot. ← the manager picks the man who plays that slot best, not the best name
  - the manager also names the substitutes the era allows (→MATCH-20) — a goalkeeper first once three or more may be named, then cover for each line by 실효 OVR — and the set-piece and penalty takers by their attributes (→MATCH-18); injured and suspended players are never named.
- CLUB-7 [o] Promotion, supporters, facilities, managers, player generations and finance measure growth; history survives transfers and retirement.
- CLUB-8 [o] Facilities improve development and reach at their completed levels (→=ECON-32). The owner starts work through the manual quote and can authorize continuation by part (→=ECON-43).

- CLUB-9 [o] Match fatigue retains a higher cost for pressing than other tactics, modified within bounded ranges by 체력.

- CLUB-10 [o] The next-match report draws the manager's lineup in his formation: each slot with its position and role, its player's level there, adaptation and 실효 OVR, with the side's current strength and fatigue. It holds no tactic or lineup control.

- CLUB-11 [o] The first team's training focus is 균형, 회복 or 하드 트레이닝, for the squad and, as an exception, for single players (→CLUB-13). It applies once at settled domestic round boundaries; selecting a focus, viewing it, or advancing idle days does not grant growth. 하드 trades fatigue, injuries and morale for faster growth and adaptation; 회복 trades growth for fresher players. ← hard work has to cost something a fan recognises
  | focus | growth (→PLAYER-15) | adaptation (→PLAYER-12) | fatigue recovered per round |
  |---|---|---|---|
  | 회복 | ×0.4 | +0.002 | 16 |
  | 균형 | ×1.0 | +0.004 | 11 |
  | 하드 | ×1.6 | +0.007 | 6 |
  - recovery before staff and policy bonuses. ← a regular starter's 10–13 per match then levels off under 균형; 하드 or pressing accumulates
  - a player's own focus replaces the squad's for him; 하드 also brings training injuries (→CLUB-23) and costs morale from its third round in a row (→CLUB-19).

- CLUB-12 [o] How a player develops is PLAYER-15–PLAYER-17. Record bounded cumulative actual positive development on the player, preserve retirement/history, and show current OVR, potential and earned growth.

- CLUB-13 [o] The training focus is always the coaches' call: each settled round the assistant (수석코치) sets the first team's, and any player's own, by his rules. Nobody else chooses it: the owner neither suggests nor orders a focus, and no business-responsibility setting hands it to him (→WEB-45). ← how a squad trains is the staff's job
  - his squad rule: 회복 when the starters' average fatigue is 30 or more; else 하드 when it is under 15 and squad morale is 50 or more, with a developer assistant or three or more starters aged 21 or under (two under 데뷔 시점 빠른 데뷔 →CLUB-32); else 균형; the 훈련 tab (→WEB-70) states the focus in force and why.
  - his player rule: 회복 for a player whose fatigue is 40 or more; he sets no other exception himself.

- CLUB-14 [o] The market supports position, line and roster-fit filters over the world's players (→!CLUB-50). Each candidate shows OVR, potential, positions with levels, traits (personality as the chief scout's range →PLAYER-18), his 실효 OVR at the slot he would take on arrival and once settled (→PLAYER-11), effect on the proposed XI/tactic fit, upfront transfer or loan fee, recurring annual wage and contract term before acceptance.
  - the settings that shape what the scout finds (recruitment level →ECON-16, chief scout and 해외 스카우트망 →CLUB-51, strategy cards →ECON-22) only select among existing players: switching one away and back finds the same players, and a setting never creates one (→CLUB-50). ← a setting must not become a free reroll
  - one ID names one player for his whole career, whichever club or pool holds him.
  - a bid concerns the player it was made for, on the terms it was made for, until it is answered or lapses (→CLUB-18), whatever the list shows meanwhile.

- CLUB-15 [o] Recruitment previews show whether a signing would start in the manager's automatic selection, never promise a win or guaranteed selection, and show post-fee cash and wage-inclusive fixed-cost runway excluding future revenue. Disable unaffordable/full/already-signed offers; free transfers still disclose wages.

- CLUB-16 [o] The youth academy keeps prospects outside the first team in three age groups by their age in the season: U-17 (15–16), U-19 (17–18) and U-21 (19–20). Each season on 15 March 3–5 prospects aged 15–16 join U-17 (more with a strong youth director or academy facilities); they grow every settled round toward potential, faster the younger they are, can be promoted while the first team has room, or released; one who turns 21 unpromoted leaves at the season's close. ← real academies register boys from U-9, but a club's decisions start when he joins its U-16/U-17 group: groundstaff at 15 before 1972, scholars at 16 since
  - prospects carry the player model (→PLAYER-1); academy growth spreads over a prospect's attributes by his main position's weights (→PLAYER-15).
  - younger age groups are not tracked as players: academy investment (→ECON-16), the youth director and the academy facilities (→ECON-32) stand for them through the intake's size and potential.
  - growth per settled round: min(0.3, gap to potential / 150) × the youth director, academy facilities, academy investment, build and synergy factors × the age group's (U-17 ×1.2, U-19 ×1.0, U-21 ×0.8) × the youth focus (→CLUB-31).
  - promotion signs a first professional contract, from 16 (17 in England); a prospect must still be ready to be promoted by the staff (→STAFF-13), so debuts at 16–17 stay rare in strong divisions and commoner in weak ones. ← measured: about 0.3 under-18 debutants per big-five club a season, 2009–2023 (CIES); weaker leagues field more debutants
  - academy investment (→ECON-16), the bases with the 성골 유스 or 해외 유스 스카우트 card (→ECON-34), the club build (→ECON-22) and the pipeline synergy (→CLUB-21) add prospects, potential and growth.
- CLUB-17 [o] Fee-bearing purchases, loans and sales happen only in transfer windows: summer from the day the season closes (→LEAGUE-9) to 1 September and winter 1 January–1 February. ← the market opens as the season's review ends, not during its final rounds Free agents sign at any time. The market shows the window state and deadline.
- CLUB-18 [o] Bids are answered 2–4 days later, or at once on a window's last day: the selling club answers first (→!CLUB-52) with accept, a counter or a refusal, and when it agrees the player answers our terms (→!CLUB-53); a move happens only when both agree. ← a stronger offer, a weaker seller or better terms for the player move him, not one roll on the fee
  - The fee is paid on completion; unanswered bids lapse at the deadline.
  - During windows other clubs bid for our players (answered by the owner, or by the director when player sales are delegated) and lapse after 5 days; squad minimums still apply.
  - The bidder is a real club whose strength suits the player (4 below to 12 above his ability, stronger clubs more often, any country).
  - A delegated 단장 answers a bid for our player as the selling club (→CLUB-52): his asking fee is the sale bar below, and his counter goes back to the bidder, who takes it when its books allow (→WORLD-16); under 핵심 지키기 the three best starters are never sold.
  - for a negotiable player at a club whose sales are delegated, a projected closing balance below the director's cash floor without an active financial distress stage (→ECON-33) reduces that asking bar five percentage points (estimated). The report states the adjustment. Actual distress follows →CLUB-52 and →ECON-24; the untouchable bar follows →CLUB-24.
  - The report names the bar and each factor.
  - another club's offer is at least one whole currency unit, so no offer reads 0 (→WEB-67).
  - bar by the 매각 기조 card (→ECON-22), of value and for a prospect (aged 22 or under with potential at least 8 above ability): 셀링 클럽 110%/160%, 쇼케이스 120%/180%, standard 130%/200%, 강경 협상 150%/230%, 핵심 지키기 150%/250%
  - targets for delegated sales, measured on reference careers: at the standard card a season sells 1–2 of the starters it began with on average, and at 셀링 클럽 with 적극 매각 some seasons sell 5–7. ← real clubs lose a starter or two every summer, selling clubs most of a team
- CLUB-19 [o] Squad morale (0–100, new clubs 60) moves +6/+1/−6 after own wins/draws/defeats (±2 more for a two-goal margin; a motivator manager takes 2 off a defeat), drifts 15% per settled round toward a baseline of 58 + 4 per squad-investment level above standard + (manager trust − 50)/10 + the manager style, build and synergy terms + 1 for each 리더 in the last starting XI (at most 3, →PLAYER-9), within 30–80, falls 2 more per round while starters average fatigue ≥ 40, 1 more in each settled round from the squad's third 하드 round in a row (→CLUB-11), and 1 more in each settled round for each overdue owner approval, at most 3 (→STAFF-48). Match strength adds (morale − 60)/10; older saves without morale stay exactly unchanged.

- CLUB-20 [x] Owner morale and fitness requests to the manager, the staff or operations (squad meeting, team-building day, win bonus, dressing-room visit, vote of confidence, training camp, rest days, recovery support, friendly match).
- CLUB-21 [o] Build synergies light up when the manager, staff, club choices and squad point the same way; each lists its conditions with what is met, and its bonus applies only while all are met. ← builds should be readable as combinations, like cards that work together
  | synergy | conditions | bonus |
  |---|---|---|
  | 게겐프레스 엔진 | gegenpress manager or press tactic · fitness coach 65+ or recovery trait · starters' 체력 60+ | fatigue −2 per match · opponent build-up pass success −1 point |
  | 점유의 미학 | positional manager or possession tactic · assistant 65+ or specialist · starting midfielders' 패스 62+ | pass +1, possession +1 point |
  | 철의 장막 | organizer or counter manager · defence coach 65+ or specialist · starting defenders' 태클 and 위치선정 62+ on average | opponent chances −1 point |
  | 유스 파이프라인 | academy investment 3+ · youth director developer or 70+ · developer manager or youth trait | academy growth ×1.15, intake potential +3 |
  | 머니볼 | 데이터 스카우팅 card · a spotter chief scout or a negotiator 단장 · recruitment level ≤ 2 | candidate potential +3, fees ×0.92 |
  | 상업 제국 | 상업 확장 revenue card · 해외 마케팅 4+ · a stadium of 30,000+ | new sponsor offers ×1.1 |
  | 원 팀 | motivator manager · squad investment 4+ · morale 65+ | morale baseline +3 |
  | 우리 동네 아이들 | 성골 유스 or 유소년 클럽 제휴 · 지역 밀착 · 가족 같은 클럽 | morale baseline +2, intake potential +2 |
  | 트레이딩 머신 | 데이터 스카우팅 · 데뷔 시점 빠른 데뷔 · 셀링 클럽 or 쇼케이스 | candidate potential +2, academy growth ×1.1 |
  | 글로벌 스카우팅 | 해외 유스 스카우트 card · 해외 스카우트망 3+ · chief scout spotter or 65+ | intake potential +2, candidate potential +2 |

- CLUB-22 [o] Every player has a transfer stance the owner switches any time; offers come only while a window is open and only from real clubs (→CLUB-18), and a sale happens only when one is accepted. ← one tap says how the club treats offers for him, instead of an asking price per listing
  - 이적 명단 (listed, 적극 매도): draws its own offers at 10% a window day × appeal, fee 85–105% of value × build sale fee; delegated staff accept them
  - 협상 가능 (open, default): only unsolicited bids; delegated staff apply the sale bar (→CLUB-18)
  - 이적 불가 (untouchable): any bid below 150% of value is refused unseen, whoever decides; from 150% the owner is asked, or with player sales delegated the staff and manager decide (→CLUB-24)
  - loaned players and announced retirements have no stance; a retirement announcement clears it
  - a 1.9 listing at an ask loads as listed
  - appeal is 0.6 + (ability − 35)/60, +0.25 aged ≤ 23, −0.2 aged 31+, within 0.35–1.5; the stance sheet shows the average days to a first offer.
  - each listed player has at most one open offer; listed players are not targets of unsolicited bids.
  - with player sales delegated (→WEB-45) the 단장 (→STAFF-20) sets stances at each window opening, by the direction, only for players at 협상 가능: 셀링 클럽 lists non-starters aged 30+, 판매용 육성 (→CLUB-32) lists non-starters aged 21 or under, and 핵심 지키기 marks the three best starters 이적 불가; with recruitment delegated he also lists surplus players to make room (→CLUB-33); each change is reported, and the owner may switch any stance back.

- CLUB-23 [o] Players are injured during a match (→MATCH-21): over a full match each player on the pitch has 1.8% × (1 + excess fatigue/25) × (1 + max(0, 55 − 체력)/150) × 1.15 when pressing, in proportion to his minutes, striking at a moment of play from the match's own stream (about one injury a side every five matches); players of clubs nobody owns follow the same rule (→LEAGUE-15).
  - training: each settled round a player training under 하드 (→CLUB-11) has 0.5% × (1 + excess fatigue/25) of an injury, from that round's own stream, drawn from the table below.
  | share | days out | examples |
  |---|---|---|
  | 60% | 5–14 | 근육 타박상, 가벼운 발목 염좌 |
  | 25% | 15–35 | 햄스트링, 종아리 |
  | 12% | 36–90 | 발목 인대, 중족골 골절 |
  | 3% | 120–240 | 전방 십자인대 파열, 아킬레스건 |
  - injured players are left out of the lineup while eleven fit players exist; the medical report is an inbox item and an event; healed injuries clear.
- CLUB-24 [o] With player sales delegated, a bid of 150%+ for an untouchable player is decided by the staff with the manager: the build's market card sets the price (셀링 클럽 150%, 쇼케이스 175%, standard 200%, 강경 협상 225%, 핵심 지키기 never), forced sales in financial distress (→ECON-24) lower it 25 points, a starter without a bench player who plays his slot within 3 of his 실효 OVR there raises it 25, and a fixed-cost runway under 4 rounds (→ECON-41) sells. The report states the price and each step. ← the owner's club identity and the wage bill it carries, not a fixed number, decide when a star is let go

- CLUB-25 [o] Every player has a market wage from his OVR (→PLAYER-6), age and potential, the division he is paid on and the football index (→ECON-26); it rises steeply with OVR, so a star earns many times a squad player. ← players are paid what the market says they are worth
  - the estimated wage-era pilot (1992:1, 2005:1.5, 2025:2.5) was withdrawn after its lived books failed the every-nonproject-club solvency condition (measured261109). No additional wage-era factor is in production; player quotes retain the released curve and era star spread. The failed candidate and exact payroll observations are retained in the economy calibration artifacts. ← increasing wages across every club created a new2010 German book paying159.38% of its income
  - a signed wage remains fixed by its contract (→ECON-4); existing saves are not retrospectively repriced.
  - the division he is paid on is his club's, or the division his ability suits when that is higher: between two tiers where his OVR falls between their typical strengths (→WORLD-15: 80/70/60/50), the top flight from its typical strength up. A player good enough for a higher division asks its wage at any club, and every club pays on this rule alike, a club nobody owns in its books and its means level too (→~ECON-36, →~LEAGUE-10). ← lower clubs rose on players the market priced at their small division's wages (measured 261108: signings suiting a higher division carried 90.1% of 지역 유지's and 자수성가 축구팬's XI points above their league's median, paid 0.40 of the wage their ability suits)
    - in force for every club; reference careers (→LEAGUE-13) and the books of clubs nobody owns (→ECON-36) lived with it are measured against their bands, and a miss is corrected in the curve's level or the books, never by paying a player on his club's division alone.
  - wages above OVR 80 gain a convex scarcity premium: 1 + clamp((OVR − 80)/15, 0, 1)², reaching ×2 at 95. Age, potential and the football index still apply, and transfer values keep their separate curve. These star terms count in full only at the era's star pay spread of 1 (→!CLUB-48).
  - ordinary-squad targets before the exceptional-player correction, calibrated with →ECON-29: in a top flight a player rated 80 earns 6–10× one rated 60; a second-tier club pays a player whose ability suits the second tier 35–50% of what a top-flight club pays him. Measured 261013: 7.4× and 40%.
  - transfer values follow the same index, with their own slope and the era's transfer premium (→CLUB-46), on the selling club's division, never on the division his ability suits.
  - the curve's level (its wage at the pivot) is set so that clubs' books land in →ECON-36's wage bands on the divisions' levels (→WORLD-15); its shape, the targets above, stays. ← priced for a world whose divisions sat 7–30 above their levels, clubs nobody owns paid 4–38% of their income in wages and none made an operating loss (measured 261118, lived 1951 and 1995, 3 seeds)
- CLUB-48 [o] A wage above an ordinary OVR-80 player's follows its era's star pay spread (스타 임금 격차) s, from 0 to 1; wages at OVR 80 or below never move. ← on the modern spread every country's strongest club paid 1.8–3.3× its 1950 income in wages (measured 261104), while the era's players' market held stars near a regular's pay: England's maximum wage (£20 a week when abolished on 18 January 1961, EFL's official timeline) and the retain systems of the time
  - such a player's market wage is W80 × (W / W80)^s: W is CLUB-25's wage with every star term (the points above 80, the scarcity premium and the division terms of →!CLUB-25), W80 the same player's wage at OVR 80 with his own age and potential; CLUB-26's Ballon d'Or premium counts as premium^s. At every s a wage never falls as OVR or potential rises. ← W80 with his potential lowered alike paid an 18-year-old of potential 99 less at OVR 81 than at 80 (1,055.9 against 1,077.2 units at s = 0, measured 261104)
  - the spread is a relative approximation of the era's market, not a legal amount: at s = 0 a star earns an ordinary OVR-80 player's wage of his age and promise on the football index (→ECON-26), never a cap such as £20 a week.
  - s is a year table shared by every country, linear between anchors, flat outside them, never falling with time and 1 from 2008 at the latest, so the modern star ratios (CLUB-25, CLUB-26) stand; anchors are years where the players' market changed, each with its source or marked estimated (→ECON-3).
  - in force, all three together since the table passed every part of the gate (measured 261104): the shared s the fit gives on books counting competition money, 0.28 through 1970, 0.61 at 1990 and 1 from 2008 (estimated), England's own s = 0 through the 1960/61 season, WORLD-17's wage limit from the books (→!WORLD-17) and the books' competition money (→!ECON-36). ← the spread alone missed the band in 2010 at s = 1 and for POR NED BEL in every era (measured 261104: 29 of 32 calibration and 31 of 48 held-out cases at 0.23 to 1970): a small league's or a modern giant's all-star squad needs income its league never pays
  - a table enters production only together with WORLD-17's wage limit and the books' competition money (→ECON-36), and only when it passes every part of this gate on season books that count competition money; the books' wage bill is the squad's alone (staff pay sits in operating expenses, →ECON-30). ← with the means level on books without competition money the champions part failed in GER and POR (measured 261104): it held the big leagues' challengers and every small-league giant whose cup and European nights the book left out
    - fit: retain current historical spread anchors and 1 from 2008. Report wage/turnover medians and the former 70% reference diagnostically beside sponsors, gates, competitions and finite backing (→!ECON-36/42); the ratio alone is not a wage cap.
    - books: new commitments obey the funded envelope (→!WORLD-17), owner capital stays separate from income, and realized cash flows reconcile. Wages above turnover with finite funding are allowed; report unsupported commitments, exhausted backing and remaining debt separately. A wage/turnover ratio above one alone never fails a case.
    - champions: on the same worlds each country's 1980–2009 champions, pooled over the seeds, stay within the real leagues' spread (→!LEAGUE-10: 4–9 different champions, the most titles of one club 7–17), or no further outside it than the released world on the same seeds plus history's noise: the most any of 19 placebo sets ends further outside it than released, in any country. ← the model's own 261011 spread left the real Portuguese, German and French leagues outside it, and one history per seed can end further out by chance in one of eight countries; 19 placebos fail a candidate that changes nothing at most once in 20
      - points outside: the different champions and the most titles of one club, each counted by how far it sits outside its range, summed over the seeds.
      - a placebo set is the released world lived again on the same seeds with its first season's (1930/31) results drawn afresh, each set its own draw; clubs, rules and every later draw unchanged.
    - careers: LEAGUE-13's 석유 재벌 and 중견 사업가 reference careers (ENG ESP FRA GER × 2 seeds, 1950–1969, no traits), lived with the three, end in no more bankruptcies in either tier than the same careers on the released rules: the club's (→ECON-24) and the owner's at OWNER-8's living costs; titles, top-flight seasons and ECON-29's rows are read beside. ← the three change what an owner buys and pays (the takeover's price, cash and first season's expenses, every star's wage), which the gate's worlds, holding no owner, never read
  - a country's own anchors replace the shared table only where a primary record sets a pay cap; England's maximum wage gives s = 0 through the 1960/61 season, in force only with a shared table that passed the gate, never alone. ← one country's statute is not every country's market, and alone it would cheapen only England's stars against every other league's full star pay
  - a running contract keeps its wage (→ECON-4); a table in force prices demands, renewals and signings from its first use and the books from the next close.
- CLUB-26 [o] Players negotiate contracts when a transfer window opens (summer as the season starts, winter on 1 January, →CLUB-17): one in the final season of his contract asks to renew, and one with at most three seasons left, this one included, who is paid 25% or more below his market wage asks for an improved contract, at most once a season. He names a demand (market wage × his Ballon d'Or premium × the build's player-wage effects →ECON-22 × his agent's premium →CLUB-30) and answers an offer at or above his floor, demand × (1 − goodwill), through the renewal answer (→!CLUB-54); below the floor he refuses. ← a player is paid what he is worth when his contract comes up, as in real football, and how a club treats its players decides what he settles for
  - Ballon d'Or premium (→PLAYER-27): ×2 for a winner in one of the last three closed seasons, plus 0.4 for each additional win in that window (two wins ×2.4, three ×2.8); ×1.4 for a second or third place there without a win; otherwise ×1. This multiplies the ability-based market wage, raised to the era's star pay spread (→!CLUB-48). The improved-contract test and 재계약 기조's caps measure against market wage × this premium. ← a winner's next contract is priced on the award as well as his ability, and a delegated club does not lose him to its own cap
  - goodwill: squad investment (→ECON-16) −5/0/+5/+10/+15%; the completed training ground +1 to +5% by level (→ECON-32); the 라커룸 문화 card: 가족 같은 클럽 +5, 스타 대우 +10 for players rated 70+, 철저한 경쟁 −5; 긴축 재정 −5; (morale − 60)/4 %; within −10 to +30%.
  - the owner offers the floor or more with a term, or declines; the talk shows demand, floor, the contract's clauses (→CLUB-29), yearly cost and runway before the choice (→WEB-68).
  - delegated (→STAFF-13): the 단장 (→STAFF-20) offers the floor for 2 seasons past this one (1 from age 32), never ending before the running contract, when 재계약 기조 keeps the player at that floor, the 단장's plan allows the raise (→ECON-33) and the insolvency stop lets it through (→ECON-41); otherwise he declines and says why (→CLUB-27). The player answers the offer (→CLUB-54). ← the cash checks alone let a promoted club's staff agree raises its income could not carry
  - 재계약 기조, whose area is defined in →ECON-25, says whom the staff keep and how far they go:
    | option | keeps | floor at most |
    |---|---|---|
    | 표준 (default) | everyone | 110% of his market wage |
    | 모두 붙잡기 | everyone | 140% |
    | 핵심만 붙잡기 | the starting XI as home shows it (→WEB-58); the rest are declined | 140% |
    | 짠물 | everyone | 100% |
    | 젊은 선수 우선 | players under 30 | 110% |
  - terms: a contract signed in the summer window runs 1–5 seasons, this one included; one signed in the winter window runs the rest of this season and 0–4 more (½ to 4½ years); every contract ends at a season's close (→CLUB-28). A talk answered after its opening, or an unhappy player's floor met later, takes the summer terms before 1 January and the winter terms from it.
  - an agreed wage is fixed for its term apart from its clauses (→CLUB-29); new terms run from the agreement and are never backdated; no player asks outside a window opening, and no contract renews itself.
- CLUB-27 [o] A declined player becomes unhappy (언해피) unless the manager talks him round. Unhappy, he plays 3 below his ability, costs squad morale 1 each settled round he starts, refuses to renew, and after 6 weeks hands in a transfer request: his stance becomes 이적 명단 and cannot be set to 이적 불가 (→CLUB-22). Meeting his floor later, or his sale, ends it. ← refusing a player what he is worth has a price, as in real football
  - talking him round: 15% + 45% for a motivator (동기부여형, →STAFF-14) + (trust − 50)/200 + (flexibility − 50)/400, within 5–85%, from the player's own stream for that talk; the outcome is an inbox item.
  - a declined offer from a bigger club (a higher division, or the same division and a higher reputation) of at least his value — declined by the owner, by the 단장 or unseen by his stance — makes a player of 야망 높음 unhappy with 25% and of 매우 높음 with 50% (→PLAYER-7), from his own stream for that offer, unless the manager talks him round as above; this unhappiness ends with his sale or at the next season's close. ← an ambitious player wants the bigger stage
  - the squad shows an 언해피 badge with its reason (→WEB-68).
- CLUB-28 [o] A player whose contract ends unrenewed leaves at the close on a free transfer, in every era; no compensation is paid. A retirement announcement (→CLUB-3) needs no renewal. ← one contract market, as today's football knows it, in every era; the contract rules before 1995 are not modelled
- CLUB-29 [o] Every player contract carries its own clauses, settled when it is signed (renewal, improved contract, transfer, free agent, academy promotion, the founding squad and the players who refill a squad at the close) from the player's stream for that signing and tilted by his agent (→CLUB-30): a promotion clause raises the wage from the first round after the club goes up, a relegation clause cuts it from the first round after it goes down, a Ballon d'Or bonus pays once when he wins the award. ← real contracts differ: some players secured a promotion rise and others none, relegation cuts of 25–50% were common, and stars negotiated award bonuses
  | clause | in contracts | size |
  |---|---|---|
  | promotion rise | 30% with a 1-rated agent to 80% with a 5-rated | +10% to +60% of the wage, larger with a stronger agent |
  | relegation cut | 80% with a 1-rated agent to 40% with a 5-rated | −25% to −50% of the wage, smaller with a stronger agent |
  | Ballon d'Or bonus | only players rated 80+ at signing or with a Ballon d'Or podium in the last three closed seasons: 40% with a 1-rated agent to 90% with a 5-rated | one payment of 25–50% (1-rated) to 50–100% (5-rated) of the yearly wage |
  - the shares and sizes are calibrated with the economy (→ECON-29) within these ranges; a clause applies once per move and changes nothing else in the contract.
  - the Ballon d'Or bonus is paid at the close of a season whose award he wins (→PLAYER-27) while under that contract at our club, at the wage then, as the 발롱도르 보너스 expense owed even when cash is short; a second or third place pays nothing, and loans carry no clauses.
  - the contract talk (→WEB-68) and the player sheet show his clauses.
- CLUB-30 [o] Every player has an agent rated 1–5, set when the player is created and never changing; better players more often have stronger agents. A stronger agent raises his client's demand by 1% per level above 1 (→CLUB-26) and tilts his contract clauses his way (→CLUB-29); the player sheet and the contract talk show the rating. Agent fees and agents steering transfers are not modelled. ← how well a player is represented decides his terms as much as his ability
  - the premium stays small so 재계약 기조 표준's 110% cap still renews a delegated squad at its market wage (measured 261013: 3% a level left ECON-29's wage bill at 43% of revenue, below its band).
- CLUB-31 [o] The youth director sets the academy's training focus each settled round by his rule; the owner neither suggests nor orders it. ← each age group needs different work: fundamentals early, first-team readiness late
  | focus | U-17 | U-19 | U-21 |
  |---|---|---|---|
  | 균형 | ×1.0 | ×1.0 | ×1.0 |
  | 기본기 집중 | ×1.3 | ×0.9 | ×0.9 |
  | 1군 준비 | ×0.9 | ×1.15 | ×1.25 |
  - his rule: 1군 준비 when a U-19 or U-21 prospect is within 5 OVR of being ready (→STAFF-13; within 10 under 데뷔 시점 빠른 데뷔, and only U-21 under 늦게 →CLUB-32); else 기본기 집중 when U-17 holds more prospects than U-19 and U-21 together; else 균형.
- CLUB-32 [o] Two rows of the 유소년 area (→ECON-25) say what the academy is for and how early its prospects go up — set by the owner on the office strategy board (→WEB-116) while 유소년 운영 is his and by the youth director while it is delegated (→ECON-39); the delegated youth director promotes, releases and the staff list by them (→STAFF-13, →CLUB-22), and 데뷔 시점 also sets the coaches' focus rules (→CLUB-13, →CLUB-31). ← what the academy is for is the call of whoever runs it: the owner, or the youth director he hands it to
  | 육성 목표 | the youth director |
  |---|---|
  | 표준 (default) | releases a prospect of 19+ whose potential is below the weakest first-teamer of his line |
  | 1군 공급 | releases nobody before 21: every prospect stays until he is ready or leaves |
  | 판매용 육성 | as 표준; with player sales delegated the staff list non-starters aged 21 or under (→CLUB-22) |
  | 최소 운영 | releases a prospect of 18+ whose potential is below the starters' level of his line |
  | 데뷔 시점 | ready to be promoted (from the promotion age →CLUB-16) | also |
  |---|---|---|
  | 표준 (default) | at the weakest first-teamer of his line, or its starters' level minus 10 | - |
  | 빠른 데뷔 | at the weakest first-teamer minus 3, or the starters' level minus 15 | growth of players ≤ 21 ×1.2, morale baseline −1 |
  | 준비된 뒤 | at the starters' level of his line | - |
  | 늦게 | as 표준, but not before 19 | U-21 growth ×1.15 |

- CLUB-33 [o] Signings run through three people: the chief scout keeps a shortlist all season, the manager asks for lines and slots and names his pick from it, and whoever holds player recruitment decides — the owner, or with recruitment delegated (→STAFF-13) the 단장 (→STAFF-20) within his plan for the owner's request (→ECON-33); the owner's own bids are never the 단장's to answer. ← the list is ready before a window opens, and a manager's wishes cost something when nobody meets them
  - shortlist (스카우트 명단): on a season's first day, on each window's opening day and after every 4th league round, the chief scout lists candidates per line (→PLAYER-3) found within his reach (→!CLUB-51) as 영입's rows shape it (→CLUB-14): by the configured sporting measures (ability then potential, or potential first), free agents first only when those measures tie, then id. A listed player who joins us or another club, retires or falls outside the reach drops off; 사람's 이적시장 shows the list, the day it was drawn and the next draw (→WEB-43).
  - requests (감독 요청), drawn with the shortlist: every short line (fewer than 2 GK, 6 DF, 6 MF or 4 FW, or under 20 players →CLUB-40), then the slot of his formation (→STAFF-22) whose starter a shortlisted candidate who plays its position at 준수 or better beats by the most at that slot (OVR there × level, adaptation left out), when by 5 or more; at most three. For each the manager names a pick among the shortlisted who fit it: the ablest, then potential; a 육성형 manager (→STAFF-14) or one with the youth trait (→STAFF-12) the highest potential among those aged 23 or under first. An interim asks for nothing.
  - at a window's close, a manager whose requests at its opening saw no player join in the window who fits one (of the short line, or playing the requested slot's position at 준수 or better) loses 3 trust, whoever held recruitment; a met request gains nothing.
  - the close is judged the day after the window's last day, so a deadline-day signing counts; a loan joining counts as joining; a manager appointed after the opening is not judged on his predecessor's requests; a club's founding day is its first summer window's opening.
  - with player recruitment delegated the 단장 looks on the window's opening day and every 3rd day after it, and every day while a replacement need is open (→CLUB-42); a look makes moves until his pending bids reach the step's count — 1 at 적당히 and below, 2 at 넉넉히, 3 at 아낌없이 — each pending fee reserved (→ECON-33). ← one bid a week held a funded club to about 18 bids a season
  - needs, first met first: a short line, then a replacement (→CLUB-42), then an upgrade: a candidate who beats a slot's starter at that slot (as a request does) by the margin of the 선수 영입 step he acts on (적당히 5, 넉넉히 3, 아낌없이 2, →ECON-33), while the squad less its players on 이적 명단 (→CLUB-22) is within that step's room: 적당히 24 players, 넉넉히 28, 아낌없이 the registration limit (→CLUB-44); at 최소한만 and 아껴서 he never upgrades. Requests come before the others. ← a bought club often holds 25–35 players nobody trims, and one 24-player room kept a funded 아낌없이 club from signing anyone (measured 261117: a 1950 top-flight takeover holding 35 players and about £1m signed nobody in its first season and was relegated)
    - a player who joined in this window and plays the slot's position stands as its measure when he beats its starter there, each such player for one slot only, so a signing still settling in (→PLAYER-11) closes the slot he was bought for. ← measured on the starter alone the slot stayed open and the 단장 bought for it again in the same window (measured 261110: fee signings 20 → 16 and 11 → 10 on two reference careers)
  - upgrades per window: 적당히 1, 넉넉히 2, 아낌없이 3, or at 넉넉히 and 아낌없이 the number of XI slots below the money bar when that is more; a short line has no cap.
  - the money bar, at 넉넉히 and 아낌없이: the highest ability whose market wage at our division for a player aged 27 (→CLUB-25), for two seasons, fits the spendable money the 단장's plan leaves at the current wage bill (→ECON-33). Every XI slot whose starter is more than the step's margin below it is an upgrade need, the weakest first, besides the slot a candidate beats by the most; a candidate for it still beats its starter by the margin. ← with money a club replaces every weak starter with a dearer, better one, not only its single weakest place
  - making room: with player sales also delegated, at 넉넉히 and 아낌없이 each regular look (not a replacement-need day) while the squad less its listed players holds more than 24 lists players at 협상 가능 on 이적 명단 besides its move until it holds 24 or none fits: players outside the manager's XI aged 24 or over, the least able first, then the oldest, then id; never a loaned player, an announced retirement or one who joined in this window. One 단장 report names that look's listings and the owner may switch any back (→CLUB-22).
    - the same look also lists players outside the XI aged 24 or over who are more than 8 below the money bar, even at 24 or fewer, once a signing for his line has joined in this window, never one who joined this season or last and never below a line's minimum (→CLUB-40's short lines). ← listed before any replacement arrived, a funded club sold 13 and bought 10 (measured 261118) ← the weak players a rich club no longer needs make room for dearer ones ← at one a look a 36-player squad stayed above a 넉넉히 room of 28 through its first window (measured 261117 on a 1960 top-flight takeover)
  - the candidate who fits the need: the manager's pick, then the rest of the shortlist, then the players within the scout's reach (→CLUB-51); for an upgrade at 넉넉히 and 아낌없이, after the manager's pick, everyone within the reach by how far he beats the slot's starter; within each band by ability, then potential, free agents first only when both tie, then id; never a player he bid for in this window before (a negotiator's raised bid excepted, →CLUB-41), never on loan. A candidate who fails the money checks is passed over for the next affordable fit. ← available cash buys a sporting improvement rather than automatically preferring every free player
  - for a request with an actual mediation decision, its support outcome in →CLUB-39 governs whether to defer or prioritize a qualifying alternative/the manager's pick. Ordinary recruitment timing, suitability, limits and money checks still apply.
  - he signs a free agent at once and bids for anyone else as his trait bids (→CLUB-41).
  - money: the cash floor test passes with his wage and fee (→ECON-33), and the insolvency stop lets it through (→ECON-41); a short line filled with a free agent needs the stop alone.
  - each move and each answer reaches the inbox as a 단장 report naming the need, the manager's request when it is one, the row behind it and the money check.
  - targets for delegated recruitment, measured on reference careers: one selling club supplies at most two of a window's signings and at most a quarter of the club's fee signings over any five seasons; a top-flight club recruiting at 아낌없이 (measured under the retired 재정 기조 공격적) with the cash to pay (owner funding included, →OWNER-3) pays at least 0.5× the British record then standing (→CLUB-46) for its dearest signing within its first three such seasons, as Chelsea (2003–06) and Manchester City (2008) did. ← the owner's 2000s–2020s career, told to spend without limit, took 5 of its 10 dearest signings from one club (four in 2025/26) and 3 from another in 2008/09, and its dearest stayed near a quarter of the record (£7.7m in 2006/07, £32.3m in 2026/27)

- CLUB-34 [o] Actual financial opposition by the director to an unmet manager reinforcement request produces a mediation event under →CLUB-38, with each person's actual explanation.
  - mediation belongs to player recruitment (→WEB-45): owner-held recruitment waits in the 결재함 for mediation without stopping either progression mode (→STAFF-48); delegated recruitment resolves it under →STAFF-26 and reports the result.
  - the owner can support the director, support the manager or use the standing balanced approach, and may make a recorded reinforcement promise (→CLUB-35).
  - a missed first-choice pick does not by itself prove a conflict; distinguish budget restrictions, failed bids, unavailable candidates and the owner's own decision. Current window-request evaluation remains →CLUB-33; mediation's interaction with it is →CLUB-36.

- CLUB-35 [o] A next-window reinforcement promise is a retained commitment with its player-position/role target, deadline and fulfilment result, linked to the mediation and relevant people.
  - judge whether the promised recruitment occurred by its deadline; keeping or breaking it changes the manager's response according to the rules specified under →CLUB-37.
  - dismissing an event, a menu detour or saving/reloading never silently clears the commitment. Record the promise and its resolution in →HIST-15.
  - a post-window free signing cannot silently rewrite the completed window's request evaluation; it can meet an outstanding promise within that promise's own interval (→CLUB-37). Numerical reactions are →CLUB-36.

- CLUB-36 [o] Mediation choices and promise creation, fulfilment, non-fulfilment or cancellation add zero numerical trust change.
  - retain →CLUB-33's existing window-request evaluation unchanged: when none of the opening requests was met by a qualifying arrival, the requesting manager loses 3 trust once for that window; a met request gains none. Do not add a per-promise penalty or defer/waive this evaluation because a promise exists.
  - show distinct factual manager reactions and retained outcomes for a kept, unfulfilled or cancelled promise (→CLUB-37, →HIST-15), without additional morale, trust or relationship bonuses/penalties. A later arrival never retroactively changes the completed window evaluation.

- CLUB-37 [o] A reinforcement promise targets the original request's position/slot or short line, not a mandatory named player, and has a fixed deadline at the end of the next transfer window after the one in which it was made (→CLUB-17).
  - retain the target and absolute deadline at creation. From the promise date through that deadline inclusive, one actual external arrival fitting the target under →CLUB-33's request-fit criteria meets it; permanent recruitment, an incoming loan or a free-agent signing can qualify. A bid, preliminary agreement, existing squad member or academy promotion is not an external arrival.
  - judge the promise on the day after the deadline so deadline-day arrivals count. Fulfilment uses retained actual arrival facts; a qualifying alternative can meet it without the original named pick. Arrival before the next window can qualify, including a free agent, but never rewrites an earlier window's settled request evaluation (→CLUB-36).
  - if the requesting manager leaves while the promise is outstanding, resolve it as cancelled and retain the reason; never transfer its judgement to his successor. A director change alone keeps the promise, target and deadline in force.
  - an outstanding promise for the same manager and target cannot be duplicated or have its deadline moved by making it again. A refreshed shortlist, support-policy change, menu action or reload does not reset it.
  | final status | condition and manager reaction |
  |---|---|
  | fulfilled | a qualifying arrival occurred in the interval; acknowledge that the promised reinforcement arrived |
  | unfulfilled | no qualifying arrival by the deadline; acknowledge the missed commitment and recorded cause, including lack of funds or suitable candidates |
  | cancelled | the requesting manager departed before resolution; record departure as the cancellation reason, separately from success or failure |
  - lack of funds or suitable candidates does not automatically cancel or extend the promise. A promise neither creates money nor bypasses recruitment constraints (→CLUB-39). Keep its final result available; numerical effects are →CLUB-36.

- CLUB-38 [o] During an open transfer window, mediation requires a manager request with a suitable available candidate, actual director opposition because existing financial criteria block the recruitment, and no qualifying arrival yet meeting that request (→CLUB-33).
  - emit at most once for the same manager, reinforcement request and transfer window. Retain that fact across daily checks, shortlist refreshes, screen changes and reloads; a different candidate for the same request does not renew the allowance.
  - a failed negotiation, no available suitable candidate or an owner refusal alone produces an ordinary factual report, not a financial-conflict mediation. The report must state the actual cause (→STAFF-8).
  - ownership and waiting behaviour remain →CLUB-34: recruitment direct waits in the 결재함 in either mode; recruitment delegated resolves/reports under →CLUB-39.

- CLUB-39 [o] Delegated mediation follows the standing support policy (→STAFF-26); direct mediation can choose another outcome for that case (→CLUB-34).
  | support policy | resolution of the disputed request |
  |---|---|
  | 단장 우선 | defer the opposed reinforcement without making a next-window promise |
  | 균형 | first seek a cheaper alternative meeting the existing reinforcement criteria; if none is available within those criteria, make a next-window reinforcement promise |
  | 감독 우선 | first pursue the manager's named player; if that cannot proceed, make a next-window reinforcement promise |
  - no support outcome authorizes delegated spending beyond the existing financial checks (→CLUB-33, →ECON-33), creates funding or guarantees a signing. Prioritizing a player still follows ordinary availability, bidding and contract rules.
  - promises retain their actual target and deadline (→CLUB-35); fulfilment, duplicate-commitment and cancellation rules are →CLUB-37. A support choice does not itself count as a fulfilled recruitment request.

- CLUB-40 [o] A first team aims at 20 players: the founding squad (→CLUB-1), the close's top-up (→CLUB-3), the 단장's short squad (→CLUB-33), replacements (→CLUB-42) and window-close call-ups (→CLUB-43) count to it; sales still stop only at →CLUB-5's minimum. ← real clubs start a season with 20 or more and cover gaps from their academy, so a thin squad lasts a window, not a season
- CLUB-41 [o] The 단장 bids by his trait (→STAFF-20) whenever he bids for a player, whatever the need. ← some directors haggle for weeks to save money, others pay over the odds to finish fast
  | 단장 | first bid, of the asking fee | refused | countered |
  |---|---|---|---|
  | 협상가 | 80% | 5 points more the day after the answer, up to 100%; refused at 100% → the next candidate | declines; 5 points more the next day, up to 100% |
  | no trait | 100% | the next candidate | accepts when it passes the money checks, else the next candidate |
  | 속전속결 | 110% | the next candidate | accepts when it passes the money checks, else the next candidate |
  - in a window's last 7 days a negotiator bids at least 100% and answers a counter as the others do. ← the deadline ends haggling
  - a 단장 acting on 아낌없이 for 선수 영입 adds 10 points to every bid (→ECON-33); every bid and every acceptance passes →CLUB-33's money checks; the asking fee is the one he faces, a negotiator's ×0.9 included (→STAFF-20), and bids are answered as →CLUB-18.
  - his wage offer is the smallest step of the player's demand (→CLUB-53) whose chance is at least 60%, up to his acted 선수 영입 step's ceiling (100% at 최소한만 and 아껴서, 125% at 적당히, 150% at 넉넉히, 200% at 아낌없이), and it passes the money checks with that wage; when no step does, he moves to the next candidate. A free agent is offered terms the same way. ← a rich club that pays a player more than he asks gets players a thrifty one cannot
- CLUB-42 [o] A departure opens a replacement need for the leaving player's line (→PLAYER-3) when he was in the starting XI as home shows it (→WEB-58) or the squad is under 20 after it (→CLUB-40), whoever decided it. ← a club that loses a starter or thins its squad buys again in the same window
  - departures: a sale (→CLUB-22), and at the close a contract run out (→CLUB-28) or a retirement (→CLUB-3); the close's top-up comes first, so after the close only a departed starter opens a need.
  - with player recruitment delegated the 단장 looks the day after it opens and every day after while it is open (→CLUB-33); candidates of the line come in →CLUB-33's order, and one the money checks rule out is passed over for the next, cheaper one.
  - a need comes after short lines and before upgrades, has no upgrade cap, and closes when a player of its line joins (a loan counts) or its window closes (→CLUB-43).
  - with recruitment held by the owner, the departure's report names the open need and the owner buys.
- CLUB-43 [o] At a window's close, judged the day after its last day (→CLUB-33), each replacement need still open and then each player the squad lacks below 20 is called up from the academy. ← an academy, not an empty bench, covers a failed window
  - with academy promotion delegated the youth director (→STAFF-13) calls up the ablest prospect of the need's line from the promotion age (→CLUB-16), else the ablest prospect of any line, else a generated 18-year-old as at the close (→CLUB-3); for a player the squad lacks, the line the formation lacks most.
  - a call-up ignores 데뷔 시점 readiness (→CLUB-32) and the insolvency stop that holds promotions (→ECON-41), signs the first professional contract a promotion signs, and is reported.
  - with academy promotion held by the owner, the youth director's report recommends the same prospects and the owner promotes; no generated player joins before the close's top-up.
  - never above the registration limit (→CLUB-44).

- CLUB-44 [o] A club holds no more players than the registration rule of its league in that season allows, by country, division and year as the real leagues set them; where a league had no rule, the game's own ceiling of 40 players applies. ← real caps are recent (England's top flight from 2010) and some leagues never had one, so one fixed number fits no era
  | country | division | seasons | counted players at most | not counted |
  |---|---|---|---|---|
  | ENG | top flight | 2010– | 25 | aged 21 or under |
  | ENG | second | 2020– | 25 | aged 21 or under, except loan players |
  | ENG | third, fourth | 2020– | 22 | aged 21 or under; goalkeepers |
  | ESP | first, second | 2000– (start estimated) | 25 | academy graduates aged 22 or under |
  | ITA | top flight | 2015–2018 | 25 | aged 21 or under |
  | ITA | top flight | 2019– (switch estimated) | 25 | aged 22 or under |
  | ITA | second | 2013–2016 (estimated) | 22 | aged 21 or under |
  | ITA | second | 2017– | 18, plus 2 who have been at the club 4+ seasons | aged 21 or under |
  | ITA | third | 2020– (estimated) | 24 | - |
  | POR | first, second | 2013–2017 (estimated) | 27 | aged 22 or under |
  | POR | first, second | 2018– (switch estimated) | 30 | aged 22 or under |
  | BEL | first, second | 2012– (start estimated) | 25 | aged 20 or under |
  | GER, FRA, NED; any other league before its first row | every division | every season | 40 in all | - |
  - ages are by the season's start year: "aged 21 or under" is born in that year − 21 or later.
  - Spain's academy exemption follows recorded graduation from the registering club, including a return on a transfer, free signing or loan. Graduation from another club gives no exemption.
  - the 40-player ceiling counts everyone, exempt players included, under every rule. ← about the most a club carried with its reserves: some 30 professionals at an English club in the 1950s, about 35 players at a Ligue 1 club in 2022
  - the rule of the division the club plays in this season applies; a club over it (after a promotion, a new season's rule, or players ageing into the count) keeps its players and adds no counted player — no signing, loan, promotion or call-up — until it is under it.
  - the catalog keeps every row with its source, and a start or switch marked estimated shows as estimated (→ECON-3).
  - every squad count on screen shows counted players against the limit, and exempt players beside it.

- CLUB-45 [o] A suspended player (→MATCH-19) is unavailable for the matches his ban counts: left out of the lineup and the bench, like an injured player. A ban is an inbox item and an event; a player one yellow short of a league ban carries a warning on the squad and lineup.

- CLUB-46 [o] A transfer value (→CLUB-25) follows its era's transfer market, not the wage curve alone: the year's transfer premium, on top of the football index (→ECON-26), reaches a value in proportion to how far its market points stand above the wage curve's pivot (70), in full from 10 points above it, so the stars' fees stand where real English football's stood in every era while a lower-division player's fee grows with football's income alone. ← fees grew with football's income until the late 1970s and far faster since at the top (British record £165,000 in 1969, £1.5m in 1979, £15m in 1996, £125m in 2025) but hardly in the lower divisions; on the wage curve and the index alone reference careers valued the top flight's dearest player at about a third of the record in the 1980s and at 0.14–0.24 of it from the late 1990s
  - the premium is a multiple by year, geometric between these anchors, flat before the first and after the last; every country uses it, its own football index and currency carrying the rest:
    | year | 1950 | 1957 | 1967 | 1977 | 1979 | 1993 | 1996 | 2008 | 2013 | 2025 |
    |---|---|---|---|---|---|---|---|---|---|---|
    | premium | 0.5 | 0.75 | 0.85 | 1.2 | 1.8 | 2 | 3.2 | 3.2 | 3.9 | 5.2 |
  - the steps follow the real market: the maximum wage's 1950s, the first £1m fees of 1979, the 1980s' stagnation, Bosman and pay-television from 1995–96, the broadcasting boom from 2009.
  - a better player is always dearer: no premium falls so low that its reach outweighs a point's wage step (at least 0.37 for a 10-point reach).
  - when the year's premium exceeds one, its reach is read from current ability plus the existing youth-promise allowance before the wage curve's age discounts. The base value still counts age and remaining earning years; a premium at or below one keeps its age-adjusted reach. ← a young first-team player's age must not discount both his base price and his access to the modern transfer market, while the early market's compression stays calibrated
  - targets (ENG, every top-flight player's value each summer): the dearest at 0.5–1.0× the British record fee standing that year, since sales run up to 160% of value (→CLUB-22); the mean at 0.6–1.4× the Premier League's average fee where one is published (Transfer Price Index, free transfers excluded: £594,000 in 1992/93, £2.4m in 2002/03, £5.6m in 2013/14, £24m in 2025). Sources: the progression of the British transfer fee record; Tomkins Times' Transfer Price Index.
  - measured 261031 (scripts/calibrate-transfers.ts, ENG reference careers 1950–2029, summers within 2 years of the year; before = the same careers on the wage curve and the index alone, after = 8 careers, 4 of them seeds the anchors were not fitted on; the 4 unseen alone keep 13 of 15 years in band, 1993's mean 1.40 and 2025's dearest 1.01 just outside):
    | year | dearest / record, before → after | mean / average fee, before → after | after, unseen careers |
    |---|---|---|---|
    | 1952 | 1.58 → 0.86 | - | £29k |
    | 1957 | 0.99 → 0.78 | - | £53k |
    | 1962 | 0.73 → 0.59 | - | £67k |
    | 1967 | 0.93 → 0.84 | - | £96k |
    | 1972 | 0.65 → 0.70 | - | £166k |
    | 1977 | 0.61 → 0.80 | - | £429k |
    | 1982 | 0.39 → 0.76 | - | £1.19m |
    | 1987 | 0.32 → 0.64 | - | £2.12m |
    | 1993 | 0.35 → 0.81 | 0.71 → 1.34 | £4.89m, mean £832k |
    | 1997 | 0.21 → 0.74 | - | £11.7m |
    | 2003 | 0.21 → 0.69 | 0.49 → 1.33 | £20.3m, mean £3.29m |
    | 2008 | 0.24 → 0.86 | - | £30.3m |
    | 2013 | 0.14 → 0.56 | 0.43 → 1.28 | £46.7m, mean £7.23m |
    | 2018 | 0.15 → 0.59 | - | £62.1m |
    | 2025 | 0.17 → 0.93 | 0.19 → 0.74 | £126.5m, mean £19.0m |
  - the reference club's own fees, measured beside (the unseen careers): its dearest sale £1.2m in the 1980s, £57m in the 2000s and £130m in the 2020s; sales 7–14% of its turnover from the 1960s (2% in the 2010s–2020s before); 1950s lower-division fees as before (second-tier buys about £800, sales £200).
  - ECON-29 on ENG ESP FRA GER (default build, reference club, 60 seasons), before → after: operating result before player trading 8.1% → 5.0%, player sales 7.6% → 11.7% of revenue, net result with trading 15.7% → 16.8%, facility ladder 39.2 → 41.3 seasons, none bankrupt; CLUB-25's wages unchanged (80 earns 7.37× 60, the second tier 40%).

- CLUB-47 [o] Every market candidate not ours carries the scout's verdict (스카우트 판정): a grade A–E read against our current XI with the measures of the shortlist and the manager's requests (→!CLUB-33), and its reasons. ← the owner reads one answer before the detail, and it agrees with what the manager and the 단장 act on
  - the gap: at the slot he would take (→!CLUB-14), his OVR there × level minus that slot's starter's, adaptation left out, as a request measures it; both values are rounded first, so the gap is the difference the owner reads.
  - the first row that holds decides:
    | grade | label | when |
    |---|---|---|
    | A | 즉시 주전 | gap ≥ 10, twice the request margin |
    | B | 주전 보강 | gap ≥ 5, the request margin: the manager would ask for him |
    | C | 경쟁 보강 | gap ≥ 2 (아낌없이's upgrade margin, the smallest the 단장 acts on), his line is short (→CLUB-33), or he is 23 or under, the slot is his main position and his potential is at least 5 above the starter's value there |
    | D | 백업 | gap above −5 |
    | E | 보강 효과 없음 | otherwise |
  - the verdict names its slot, his value there and the starter's; its reasons add what the gap does not say, each a fact of the current world, at most two for and two against, in this order:
    - for: the manager's pick for an open request · he meets an open request · his line is short · growth room (potential − OVR) of 5 or more at 23 or under · a free agent, no fee · tactical fit up (→CLUB-14)
    - against: on arrival 3 or more below settled (→PLAYER-11) · at or past his own pace and stamina decline age (→!PLAYER-17) · outside the 단장's money checks for a signing (→CLUB-33), with its reason
  - the verdict reads exact facts (→PLAYER-18) whoever holds the chief scout post, as the shortlist is drawn; it changes nothing in the world and never gates an approach (→WEB-43).

- CLUB-49 [o] Free agents (자유계약 선수) are players the world holds without a club; nobody becomes one because a list is read. ← a free signing is someone football let go, not a name made up for the owner
  - who joins, at the close: any player whose contract ends unrenewed — ours (→CLUB-28) or one a club nobody owns lets go (→WORLD-16) — and whom no club signs; one who announced his retirement (→CLUB-3) retires instead. A new world's pool fills from its first close.
  - who leaves: a club nobody owns signs a free agent for squad need in a window or at a refresh (every 4 league rounds and the close) by →WORLD-16's choices, recorded as his move; at the close one unsigned through a whole season retires from play, and the retirement chances (→CLUB-3) apply as to any player.
  - the pool keeps at most 200 players; above it the least able retire first at the close.
  - a free agent ages and declines with age as any player (→PLAYER-17) and, untrained, does not grow; his wage is the market wage of the division his ability suits (→CLUB-25); signing him costs no fee.
- CLUB-50 [o] Every recruitment candidate — player (→CLUB-4), manager (→STAFF-17), 단장, chief scout or coach (→STAFF-49) — is one of two kinds, and every list, card and preview names which: another club's, under contract there (a transfer or loan fee for a player, compensation for staff), or a free agent with no club and no fee. ← the market is football's people, not a menu
  - the world already holds every candidate when a list is read; reading, filtering, sorting or changing a setting never creates one.
  - people enter football only through the world's own flows: academy intakes (→CLUB-16), the close's youngsters (→CLUB-3), clubs' next squads and the staff markets' refreshes (→STAFF-17/49).
- CLUB-52 [o] One selling-club answer (매각 판단) decides every bid a club receives for a player: ours to a club nobody owns, another club's to us while player sales are delegated (→CLUB-18), and one club nobody owns's to another (→WORLD-16). ← the seller's state decides between the bid and its asking fee, and a later prestige or history factor is one more line, not a new rule
  - asking fee A: a club nobody owns asks its quoted fee (→CLUB-25, →CLUB-46, a negotiator's ×0.9 →STAFF-20); our club asks →CLUB-18's sale bar of value (its prospect column for a prospect).
  - a bid at or above A is always accepted.
  - below A the seller holds out for its reservation R = A × share, share = 0.85 + its factors + a seeded spread of ±0.08, within 0.5–1 (our club never below 80% of value): a bid at or above R is accepted; one at least R − 0.25 × A gets a counter at R, never below the bid; a lower bid is refused.
  - factors, added to the share (starting values, tuned by measurement):
    | factor | share |
    |---|---|
    | his place at the seller: one of its three best starters / another starter / outside its XI | +0.10 / +0.05 / −0.10 |
    | contract in its final season / one season after this (half before 1995, when a move out of contract still carried a fee) | −0.15 / −0.05 |
    | aged 30–32 / 33+ | −0.10 / −0.20 |
    | a prospect at a club nobody owns (our bar has its own column) | +0.05 |
    | the seller's cash crisis or fixed-cost runway under 4 rounds (→ECON-41) | −0.15 |
    | the seller in financial distress (→ECON-24): a warning / forced sales or administration | −0.05 / −0.25 |
    | the seller's stature (→LEAGUE-10): a giant / a big club / a small club | +0.10 / +0.05 / −0.05 |
    | a club nobody owns relegated at the last close, for one of its starters | −0.10 |
    | a club nobody owns whose player rates 5 or more above its division's level (→WORLD-15), bid for from a higher division | −0.10 |
    | a club nobody owns selling down its wage bill (→WORLD-17) | −0.10 |
    | our player listed (→CLUB-22) / with a transfer request or 언해피 | −0.15 / −0.10 |
    | our bid: the 단장's ability (→STAFF-20) | −(ability − 50)/250, a negotiator −0.05 more, a vacant post +0.05 |
    | our bid: a 데이터 헤드코치 manager (→STAFF-14) | −0.05 |
    | the window's last 3 days | −0.05 |
  - one seeded draw per answer (`<seed>:sale:<bid id>`; between clubs nobody owns `<seed>:npc-sale:<year>:<window>:<buyer id>:<player id>`, one draw per pair and window, so a pair asked again in the window meets the same spread) sets the spread; a factor changes the share, never the draw, so adding one keeps every other answer's draw. The bid view's chances of acceptance and of a counter are the exact probabilities under that draw (→CLUB-14).
  - each answer's report names the factors that moved its reservation.
- CLUB-53 [o] Personal terms (선수 개인 조건): when the selling club agrees, or at once for a free agent, the player answers the buying club's wage offer with chance σ(1.5 + the sum of his factors), one seeded draw per answer (`<seed>:terms:<bid id>`); a refusal ends the bid (rejected by the player, no fee paid) and its report names the factors. ← the player chooses his club too: money, the stage and playing time move him, and a later prestige or club-history factor is one more line
  - his demand is today's quote: his market wage at our club (→CLUB-25). Our offer is a step of it — 100%, 125%, 150% or 200% — and the wage he signs on is the offer.
  - factors, in log-odds (starting values, tuned by measurement):
    | factor | log-odds |
    |---|---|
    | wage: offer below the demand / above it | 3 × ln(offer ÷ demand) / 1.5 × ln(min(offer ÷ demand, 2.5)) |
    | stage: each division our club sits below his club, or for a free agent below the division his ability suits (→CLUB-25) | −1.2 × his ambition weight |
    | stage: our reputation against his club's | (ours − his club's) ÷ 20 × his ambition weight |
    | Europe this season: Champions League / Cup Winners' Cup, UEFA Cup or Europa League / Conference League | +0.6 / +0.3 / +0.15 |
    | leaving a club in Europe this season for one that is not | −0.4 |
    | playing time: he would start for us / he starts now and would not for us | +0.4 / −0.9 |
    | a free agent | +1.0 |
    | leaving his club: his loyalty (→CLUB-54) | − his loyalty term |
    - ambition weight by his 야망 (→PLAYER-18) 1–5: 0.6, 0.8, 1, 1.25, 1.5; halved from age 31.
  - the owner picks the wage step in the bid view, which shows the player's chance and its factors before the bid (→CLUB-14); a counter he accepts keeps his wage step.
  - between clubs nobody owns (→WORLD-16) the buyer offers his market wage at its club (100%), "our" in the factors reads the buying club, and the draw is keyed `<seed>:npc-terms:<year>:<window>:<buyer id>:<player id>`, one per pair and window.
- CLUB-54 [o] The renewal answer (재계약 응답): a player offered a renewal at or above his floor — by the owner or the 단장 (→CLUB-26) or by a club nobody owns (→WORLD-16) — accepts with chance σ(1.5 + the sum of his factors), one seeded draw per offer (`<seed>:renew:<player id>:<year>:<window>`); one who refuses plays on under his contract, may be offered again at the next window opening, and leaves at its close on a free transfer (→CLUB-28). ← a player chooses whether to stay: money, his ambition against his club, playing time, his age and his loyalty decide it
  - factors, in log-odds (starting values, tuned by measurement):
    | factor | log-odds |
    |---|---|
    | wage: offer above his floor | 1.5 × ln(min(offer ÷ floor, 2.5)) |
    | stage: each division his ability suits above his club's (→CLUB-25) | −1.2 × his ambition weight (→CLUB-53) |
    | a club of higher reputation bid for him this window or the last (→CLUB-18, →WORLD-16) | −0.6 × his ambition weight |
    | playing time: he starts / he does not | +0.4 / −0.9 |
    | aged 30–32 / 33+ | +0.5 / +1.0 |
    | loyalty | + his loyalty term |
    | his club in financial distress (→ECON-24) | −0.5 |
  - his loyalty term: his loyalty weight (충성심, →PLAYER-7) × (0.15 a season at the club, at most 1.5, + 0.5 when he came through its academy); the same term counts against leaving in personal terms (→CLUB-53).
  - A signing or loan begins a new stint. A takeover or return to the parent club from loan keeps the stint it resumes. A recorded academy graduate who re-signs for that club still earns the academy term (→!CLUB-44). Missing tenure or origin stays unknown.
  - the owner's talk shows his chance and its factors before the offer (→WEB-68); a delegated offer reports them.
  - a club nobody owns offers a renewal at his market wage at its club (→CLUB-25), for 1–3 seasons (1 from age 31), to a player it still wants — one in its XI or the bench cover of a line, or one aged 23 or under with potential at least 5 above its division's level — when the offer fits its money (→WORLD-17); it lets the others go.
- CLUB-51 [o] The chief scout finds players among those who exist (→!CLUB-50); his ability sets how many he lists and how far he looks at home, 해외 스카우트망 (→ECON-16) how far abroad. ← the scout's two jobs are reading a player exactly (→PLAYER-18/24) and finding the right one
  | chief scout | searched at home | listed per line |
  |---|---|---|
  | vacant, or ability below 60 | our league, the divisions above and below, our country's free agents | 2 |
  | 60–79 | every division of our country and its free agents | 3 |
  | 80+ | every division of our country and its free agents | 4 |
  - 해외 스카우트망 level 1–5 adds the top flights of 0 / 1 / 2 / 4 / all 7 other playable countries, strongest league first (→EURO), with their free agents; the shortlist keeps 0 / 1 / 1 / 2 / 2 of a line's places for players abroad when it has any.
  - the spotter trait (→STAFF-11) ranks players aged 23 or under by potential before ability.
  - within a line, players likely to accept our terms (personal terms →CLUB-53 at 100% of his demand: a chance of at least 30%) are listed before those likely to refuse. ← a small club's scout listing only players who would refuse it finds nobody
  - the reach shapes the shortlist and the 단장's candidates (→CLUB-33); the owner's own search of the world market (→WEB-43) is never limited by it.

## flow

- Mediation: actual recruitment conflict → direct/automatic handling under recruitment responsibility → support choice and any recorded promise → deadline judgement → retained result.

## chg
- r85 261202 CLUB-32✎ set by the owner on the 유소년 page→on the office strategy board
- r84 261119 CLUB-8✎ owner starts no facility work→manual quoted starts and optional per-part continuation
- r83 261118 CLUB-18✎ projected cash below the floor left the selling mechanism implicit→5-point asking-bar reduction for delegated negotiable players outside a distress stage
- r82 261118 CLUB-25✎ implicit ability-fit tier anchors→WORLD-15's 80/70/60/50 levels
- r81 261118 CLUB-33✎ the former runway test in the recruitment line→ECON-33's cash floor test
- r80 261118 CLUB-25/48✎ residual out-of-production gate and interpolation wording→the ability-fit division pricing already in force from r78
- r79 261118 CLUB-44✎ academy exemption without an explicit return rule→recorded graduates of the registering club stay exempt on eligible returns; CLUB-47✎ fixed decline alert at 29→the player's own decline age; CLUB-54✎ tenure and academy term without return rules→a new stint on signing, resumed tenure on parent-club loan return or takeover, and retained documented academy origin on return
- r78 261118 CLUB-25✎ ability-fit wage in force only after its gate, the club's division with 85–90 interpolation until then→in force for every club; +the curve's level set against ECON-36's wage bands; CLUB-28✎ free from 1996, 50% compensation before→free in every era, no compensation; CLUB-26✎ accepts any offer at the floor→answers through CLUB-54, the delegated raise without the runway test; CLUB-24✎ runway test at half the runway −25→forced sales (ECON-24) −25; CLUB-33✎ money bar for the runway plus one season→two seasons within the plan's spendable money; CLUB-51✎ +likely takers listed before likely refusers; CLUB-52✎ the 단장's runway rows −0.05/−0.10→the seller's distress −0.05/−0.25, +the seller's stature +0.10/+0.05/−0.05; CLUB-53✎ +loyalty against leaving; CLUB-54+ renewal answer, loyalty term and NPC renewal offers
- r77 261118 CLUB-52/53✎ NPC draw keys per day→per window (`<year>:<window>:<buyer id>:<player id>`), so a pair retried on a later settlement day meets the same draw
- r76 261118 CLUB-33✎ looks every 7th day, one move a look, none while a bid is pending→every 3rd day, pending bids up to 1/2/3 by step; money-bar upgrade cap at 아낌없이→at 넉넉히 and 아낌없이; money bar ×25 within the season's money→for the runway plus one season within the capital the runway test leaves; money-bar listing at once→once a signing for his line has joined in the window; upgrade candidates the shortlist then the reach→at 넉넉히/아낌없이 everyone within reach by slot gain after the manager's pick; money check squad share→runway test; CLUB-52✎ ours and another club's to us→+one club nobody owns's to another, sales-line factor→runway-test factor, +relegated starter −0.10, +player 5+ above his division bid from higher −0.10, final-season factors halved before 1995, +NPC draw key; CLUB-24✎ wage bill 10 points above the sales line→the runway test failing at half the runway; CLUB-26✎ delegated raise within the squad share→the runway test; CLUB-53✎ clubs nobody owns are not asked→they ask at the market wage with their own draw key
- r75 261117 CLUB-52✎ factors without our manager→+our bid with a 데이터 헤드코치 manager −0.05 (STAFF-14's +5 points of bid acceptance)
- r74 261117 CLUB-18✎ acceptance chance from fee, 단장 and reputation, counters at 110–125% of asking, delegated sales only of non-starters or covered 30+ starters→the selling club's answer (CLUB-52) then the player's (CLUB-53), our sale bar as the asking fee with sales targets; CLUB-41✎ +wage offer steps by the acted step (100/125/150/200%); CLUB-33✎ +money bar at 넉넉히/아낌없이 (every XI slot below it an upgrade need, 아낌없이 cap up to those slots, make-room lists non-XI 24+ players 8 below it); CLUB-52+ selling-club answer (always at asking, reservation share 0.85 + factors ± 0.08, counter at R within 0.25 of A); CLUB-53+ personal terms (σ(1.5 + factors): wage, stage, Europe, playing time, free agent)
- r73 261117 CLUB-33✎ making room lists one player a regular look→as many as bring the squad less its listed to 24, one report a look
- r72 261117 CLUB-33✎ upgrades while the squad has 24 or fewer→while the squad less 이적 명단 players is within the step's room (적당히 24, 넉넉히 28, 아낌없이 the registration limit); +making room: with sales delegated, at 넉넉히/아낌없이 each regular look above 24 lists one non-XI player aged 24+ at 협상 가능, least able first; CLUB-22✎ the 단장's window-opening stances→+the make-room listings
- r71 261114 CLUB-48✎ wages above turnover fail and 70% median gate→funded commitments/cash conservation; wage ratios diagnostic
- r70 261113 CLUB-1✎ the bought club's generated squad becomes its own players, filled to 20→its persisted squad, each as the player he was with his contract, filled to 20 only when it holds fewer
- r69 261113 CLUB-49✎ clubs nobody owns let go their two least able aged 21+ and sign a free agent at 20% a refresh, a new world starts with a pool→unrenewed contracts join, clubs sign free agents for need, the pool fills from the first close; CLUB-48✎ in force with LEAGUE-10's means level→with WORLD-17's wage limit from the books
- r68 261113 CLUB-18/24✎ sell cuts at 재정 기조 runway steps→wage bill over the 단장's sales line, runway <4 rounds a crisis; CLUB-26✎ raise checks runway/12-month ceiling/projection→squad-share room + insolvency stop, 12-month revenue removed; CLUB-33/41/47✎ 재정 기조 options→request steps, fee share→squad money + stop; CLUB-32✎ +youth director while delegated; CLUB-43✎ promotion floor→insolvency stop
- r67 261110 CLUB-26✎ revenue over the last 12 months of a club bought this season read from this season's turnover alone (£0 on its first owned day)→last season from the books it was bought with
- r66 261110 CLUB-33✎ an upgrade measured against the slot's starter alone→a player who joined in this window and plays its position stands as its measure when he beats the starter, each for one slot
- r65 261110 CLUB-33✎ delegated recruitment without targets→targets: one seller ≤2 of a window's signings and ≤¼ of fee signings over 5 seasons; a funded 공격적 top-flight club's dearest signing ≥0.5× the standing British record within 3 seasons; rules unchanged until measured
- r64 261109 CLUB-25✎ initial wage-era pilot1992:1/2005:1.5/2025:2.5→withdrawn after lived-books hard failure; released quote curve and existing contracts retained, exact measurement tools remain
- r63 261109 CLUB-25✎ player quotes on football index alone→independent estimated wage-era factor (1992:1,2005:1.5,2025:2.5), existing contracts and transfer values unchanged, joint financial calibration before publication
- r62 261109 CLUB-33✎ free agents ahead of sporting quality→configured sporting measures first, free status only breaking ties, manager-pick/list bands and money checks kept; CLUB-46✎ age-adjusted reach for every era→ability plus youth promise before age discounts when premium exceeds one, earlier compression unchanged
- r61 261108 CLUB-25✎ wage division the club's (85–90 toward the top flight, 90+ top-flight)→the club's or the division his ability suits when higher, every club alike, in production only once its gate passes (until then as before); second-tier target a squad at 35–50% of a top-flight squad of the same ability→a player suiting the second tier paid 35–50% of a top-flight wage; transfer values +on the selling club's division only
- r60 261104 CLUB-4✎ offers contributors, prospects, free agents and loans→signs another club's player (transfer, loan) or a free agent, no third kind; CLUB-14✎ stable seeded candidates drawn per season and setting→the world's players, settings only selecting among them; CLUB-3✎ close top-up generated 18-year-olds→free agents of the line first, generated youngsters only when none fits; CLUB-33✎ up to three per line from the market list→per line within the scout's reach; CLUB-49+ free-agent pool (our unsigned expiries and two let go per club nobody owns at the close and at a world's start, 20% join a club per refresh, a whole unsigned season retires, 200 cap, decline without growth); CLUB-50+ every candidate another club's or a free agent, none created by a read; CLUB-51+ the chief scout's reach at home and abroad
- r59 261104 CLUB-48✎ in force s = 1 with no anchor, no means level and no competition money until a table passes→T697's table (0.28 through 1970, 0.61 at 1990, 1 from 2008; England 0 through 1960/61) with LEAGUE-10's means level and the books' competition money, the gate passed (measured 261104); England's anchor enters with the first passing table→in force only with a shared table that passed
- r58 261104 CLUB-48✎ gate fit + books + champions→+careers (석유 재벌 and 중견 사업가 references lived with the three end in no more club or owner bankruptcies than on the released rules); in force from a passing table: the fit's shared s 0.22/0.57/1 on books without competition money→0.28/0.61/1 on books counting it
- r57 261104 CLUB-48✎ champions part: within LEAGUE-10's 261011 spread or no further out than released→within the real leagues' spread (4–9, 7–17) pooled over the seeds, or no further out than released plus the most any of 19 placebo sets (1930/31 results drawn afresh) ends further out
- r56 261104 CLUB-48✎ table enters with LEAGUE-10's means level→with the means level and the books' competition money (→ECON-36), the gate read on books counting it; in force s = 1, no means level→also no competition money; shared s 0.22/0.57/1 fixed→the fit's on books with competition money (0.22/0.57/1 without it)
- r55 261104 CLUB-48✎ in force s = 1→s = 1 until the table (0.22 through 1970, 0.57 at 1990, 1 from 2008; ENG 0 through 1960/61) passes with LEAGUE-10's means level; gate fit + band + held-out revenue→with the means level: fit without it, band and revenue with both, champions within LEAGUE-10's spread
- r54 261104 CLUB-16✎ academy investment and 풀뿌리 유망주 투자 add prospects→academy investment; CLUB-26✎ goodwill +the completed training ground +1 to +5% by level
- r53 261104 CLUB-48✎ W80 at OVR 80 with his potential lowered alike→with his own age and potential (no wage falls as OVR or potential rises; s = 0 a relative approximation, not a legal amount); England's own s = 0 through 1960/61 unconditional→enters with the first table passing the gate, never alone; in force s = 1 in every country and season (T693's candidate missed the band); gate: calibration band→calibration band + no held-out club without a project above its revenue
- r52 261104 CLUB-48+ era star pay spread s (0–1) on every wage term above an ordinary OVR-80 player's, a shared year table (1 from 2008 at the latest) calibrated on the strongest clubs' books, England's own s = 0 through 1960/61; CLUB-25✎ star terms always in full→in full at spread 1 (→CLUB-48); CLUB-26✎ Ballon d'Or premium ×premium→×premium^s
- r51 261103 CLUB-25✎ ordinary OVR wage curve only→+convex premium above 80 (×2 at 95) and top-flight wage division from 85–90; CLUB-26✎ recent winner/podium ×1.20/1.10→×2/1.4, +0.4 per additional recent win; fixed contracts and affordability retained
- r50 261103 CLUB-1✎ a founded club with 20 players, small facilities, 800 supporters and an XI at the league average plus the level offset→the club as it stands at the takeover, filled to 20, its manager kept, facilities by division and stature, supporters by reputation; CLUB-44✎ every division and the amateur league→every division
- r49 261102 CLUB-6✎ automatic XI unless a saved manual XI, strongest/rest presets, manual XI in any slot→the manager's automatic XI only, no owner lineup; CLUB-8✎ facility investment with a stated price→facilities act at their level, no owner facility work; CLUB-9✎ rest selection and saved manual lineup slots removed; CLUB-10✎ match preparation tactic/lineup tabs with draft and apply controls→next-match report draws the manager's lineup, no tactic or lineup control; CLUB-13✎ unless an accepted suggestion or forced owner order→the assistant's rules only, the owner neither suggests nor orders, tab states focus and why (who set it removed); CLUB-15✎ automatic versus optional manual-lineup replacement→whether he would start in the automatic selection; CLUB-16✎ 방향 board's 80+ intake chance removed; CLUB-20- owner morale and fitness requests (nine kinds incl. win bonus) removed; CLUB-23✎ automatic and saved XI→the lineup; CLUB-31✎ unless an accepted suggestion or forced owner order→the youth director's rule only; CLUB-45✎ automatic and saved XI→the lineup; CLUB-33✎ an unmet request's trust loss no longer cites the withdrawn interference rule (→STAFF-5)
- r48 261102 CLUB-26✎ demand market wage × build × agent→× Ballon d'Or premium (×1.20 winner, ×1.10 podium, last three closed seasons), also the improved-contract test and 재계약 기조 caps; CLUB-29✎ promotion/relegation clauses→+Ballon d'Or bonus (80+ or recent podium, 40–90% of contracts, 25–100% of the yearly wage, paid at the close he wins)
- r47 261101 CLUB-47+ the scout's verdict: grade A–E from the slot gap of CLUB-33's request measure (A ≥10, B ≥5, C ≥2 or a short line or a prospect, D >−5, else E) with up to two reasons for and two against
- r46 261101 CLUB-19✎ +1 more morale lost a settled round per overdue owner approval, at most 3 (→STAFF-48); CLUB-34/38✎ owner-held mediation stops either progression mode→waits in the 결재함
- r45 261031 CLUB-46✎ value per ability point 1.125 everywhere→the wage's 1.105, the premium reaching a value by its points above 70 (in full from 80), lower-division values on the wage curve; premium anchors 0.3 (1950)…3.4 (2025)→0.5 (1950)…5.2 (2025), refit on dumped top-flight squads; measured 261031: 0 of 15 compared years outside the bands on 8 careers (10 before)
- r44 261031 CLUB-25✎ transfer values follow the same index→+their own slope and the era's transfer premium; CLUB-46+ transfer values by era: value per ability point 1.105→1.125, a premium over the football index from 0.3 (1950) to 3.4 (2025), targets against the British record fee and the Premier League's average fee
- r43 261029 CLUB-20✎ requests may be unopposed gains→all disclose a real cost/obligation/adverse outcome; backing morale +2→−2, rest-day morale +2→−2; existing paid requests and stochastic chances preserved
- r42 261019 CLUB-6✎ +the manager names the era's substitutes and the set-piece/penalty takers, never injured or suspended players; CLUB-23✎ own players after the match→every player during it, by minutes; CLUB-45+ suspended players unavailable, bans reported
- r41 261016 CLUB-5✎ maximum squad size 26→the league's registration limit; CLUB-43✎ squad maximum→registration limit; CLUB-44+ real registration rules by country, division and year (ENG 25/25/22 from 2010/2020, ESP 25, ITA 25 and Serie B 18+2, POR 27/30, BEL 25, age exemptions) and a 40-player ceiling where none applied
- r40 261016 CLUB-1✎ founding 18→20 players; CLUB-3✎ close top-up to 18 by generated youths→to 20, delegated academy call-ups first; CLUB-33✎ short squad under 18→under 20, +replacement needs before upgrades with daily looks, asking-fee bids (공격적 110%) accepting counters→bids by the 단장's trait; CLUB-40+ squad target 20; CLUB-41+ trait bidding (협상가 80% +5 a day to 100%, none 100%, 속전속결 110%); CLUB-42+ replacement need after a starter's departure or under 20; CLUB-43+ window-close academy call-ups
- r39 261016 CLUB-35/36/37/39✎ promise lifecycle/reactions open→target-fit external arrivals through next-window deadline, next-day judgement, manager departure cancels/director change retains, no duplicate or postponed commitments, zero additional numerical effects and unchanged window trust evaluation
- r38 261016 CLUB-33/34/36✎ broad conflict/open timing and resolution→financial-only mediation with scoped support priority, numerical reactions remain open; CLUB-38/39+ once per manager/request/window, director defers, balanced seeks cheaper fit, manager prioritizes pick, next-window promises without bypassing delegated financial limits
- r37 261016 CLUB-3✎ every announced player retires at the close→accepted playing-coach deferral under STAFF-34; age-41 limit and all retirement chances unchanged
- r36 261016 CLUB-3✎ player retirement only→linked later staff career; CLUB-13/18/22/24/32/33✎ intervention/combined transfers→separate responsibilities; CLUB-34/35+ recruitment-owned mediation and tracked promises; CLUB-36/37+ open mediation and promise-fulfilment/reaction rules
- r35 261015 CLUB-18✎ an offer's fee from value alone (could round below one currency unit)→at least one whole currency unit
- r34 261015 CLUB-1✎ XI at the league average→plus the level's offset (0/−2/−4/−6), +the founding 18 cover the formation; CLUB-2✎ attack/passing/defense/keeper/stamina and overall by role→the player model (→PLAYER); CLUB-3✎ decline after 30→by attribute, refill by the line the formation lacks; CLUB-6✎ role fit→the formation slot by slot by 실효 OVR, +any player in a manual slot; CLUB-9✎ role-safe→slots kept, replacement by 실효 OVR; CLUB-10✎ +the formation with level, adaptation and 실효 OVR; CLUB-11✎ balanced/youth/recovery→균형/회복/하드 with growth ×1/×0.4/×1.6 and recovery 11/16/6, +per-player focus; CLUB-12✎ development and potential revisions→PLAYER-15–17; CLUB-13✎ 유망주 집중→하드 under 15 fatigue and morale 50+, +player rule 회복 at fatigue 40+; CLUB-14✎ role filters→position and line, +positions, traits, arrival and settled 실효 OVR; CLUB-16✎ +prospects carry the model; CLUB-19✎ +1 per 리더 (≤3), −1 per round from the third 하드 round; CLUB-21✎ stamina/passing/defence→체력/패스/태클 and 위치선정; CLUB-23✎ stamina→체력, +하드 training injuries 0.5%; CLUB-25✎ ability→OVR; CLUB-27✎ +야망 unhappiness after a declined bigger club's offer (25%/50%); CLUB-24✎ a bench player of his role within 3 ability→one who plays his slot within 3 실효 OVR; CLUB-32✎ CLUB-33✎ role→line and formation slot
- r33 261014 CLUB-33✎ the window's close→judged the day after its last day; +a loan counts as joining, a manager appointed since is not judged, founding opens the first window
- r32 261014 CLUB-33✎ the chief scout signs→the scout's all-season shortlist, the manager's requests with his pick and −3 trust when none is met at a window's close, the 단장 decides when delegated; CLUB-14✎ CLUB-18✎ the chief scout's negotiation→the 단장's; CLUB-18✎ CLUB-22✎ CLUB-26✎ delegated staff→the 단장; CLUB-21✎ 머니볼 negotiator scout→negotiator 단장
- r31 261014 CLUB-21+ 글로벌 스카우팅 synergy (해외 유스 스카우트 · 해외 스카우트망 3+ · spotter or 65+ chief scout → intake and candidate potential +2)
- r30 261014 CLUB-33+ delegated signings at level 4: weekly looks in a window, short roles then upgrades by 재정 기조, free agents first, bids at the asking fee, within 재정 기조's money checks
- r29 261014 CLUB-21✎ 상업 제국 marketing 4+→해외 마케팅 4+; CLUB-16✎ +풀뿌리 유망주 투자 and the bases add prospects and potential
- r28 261014 CLUB-32+ 육성 목표 (표준, 1군 공급, 판매용 육성, 최소 운영) and 데뷔 시점 (표준, 빠른 데뷔, 준비된 뒤, 늦게) set the youth director's promotion, release and listing; CLUB-22✎ +staff set stances at window openings by 매각 기조 and 육성 목표; CLUB-21✎ 트레이딩 머신 1군 직행 경로→데뷔 시점 빠른 데뷔; CLUB-13✎ CLUB-31✎ focus rules read 데뷔 시점
- r27 261014 CLUB-18✎ sale bar 130%/200% of value→by 매각 기조 (셀링 클럽 110/160 … 핵심 지키기 150/250, never a starter), runway steps 13/30 rounds→the 재정 기조 steps; CLUB-24✎ runway 30 weeks / 13-week warning→the 재정 기조 steps; CLUB-26✎ the owner's talk rule (wage cap 90–140%, minimum OVR, maximum age)→재계약 기조 (표준 110%, 모두 붙잡기 140%, 핵심만 붙잡기 starters 140%, 짠물 100%, 젊은 선수 우선 under 30), cash checks 13 rounds and 65%→재정 기조
- r26 261013 CLUB-12✎ facilities→the training ground; CLUB-16✎ facilities→academy facilities; CLUB-21✎ 상업 제국 facilities 6+→stadium 30,000+
- r25 261013 CLUB-13✎ the owner's focus at intervention level 1, the assistant's otherwise→always the assistant's, owner suggestions or forced orders (→STAFF-19); CLUB-16✎ one academy→U-17/U-19/U-21 by age, growth ×1.2/1.0/0.8, leave at 21 (was 22, staff release at 19), promotion from 16 (17 in England); CLUB-31+ youth training focus by the youth director
- r24 261013 CLUB-13✎ choosing a focus took the decision back from the assistant→refused while the level delegates it
- r23 261013 CLUB-30✎ agent premium 3%→1% of the demand per level above 1
- r22 261013 CLUB-3✎ top-up youths at the close five below the club's XI→five below the division's average strength on its market wage; CLUB-25✎ measured ratios none→recorded; CLUB-26✎ delegated checks: talk rule, 13 rounds of cash and the season projection→+the yearly wage bill after the raise within 65% of the last 12 months' revenue
- r21 261013 CLUB-13✎ training view→the 훈련 tab, +the delegated assistant's rule; CLUB-16✎ odds on the academy dial and build board→on the operating board; CLUB-26✎ delegated within the squad investment's pay ceiling→within the owner's talk rule (wage cap 90–140% of market, minimum OVR, maximum age)
- r20 261013 CLUB-26✎ delegated offers for 2 seasons→2 seasons past this one (1 from age 32), never ending before the running contract; +terms of a talk answered after its opening by the half of the season; CLUB-29✎ +the founding squad and the close's refills settle clauses
- r19 261013 CLUB-26✎ talks on 1 January→when a transfer window opens (summer and winter), renewal in the final season plus an improved contract with at most three seasons left and 25%+ below market once a season, ×agent premium, terms by window (winter ½–4½ years), never backdated; CLUB-29+ promotion and relegation clauses per contract by chance, tilted by the agent; CLUB-30+ agents rated 1–5 (fees and transfer steering not modelled)
- r18 261013 CLUB-26✎ a player 25%+ below his market wage asks for a raise once a season→talks only at renewal, a running wage never changes mid-term; delegated offers +the season's cash projection with the raise still ends the season covering 13 rounds of costs
- r17 261012 CLUB-25+ market wages; CLUB-26+ contract talks with goodwill and a floor (silent 3-season renewal at the close removed); CLUB-27+ unhappy players and transfer requests, a motivator talking them round; CLUB-28+ expiring contracts, Bosman from 1996
- r16 261012 CLUB-14✎ +market list per season and settings (no reroll by switching back), one ID one player, a bid keeps its player and terms; CLUB-20✎ stream for that round and revision→for that request and round
- r15 261011 CLUB-22✎ transfer list at a 90/110/140% ask→a stance per player (listed 85–105% offers, open, untouchable refusing below 150%); CLUB-24+ delegated verdict on big offers for untouchable players
- r14 261011 CLUB-3✎ retire at 36→spring announcement with age chances, retirement at the close, 41 forced; CLUB-4✎ instant sale→sale only by an accepted offer; CLUB-12✎ +yearly potential breakthroughs and stalls, attributes capped at 99; CLUB-18✎ bidders from the same country and division→clubs suited to the player; CLUB-22+ transfer list; CLUB-23+ injuries
- r13 261010 CLUB-21✎ 머니볼/상업 제국 vision conditions→build cards, +우리 동네 아이들 +트레이딩 머신 cross-slot combos
- r12 261010 CLUB-18✎ delegated sales at a flat 130%→a sale bar of 130% (prospects 200%) lowered for age, contract and cash runway
- r11 261010 CLUB-16✎ +academy investment, vision and synergy terms, golden-prospect odds; CLUB-19✎ +manager style/vision/synergy baseline terms and a motivator's defeat cushion; CLUB-20✎ care actions (rest day, intensive care, team dinner, special bonus, owner's visit, friendly)→owner requests to the manager and staff with stated chances (special bonus removed, win bonus per win); CLUB-21+ build synergies
- r10 261009 CLUB-1✎ fixed founding strength→league-average XI; CLUB-11✎ recovery 8/4/13→11/7/16; CLUB-19✎ morale baseline 55→58
- r9 261009 CLUB-20+ care actions with costs and cooldowns
- r8 261009 CLUB-17✎ summer window 14 June–1 September→season close–1 September
- r7 261009 CLUB-19+ no morale→results- and support-driven squad morale affecting match strength
- r6 261008 CLUB-4✎ instant fee transfers→free agents instant, fee transfers by bids; CLUB-16+ youth academy; CLUB-17+ transfer windows; CLUB-18+ negotiation and incoming bids
- r5 261008 CLUB-14+ CLUB-15+ long unfiltered market attribute cards→role-focused candidates with tactical and budget previews
- r4 261008 CLUB-11+ CLUB-12+ CLUB-13+ annual-only opaque growth→visible per-round training choices and individual potential-based development
- r3 261008 CLUB-6✎ CLUB-10+ automatic-only selection→automatic or manual two-action preparation; last-request-only trust protection→bounded per-round negotiation history
- r2 261008 CLUB-9+ generic tactic bonuses→roster/opponent/fatigue-dependent four-way tradeoffs
- r1 261007 initial
