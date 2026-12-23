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
  /** Everything from one town, or only the items in the group that the user tapped. */
  Place: { id: string; name: string; items?: number[] };
  /** See GlobeRestScreen. */
  GlobeRest: undefined;
  /** Test options. */
  GlobeLog: undefined;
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
