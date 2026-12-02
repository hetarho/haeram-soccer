import { displayMessage, localizeValue, useTextLocale } from '../../../presentation/text';
import type { ReactNode } from 'react';
import type { World } from '../../../../../../packages/contracts/src/types';
import { ClubCrest } from './ClubCrest';
import { openClub } from '../model/detail';
import { layersAbove } from '../../../shared/ui/Dialog';
import s from '../../../shared/ui/TextLink.module.css';

/**
 * Whether club `id`'s open team sheet stays covered once the club stack is cut back to it, so
 * opening it from `link` must mount it again on top (→WEB-58). Cutting back closes the team sheets
 * above it and what they opened; anything else over it stays — a link outside every team sheet
 * sits in such a layer, a player sheet stays open, and a layer between it and the next team sheet
 * (a career it opened) outlives the cut. Named in its own sheet, or in the team sheet right above
 * it with no player sheet over it, it is simply returned to as it is. Exit-animation copies
 * (`aria-hidden`) are not sheets.
 */
function covered(link: Element, id: string) {
  const sheet = [...document.querySelectorAll('[data-club-sheet]')].find(
    (node) => node.getAttribute('data-club-sheet') === id && !node.closest('[aria-hidden="true"]'),
  );
  if (!sheet) return false;
  const from = link.closest('[data-club-sheet]');
  if (from === sheet) return false;
  if (!from) return true;
  const above = layersAbove(sheet);
  return (
    above.findIndex((layer) => layer.dataset.layer === 'team-sheet') !== 0 ||
    above.some((layer) => layer.dataset.layer === 'player-sheet')
  );
}

/**
 * A club's crest and name wherever a club is named: pressing it opens that club's detail, ours
 * included (→WEB-58). It reads as text with a dotted underline, and its accessible name says what
 * pressing does.
 */
export function ClubLink({
  w,
  id,
  crest = 16,
  short = false,
  mirror = false,
  large = false,
  className,
  children,
}: {
  w: Pick<World, 'seed' | 'clubs' | 'playerClub'>;
  id: string;
  /** Crest width in CSS pixels; 0 leaves the crest out. */
  crest?: number;
  /** The short name, for tight rows. */
  short?: boolean;
  /** The crest after the name, for a home side that reads toward the score. */
  mirror?: boolean;
  /** A headline name: its own box is the 44 px target. */
  large?: boolean;
  className?: string;
  /** Tags after the name, such as 우리 팀. */
  children?: ReactNode;
}) {
  useTextLocale();
  const club = w.clubs.find((c) => c.id === id);
  if (!club) return <span className={className}>—</span>;
  const mark = crest > 0 && <ClubCrest w={w} id={id} size={crest} />;
  return (
    <button
      data-ui="link"
      type="button"
      className={`${s.link} ${large ? s.large : ''} ${className ?? ''}`}
      aria-label={displayMessage('copy.ClubLink.0c731fa20a', { p0: club.name })}
      onClick={(event) => {
        event.currentTarget.focus();
        openClub(id, covered(event.currentTarget, id));
      }}
    >
      {localizeValue(!mirror && mark)}
      <span>
        {localizeValue(short ? club.short : club.name)}
        {localizeValue(children)}
      </span>
      {localizeValue(mirror && mark)}
    </button>
  );
}
