import type { LocaleFormatters } from './locale';

/**
 * A leaf of its own, so the presentation bootstrap sets the formatters without evaluating the
 * formatting helpers and their labels before the source text is installed (→startPresentation).
 */
export let localeFormatters: LocaleFormatters | undefined;
/** Initialized before App mounts; pure helpers remain usable in isolated non-React callers. */
export function setLocaleFormatters(formatters?: LocaleFormatters) {
  localeFormatters = formatters;
}
