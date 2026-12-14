import {
  openOwnerOffice,
  openPrimary,
  openStrategyBoard,
  openTeam,
} from '../../../shared/routing/state';

/** Where each of the guide's five steps leads; the host that shows the guide supplies them. */
export interface GuideDestinations {
  /** 위임 설정, in the owner office. */
  delegation: () => void;
  /** 구단 전략판. */
  strategy: () => void;
  /** 클럽하우스, which holds NEXT MATCH and the controls. */
  home: () => void;
  /** 알림·뉴스. */
  news: () => void;
  /** 팀 › 유소년, whose growth column shows a prospect's growth. */
  academy: () => void;
}

/** The game's own surfaces for the guide's steps; 알림·뉴스 opens as the host's menu opens it. */
export function guideNavigation(onNews: () => void): GuideDestinations {
  return {
    delegation: openOwnerOffice,
    strategy: () => openStrategyBoard(),
    home: () => openPrimary('dashboard'),
    news: onNews,
    academy: () => openTeam('academy'),
  };
}
