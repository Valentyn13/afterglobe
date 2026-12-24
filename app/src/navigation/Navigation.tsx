import { DarkTheme, NavigationContainer, type InitialState, type NavigationState } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator, type NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { useState } from 'react';
import { BesideTabBar, TabBar } from '../components/TabBar';
import { getSettings, saveSettings, useSettings } from '../data/settings';
import { GlobeLogScreen } from '../dev/GlobeLogScreen';
import { CodeScreen, DeleteAccountSheet, EmailScreen, LogOutSheet } from '../screens/AccountScreens';
import { FilterSheet } from '../screens/FilterSheet';
import { GlobeRestScreen, GlobeScreen } from '../screens/GlobeScreen';
import { HiddenAreaScreen, HiddenAreasScreen, RemoveAreaSheet } from '../screens/HiddenAreaScreens';
import { MemoriesScreen } from '../screens/MemoriesScreen';
import { NewScreen } from '../screens/NewScreen';
import { OlderPhotosSheet } from '../screens/OlderPhotosSheet';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { PhotoAccessScreen, WelcomeScreen } from '../screens/WelcomeScreen';
import { PlaceOnMapScreen } from '../screens/PlaceOnMapScreen';
import { PlaceScreen } from '../screens/PlaceScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { CreditsScreen, HelpScreen, LicenseScreen, LicensesScreen, PrivacyScreen } from '../screens/ReadingScreens';
import { SettingsScreen } from '../screens/SettingsScreen';
import { TripScreen } from '../screens/TripScreen';
import { ChooseTripSheet, DeleteTripSheet, EditTripSheet, EndTripSheet } from '../screens/TripSheets';
import { UnplacedScreen } from '../screens/UnplacedScreen';
import { RemoveKeptSheet, ViewerScreen } from '../screens/ViewerScreen';
import { colors } from '../theme/theme';
import type { ProfileParams, RootParams, TabParams } from './routes';

const Root = createNativeStackNavigator<RootParams>();
const Tabs = createBottomTabNavigator<TabParams>();
const Profile = createNativeStackNavigator<ProfileParams>();

// The same color everywhere, so nothing white shows between screens.
const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.background, card: colors.background, text: colors.textPrimary, primary: colors.white } };
const plain: NativeStackNavigationOptions = { headerShown: false, contentStyle: { backgroundColor: colors.background } };
const sheet: NativeStackNavigationOptions = { presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } };

function ProfileStack() {
  return (
    <Profile.Navigator screenOptions={plain}>
      <Profile.Screen name="Profile" component={ProfileScreen} />
      <Profile.Screen name="Settings" component={SettingsScreen} />
      <Profile.Screen name="HiddenAreas" component={HiddenAreasScreen} />
      <Profile.Screen name="Help" component={HelpScreen} />
      <Profile.Screen name="Privacy" component={PrivacyScreen} />
      <Profile.Screen name="Credits" component={CreditsScreen} />
      <Profile.Screen name="Licenses" component={LicensesScreen} />
      <Profile.Screen name="License" component={LicenseScreen} />
    </Profile.Navigator>
  );
}

const renderTabBar = (props: React.ComponentProps<typeof TabBar>) => <TabBar {...props} />;

const besideTabBar = ({ children }: { children: React.ReactElement }) => <BesideTabBar>{children}</BesideTabBar>;

function TabScreens() {
  // Tabs that are not visible stay attached. The globe takes time to load, so it must not start again.
  return (
    <Tabs.Navigator detachInactiveScreens={false} backBehavior="initialRoute" tabBar={renderTabBar} screenLayout={besideTabBar} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="Globe" component={GlobeScreen} />
      <Tabs.Screen name="New" component={NewScreen} />
      <Tabs.Screen name="Memories" component={MemoriesScreen} />
      <Tabs.Screen name="ProfileTab" component={ProfileStack} />
    </Tabs.Navigator>
  );
}

const isReady = () => getSettings().firstLaunchDone && !!getSettings().account;

// Closing the app in the middle of the first launch must not send the user back to the start. The phone can also close it while the user looks for the code in their email.
function continueFirstLaunch(): InitialState | undefined {
  const { firstLaunch } = getSettings();
  return isReady() || !firstLaunch.length ? undefined : { routes: firstLaunch };
}
function rememberFirstLaunch(state?: NavigationState) {
  if (state && !isReady()) saveSettings({ firstLaunch: state.routes.map(({ name, params }) => ({ name, params })) });
}

/** On a new iPhone, a drag to the right goes back from anywhere. Here it moves the map, the photo or the video, so only a drag from the edge goes back. */
const draggable = { fullScreenGestureEnabled: false };

export function Navigation() {
  const { firstLaunchDone, account } = useSettings();
  const [start] = useState(continueFirstLaunch);
  return (
    <NavigationContainer theme={theme} initialState={start} onStateChange={rememberFirstLaunch}>
      <Root.Navigator screenOptions={plain}>
        {!firstLaunchDone ? (
          <Root.Group>
            <Root.Screen name="Welcome" component={WelcomeScreen} />
            <Root.Screen name="Onboarding" component={OnboardingScreen} />
            <Root.Screen name="Email" component={EmailScreen} />
            <Root.Screen name="Code" component={CodeScreen} />
            <Root.Screen name="PhotoAccess" component={PhotoAccessScreen} />
          </Root.Group>
        ) : !account ? (
          // The app was used before there were accounts, or the login has ended.
          <Root.Group>
            <Root.Screen name="Email" component={EmailScreen} initialParams={{ isNew: false }} />
            <Root.Screen name="Code" component={CodeScreen} />
          </Root.Group>
        ) : (
          <Root.Group>
            <Root.Screen name="Tabs" component={TabScreens} />
            <Root.Screen name="Unplaced" component={UnplacedScreen} />
            <Root.Screen name="PlaceOnMap" component={PlaceOnMapScreen} options={draggable} />
            <Root.Screen name="Place" component={PlaceScreen} />
            <Root.Screen name="Viewer" component={ViewerScreen} options={draggable} />
            <Root.Screen name="HiddenArea" component={HiddenAreaScreen} options={draggable} />
            <Root.Screen name="RemoveArea" component={RemoveAreaSheet} options={sheet} />
            <Root.Screen name="RemoveKept" component={RemoveKeptSheet} options={sheet} />
            <Root.Screen name="LogOut" component={LogOutSheet} options={sheet} />
            <Root.Screen name="DeleteAccount" component={DeleteAccountSheet} options={sheet} />
            <Root.Screen name="OlderPhotos" component={OlderPhotosSheet} options={sheet} />
            <Root.Screen name="Filter" component={FilterSheet} options={sheet} />
            <Root.Screen name="Trip" component={TripScreen} />
            <Root.Screen name="EditTrip" component={EditTripSheet} options={sheet} />
            <Root.Screen name="EndTrip" component={EndTripSheet} options={sheet} />
            <Root.Screen name="DeleteTrip" component={DeleteTripSheet} options={sheet} />
            <Root.Screen name="ChooseTrip" component={ChooseTripSheet} options={sheet} />
            <Root.Screen name="GlobeRest" component={GlobeRestScreen} options={{ animation: 'none', gestureEnabled: false }} />
            <Root.Screen name="GlobeLog" component={GlobeLogScreen} />
            {__DEV__ && <Root.Screen name="PhotoCheck" getComponent={() => require('../dev/PhotoCheckScreen').PhotoCheckScreen} />}
            {__DEV__ && <Root.Screen name="Parts" getComponent={() => require('../dev/PartsScreen').PartsScreen} />}
          </Root.Group>
        )}
      </Root.Navigator>
    </NavigationContainer>
  );
}
