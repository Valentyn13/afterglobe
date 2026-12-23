import type { NavigatorScreenParams } from '@react-navigation/native';

export type TabParams = { Globe: undefined; New: undefined; Memories: undefined; ProfileTab: NavigatorScreenParams<ProfileParams> | undefined };

/** These open inside the Profile tab, so the tab bar stays visible. */
export type ProfileParams = { Profile: undefined; Settings: undefined; HiddenAreas: undefined; Help: undefined; Privacy: undefined; About: undefined };

export type RootParams = {
  Welcome: undefined;
  Onboarding: { step: number };
  PhotoAccess: undefined;
  Tabs: NavigatorScreenParams<TabParams> | undefined;
  OlderPhotos: undefined;
  YearMenu: undefined;
  Unplaced: undefined;
  ChoosePhotos: { group: string };
  PlaceOnMap: undefined;
  Place: { id: string };
  Viewer: { id: string };
  /** Development only. */
  Parts: undefined;
  /** Development only. */
  PhotoCheck: undefined;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootParams {}
  }
}
