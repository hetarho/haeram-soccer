import { message } from './messages';
import type { MatchRecord } from './types';

/** Ordinary goals credit the scoring side. Shoot-out highlights have a different action. */
export function matchGoalHighlights(record: Pick<MatchRecord, 'highlights'>) {
  return record.highlights.filter((h) => h.action === message('copy.summary.68a6cf8ed8'));
}
