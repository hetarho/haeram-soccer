/** Cell labels and the existing entry point for pitch geometry (→MATCH-14). */
import { message as sourceMessage } from '../../../contracts/src/messages';
import { cellBand, cellLane } from './pitch-geometry';

export * from './pitch-geometry';

const LANE_NAMES = [
  sourceMessage('copy.glossaryEntries.7087773f6a'),
  sourceMessage('copy.glossaryEntries.e6042799eb'),
  sourceMessage('copy.glossaryEntries.25c630c275'),
  sourceMessage('copy.glossaryEntries.ab7d5aa356'),
  sourceMessage('copy.glossaryEntries.4646f1d7c9'),
] as const;
const BAND_NAMES = [
  sourceMessage('copy.pitch.a59365551d'),
  sourceMessage('copy.pitch.c2d3bffe1a'),
  sourceMessage('copy.materialView.e7fd4ac2da'),
  sourceMessage('copy.pitch.1d6def4a95'),
  sourceMessage('copy.pitch.bc8c5a90fb'),
  sourceMessage('copy.pitch.3e10cf9403'),
  sourceMessage('copy.pitch.0a625b4b17'),
  sourceMessage('copy.pitch.bae9aed8c3'),
] as const;

/** The Korean name football media would use; `post` is decided by the caller for the goal-area centre. */
export function cellName(cell: number, post?: 'near' | 'far'): string {
  const lane = cellLane(cell);
  const band = cellBand(cell);
  const side =
    lane < 2 ? sourceMessage('copy.pitch.dc0103c11a') : sourceMessage('copy.pitch.f594aa6a15');
  if (band === 5 && lane === 2) return sourceMessage('copy.pitch.a2e316095a');
  if (band === 6 && lane === 2) return sourceMessage('copy.pitch.2504868ccd');
  if (band === 7 && (lane === 1 || lane === 3))
    return sourceMessage('copy.pitch.87ce7b9e3c', { p0: side });
  if (band === 7 && lane === 2)
    return post === 'near'
      ? sourceMessage('copy.pitch.f46b04e5f7')
      : post === 'far'
        ? sourceMessage('copy.pitch.ac34cef542')
        : sourceMessage('copy.pitch.bae9aed8c3');
  if (band === 6 && (lane === 0 || lane === 4))
    return sourceMessage('copy.pitch.d7726f7e1b', { p0: side });
  if (band === 7 && (lane === 0 || lane === 4))
    return sourceMessage('copy.pitch.c95cab374d', { p0: side });
  return `${LANE_NAMES[lane]} ${BAND_NAMES[band]}`;
}
