# HIST Durable metrics and history
> r36 | Define the browser-demo rules for durable metrics and history.

## decisions
- HIST-1 [o] Always retain own-club season/career metrics, own settled match scores/player contributions/highlights, personnel tenures and meaningful commercial decisions.
- HIST-2 [o] Always retain all implemented-country season standings/champions/cup outcomes and European standings/honors. NPC past per-frame/per-action traces and full individual match-stat archives are not collected.
- HIST-3 [o] Complete NPC current-season team/player aggregates from settled fixtures and the reproducible current roster support comparison (→HIST-17). Each persisted player's season lines (→HIST-23), not duplicated object graphs, represent older NPC history.
- HIST-4 [o] Archive compact IDs and numeric aggregates; UI pagination or chart sampling never deletes source records.
- HIST-5 [o] The takeover is the first history entry of the owner's era; promotion, relegation, manager resignation, recruitment, retirement, campaigns, sponsors and currency changes append facts; facts already recorded stay.
- HIST-6 [o] Metric scopes separate domestic, European, current season and own career; ratios expose denominators and sample size.
- HIST-7 [o] Statistical changes after an action are observations with markers, not proof of causality; show relevant period and actual applied changes.
- HIST-8 [o] No automatic expiry/pruning of retained facts, data uploads or silent loss on save/import; per-match maps and reports follow their defined lifetime (→HIST-16), and a person no retained record names leaves when he leaves football (→!HIST-25). Capacity errors keep the current save and offer export.
- HIST-9 [o] Validate 100-season own-club and global summary retention within the ARCH save budget.
- HIST-10 [o] Milestone completion derives from retained matches, events, player development, facility work (→ECON-32) and season archives. It grants no synthetic cash, performance multiplier or repeatable claim reward; viewing, importing and reloading the same career reproduce the same completed milestones.
- HIST-11 [o] Club news is recorded once when its source fact settles, with stable source-derived item IDs and the names and values at that time. Reads return stored items without replaying the career. ← decades of history must not increase the work of producing the next headline
  - update the required record counters from each newly settled own match; record thresholds and headline selection below stay unchanged.
  - retain generated headlines across seasons; normal daily publication carries a bounded recent feed, with older items available on request. A page limit never deletes stored news.
  - supported careers without the news journal rebuild their available headlines and record counters once from retained source facts; repeat loads and reads do not create duplicate news. Original facts remain available for validation and explicit reconstruction.
  - every own match yields one result line (comeback, ≥88′ winner or equaliser, a two-goal lead thrown away, rout, heavy defeat, clean win or the plain result, with possession, shots and xG), then at most 4 more items ranked by weight; major items and celebrations always stay.
  - sources: streaks across seasons, home/away runs, the opening five, possession and first-goal splits, xG against the result and finishing gaps, season highs and lows, player braces, hat-tricks, one-man shows, debut and academy first goals, scoring runs, droughts and milestones, keepers' saves, defensive actions and advanced counters;
  - round standings (top of the table, leads, promotion and relegation zones, three-place climbs);
  - club events (official signings and departures, manager changes, academy, facilities, sponsor, vision, cup rounds won and lost, retirement announcements and retirements, injuries, potential breakthroughs and stalls), the closed season's honours and its Ballon d'Or podium (→PLAYER-27).
  - a cup won during the season is celebrated on the day of its final; the closed season's honours repeat only cups without that event (older saves).
  - thresholds: unbeaten runs at 5/10/15…, wins at 3/5/7/10, defeats at 3/4/5/7, 5/8/10/15 without a win, a run of 5+ that ends; club records only against a record of at least 5 (unbeaten) or 3 (wins) set before the season; 60%+ possession win rates only at 70%+ or 20%− over 5+ matches; season highs from the fourth match; each finishing or keeping gap level once a season after 8 matches with xG.
  - achievements flagged for celebration: first win, club-record runs (8+ unbeaten, 5+ wins), record margin, hat-trick, an academy graduate's first goal, career goal hundreds, every hundredth club win, first time top of the table in a season, promotion, titles and cups, and our player winning the Ballon d'Or.
  - headlines end on a noun, keep exclamation marks for major items and state facts and splits; they never claim a cause. A transfer window opening is never news.

- HIST-12 [o] Club ratings and values are recorded facts. ← fans follow a club's standing and worth over decades, not only its division
  - every club carries a Club Elo updated after every settled result in every competition: K 20, home advantage 60, margin weight 1 / 1.5 / (11 + margin)/8; it starts at 1350 + 16 × (strength − 60).
  - each season archive keeps the own club's Elo and its rank among all clubs, the squad value (sum of player values), the club value (squad value + half the build cost of the facility parts (→ECON-32) + a brand of one unit per 20 supporters × (1 + reputation/100) + cash) and how far it went in each cup.
  - each own-club season archive also keeps the own club's Club OVR at the close (→!HIST-21).
  - the simulation captures Club OVR once at the season archive write, before promotions, relegations and off-season squad changes. It is the same actual starting XI rating used for the live own club and published for rivals (→!MATCH-2, →~LEAGUE-12). Readers use the recorded number as it stood at that close. Rendering and locale never determine it.
  - views convert past money to today's prices and currency; the league position chart counts every club in the divisions above plus the rank.
- HIST-13 [o] A closed season keeps what its pages need to stay readable. ← a fan rereads old seasons, scorer races and draws, not only the final table
  - live scorer totals keep one retained player identity across transfers within the tracked league, with actual per-club goals/appearances and the latest contributing club. Live and archived scorer displays name every contributing club when totals span clubs.
  - our league's top 10 scorers (name, club, position, goals, appearances; ties as the live table), our rank after every league round, and the Club Elo spread at the close (world lowest/highest, our league lowest/highest).
  - our country's cup and every continental competition except the Super Cup as a bracket from the first round of 32 or fewer clubs (qualifiers skipped) to the final: each tie its two clubs, both legs and how it was decided (penalties, away goals).
  - the Ballon d'Or ranking (→PLAYER-27): for each of its ten places (a season archived with three keeps three) the player's stable identity, name, club, position, goals, assists, appearances and points, kept in the season itself so every view reads it without the archive request.
  - In a newly closed season the award club is the first team holding the player at the instant of the award, before loan returns, departures and next-season business. A loanee represents his borrowing club. For an eligible player without a current team, credit the club for which he made the most league appearances that season, breaking ties by stable club ID.
  - Each podium keeps that season's attribution through later moves, retirement and reload. Count wins by player identity and by each award's own club (→~WEB-111). Podiums already archived in a supported save keep their recorded clubs and scores.
  - A podium scored with ratings also keeps the season mean rounded to a tenth, the rated minutes and the awarded rating points for each place. Earlier podiums and podiums scored without ratings leave these values absent. Display uses those season-close facts.
  - season-long detail is written only when the season was tracked whole; seasons closed before rules 1.12.0 keep finals only. Scorers and brackets reach the screen through the season archive request, not every update.
  - before and after the takeover, keep the closing Club OVR (→=HIST-12) of every club in the archived domestic league standings, across every division and regional group in each implemented country (→!HIST-2). Capture it once per club at the archive write. Keep generation and season-close times within measurement noise of the baseline (→~ARCH-28).
  - serve the full table's ratings through the season archive request. Keep the own-club growth and generation champions reads supplied with their recorded values.
  - derived on read, never stored: a cup run's stages from match ids and calendar slots, titles by club and nation, doubles, trebles and runs of titles from the archived champions and finals, the head-to-head with any club from every own match, and a player's Ballon d'Or wins and podium places from the first three places of the archived rankings by his stable identity.
  - an appearance counts one recorded match with minutes played > 0, whether starting or coming on as a substitute (→MATCH-20). Minutes / 90 is a denominator for per-90 rates, never the appearance count; a substitute who does not play gains no appearance.

- HIST-14 [o] Retain a person's linked playing, coaching and management career across role changes and clubs.
  - retirement from playing does not delete his playing totals or reset his age/name. Actual staff/manager appointments and coaching experience extend the same person's record.
  - once he leaves football he is kept or deleted by →!HIST-25.
  - retain dated coaching employment across clubs for →STAFF-30. Mark overlapping player/coach periods (→STAFF-31) without counting one coaching period twice.
  - during tracked coaching employment, retain the actual manager mentor, known school and dated shared service needed for →STAFF-44. Missing or pre-start mentor histories remain unavailable, never fabricated.
  - player profiles and subsequent candidate/staff/manager views can follow those links (→WEB-78); existing own-player totals and own-manager tenures remain available in records.
  - retain actual identity, dates, roles and observed facts; missing historical other-club statistics remain explicitly unavailable. Do not fabricate full NPC match archives or pre-start honours (→HIST-2/3, →WORLD-8).

- HIST-15 [o] Retain mediation facts and reinforcement commitments: participants, each actual explanation, applied support policy, direct case choice or delegated outcome, promise target/deadline, and later fulfilment/cancellation result (→CLUB-34/35/37).
  - prior decisions are not rewritten by later policy or personnel changes. A promise remains linked to the event that created it.
  - news about a second career or mediation derives only from these recorded facts (→HIST-11); no fabricated interviews, allegations or unperformed signings.

- HIST-16 [o] Own players keep season and career totals of the spatial counters and discipline — box entries, front-of-box entries, line-breaking passes, xT added, cut-backs, crosses, through balls, progressive carries, yellow and red cards, bans served (→MATCH-13, →MATCH-19). ← fans compare these across a career
  - Yellow/red career and season contributions belong to the club on the incident's recorded match side, including earlier own-club contributions from players who later leave. An opposing-side incident never adds to our club totals; league discipline still counts both sides under →=LEAGUE-15.
  - per-match shot maps and tactical reports of watched matches (→MATCH-25) live for the current season only and are deleted at the season close (→MATCH-5); no season map is kept.
  - other leagues' discipline tables are current-season facts (→LEAGUE-15); a closed season keeps none for players of clubs nobody owns.

- HIST-17 [o] Every settled match's complete numerical result (→MATCH-26/27) enters the same world records and current-season comparison system.
  - accumulate basic and advanced counters for every club and its named participating players under their stable identities (→WORLD-6/11), separated by competition. A transfer retains actual per-club contributions; retired or departed players' recorded contributions still reconcile with their club's totals.
  - keep each aggregate's tracking boundary and actual appearances/minutes. Earlier supported careers start new counters at activation; absent historical values remain absent and never become synthetic zeros, replayed fixtures or invented past seasons.
  - NPC per-frame/per-action traces and full individual match archives remain excluded (→HIST-2). Current-season aggregates replace transient full match records after settlement; older NPC retention remains →HIST-3/13/14, and own-match material and career retention remain →HIST-1/16.
  - reductions and compact encoding must preserve exact supported facts within the existing century budgets (→SAVE-13). Failure to fit is an unresolved gate, not permission to prune records or silently omit a metric.

- HIST-18 [o] Own-club managers have stable, individually distinguishable tenures and structured attribution for recorded results.
  - retain the manager identity/name, linked person when known, interim status, actual appointment/departure boundaries and departure reason when recorded. Renewals and tactic changes continue a tenure; reappointments create a new one, including multiple changes on one in-game day.
  - freeze the responsible tenure on each newly settled own match and on the source of a newly finalised league finish, cup title or promotion. Preserve settlement order and unique source references so retries, reloads, season rollover and later appointments cannot duplicate or reassign facts.
  - tracking starts at founding or the supported-career activation boundary (→SAVE-24). Preserve a known earlier service year without presenting activation as the appointment date. Older unstructured events and names remain readable; an ambiguous name/date or missing attribution is never sufficient to invent a historical tenure link.
  - summaries are pure reads of retained facts; they add no random draws, match effects, cash, rewards or separate manager-quality rating (→HIST-7).
  - an interim tenure credited with no own match and no outcome stays in the facts but is left out of every manager summary, list and count (→WEB-92); once it is credited with one it shows from its appointment. ← a caretaker who never took a match is no part of the club's story
- HIST-19 [o] Own-manager accomplishment summaries describe results recorded during each tenure (→HIST-18).
  - show league titles with the actual country/division/group, retained domestic and continental cup titles, promotions with the actual division move, and best final league rank separately within each country/division/group. Include the season and competition; a lower-division first place is not a top-flight title, and a grouping change alone is not promotion.
  - credit a cup title to the tenure responsible when its final is decided, a league title/final rank when the final league table is settled, and a promotion when the actual promotion outcome is settled. This uses settlement, not an earlier mathematical clinch. A later change of manager never transfers an accomplishment; a shared season is identified as such rather than crediting its final outcome to every manager.
  - show recorded matches managed, W-D-L, win rate with its match denominator, and longest winning/unbeaten runs. These use the 90-minute result across all official own competitions, with the scope labelled. Runs may cross seasons within the same tenure but never cross a manager change or an unattributed match; a current uninterrupted run is marked ongoing.
  - distinguish a fully tracked tenure with no accomplishment from incomplete/unavailable historical attribution. Counts and maxima from a partially tracked tenure are explicitly limited to its recorded period, never presented as complete career totals. Current season rank/promotion-zone membership is provisional, not a completed accomplishment.
  - v1 covers our club's tenures and factual results. Other-club honours, deepest-cup-run rankings, generated praise and claims of sole managerial causation are outside this summary.

- HIST-20 [o] Our club keeps one transfer fact for each completed fee signing, sale and loan in or out, for the whole career. ← fans rank record fees, and a ledger line is no record of who moved
  - each fact holds the player's identity (person when known) and name, the other club, the direction, permanent or loan, the fee in the currency it was paid in, and the date.
  - free transfers, releases, academy call-ups and retirements keep no fee fact.
  - rankings compare fees in today's money (→ECON-6) and show the original amount beside it.
  - a career whose transfers predate these facts ranks its recorded transfer-in/transfer-out ledger entries by amount, labelled with the entry's recorded text; it never invents a player, club or date link (→SAVE-24).
  - the facts fit →SAVE-4/13's century budgets without pruning.

- HIST-21 [o] The bought club's seasons before the takeover show in its records as its history before the owner — league finishes, cup runs and honours from the season archives (→HIST-2) — marked off from the owner's era by the takeover, whose own-club metrics (→HIST-1) start there; each season close of the owner's era also keeps the owner's record (→OWNER-17). ← fans read a club's past, and judge the owner by his own seasons

- HIST-22 [o] Career totals, streaks, record maxima, player appearances/cards and current-season financial summaries are updated from newly settled facts and read without scanning older seasons.
  - separate season-scoped counters from career counters; reset only season counters at rollover, preserving cross-season runs and career totals.
  - repeated settlement, viewing, saving, reloading and importing never count a fact twice. Existing contributions, competition scopes and denominators stay unchanged.
  - source matches, events and season archives remain retained under →!HIST-1/2/8; writer activation reconstructs missing or recognized obsolete summaries once under →=SAVE-28. Current summaries remain incremental across normal updates and reloads.

- HIST-23 [o] Every persisted player (→WORLD-16) keeps his playing record: for each season and club his appearances, goals and assists — a goalkeeper's saves and clean sheets too — and his honours (→HIST-13). ← fans follow a player's career across clubs and decades, not only his current season
  - season lines are written at each close from the season's settled aggregates (→HIST-17), all its competitions together, one per club after a move; no other counter is kept for a player of a club nobody owns (the own club's are →HIST-16).
  - the aggregates are kept for this from the world's first season, with or without an owner; the 발롱도르 still begins in 1955/56 (→PLAYER-27). A season with no tracked aggregates writes no line, never a zero one.
  - at retirement he keeps his last profile as his club fielded him (→PLAYER-1), his season lines, honours, last club and retirement season; whether he stays once he leaves football is →!HIST-25, and his lines are not a retained fact under →HIST-8.
  - a record written after a player is removed never links him; news of a retirement names only a player kept by another link.
  - kept players stay within →SAVE-4/13's century limits without pruning.

- HIST-24 [o] Match ratings and their sample sizes follow settled appearances (→!MATCH-41/42 →~HIST-1/2/17).
  - The own club's retained match lines keep the settled rating and own-box defensive win count, including after material expires or the player leaves. Every club's rated lines add rating tenths × actual minutes and those same minutes once to its player's current-season contribution under the existing competition and club keys.
  - Sum the two integers independently across the required scopes before dividing. Divide the sum of rating tenths × minutes by rated minutes and by ten for the mean. Unrated appearances add to ordinary minutes and appearances only. No rated minutes means no mean. Complete rating coverage means each positive appearance belongs to a fully rated contribution whose rated minutes equal its recorded minutes.
  - The compact running accumulators replace individual NPC ratings after settlement. At season close keep the existing own-match lines and award facts (→=HIST-1/13). No further per-player rating archive or replay scan is required.

- HIST-25 [o] A person any retained record names carries a historic mark and is kept; one who leaves football without it leaves the game database. ← every name the owner can open stays openable, and a century of people no record names would outgrow the save
  - the mark is a boolean stored with the person's row in the game database (→!SAVE-2). It turns on when a retained record first names him by identity and never turns off. The records are: the own club's career as a player (first team, academy or loan) or as manager or staff, a Ballon d'Or ranking place (→HIST-13) (→~PLAYER-27), a closed season's scorer list (→~HIST-13), a news item (→~HIST-11), an own match's line-up, events or report (→~HIST-1), a transfer or recruitment record, a manager tenure (→~HIST-18), a mentor link (→~STAFF-44) and a mediation (→~HIST-15). A record kind added later turns it on for the people it names.
  - he leaves football when he holds no playing contract, no staff or management post and no coaching or management career still open (→!STAFF-16/23/25). At that season close a person without the mark is deleted with his profile, his career and his season lines (→HIST-23); a person with it is kept whole (→HIST-14).
  - the engine decides both during the season close, so a career keeps the same people whether or not it was saved in between (→!ARCH-5). A record written after a person is deleted never names him.

## flow

- Career/mediation outcomes → retained person links and commitments → fact-backed profiles, decisions and derived news.


## chg
- r36 261202 HIST-25✎ a retained record names a Ballon d'Or podium place→any Ballon d'Or ranking place (1–10)
- r35 261202 HIST-13✎ the Ballon d'Or podium of three places→a ranking of ten places (three in seasons closed before), podium honours derived from the first three
- r34 261201 HIST-13✎ podium club unspecified across a move→playing club at the award, with actual league appearances resolving an unattached player's credit
- r33 261201 HIST-16✎ current-season watched material includes pass networks→shot maps and tactical reports
- r32 261130 HIST-25+ historic mark on every person a retained record names, an unmarked person deleted when he leaves football · HIST-23✎ kept at retirement when a podium, news item, own match record or transfer fact links him, else removed→kept or deleted by HIST-25 once he leaves football · HIST-8✎ +a person no record names leaves by HIST-25 · HIST-14✎ +kept or deleted by HIST-25
- r31 261129 HIST-13✎ archived podium facts without ratings→optional season rating, rated minutes and awarded rating points · HIST-24+ retained own-match ratings and minute-weighted current-season aggregates
- r30 261120 HIST-13✎ closing Club OVR for each domestic division or group champion→closing Club OVR for every archived domestic league club, with full ratings read on demand
- r29 261120 HIST-12✎ own-club Elo and value archive→also own-club actual XI OVR at the archive write · HIST-13✎ closed league standings and champions→also the closing OVR of every archived domestic division or group champion
- r28 261119 HIST-16✎ per-match material with heat maps, reduced at the close to one season heat map per own player→watched matches' shot maps, pass networks and tactical reports, deleted at the close with no season map
- r27 261113 HIST-23✎ season lines from the season's settled aggregates, scope and start unstated→all competitions together, aggregates kept from the world's first season with or without an owner (before: none in a world nobody owns until 1955/56), no line for a season with no tracked aggregates
- r26 261113 HIST-3✎ career/season summaries represent older NPC history→each persisted player's season lines; HIST-23+ persisted players' season lines (appearances, goals, assists, keeper saves and clean sheets) and honours, kept at retirement with the last profile when a retained record links them, removed otherwise
- r25 261111 HIST-17✎ results on either engine path→every settled match's result (one result path, →MATCH-22)
- r24 261110 HIST-16✎ implicit own-card contribution scope→recorded match-side attribution; HIST-22✎ missing-only reconstruction→missing or recognized obsolete summaries once, current reloads stay incremental
- r23 261109 HIST-21✎ pre-owner seasons kept apart from the owner's era→marked off from it by the takeover (one season list, →WEB-54)
- r22 261103 HIST-11✎ regenerate on read and never store→record source-linked news once and retain across seasons with bounded publication; HIST-13✎ appearance counts derived on read→incremental retained-participation totals; HIST-22+ incremental season/career read summaries with reconstruction and duplicate protection
- r21 261103 HIST-5✎ founding the first entry→the takeover the first entry of the owner's era; HIST-21+ pre-takeover seasons shown as the club's history before the owner, the owner's era from the takeover with the owner's season record
- r20 261102 HIST-5✎ tactics application/refusal appended as new facts→not appended, facts already recorded stay; HIST-11✎ owner requests in club events→removed; HIST-14✎ once-per-player coaching encouragement and response→removed
- r19 261102 HIST-11✎ closed season's honours→+its Ballon d'Or podium, our player's win celebrated; HIST-13✎ +the season keeps the Ballon d'Or podium (identity, name, club, position, goals, assists, appearances, points) and a player's wins/podiums derived on read
- r18 261027 HIST-18✎ every tenure in summaries→interim tenures without a credited match or outcome left out; HIST-20+ own-club transfer facts (fee signings, sales, loans) with rankings in today's money and ledger fallback for older careers
- r17 261021 HIST-18/19+ stable own-manager tenures, settlement-time accomplishment attribution, factual summaries and explicit tracking coverage
- r16 261020 HIST-3✎ unspecified NPC current statistics→complete settled team/player aggregates; HIST-17+ shared accumulation, identity/transfer conservation, tracking boundaries and bounded NPC retention
- r15 261019 HIST-13✎ appearances as minutes / 90 with no substitutions→one per recorded match with minutes > 0, starters and substitutes alike; per-90 rates remain separate
- r14 261019 HIST-8✎ no expiry/pruning→of retained facts, per-match maps follow their lifetime; HIST-16+ spatial counter and discipline totals, current-season maps reduced to season heat maps, NPC discipline current-season only
- r13 261017 HIST-13✎ single-club scorer attribution→one player total with actual per-club contributions across in-league transfers
- r12 261016 HIST-14✎ dated coaching service only→also actual mentor/school exposure for managerial school inheritance
- r11 261016 HIST-14✎ linked sequential careers→also retained encouragement/response, dated cross-club coaching service and overlapping player/coach periods
- r10 261016 HIST-14/15+ linked player/coach/manager careers and retained mediation/promise facts; no fabricated missing NPC statistics
- r9 261015 HIST-13✎ scorers' role→position
- r8 261013 HIST-10✎ facilities→facility work; HIST-12✎ club value: half the facility build cost→of the three parts
- r7 261012 HIST-13✎ none→derived cup stages, honours, head-to-head and appearances
- r6 261012 HIST-13+ closed seasons keep top scorers, per-round rank, Elo spread and cup brackets from the last 32
- r5 261011 HIST-11✎ none→cup rounds, retirements, injuries, potential changes as news, cups celebrated on the day of the final; HIST-12+ Club Elo, squad and club value, cup runs and finals in the season archive
- r4 261010 HIST-11+ derived club news with stable IDs, thresholds and celebrated achievements
- r3 261008 HIST-9✎ milestone completion→100-season retention gate; HIST-10+ fact-backed milestone completion
- r2 261008 HIST-9✎ 100-season retention gate→fact-backed milestone completion
- r1 261007 initial
