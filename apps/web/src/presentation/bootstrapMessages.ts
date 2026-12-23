import type { SourceMessageId } from '../../../../packages/contracts/src/messages';

/**
 * The source text a page shows before its default locale pack has arrived: the pending line and the
 * failed first load with its retry. The production browser build compiles in these alone
 * (→vite.config.ts); every other message is installed from the default pack before a screen module
 * is evaluated (→`installSourceMessages`).
 */
export const BOOTSTRAP_MESSAGE_IDS = [
  'copy.react.16f89a11ed',
  'copy.react.415b7dd8e6',
  'presentation.retry',
] as const satisfies readonly SourceMessageId[];
