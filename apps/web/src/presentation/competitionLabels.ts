import {
  message as sourceMessage,
  type SourceMessageId,
} from '../../../../packages/contracts/src/messages';
import type { Fixture, World } from '../../../../packages/contracts/src/types';
import { COUNTRIES } from '../../../../packages/catalogs/src/index';

/**
 * Division and competition names as football media say them, shared by the Worker's read models,
 * slot summaries and the UI. They are the default locale's labels (→WEB-90); nothing here reads the
 * selected locale, the theme or browser state.
 */

const kindMessages = {
  league: 'navigation.league',
  cup: 'copy.competitionLabels.0efd8e1c18',
  playoff: 'copy.competitionLabels.b5a56f17ba',
  europe: 'copy.competitionLabels.c31822375c',
} as const satisfies Record<Fixture['kind'], SourceMessageId>;

export const kindLabel: Record<string, string> = Object.fromEntries(
  Object.entries(kindMessages).map(([kind, id]) => [kind, sourceMessage(id)]),
);

/**
 * A division of a country as the tables and records name it: "2부", and "3부 B조" where the
 * division plays in regional groups.
 */
export function divisionName(code: string, tier: number, group?: number) {
  const groups = COUNTRIES.find((c) => c.code === code)?.groups[tier] ?? [];
  const region =
    group !== undefined && groups.length > 1
      ? sourceMessage('copy.competitionLabels.9e6d97cc84', { p0: String.fromCharCode(65 + group) })
      : '';
  return sourceMessage('copy.competitionLabels.85f44f73b7', { p0: tier + 1, p1: region });
}

/**
 * Keep the stored cup/tournament name and round label separate from the IDs for phases and
 * legs. The source and display formatters share the same fixture classification.
 */
export function competitionFormatter(
  message: (id: SourceMessageId) => string,
  stored: (label: string) => string,
) {
  return (w: Pick<World, 'cups' | 'europe'>, f: Fixture): string => {
    const cup =
      f.kind === 'cup' ? w.cups?.find((entry) => `cup:${entry.country}` === f.groupKey) : undefined;
    const tournament =
      f.kind === 'europe' ? w.europe.find((entry) => entry.key === f.groupKey) : undefined;
    const competition = cup ?? tournament;
    if (!competition) return kindMessages[f.kind] ? message(kindMessages[f.kind]) : f.kind;

    const name = stored(competition.name);
    const knockout = /:k(\d+):\d+(:2)?$/.exec(f.id);
    if (!knockout) {
      if (!tournament) return name;
      const phase =
        tournament.format === 'league'
          ? message('copy.competitionLabels.6b9ab4d59c')
          : message('copy.competitionLabels.6fcd805067');
      return `${name} ${phase}`;
    }
    const round = competition.rounds?.[Number(knockout[1])];
    if (!round) return name;
    const leg =
      tournament && round.legs === 2
        ? knockout[2]
          ? message('copy.competitionLabels.7b32c11947')
          : message('copy.competitionLabels.2a5fd233a4')
        : '';
    return `${name} ${stored(round.label)}${leg}`;
  };
}

/** Source labels such as "잉글랜드 컵 8강" and "Champions League 16강 2차전". */
export const competitionLabel = competitionFormatter(sourceMessage, (label) => label);
