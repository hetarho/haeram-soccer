/** Match entity: how a match is drawn and timed. Re-exports `logic.ts`, its framework-free entry (pitch, figure and kit painting, the presentation clock and archive playback, material views, advanced match statistics and storylines), beside the pitch skin hook, material pitches, kit swatches, kit previews and the storylines with their endings. */
export * from './logic';
export { usePitchSkin } from './model/usePitchSkin';
export { FIELD, MaterialPitch } from './ui/MaterialPitch';
export { KitPitchPreview } from './ui/KitPitchPreview';
export { KitSwatch } from './ui/KitSwatch';
export { MatchStories, StoryEndings } from './ui/MatchStories';
