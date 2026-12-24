import type { NavigatorScreenParams } from '@react-navigation/native';
import type { NewGroup } from '../data/library';

export type TabParams = { Globe: undefined; New: undefined; Memories: undefined; ProfileTab: NavigatorScreenParams<ProfileParams> | undefined };

/** These open inside the Profile tab, so the tab bar stays visible. */
export type ProfileParams = { Profile: undefined; Settings: undefined; HiddenAreas: undefined; Help: undefined; Privacy: undefined; Credits: undefined; Licenses: undefined; /** Its place in the list. */ License: { index: number } };

export type RootParams = {
  Welcome: undefined;
  Onboarding: { step: number };
  /** Asks for the email address, to create an account or to log in. */
  Email: { isNew: boolean };
  /** Asks for the code that was sent to it, at `sentAt`. */
  Code: { email: string; isNew: boolean; sentAt: number };
  LogOut: undefined;
  DeleteAccount: undefined;
  PhotoAccess: undefined;
  Tabs: NavigatorScreenParams<TabParams> | undefined;
  OlderPhotos: undefined;
  /** Everything, one trip or one year on the globe. */
  Filter: undefined;
  /** Everything from one trip. */
  Trip: { id: number };
  /** Starts a trip, or changes the one with this id. `pick` opens the days for its first or last day. */
  EditTrip: { id?: number; pick?: 'until' };
  EndTrip: { id: number };
  DeleteTrip: { id: number };
  /** Which trip these belong to. */
  ChooseTrip: { items: number[] };
  /** Only from this trip, if there is one. */
  Unplaced: { trip?: number } | undefined;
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
