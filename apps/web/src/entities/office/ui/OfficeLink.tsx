import { message as sourceMessage } from '../../../../../../packages/contracts/src/messages';
import { displayMessage, useTextLocale } from '../../../presentation/text';
import { INVESTMENT_AREAS } from '../../../shared/routing/investmentAreas';
import { openStrategyBoard, type StrategyGroup } from '../../../shared/routing/state';
import { PixelIcon } from '../../../shared/ui/PixelIcon';
import s from './OfficeLink.module.css';

/**
 * 구단주 사무실로 › (→WEB-14/114/116): a page that reads the club's settings or the owner's money
 * sets none of them; this one action opens the strategy board's group where they are set. Its name
 * adds the group, since an area page's office menu also leads back to the office. Opened from an
 * area page, it records itself as the page's focus, so back returns to it (as an applied choice's
 * link does, →StrategyFacts).
 */
export function OfficeLink({
  group,
  world,
  onOpen,
}: {
  group: StrategyGroup;
  world: string;
  /** Opens the group in the opener's own way (the money dialog keeps its return). */
  onOpen?: () => void;
}) {
  useTextLocale();
  const title =
    group === 'owner'
      ? sourceMessage('owner.money.title')
      : INVESTMENT_AREAS.find(({ id }) => id === group)!.title;
  return (
    <button
      type="button"
      data-ui="secondary"
      id={onOpen ? undefined : `office-link-${group}`}
      data-office-link={group}
      className={s.officeLink}
      aria-label={displayMessage('office.link.group', { group: title })}
      onClick={(event) => {
        if (onOpen) return onOpen();
        history.replaceState(
          { ...history.state, strategyAreaFocus: { world, id: event.currentTarget.id } },
          '',
        );
        openStrategyBoard(group);
      }}
    >
      {displayMessage('copy.ClubNavigation.8647a2ee50')}
      <PixelIcon name="chevronRight" size={16} />
    </button>
  );
}
