/** Office entity: the owner's office as data and small views; exports desks, club setting controls and their page homes, delegation plans and notes, office changes, progress mode, owner figures, facility art, the cash summary, the owner sheet and the link to the office board. */
export {
  AREA_DELEGATIONS,
  AREA_DIRECTIONS,
  delegationArea,
  PASSIVE_BUILDS,
  PASSIVE_POLICIES,
} from './lib/clubControls';
export {
  decisionOwner,
  RESPONSIBILITY_DETAILS,
  RESPONSIBILITY_LABELS,
  responsibilityAssignee,
  responsibilityAssignees,
  responsibilityDelegates,
  type ResponsibilityPost,
} from './lib/intervention';
export {
  applyOfficeChange,
  modeSwitchBlocked,
  officeBulkChange,
  type OfficeChange,
  officeProposal,
  type OfficeProposal,
  officeSettings,
} from './lib/officeChanges';
export {
  businessChance,
  careerOver,
  dividendOutlook,
  endCause,
  fanMovers,
  ffpRoom,
  gameOverFacts,
  injectionLimit,
  injectionMood,
  injectionSteps,
  livingCost,
  mood,
  moodChange,
  nextSettlement,
  ownerLock,
  ownerSeasonRows,
  ownerStatuses,
  settlementsLeft,
  stakeExpectation,
  stakeAmount,
  stakeOutlook,
} from './lib/ownerFigures';
export { modeSwitchPreview, type ModeSwitchPreview, switchProgressMode } from './lib/progressMode';
export { ClubBudget } from './ui/ClubBudget';
export {
  buildChoices,
  BuildSetting,
  directionChoices,
  DirectionSetting,
  directionSteps,
  effectsSummary,
  InvestmentSlider,
  SettingRadioGroup,
  salePreview,
  settingLock,
  settingSummary,
  TicketGateRows,
  TicketSetting,
  useClubSettingAction,
} from './ui/ClubSettingControl';
export { StrategyRequest } from './ui/StrategyRequest';
export { SavedDecisionGuide } from './ui/SavedDecisionGuide';
export { DelegationNote, PlanPreview, responseLine } from './ui/DelegationPlan';
export { FacilityArt } from './ui/FacilityArt';
export { DeskBody, DeskSettings, type DeskStat, DeskStats } from './ui/OfficeDesk';
export { OfficeLink } from './ui/OfficeLink';
export { OwnerFunds, OwnerSheetBody, OwnerStrategyBody } from './ui/OwnerSheet';
