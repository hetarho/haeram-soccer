# STAFF Manager demands and personality
> r46 | Define the browser-demo rules for manager demands and personality.

## decisions
- STAFF-1 [o] Manager offers show ability, development (육성: growth of players under 27), philosophy, flexibility, pride, selection trait (or none), salary and term; hiring charges disclosed costs.
- STAFF-2 [x] Owner tactical requests specify possession/balanced/counter/pressing and a tone: respectful, evidence, support, or demand.
- STAFF-3 [x] Response score combines flexibility and trust, philosophy mismatch, tone, pride, and prior conflicts; seeded response may accept, reluctantly accept, condition, or refuse.
- STAFF-4 [x] Only accepted/reluctantly accepted requests change applied tactics; conditional requests require visible support acceptance.
- STAFF-5 [x] Repeated strong interference reduces trust and increases conflicts; a proud manager at trust <=25 may resign after accumulated conflict or a severe ultimatum.
- STAFF-6 [o] Display the applied tactic (→STAFF-22) and the manager's trust separately.
- STAFF-7 [o] Resignation appoints a basic interim and preserves tenure and departure facts; with the manager post delegated (→STAFF-18) the staff appoint a successor at once and the clock runs on, otherwise it stops unattended simulation and the owner hires a successor.
- STAFF-8 [o] All reactions and explanations follow actual state; manager speech never claims an unperformed transfer or tactic change.

- STAFF-9 [x] A manager answers each tactic/tone combination at most once per season-round; changing tones cannot reroll a previous response or farm positive trust. Positive trust from accepted requests or conditional support is awarded at most once per manager per season-round; older saves start with empty bounded request history.

- STAFF-10 [x] Before requesting tactics, show the manager philosophy, trust, likely response range and strong-demand trust cost. A forecast is not a guarantee; display the actual response and applied tactic separately.

- STAFF-11 [o] Seven coaching departments sit below the manager: assistant (training choice), attack, defense, goalkeeping, fitness (recovery), each scaling the growth of the attributes it owns (→PLAYER-15), youth director (academy intake and growth) and chief scout (how far the shortlist looks →CLUB-51, how exactly other clubs' players read →PLAYER-18/24); the 단장 sits beside them (→STAFF-20). ← real club structure; each department owns a visible effect
  - effect multiplier 1 + (ability − 50)/200 within 0.85–1.25; traits: developer (age ≤ 21 growth), specialist (department skill ×1.15), recovery (+2 fatigue recovery), spotter (young players ranked by potential →CLUB-51), negotiator (the 단장's: lower fees, better acceptance, haggling bids →CLUB-41), closer (속전속결, the 단장's: bids over the asking fee and takes counters →CLUB-41)
  - absent staff (older saves) and ability-50 trait-less members are exactly neutral; a vacant department is worse than neutral
  - each post's candidates are its free agents and other clubs' holders of the post (→!STAFF-49).
  - new clubs start with unpaid ability-50 volunteers; hired coaches cost a wage fixed for a term of 1–5 seasons the owner chooses (delegated staff: 코치 기조's term, →STAFF-15) plus a signing fee; replacing or releasing a paid coach or manager pays 25% of the annual wage for each season left on his contract
- STAFF-12 [o] Hired managers may carry a selection trait: youth (+4 selection value for age ≤ 21), rotation (fatigue weighs double) or stable (fatigue weighs half). The founding manager has none; a developer style (→STAFF-14) selects like the youth trait, so a developer never draws it, a firefighter's youth draw becomes stable and a gegenpress coach's stable draw becomes rotation.
- STAFF-13 [o] Business decisions follow the seven independent responsibilities in →WEB-45. A delegated category's settings are set by its delegate (→ECON-39), its money follows the 단장's plan for the owner's request (→ECON-33), and it reports its decisions and plans (→ECON-40).
  - the director handles delegated player contracts, recruitment, sale responses and manager appointments, and plans the money of every delegated category, 유소년 운영's included (유소년 투자 and the youth director's pay); the youth director sets 육성 목표 and 데뷔 시점 and handles delegated academy promotion/release; commercial staff handle delegated sponsors; staff handle delegated staff appointments, including the director and scout.
  - recruitment and sales are separate authorities. Recruitment-owned mediation follows →CLUB-34; a direct category is never auto-decided merely because time progression is automatic.
  - new-game responsibility defaults are owned by →WEB-45. Training focus remains the coaches' decision at every configuration (→CLUB-13/31); the owner has no training control.
  - the owner may still promote/release a prospect, answer an available contract talk or bid, sign a sponsor, and hire/renew/release staff. Such an action never silently changes the category's responsibility; a delegated staff post can be refilled under 코치 기조.
  - a delegated youth director promotes a prospect of promotion age (→CLUB-16) who is ready by 데뷔 시점 (→CLUB-32), while the squad and line have room (→PLAYER-3), and releases by 육성 목표. Keep the rest in U-21 until ready or 21.
  - he promotes nobody while the insolvency stop's cash test holds with every ready prospect's wage added (→ECON-41), and reports a deferral. ← every promotion adds a first-team wage
  - a window-close call-up (→CLUB-43) is the exception: it skips 데뷔 시점 readiness and that stop.

- STAFF-14 [o] Every hire candidate belongs to a school of football; new free agents (→STAFF-17) take their schools in turn from a seeded order of all eight per season, drawn from their own stream so the other attributes stay put. ← choosing a manager is choosing how the club plays and grows, with a clear price
  | style | tactic | effects |
  |---|---|---|
  | 포지셔널 플레이 | possession | pass +2, possession +2, shots −0.5 points; opponent build-up −1 point |
  | 게겐프레싱 | press | shots +0.8; opponent build-up −3 points; in-match drain ×1.1; fatigue +1 per match |
  | 실리 역습 | counter | opponent chances −1.2, possession −2, shots +0.3; opponent final-third passes −1.5 points |
  | 수비 조직가 | balanced | opponent chances −1.8, shots −0.8; opponent final-third passes −1 point |
  | 동기부여형 | own | morale baseline +6, defeats cost 2 less |
  | 육성형 | own | growth of players aged ≤ 21 ×1.3; selects them like the youth trait |
  | 소방수 | own | strength +1.5, morale baseline +3, morale +10 on arrival; growth ×0.85; one-season contract |
  | 데이터 헤드코치 | own | a selling club's reservation share −0.05 on our bids (→CLUB-52); morale baseline −2 |
  - a style with a tactic sets the manager's philosophy; the owner chooses a term of 1–5 seasons when hiring or renewing, never past the manager's 70th year, and the firefighter signs for 1; the wage is fixed for the term.
  - candidates fit their school: youth/flexibility/pride bands positional 50–80/15–45/60–95, gegenpress 55–85/25–55/45–80 (ages 34–58), counter 40–65/45–80/50–90, organizer 40–65/25–55/40–75, motivator 45–75/50–85/35–70, developer 70–90/40–75/25–60, firefighter 35–55/55–90/45–80 with level 55–85 and ages 50–64 (a veteran at or past his prime, OVR = POT), data head coach 50–80/60–90/25–50 (ages 32–48); other levels 45–85. The draws keep their order, so names, ids and philosophies stay put; the founding manager and interims are unbanded.
  - no manager renews himself: on 1 April the owner is reminded of a contract ending at the close (연봉 · 계약금 · term) and may renew while the manager is not interim, at quote(120 + ability) a year with a 10% fee, for 1–5 seasons (the firefighter 1); with the manager post delegated the staff decide (→STAFF-18); an unrenewed manager leaves at the close (interim, departure choice). The reminder settles when he renews, leaves or is replaced.
  - the founding manager and an interim have no style and are exactly neutral; effects apply to the own club only, in the same profile the pre-match laboratory reads (→MATCH-9).
  - a style's effects act on the result path through its side's profile (→MATCH-9): pass and possession points on its completion and share of the ball, shots points on its shot volume, opponent build-up, final-third and chance points against the opponent's passes and shot creation; they are re-measured with →MATCH-2's calibration.

- STAFF-15 [o] The coaching departments are run by the owner or, when staff appointments are delegated (→WEB-45), by the staff under 코치 기조, a row of the 스태프 area (→ECON-25), set by the owner on 코치진 while staff appointments are his and by the 단장 while they are delegated (→ECON-39).
  | 코치 기조 | the staff hire |
  |---|---|
  | 자원봉사 | an unpaid ability-50 volunteer in every post |
  | 저비용 | ability 45+, the cheapest first, for 2 seasons |
  | 표준 (default) | ability 55+, the cheapest first, for 2 seasons |
  | 최고 수준 | ability 65+, the ablest first, for 3 seasons |
  - a candidate (→STAFF-49: the post's free agents and other clubs' holders; former-player coaching entry is →STAFF-23/25/27) matches when he meets the option and the club can afford him: his fee and any compensation, with his wage in place of the one he replaces, pass the insolvency stop's cash test (→ECON-41), and while 유소년 운영 is delegated a youth director's pay stays within the youth share (→ECON-33); at equal standing a free agent comes before another club's holder.
  - delegated, a vacancy or a volunteer's post is filled at once by the first match in the option's order, unless 자원봉사; with no match a volunteer holds it, the staff report it once and look again daily and when the post's candidates change.
  - delegated, at the season boundary an expiring paid coach who meets the option and is affordable is renewed (going wage, 10% fee, the option's term) unless a match beats him clearly: 3+ ability (the ablest first) or a wage 10%+ lower (the cheapest first). One who no longer meets it is replaced by the first match, renewed when there is none and he is affordable, else a volunteer takes the post; under 자원봉사 a volunteer takes it.
  - not delegated: on 1 April a renewal-season inbox item (kind staff-renewal; owner-held staff appointments wait in the 결재함 →WEB-45, →STAFF-48) lists coaches whose contracts end at the close; the owner renews (going wage fixed for a term of 1–5 seasons, 10% fee) or replaces. Unrenewed coaches leave at the close with a staff-renewal vacancy item.
  - the delegated staff report one summary of renewals and hires; 코치진 shows whom 코치 기조 would hire today in each department.

- STAFF-16 [o] Managers and coaches have an age and a ceiling (potential): one younger than his prime starts 0.7 a year below the level drawn for him and can reach up to 1.1 a year above it; each season he closes 15–40% of the gap; from 60 he loses 0–2 a season with his ceiling. ← trusting a young manager or coach should be a real bet on growth
  | | hired at | prime | other |
  |---|---|---|---|
  | manager | 32–64 | 46 | a young candidate asks 3 less wage per point he is still short |
  | coach | 25–62 | 42 | wage follows his current ability |
  - each manager and coach retires from football at an age drawn once for him from his person's retained draw: 60–76, most often about 67 (a triangular draw). He retires at the first season close at or after it; a post he holds ends then and is filled as any vacancy. ← real managers and coaches stop between their early sixties and mid-seventies, not on one birthday
  - the founding manager and an interim keep the drawn level (an interim never grows); volunteers and people from older saves have no age or ceiling and stay put
  - a former player keeps his actual birth year and age through the coaching/management career (→STAFF-23/24); never redraw his age from candidate-generation bands.
  - growth is reported as manager-growth and staff-growth events; OVR (ability) and POT (ceiling) show on every manager and coach (→WEB-55)

- STAFF-17 [o] Managers form a market that moves while the season runs (rules 1.13.0). ← a fixed list of four, still showing the man just hired, read as a menu rather than football
  - free agents (자유계약 감독): a pool of 4–8 kept in the world. Every 4 league rounds and at the season close, from a stream of its own so matches and other draws stay put: each free agent signs elsewhere with 25% and leaves; managers sacked in our league join; new free agents fill the pool to at least 4 (school order →STAFF-14, school bands →STAFF-14, levels 45–85).
  - with the owner's 마당발 (→OWNER-5) the pool holds 5–9 and every free agent the market draws comes +5 ability (potential at least his ability) at the wage he was drawn with; other clubs' managers, sacked managers and retained career candidates keep their level.
  - every club has a named manager derived from the seed, the club and its count of managers; his level follows the club's strength (±8) inside his school's bands. A club in the bottom quarter of our league that lost 3 of its last 5 sacks its manager with 40% at a refresh, a relegated club at the close with 60%; the sacked manager joins the free agents, the club names its next one and the news reports it.
  - hiring a free agent costs his signing fee; hiring another club's manager also pays compensation (웃돈) of 1.5 × his annual wage, and that club names its next manager. Candidates from other clubs are the managers of our league and the division above, the eight best by level.
  - qualified former-player coaches are additional manager candidates under →STAFF-28, including while employed as coaches. The ordinary 4–8 free-agent pool and eight other-club manager places do not remove these retained career candidates.
  - the manager the owner hires leaves the pool; the manager he replaces (not an interim) joins it; a hired candidate never shows as a candidate again while he is in charge.
  - the manager's 교체 action opens the market (→WEB-43): free agents first, then other clubs' managers with club, OVR/POT, school, wage, compensation and total, and says when the list next changes.

- STAFF-18 [o] With manager appointments delegated independently (→WEB-45) the 단장 (→STAFF-20) appoints and renews managers by two rows of the 스태프 area (→ECON-25), which he sets while manager appointments are delegated (→ECON-39), and reports every appointment, renewal and search that found nobody. ← owners who leave the club to run itself still need a manager in charge, of the kind they chose
  - 선호 학파: any (default) or one of the eight schools (→STAFF-14); a candidate of another school never matches.
  | 감독 기조 | the staff look for | order | term | other clubs' managers | with no match |
  |---|---|---|---|---|---|
  | 표준 (default) | anyone | OVR first | 2 seasons | no | wait |
  | 육성가 | 육성 60+ | 육성 first | 3 seasons | no | the best affordable free agent |
  | 검증된 승부사 | anyone | OVR first | 3 seasons | yes, with compensation (→STAFF-17) | the best affordable free agent |
  | 젊은 감독 | anyone | potential first | 3 seasons | no | the best affordable free agent |
  | 저비용 | anyone | the lowest wage first | 2 seasons | no | the best affordable free agent |
  - a term never runs past the manager's 70th year, and the firefighter signs for 1 (→STAFF-14).
  - a candidate matches when he meets both rows and the club can afford him: his fee and any compensation, with his wage in place of the current one, pass the insolvency stop's cash test (→ECON-41).
  - a vacancy (resignation, retirement, an unrenewed contract, the firefighter leaving) is filled at once by the first match; with none, 표준 waits — the interim stays in charge without stopping the clock while the staff look again daily (the market moves every 4 league rounds →STAFF-17) — and the other options take the best affordable free agent in their order.
  - on 1 April an expiring manager who meets both rows is renewed unless a match beats him clearly in the option's order: 3+ OVR, 3+ 육성, 3+ potential or a wage 10%+ lower. One who does not meet them leaves at the close when a match exists and is renewed when none does.
  - 사람's 감독 tab shows who holds the manager-appointment responsibility, the two rows as they stand (read-only) and whom the staff would appoint today (→WEB-43).

- STAFF-19 [x] The owner reaches training only through its coaches, from 훈련 (→WEB-70): the assistant for the first team and for any one of its players (→CLUB-13), the youth director for the academy (→CLUB-31). ← owners in real clubs interfere through people, and interference costs them coaches

- STAFF-20 [o] The 단장 runs the club's player and manager business between the owner and the manager: when their separate responsibilities are delegated (→WEB-45) he takes contract talks (→CLUB-26), the manager post (→STAFF-18) and transfers — offers (→CLUB-18), stances (→CLUB-22) and signings (→CLUB-33) — and his reports name him. ← as at clubs with a sporting director, the head coach asks for players and the director decides; our manager picks and trains the team and never buys
  - he is hired, renewed and released like a coach (→STAFF-11, →STAFF-15, →STAFF-16), from the 단장 market (→STAFF-49); a new club starts with an unpaid ability-50 volunteer, and with the coaching departments delegated the staff fill his post by 코치 기조.
  - he carries the transfer negotiation the chief scout carried before: a selling club's reservation (→CLUB-52) − (ability − 50)/250 of the asking fee, as a negotiator 0.05 less again and asking fees ×0.9; a vacant post +0.05. His trait is negotiator, closer or none, and it sets how he bids (→CLUB-41).
  - a decision its responsibility keeps with the owner is never his; while one is delegated he sets its settings (→ECON-39), and he plans the money of every delegated decision (→ECON-33).
  - 사람's 코치진 shows his card first, with the responsibilities currently delegated to him (→WEB-43).

- STAFF-21 [o] Each school of football prefers attributes and play traits, and a player who has them adapts to its manager faster (→PLAYER-12). ← a gegenpressing coach settles runners first, a positional coach passers
  | school | attributes | play traits |
  |---|---|---|
  | 포지셔널 플레이 | 패스, 시야 | 플레이메이커, 테크니션, 빌드업 |
  | 게겐프레싱 | 체력, 태클 | 활동량, 태클러 |
  | 실리 역습 | 속도, 위치선정 | 스피드스터, 라인 브레이커 |
  | 수비 조직가 | 위치선정, 공중볼 | 공중 장악, 태클러 |
  | 동기부여형 | 체력, 침착성 | 리더, 활동량 |
  | 육성형 | 패스, 드리블 | 테크니션, 플레이메이커 |
  | 소방수 | 몸싸움, 태클 | 리더, 공중 장악 |
  | 데이터 헤드코치 | 판단력, 위치선정 | 라인 브레이커, 빌드업 |
  - his school factor is 0.8, +0.1 for each preferred attribute at 65 or more, +0.1 for each preferred play trait he carries, +0.1 under a 육성형 manager when aged 21 or under, at most 1.3; under the founding manager or an interim it is 1.0 for everyone.
- STAFF-22 [o] A side plays the formation of its applied tactic, its manager's own (his philosophy, →STAFF-14), and every slot asks a role (→PLAYER-5): ← 감독이 원하는 포지션 is a slot of his formation
  | tactic | formation | slots |
  |---|---|---|
  | possession | 4-3-3 | GK 스위퍼 키퍼; LB 인버티드 풀백, CB 볼 플레잉 디펜더, CB 커버형 센터백, RB 오버래핑 풀백; DM 앵커, CM 메짤라, CM 딥라잉 플레이메이커; LW 인버티드 윙어, ST 펄스 나인, RW 전통형 윙어 |
  | press | 4-2-3-1 | GK 스위퍼 키퍼; LB 오버래핑 풀백, CB 스토퍼, CB 커버형 센터백, RB 오버래핑 풀백; DM 볼 위닝 미드필더, CM 박스투박스; LW 인버티드 윙어, AM 섀도 스트라이커, RW 인버티드 윙어; ST 컴플리트 포워드 |
  | counter | 4-4-2 | GK 슈팅 스토퍼; LB 수비형 풀백, CB 스토퍼, CB 커버형 센터백, RB 수비형 풀백; LM 와이드 미드필더, CM 박스투박스, CM 딥라잉 플레이메이커, RM 와이드 미드필더; ST 타겟맨, ST 포처 |
  | balanced | 3-5-2 | GK 슈팅 스토퍼; CB 스토퍼, CB 커버형 센터백, CB 볼 플레잉 디펜더; LWB 수비형 윙백, DM 앵커, CM 박스투박스, CM 메짤라, RWB 공격형 윙백; ST 타겟맨, ST 포처 |
  - a tactic change changes the formation at once and costs no adaptation; only a new manager does (→PLAYER-13).
  - every slot also has its place in the formation's shape for each phase — in possession, out of possession, transition — which its role's habit moves (→MATCH-17).
- STAFF-45 [o] A manager substitutes by his style and selection trait (→MATCH-20); the founding manager and an interim follow the default. ← a manager's character shows in the match, not only in the lineup
  | manager | substitutes |
  |---|---|
  | default | injuries at once; then a starter past excess fatigue 15 from the 60th minute; the remaining changes after the 70th |
  | 게겐프레싱, rotation trait | tired pressers earlier, from the 55th minute and at half-time |
  | 실리 역습, 수비 조직가 | ahead late, a defender or a ball-winner for an attacker; behind, the default |
  | 소방수, 동기부여형 | behind at half-time or after the 60th, an attacker for a midfielder or defender |
  | 육성형, youth trait | prefers a player aged 21 or under among equal options; level or ahead late, gives one minutes |
  | 데이터 헤드코치 | by fatigue numbers alone, at the 60th, 70th and 80th minutes |
  | stable trait | later than his style: 10 minutes after each threshold |
  - a red card makes any manager rebalance at the next stoppage: a midfielder or defender in for an attacker when the side is down to ten and level or ahead.
- STAFF-23 [o] Suitable players from any club can naturally choose a coaching career after retirement, based on coaching aptitude (→PLAYER-21), without an own-club service threshold. A playing-coach route can start before playing retirement (→STAFF-31).
  - an entrant becomes a coaching candidate as the same person, retaining actual age and playing history (→HIST-14, →WORLD-10); playing fame and OVR do not guarantee coaching ability.
  - employing or renewing a former player follows the ordinary staff appointment responsibility and existing disclosed contract/cost rules. Entry parameters are →STAFF-25; coaching ability/specialty and pool admission are →STAFF-27.

- STAFF-24 [o] A coach becomes a manager candidate only after coaching experience and aptitude for team management/tactical judgement qualify him together.
  - the experience minimum is three cumulative years of actual coaching employment, including full playing-coach service (→STAFF-30/31).
  - service alone never promotes every coach into management; remaining a specialist coach is a valid career.
  - candidacy does not appoint him. Hiring/renewal follows the manager responsibility, not his former-player status, and preserves existing contract and affordability rules.
  - the linked person history survives the change of role (→HIST-14). Exact qualification and school/ability assignment are →STAFF-28.

- STAFF-25 [o] At a coaching-qualified player's retirement announcement (→STAFF-38), decide his coaching-career intention once using a retained person-specific career draw.
  | true coaching aptitude | intention |
  |---|---|
  | 높음 | 50% |
  | 매우 높음 | 80% |
  - retain the draw and the intention so reloads, settings changes and repeated visits cannot retry it; nothing the owner does changes it.
  - a willing qualified player becomes a coaching candidate at actual playing retirement unless already employed as a coach; a playing coach keeps his existing coaching contract under →STAFF-35. Market admission is →STAFF-27. Intention does not appoint him or guarantee a job.
  - playing-coach employment requires its separate accepted contract (→STAFF-31/32). No separate mandatory coaching-course purchase is part of this entry path; ordinary employment costs remain in force.

- STAFF-26 [o] The recruitment department has a standing director/manager support policy: 단장 우선, 균형 or 감독 우선, with 균형 selected for a new game.
  - automatic mediation follows that policy; direct mediation can choose differently for the current case without silently changing the standing policy.
  - the policy decides whose reasoning receives greater weight; financial permissions and spending checks remain owned by →ECON-33/41.
  - the policy is a recruitment row of the direction (→ECON-25): the owner sets it on 스카우팅 while 선수 영입 is his; while it is delegated the 단장 sets it by his temperament (→ECON-39). Detailed resolution rules are →CLUB-39; numerical reactions are →CLUB-36.

- STAFF-27 [o] Qualified/willing former-player coaching candidates join their assigned department's free agents (→STAFF-49, →STAFF-15/25/38/40).
  - unemployed candidates remain available as the same retained people across the market's refreshes and count toward the pool's size; never reroll their identity, actual age, specialty, learned ability or coaching service. Initial coaching values remain →STAFF-41.
  - hiring follows the ordinary staff-appointment responsibility, selection, contract, pay and affordability rules (→STAFF-11/15). Playing OVR, fame and club service grant no fixed coaching-potential bonus.
  - an employed coach is absent from the free-coach list (→STAFF-43). At the end of his other-club two-year coaching contract, end that employment and return him to the free-candidate market with his retained career and ability; further employment follows →STAFF-43's job-search checks rather than automatic renewal.
  - own-club coaching contracts continue to follow →STAFF-15's existing renewal/replacement rules, including former players and playing coaches (→STAFF-35).

- STAFF-28 [o] Former-player coaches who meet the actual service and managerial-aptitude requirements (→STAFF-30/39) appear as additional manager candidates, including while employed as coaches.
  - show actual employment status and club. Unemployed candidates are free agents; own-club coaches can be promoted internally; other-club coaches can be recruited as managers without first becoming unemployed. Keep the ordinary manager candidates available (→STAFF-17).
  - a manager appointment ends the person's coaching post and salary when the manager role begins; retain his identity, actual age, learned coaching ability and career/service record. Candidacy alone does not end employment or guarantee an appointment.
  - recruiting an employed other-club coach as manager pays compensation of 1.5 times his current annual coaching wage, in addition to the ordinary manager hiring costs. Disclose wage, signing fee, compensation and total before appointment; internal promotion has no other-club compensation.
  - manager selection, appointment responsibility, terms and affordability remain →STAFF-14/18/24; coaching-contract costs remain →STAFF-11. Delegated selection respects whether the chosen manager policy permits compensated recruitment from other clubs (→STAFF-18).
  - initial manager ability/potential and school remain →STAFF-42/44. An appointed manager leaves the candidate lists while in charge (→STAFF-17); never retain a concurrent coaching post or list an employed coach as unemployed.

- STAFF-29 [x] The owner may encourage an own active player toward a coaching career once, after his retirement announcement and before his actual playing retirement.

- STAFF-30 [o] The former-player coaching-to-manager path requires at least three cumulative in-game years of actual coaching employment, as well as managerial aptitude (→STAFF-24/28).
  - add actual coaching service across clubs; unemployment and time merely listed as a candidate do not count. Preserve retained employment periods across role changes and reloads (→HIST-14, →SAVE-17).
  - playing-coach service counts in full, independently of player appearances: two years as a playing coach plus one year as a full-time coach meets the three-year minimum. Concurrent roles never count the same elapsed time twice.

- STAFF-31 [o] A player approaching retirement may spend one or two years as a playing coach, retaining active-player identity while holding one existing coaching post.
  - the person occupies that post in place of its coach, with the post's ordinary effects (→STAFF-11); no extra coaching slot or stacked second coach is created. Playing OVR does not determine coaching ability (→STAFF-27).
  - player and coach profiles link the same person, actual age and overlapping career periods (→WORLD-10, →HIST-14). Existing playing ageing, injury and ability rules remain in force.
  - the whole actual coaching period contributes to →STAFF-30, even when the person does not play matches. Conversion approval and salary are →STAFF-32/33; scheduled retirement and continued coaching are →STAFF-34/35; eligible posts and early role termination are →STAFF-36/37. Aptitude qualification is →STAFF-38 and career intentions require →STAFF-25.

- STAFF-32 [o] A playing-coach conversion belongs jointly to player contracts and staff appointments (→WEB-45).
  - a conversion is proposed only by delegated staff filling a post under 코치 기조 (→STAFF-15); the owner never proposes one.
  - if either responsibility is direct, the combined proposal waits in the 결재함 without stopping progression (→STAFF-48) and the owner reviews/approves it once, including both roles and their terms/costs. Do not auto-commit one half while waiting for the other.
  - only when both responsibilities are delegated may staff complete the conversion automatically, under the ordinary contract, hiring and affordability rules, and report it. Automatic time mode never bypasses an owner-held part of the decision.

- STAFF-33 [o] A playing coach receives his player-contract salary plus the ordinary coaching salary for the post he holds.
  - disclose the player amount, coaching amount and combined total before contract approval; use the existing player and coach pay rules without an additional playing-coach bonus.
  - being near retirement or becoming a playing coach does not itself cut the player salary; the existing contract/renewal rules determine it. Account for each component once.

- STAFF-34 [o] An accepted playing-coach arrangement defers the announced playing-retirement date by the selected one or two years, within the existing age-41 playing-retirement limit (→CLUB-3).
  - offer only a duration that fits the limit; if neither fits, no playing-coach extension is available. Do not extend past 41 or reset the person's age.
  - the player retires from playing at the agreed deferred date. The arrangement changes the announced retirement date, not the existing playing ageing, ability or injury coefficients.

- STAFF-35 [o] Playing retirement ends the player role and its salary; an unexpired coaching contract continues in the same post on its existing coaching salary and terms.
  - the person becomes a full-time coach without a new appointment or a reset of actual coaching service (→STAFF-30). Preserve the linked playing history and age.
  - if the coaching contract also expires, renewal or replacement follows the ordinary staff-appointment responsibility and contract rules (→STAFF-15). Do not silently guarantee a new coaching contract.

- STAFF-36 [o] Playing coaches may hold one suitable training post among assistant, attack, defense, goalkeeping, fitness and youth director (→STAFF-11).
  - suitability follows the person's coaching specialty/aptitude (→STAFF-27); do not let a playing coach fill every department without regard to suitability.
  - the director and chief scout are outside this playing-coach route. Existing department capacity and effects remain unchanged.

- STAFF-37 [o] Ending a playing coach's coaching post by dismissal or resignation preserves his player contract; he continues as a player under that contract and loses the coaching salary/post effect.
  - a player transfer or release that takes him out of the club also ends his coaching post there. Playing retirement instead follows the remaining-coach-contract rule in →STAFF-35.
  - each affected contract follows its ordinary termination/resignation and compensation rules, with costs disclosed before the action; do not invent an additional playing-coach severance charge.
  - respect every affected business responsibility (→WEB-45); ending both roles must not bypass a direct decision by automatically settling its part.

- STAFF-38 [o] A player's coaching or playing-coach career requires actual overall coaching aptitude of 높음 or 매우 높음 on →PLAYER-23's five-grade scale.
  - a scouting estimate cannot substitute for the true grade (→PLAYER-24). Qualification alone guarantees neither willingness, market entry nor employment (→STAFF-25/27).

- STAFF-39 [o] Former-player coaching-to-manager candidacy requires actual managerial aptitude of 높음 or 매우 높음, independently of coaching aptitude, plus the actual three-year coaching-service minimum (→STAFF-30).
  - high coaching aptitude alone does not qualify a manager, and high managerial aptitude does not bypass coaching experience. Meeting both conditions permits candidacy, not appointment (→STAFF-28).

- STAFF-40 [o] A former player's coaching specialty is assigned automatically from his actual playing background and coaching qualities, shown on his profile, and determines the department in which he becomes a candidate.
  - choose one suitable training specialty from →STAFF-36's six posts; the owner decides whether to appoint him to that post, rather than assigning any department at will.
  - use the first matching condition in the following order; qualities are the actual fixed grades in →PLAYER-22, and playing background uses the person's primary position at coaching entry (→PLAYER-3).
  | priority | condition | specialty |
  |---|---|---|
  | 1 | goalkeeping background (GK) | goalkeeping |
  | 2 | teaching 매우 높음 | youth director |
  | 3 | football understanding and team-management judgement both 높음 or 매우 높음 | assistant |
  | 4 | professionalism 매우 높음 | fitness |
  | 5 | defender or defensive midfielder (LB, CB, RB, LWB, RWB, DM) | defense |
  | 6 | otherwise | attack |
  - retain the assigned specialty through offers and appointments. A playing coach uses the same mapping; initial coaching ability/potential and market admission are →STAFF-41/27.

- STAFF-41 [o] At first entry into a coaching path, assign a former player's actual initial coaching OVR and potential from his true coaching-aptitude grade (→STAFF-38).
  | true coaching aptitude | initial coaching OVR | coaching POT |
  |---|---|---|
  | 높음 | 50–60 | 70–80 |
  | 매우 높음 | 55–65 | 80–90 |
  - draw once per person within the inclusive ranges, including for a playing-coach proposal, and retain the values across declined offers, reloads and subsequent employment. Playing OVR, fame and club tenure do not add a bonus or determine these values.
  - these are actual initial values, not a second age-adjusted candidate baseline. Preserve real age, then use existing staff growth/ageing and ordinary salary/contract rules (→STAFF-16/11). Do not apply an additional generated-candidate age offset on entry.

- STAFF-42 [o] A former player's first managerial path has its own actual initial manager OVR and potential, separate from his coaching ability, assigned once from his true managerial-aptitude grade (→STAFF-39).
  | true managerial aptitude | initial manager OVR | manager POT |
  |---|---|---|
  | 높음 | 55–65 | 75–85 |
  | 매우 높음 | 60–70 | 85–95 |
  - retain the same person, actual age and coaching employment/history. Do not replace the new manager values with his coach OVR or erase his retained coaching ability/history; declined offers and re-entry do not reroll either career's values.
  - these are actual initial values. Generic candidate age/ability bands do not redraw them; future managerial growth/ageing, actual-age contract limits and salary follow the existing rules (→STAFF-16/14). School selection is →STAFF-44.

- STAFF-43 [o] Other-club coaching hires are checked every four league rounds and at season close, once per distinct refresh date, for unemployed qualified/willing coaching candidates (→STAFF-25/38).
  - each candidate has a 25% hire chance per refresh, using the career-market stream. A successful check places him in his department's post at one club nobody owns, whose holder he replaces (→STAFF-49), for a two-year coaching contract; a post already holding a placed former player is not taken. Do not apply a separate 25% draw for every club or fill one post twice.
  - record the actual club, post, contract dates and ordinary coaching pay. While employed he leaves the free-coach list and accrues actual service (→STAFF-30); an unemployment spell grants no coaching service.
  - preserve person/role uniqueness and learned coaching values (→WORLD-10/11). Candidate-pool admission and contract-end handling are →STAFF-27; these events do not guarantee employment or appointment as manager.

- STAFF-44 [o] A former-player coach's managerial school follows his longest actual coaching service under an individually recorded manager with a known school.
  - compare cumulative time with each recorded mentor during actual coaching employment, including playing-coach service; among equal totals choose the most recent mentor. Use the mentor's actual school (→STAFF-14).
  - retain the dated mentor/school exposure as career facts (→HIST-14). Do not invent unobserved or pre-start mentors; if no school is recorded, use the existing new-manager school-generation method (→STAFF-14).
  - assign the school once at first managerial candidacy and retain it across declined offers/re-entry. Ordinary school effects, contract terms and non-ability profile rules remain in force; actual age and initial manager OVR/POT remain →STAFF-42.
- STAFF-46 [o] The manager gives each of his players a positional freedom: his flexibility (→STAFF-14) × how creative the slot's role is (a trequartista or false nine freer than a holding midfielder or centre-back, →PLAYER-5) × the player's 판단력; the same manager gives different players different freedom. ← real managers give a star a free role, and the owner shapes it through whom he hires
  - nobody instructs a single player: the owner has no freedom control (→STAFF-22).
  - clubs nobody owns use their named manager's flexibility the same way; the founding manager and an interim give the neutral freedom of his flexibility band's middle.

- STAFF-47 [o] A manager at the floor of the owner's trust leaves. ← trust is the owner–manager relationship; one at its floor cannot carry on unchanged for seasons
  - at each settled league round a manager who is not an interim resigns with 10% at trust 10 or less, 25% at trust 0, from a stream of his own so matches and other draws stay put; pride plays no part.
  - at the season close, before contract expiry and renewal (→STAFF-14), a manager still at trust 0 resigns.
  - the first settled round he is at 10 or less (again after recovering above it) is an event and an inbox notice that he is considering resigning, with no resignation draw that round.
  - the departure is a resignation (→STAFF-7, departure reason resigned) reported as a breakdown of trust; with the manager post delegated the staff appoint a successor at once (→STAFF-18).
- STAFF-48 [o] An owner-held business decision (→WEB-45) waits in the office's 결재함 while time runs in manual mode, and nobody answers it for the owner; automatic mode delegates every responsibility, so none waits there (→WEB-120). Its 결재 기한 is 7 days: one left unanswered through 7 settled days is overdue (결재 지연), and every settled league round costs squad morale 1 for each overdue approval, at most 3 a round (→!CLUB-19). ← a request left on the owner's desk unsettles the dressing room, while the season never waits for it
  - a waiting day counts when a settled day starts with the decision still owner-held and unanswered. Waiting ends when the owner answers it, when its own course closes it (a bid's deadline, a contract or season ending, an expired proposal) or when its category is delegated (→WEB-82, the staff then decide it); one brought back to direct counts again from 0.
  - the day a decision becomes overdue the owner gets one notification naming it and its morale cost; there is no repeat notice while it stays overdue.
  - match-eve and window-opening observations are not approvals: they never wait in the 결재함 and never become overdue.
- STAFF-49 [o] The 단장, the chief scout and the six coaching posts each form a market as managers do (→=STAFF-17): every candidate is another club's holder or a free agent (→!CLUB-50). ← a club's backroom is people other clubs employ, not a list drawn for the owner
  - every club has a named holder of each post, derived from the seed, the club, the post and its count of holders, so nothing is stored until he changes; his ability follows the club's strength (±8) inside the coach bands (→STAFF-16). A club nobody owns never leaves a post vacant.
  - free agents (자유계약): a pool of 3–6 per post kept in the world. Every 4 league rounds and at the season close, from a stream of its own so matches and other draws stay put: each free agent signs elsewhere with 25% and leaves (a former player is placed under →STAFF-43); the holder our club replaces or releases and one whose contract with us ends unrenewed join; new free agents fill each pool to at least 3 (coach ages and prime →STAFF-16, levels 45–85).
  - with the owner's 마당발 (→OWNER-5) each pool holds 4–7 and every new free agent comes +5 ability at the wage he was drawn with; other clubs' holders and retained former players keep their level.
  - hiring a free agent costs his signing fee; hiring another club's holder also pays compensation (웃돈) of his annual wage, and that club names its next holder. Candidates from other clubs are the post's holders in our league and the division above, the six best by ability.
  - a hired candidate never shows as a candidate again while he holds a post with us.
- STAFF-50 [o] A coach's, chief scout's or 단장's career is recorded only when he moves: hired or released by us, joining or leaving a free-agent pool, placed under →STAFF-43. A club's derived holder has no record until then; his time there reads from the season his holder count started. ← every club's backroom costs nothing until someone moves or looks
  - his tenures' club results, the league finish of each season he held a post (→LEAGUE-1), are read from the archived standings when his career is opened, and are never stored.
- STAFF-51 [o] Every staff member has a temperament (성향), fixed for his career and drawn from his identity: 안정 지향 3 in 10, 균형형 4 in 10, 공격형 3 in 10; a vacant post acts as 안정 지향. The 단장's sets the step he acts on for the owner's spending request (→ECON-33) — 안정 지향 one step below a request of 넉넉히 or 아낌없이, 공격형 적당히 when asked 아껴서, 균형형 the request — and says why in his plan; the youth director's sets 데뷔 시점 while 유소년 운영 is delegated (→ECON-39). ← the same request plays out differently under different people, so who holds the post matters

## flow

- Second career: active-player aptitude evaluation → retirement announcement → playing-coach appointment or retirement/coaching candidacy → actual coaching employment for at least three cumulative years → management candidacy only with managerial aptitude → direct/delegated appointment.

## chg
- r46 261202 STAFF-48✎ waits in either progression mode→in manual mode, automatic mode delegating every responsibility (WEB-120)
- r45 261130 STAFF-16✎ managers retire at 70, coaches never→each manager and coach retires at an age drawn once for him, 60–76, most often about 67, at the first close at or after it
- r44 261117 STAFF-14✎ 데이터 헤드코치 bid acceptance +5 points→the selling club's reservation share −0.05 on our bids (CLUB-52)
- r43 261117 STAFF-20✎ the 단장 raises a selling club's acceptance (ability − 50)/250, negotiator +0.1, vacant −0.05→lowers its reservation share by (ability − 50)/250, negotiator 0.05 more, vacant +0.05
- r42 261113 STAFF-13✎ rows and 재정 기조, promotion floor→delegate's settings, 단장 plans all money, promotions held by the insolvency stop; STAFF-15/18✎ 재정 기조 runway→insolvency stop (+youth pay ≤ youth share), 코치 기조 not owner-edited→owner's while direct, 단장's while delegated; STAFF-20✎ no direction row→sets delegated settings; STAFF-26✎ not owner-edited→owner's or the 단장's; STAFF-51+ temperament
- r41 261111 STAFF-14✎ a style's effects bend the grid engine's decision tables and duels→act on the result path through the side's profile
- r40 261104 STAFF-11✎ three seeded candidates a season per department (마당발 four, +5)→the post's free agents and other clubs' holders; chief scout market size and potential→how far the shortlist looks and how exactly others read; spotter higher potential found→young players ranked by potential; STAFF-15✎ the season's three generated candidates→the post's market, compensation in the money check, free agents first at equal standing; STAFF-20✎ 단장 from three candidates a season→the 단장 market; STAFF-27✎ in addition to three generated candidates→among the department's free agents; STAFF-43✎ a vacant training post at another club→a post of a club nobody owns, replacing its holder; STAFF-49+ every club's 단장, chief scout and coaches derived and poachable for one annual wage, free-agent pools of 3–6 per post; STAFF-50+ careers recorded only on a move, tenure results read from archived standings
- r39 261103 STAFF-11✎ three candidates a season→+four with 마당발 (top band, +5 ability, drawn wage); STAFF-17✎ free-agent pool 4–8→+5–9 with 마당발, drawn free agents +5 ability
- r38 261102 STAFF-2- STAFF-3- STAFF-4- STAFF-5- STAFF-9- STAFF-10- owner tactic requests, tones, responses, conditional support, interference conflicts and request forecasts removed; STAFF-19- owner 제안/강행 of training focus and coach strain removed; STAFF-29- owner encouragement toward coaching removed; STAFF-6✎ accepted tactic, pending/refused demand, trust and dissatisfaction→the applied tactic and trust; STAFF-13✎ suggestions and forced orders →STAFF-19→no owner training control; STAFF-14✎ 포지셔널 tactic requests −6, 동기부여형 squad meetings +20, 데이터 헤드코치 tactic requests +15→removed; STAFF-15✎ 코치 기조 the owner sets, a change acting on vacancies→keeps the value in force, not owner-edited; STAFF-18✎ rows opening the department sheet→read-only rows; STAFF-22✎ applied tactic →STAFF-4→the manager's own (philosophy); STAFF-23✎ owner encouragement window→removed; STAFF-25✎ natural 50/80% and encouraged 65/95%→50/80% only, nothing the owner does changes it; STAFF-26✎ edited through the recruitment policy workflow→keeps the value in force, not owner-edited; STAFF-32✎ +proposed only by delegated staff under 코치 기조, never by the owner; STAFF-38✎ encouragement does not waive→removed; STAFF-44✎ not an owner-requested tactic→removed; STAFF-46✎ acts through the manager →STAFF-19/22→→STAFF-22; STAFF-47✎ notice so the owner can act first (vote of confidence →CLUB-20), STAFF-5 note→plain notice; flow✎ optional one-time encouragement→removed
- r37 261101 STAFF-48+ owner-held approvals wait in the 결재함 without stopping time: 7-day 결재 기한, then 결재 지연 costs squad morale 1 per overdue approval a settled round (at most 3), one overdue notice; STAFF-15✎ renewal-season item stops for owner-held appointments→waits in the 결재함; STAFF-32✎ direct conversion stops progression→waits in the 결재함
- r36 261027 STAFF-47+ trust floor: 10%/round at trust ≤10, 25% at 0, certain resignation at the close at 0, warning on first reaching ≤10
- r35 261025 STAFF-46+ the manager gives each player a positional freedom from his flexibility × the role's creativity × the player's 판단력; no owner control
- r34 261019 STAFF-14✎ +styles bend decision tables and duels in the grid engine, re-measured; STAFF-21✎ 동기부여형 체력→체력/침착성, 데이터 헤드코치 시야/위치선정→판단력/위치선정; STAFF-22✎ +each slot's place in the formation's shape per phase; STAFF-45+ substitution habits by style and selection trait
- r33 261016 STAFF-11✎ traits +closer (속전속결, the 단장's); STAFF-13✎ +window-close call-ups skip readiness and the promotion floor; STAFF-20✎ negotiator his only trait→negotiator, closer or none, setting how he bids (→CLUB-41)
- r32 261016 STAFF-17/27/28✎ candidate admission/contract transitions open→additional retained coaching/manager candidates, expired NPC coaches return to job search, employed coaches eligible for promotion/recruitment with 1.5× current coach wage compensation
- r31 261016 STAFF-27/28/40/42✎ specialty mapping/school open→ordered GK/youth/assistant/fitness/defense/attack and STAFF-44, market transitions remain open; STAFF-44+ longest actual mentor school, recent mentor breaks ties, ordinary generation only without recorded school
- r30 261016 STAFF-27/28✎ initial manager values/NPC hire rules open→STAFF-42/43, mapping/school/market transitions remain open; STAFF-42/43+ high manager OVR 55–65/POT 75–85, very high 60–70/85–95, NPC coaching hires 25% every four rounds/close for two years
- r29 261016 STAFF-27/40✎ initial coaching values open→STAFF-41, mapping/market remain open; STAFF-41+ high OVR 50–60/POT 70–80, very high OVR 55–65/POT 80–90, actual age and existing growth/pay
- r28 261016 STAFF-27✎ owner/automatic specialty choice open→automatic under STAFF-40, detailed mapping/ability/market remain open; STAFF-40+ profile-visible specialty from playing background and coaching qualities
- r27 261016 STAFF-25✎ entry timing/chance/encouragement response open→once at retirement announcement, natural 50/80% and encouraged 65/95%, retained draw and retirement candidacy without guaranteed employment
- r26 261016 STAFF-25/28/31✎ aptitude qualification open→STAFF-38/39, remaining entry/ability/market rules open; STAFF-38/39+ high-or-very-high coaching entry and separate managerial aptitude plus three-year service
- r25 261016 STAFF-25/31✎ playing-coach post/early-exit rules open→STAFF-36/37, entry intentions remain open; STAFF-36/37+ six suitable training posts, coach-only exit preserves player contract, player departure ends both roles under ordinary contract costs
- r24 261016 STAFF-25/31✎ retirement/continuation open→STAFF-34/35, remaining entry/eligibility/early separation open; STAFF-34/35+ one/two-year deferral capped at 41 and unexpired coach contract continues after playing retirement
- r23 261016 STAFF-25/31✎ authority/pay open→STAFF-32/33; STAFF-32/33+ one combined approval if either category is direct, both delegated for automatic conversion, player salary plus ordinary coach salary
- r22 261016 STAFF-23/24✎ retirement-only entry/unspecified service→playing-coach route and three-year service; STAFF-25/28✎ encouragement/service timing open→remaining entry/contract/aptitude rules; STAFF-29/30/31+ once after retirement notice, three-year cross-club service and existing-post playing coaches with full service credit
- r21 261016 STAFF-13/15/18/20✎ levels→independent responsibilities; STAFF-16/17✎ generated-only careers→former-player continuity; STAFF-19✎ coach-only effects→explicit no manager penalty; STAFF-23/24+ second careers; STAFF-25/27/28+ open entry/qualification; STAFF-26+ support policy (균형)
- r20 261015 STAFF-11✎ assistant passing growth and fitness stamina→each department scales the growth of the attributes it owns (→PLAYER-15); STAFF-13✎ the role has room→his line; STAFF-19✎ the coaches' cards in 사람's 코치진→훈련, +a single player as a target, one suggestion per coach→per target every 2 rounds; STAFF-21+ each school's preferred attributes and play traits and the school factor 0.8–1.3; STAFF-22+ a formation and slot roles per applied tactic
- r19 261014 STAFF-20+ the 단장: contract talks, the manager post and transfers when delegated, hired like a coach, the transfer negotiation; STAFF-11✎ the chief scout's negotiation→the 단장's; STAFF-13✎ +who takes each delegated decision; STAFF-18✎ the staff→the 단장 appoint managers
- r18 261014 STAFF-13✎ +signings (→CLUB-33)
- r17 261014 STAFF-13✎ youth director's fixed readiness (weakest first-teamer or starters minus 10) and release (19, below the weakest)→by 데뷔 시점 and 육성 목표 (→CLUB-32)
- r16 261014 STAFF-13✎ +decide by the area's direction rows within 재정 기조, promotion floor a year of costs→the 재정 기조 floor; STAFF-15✎ six hiring criteria per department at level 4→one 코치 기조 row (자원봉사, 저비용 45+, 표준 55+, 최고 수준 65+) at level 3+, 13 rounds→the 재정 기조 runway; STAFF-18✎ eleven manager criteria at level 4→선호 학파 and 감독 기조 (표준, 육성가, 검증된 승부사, 젊은 감독, 저비용) at level 3+, 기다림 by default→표준 waits, the others take the best affordable
- r15 261013 STAFF-13✎ the training focus among delegated decisions→never delegated, the coaches always set it; staff release at 19→at 19 only below the first team, else kept until 21; STAFF-19+ owner suggestions and forced orders to the assistant and the youth director
- r14 261013 STAFF-13✎ a switch per decision in its home, owner choices taking a decision back (focus, talk answer, coach release)→the intervention level alone, owner actions never change delegation, the focus only the assistant's while delegated; STAFF-15✎ a switch per department→the level (4) for every department, criteria set at any level; STAFF-18✎ the 감독 tab's switch→who appoints at the level
- r13 261013 STAFF-11✎ delegated term 2→the criteria's; STAFF-13✎ one coach switch→one per department, +which owner choices take back, +the youth director's rule; STAFF-15✎ investment dial 절약/균형/최고→hiring criteria per department; STAFF-18✎ rule school/best/strategy→manager criteria (OVR, schools, flexibility, pride, youth work, trait, wage cap, order, term, poaching, no match)
- r12 261012 STAFF-7✎ resignation always stopping the clock→the staff appoint a successor when the post is delegated; STAFF-11✎ release 25% of the annual wage→25% for each season left, +coach terms 1–5; STAFF-13✎ +contract talks and the manager post, the main sponsor→sponsors; STAFF-14✎ terms 3 seasons (firefighter 1) and self-renewal→owner-chosen 1–5 seasons, no self-renewal; STAFF-15✎ +renewal term 1–5; STAFF-17✎ 감독 후보 tab→the manager's 교체 action; STAFF-18+ delegated manager appointment with an owner-chosen rule
- r11 261012 STAFF-14✎ four seasonal candidates→schools for new free agents; STAFF-17+ manager market: free-agent pool refreshed every 4 rounds and at the close, sackings in our league, named managers for every club, poaching with 1.5× wage compensation, hired manager leaves the list
- r10 261012 STAFF-1✎ ambition→selection trait, 육성 wording; STAFF-12✎ +trait remaps per school; STAFF-14✎ +attribute and age bands per school, the firefighter leaves at the close unless renewed season by season (1 April reminder, delegated renewal)
- r9 261012 STAFF-15✎ bands as the level at hire→bands as the level reached; STAFF-16+ ages, ceilings, growth to 60, decline after, managers retire at 70
- r8 261011 STAFF-15✎ one club-wide coaching level→one dial per department, shown and acted on only with coach hiring delegated; a raised dial fills a volunteer post at once
- r7 261011 STAFF-13✎ four delegable decisions→five with coach hiring, a released coach takes hiring back; STAFF-15+ coaching investment levels, delegated renewals and hires without vacancies, spring renewal season
- r6 261010 STAFF-12✎ none→a developer style selects youth; STAFF-14+ eight manager styles with tactic, effects and contract terms
- r5 261009 STAFF-13✎ three delegable decisions→four with the main sponsor; delegated promotions wait while cash is under a year of costs
- r4 261009 STAFF-13✎ all three delegated by default→training and academy delegated, transfer answers by the owner
- r3 261008 STAFF-11+ STAFF-12+ STAFF-13+ manager-only staff→seven coaching departments with traits, manager selection traits and owner delegation
- r2 261008 STAFF-9+ STAFF-10+ automatic-only selection→automatic or manual two-action preparation; last-request-only trust protection→bounded per-round negotiation history
- r1 261007 initial
