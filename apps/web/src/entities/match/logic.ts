/** Match entity, framework-free entry: the `lib/` helpers read outside the slice (pitch, figure and kit painting, the presentation clock and archive playback, material views, advanced match statistics, storylines and the watched match's other worlds), loadable outside the Vite build since it reaches no component or stylesheet. */
export { hundredths, matchComparison, PD, recordCounters, share, sideLines } from './lib/advanced';
export {
  createFigureActionWindows,
  type FigureActionWindow,
  figureActionWindows,
  PITCH_METRES,
} from './lib/figureActions';
export {
  createFigurePainter,
  figurePoint,
  playerLook,
  type PlayerLook,
} from './lib/figurePainting';
export {
  FIGURE_POSE_CONFIG,
  type FigureInput,
  type FigurePose,
  createGaitDistances,
  gaitDistances,
  poseAt,
} from './lib/figurePose';
export { editorPreviewAppearance, KIT_ROLE_LABELS } from './lib/identityPreview';
export { describeShirt } from './lib/kitPainting';
export {
  createKeepersBySample,
  keepersBySample,
  matchLook,
  type MatchLook,
  type SideLook,
  UNRECORDED_KIT,
  UNRECORDED_LOOK,
} from './lib/matchAppearance';
export {
  comparisonShots,
  missingMaterialMessageId,
  ownSide,
  px,
  py,
  shotDots,
  shotTotals,
  sideReport,
} from './lib/materialView';
export { drawNumberTag, numberTagStyle, placeNumberTags } from './lib/numberTags';
export {
  ballRadius,
  createGroundPainter,
  markerRadius,
  paintPitchBall,
  PITCH_PAD,
  type PitchSkin,
} from './lib/pitchPainting';
export { otherWorldsView } from './lib/otherWorlds';
export {
  beatAt,
  beatCaptions,
  createPresentationTimeline,
  DEAD_BALL_CONFIG,
  deadBallBeats,
  extendDeadBallBeats,
  FRAME_STEP_LIMIT_MS,
  frameElapsedMs,
  locate,
  type Preparation,
  presentationAdvance,
  presentationMs,
  type PresentationSample,
  presentationSamples,
  type PresentationTimeline,
  runningLength,
  runningRate,
  runningTime,
  WATCH_DEFAULT_SPEED,
  WATCH_MINUTE_MS,
  WATCH_SPEEDS,
} from './lib/presentationClock';
export { archivePlayback } from './lib/replay';
export { matchStories } from './lib/stories';
