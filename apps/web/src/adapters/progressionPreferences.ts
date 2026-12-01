const KEY = 'haeram-soccor:progression-explanation';
/** The strategy board's warning before a delegated setting is taken back (→WEB-116). */
const TAKE_BACK_KEY = 'haeram-soccor:take-back-explanation';
type PreferenceStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** A browser preference to skip one explanation, shared across careers. */
export class ProgressionPreferences {
  private skipped = false;
  constructor(
    private readonly storage: () => PreferenceStorage = () => localStorage,
    private readonly key = KEY,
  ) {}
  skipExplanation() {
    try {
      this.skipped ||= this.storage().getItem(this.key) === 'skip';
    } catch {
      /* Storage-denied browsers retain this session's choice. */
    }
    return this.skipped;
  }
  remember() {
    this.skipped = true;
    try {
      this.storage().setItem(this.key, 'skip');
    } catch {
      /* The successful choice remains available in this session. */
    }
  }
}
/** The progression mode switch's explanation, for both switch directions. */
export const progressionPreferences = new ProgressionPreferences();
/** The warning that changing a delegated setting takes its work back. */
export const takeBackPreferences = new ProgressionPreferences(undefined, TAKE_BACK_KEY);
