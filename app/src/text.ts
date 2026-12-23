const count = (n: number, one: string, many: string) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;

/**
 * Every text in the app is here, so the wording is easy to change.
 *
 * There is no account and no upload yet, so some texts differ from the designs. They are marked
 * "Design:" with the original, to bring back later. The full list is in tasks/reference.md.
 */
export const text = {
  appName: 'Afterglobe',
  back: 'Back',
  close: 'Close',
  continue: 'Continue',
  skip: 'Skip',
  notNow: 'Not now',
  addOlder: 'Add older photos',
  choose: 'Choose',
  photo: 'Photo',
  newItems: (n: number) => count(n, 'new item', 'new items'),
  keptIn: (kept: number, places: number) => (kept ? `${kept} kept in ${count(places, 'place', 'places')}` : 'Nothing kept yet'),

  dates: {
    today: 'today',
    yesterday: 'yesterday',
    unknown: 'an unknown day',
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  },

  tabs: { Globe: 'Globe', New: 'New', Memories: 'Memories', ProfileTab: 'Profile' },

  tile: {
    kept: 'kept',
    video: (length: string) => `video, ${length}`,
    previewOnly: 'only a preview is left',
    more: (n: number) => `and ${n} more`,
  },

  // Design: also "Log in".
  welcome: { title: 'See your photos where you took them', body: 'Keep the ones you love and light up your globe.', start: 'Get started' },

  onboarding: {
    progress: (step: number, of: number) => `Step ${step} of ${of}`,
    place: { title: 'Every photo\nhas a place', body: 'Your phone can save where you took it. Afterglobe takes you back there.', where: 'Lisbon, Portugal', when: '14 May 2025' },
    miss: {
      title: 'Which place do you miss most?',
      body: 'Pick the first one that comes to mind.',
      answers: { beach: 'A beach', street: 'An old street', view: 'A big view', cafe: 'A small café' },
    },
    who: {
      title: 'Who was with you?',
      body: { beach: 'Think of that beach.', street: 'Think of that street.', view: 'Think of that view.', cafe: 'Think of that café.' },
      answers: { family: 'My family', partner: 'My partner', friends: 'My friends', me: 'Just me' },
    },
    map: { example: 'Example globe', title: 'Your photos already make a map', body: 'Keep using your normal camera. Afterglobe finds your photos and shows them where you took them.' },
    looked: {
      title: 'When did you last look through your old photos?',
      body: 'Be honest, nobody else sees this.',
      answers: { week: 'This week', month: 'This month', year: 'Some time this year', forgot: 'I can’t remember' },
      // Only the last reply is in the design. The others are drafts for the user to check.
      replies: {
        week: { title: 'Then you know the feeling', body: 'Now see them where they happened.' },
        month: { title: 'Not long ago', body: 'There is more to find, one place at a time.' },
        year: { title: 'It’s easy to forget', body: 'A map makes them easier to find again.' },
        forgot: { title: 'They are still there', body: 'You can bring them back, one place at a time.' },
      },
    },
    keep: { title: 'Which one would\nyou keep?', body: 'Choose the photo you would hate to lose.', button: 'Keep this one', photo: (n: number) => `Example photo ${n}` },
    lights: {
      title: 'It lights up your globe',
      // Design: "Photos you keep are safe in your account, even if you lose your phone. The rest stay on your phone."
      body: 'Photos you keep light up the place where you took them.',
      with: { family: 'with my family', partner: 'with my partner', friends: 'with my friends', me: 'just me' },
    },
    // Design: the button says "Create account".
    older: {
      title: 'Which older photos should we add first?',
      body: 'Your globe starts with the last 2 weeks.\nYou can add more at any time.',
      answers: { summer: 'This summer', year: 'Last year', none: 'Not now' },
    },
  },

  // Design: "They stay on your phone. We upload only the ones you choose to keep."
  access: { title: 'Put your photos on the globe', body: 'Your phone will ask for access to your photos and videos. They stay on your phone.' },

  globe: {
    phonePhotos: 'Phone photos',
    allYears: 'All years',
    older: 'Older',
    unplaced: (n: number) => `Unplaced, ${count(n, 'photo has', 'photos have')} no location`,
    newIn: (place: string) => `New in ${place}`,
  },

  // Design 1e: "1 upload is waiting. It continues on Wi-Fi."
  noInternet: { title: 'No internet', body: 'Some parts of the map may be missing.' },

  olderPhotos: { title: 'Add older photos', body: 'We’ll find them on your phone and put them on the globe. Nothing is uploaded.', by: { year: 'Year', month: 'Month', dates: 'Dates' } },
  yearMenu: { title: 'Show photos from', all: 'All years' },

  new: {
    title: 'New',
    subtitle: (n: number) => `${count(n, 'photo or video', 'photos and videos')} since your last visit`,
    from: (n: number, day: string) => `${n} from ${day}`,
    chooseIn: (place: string) => `Choose in ${place}`,
    empty: { title: 'Nothing new yet', body: 'Take a photo or video with your normal camera, then come back here.' },
    noLocation: (n: number) => `${count(n, 'photo has', 'photos have')} no location`,
    placeThem: 'Place them on the map',
  },

  memories: {
    title: 'Memories',
    by: { places: 'Places', dates: 'Dates' },
    keptWhen: (kept: number, when: string) => `${kept} kept, ${when}`,
    empty: { title: 'Nothing kept yet', body: 'Keep a photo you love, and its place on the globe lights up.', button: 'Go to the globe' },
  },

  profile: {
    title: 'Profile',
    kept: 'Kept memories',
    photos: 'Photos',
    videos: 'Videos',
    used: (used: number, limit: number) => `${used} of ${limit}`,
    settings: 'Settings',
    hiddenAreas: 'Hidden areas',
    help: 'Help and support',
  },

  settings: { title: 'Settings', globe: 'Globe', showPhonePhotos: 'Show phone photos', access: 'Photo access', about: 'About', privacy: 'Privacy', aboutApp: 'About Afterglobe' },

  unplaced: { title: 'Unplaced', empty: { title: 'Every photo has a place', body: 'Photos and videos without a location will be here, so you can put them on the map.' }, button: 'Place on the map' },
  choosePhotos: { title: 'Choose photos' },
  placeOnMap: { title: 'Place on the map' },
  hiddenAreas: { title: 'Hidden areas', empty: { title: 'No hidden areas', body: 'Hide a place, such as your home, and its photos will not show in Afterglobe.' } },
  help: { title: 'Help and support' },
  privacy: {
    title: 'Privacy',
    parts: [
      { title: 'Your photos stay on your phone', body: 'Afterglobe does not upload your photos, your videos or the places where you took them.' },
      { title: 'The map needs the internet', body: 'The map comes from Mapbox. Mapbox receives requests for the parts of the map on your screen, so it can see which areas you look at. It does not receive your photos.' },
      { title: 'Your own location', body: 'Afterglobe never asks where you are now.' },
    ],
  },
  about: {
    title: 'About',
    parts: [
      { title: 'Map', body: '© Mapbox, © OpenStreetMap' },
      { title: 'Earth picture', body: 'Land and sea: NASA Blue Marble. City lights: Solar System Scope, CC BY 4.0.' },
      { title: 'Town names', body: 'GeoNames, geonames.org, CC BY 4.0.' },
      { title: 'Example photos', body: 'Sergei Gussev, Jay Mantri and rawpixel (CC0). @eugenivy_now, @spencerdavis, @davidkhlr and @aberdni on Unsplash.' },
      { title: 'Fonts and icons', body: 'Inter and Schibsted Grotesk, SIL Open Font License 1.1. Lucide icons, ISC License.' },
    ],
  },

  /** For screens that a later task fills. Remove when the last one is done. */
  later: { title: 'Not ready yet', body: 'This screen comes in a later step.' },
};
