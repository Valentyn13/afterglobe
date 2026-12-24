import type { NavigatorScreenParams } from '@react-navigation/native';
import type { NewGroup } from '../data/library';

export type TabParams = { Globe: undefined; New: undefined; Memories: undefined; ProfileTab: NavigatorScreenParams<ProfileParams> | undefined };

/** These open inside the Profile tab, so the tab bar stays visible. */
export type ProfileParams = { Profile: undefined; Settings: undefined; HiddenAreas: undefined; Help: undefined; Privacy: undefined; Credits: undefined; Licenses: undefined; /** Its place in the list. */ License: { index: number } };

export type RootParams = {
  Welcome: undefined;
  Onboarding: { step: number };
  PhotoAccess: undefined;
  Tabs: NavigatorScreenParams<TabParams> | undefined;
  OlderPhotos: undefined;
  YearMenu: undefined;
  Unplaced: undefined;
  /** The map, to choose where these are. */
  PlaceOnMap: { items: number[] };
  /** A map with a circle. Without an id it adds an area. */
  HiddenArea: { id?: number };
  RemoveArea: { id: number };
  /** Everything from one town, or only `items`. With `choose` it comes from New: the way on leads to the globe. */
  Place: { id: string; name: string; items?: number[]; choose?: boolean };
  /** See GlobeRestScreen. */
  GlobeRest: undefined;
  /** Test options. */
  GlobeLog: undefined;
  /** All of `ids`, starting at `id`. */
  Viewer: { ids: number[]; id: number };
  /** After removing, the user sees its place on the globe. With `stay` they stay where they were. */
  RemoveKept: { id: number; stay?: boolean };
  /** Development only. */
  Parts: undefined;
  /** Development only. */
  PhotoCheck: undefined;
};

/** Opens a group from New, to choose what to keep. */
export const chooseFrom = ({ id, place, items }: NewGroup): RootParams['Place'] => ({ id, name: place, items: items.map(item => item.id), choose: true });

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootParams {}
  }
}
