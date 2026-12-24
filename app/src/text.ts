const count = (n: number, one: string, many: string) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
const manyMore = (n: number, one: string, many: string) => (n ? `${n.toLocaleString('en')} more ${n === 1 ? one : many}` : `no more ${many}`);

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
  cancel: 'Cancel',
  tryAgain: 'Try again',
  continue: 'Continue',
  skip: 'Skip',
  notNow: 'Not now',
  addOlder: 'Add older photos',
  choose: 'Choose',
  photo: 'Photo',
  video: 'Video',
  newItems: (n: number) => count(n, 'new item', 'new items'),
  keptIn: (kept: number, places: number) => (kept ? `${kept} kept in ${count(places, 'place', 'places')}` : 'Nothing kept yet'),

  dates: {
    today: 'today',
    yesterday: 'yesterday',
    unknown: 'an unknown day',
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    /** The week starts on Monday. */
    weekdays: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
  },

  tabs: { Globe: 'Globe', New: 'New', Memories: 'Memories', ProfileTab: 'Profile' },

  tile: {
    kept: 'kept',
    video: (length: string) => `${length} long`,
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
    onlyYear: (year: number) => `Showing photos from ${year}`,
    /** After the name of a town, for a group with memories from several towns: "Lviv and more". */
    andMore: 'and more',
    placing: 'Placing your photos',
    of: (done: number, total: number) => `${done.toLocaleString('en')} of ${total.toLocaleString('en')}`,
    mapFailed: { title: 'The map did not load', body: 'Your photos are fine. Close the app and open it again.' },
  },

  // Design 1b: "They stay on your phone unless you keep them."
  noAccess: { title: 'Photo access is off', body: 'Turn it on in Settings to see your photos on the globe. They stay on your phone.', button: 'Open Settings' },
  someAccess: {
    title: (n: number) => `Showing ${count(n, 'photo', 'photos')}`,
    body: 'You chose which photos Afterglobe can see. Add more to fill in your globe.',
    button: 'Add more photos',
    short: 'More',
  },
  firstPhotos: {
    rule: { title: 'Only on your phone', body: 'Nothing has been uploaded. Tap a place and keep the photos you love to light up your globe.' },
    // Design 1f: "They stay on your phone. We upload only the ones you keep."
    offer: { title: { summer: 'Add your photos from this summer?', year: 'Add your photos from last year?' }, body: 'They stay on your phone.', add: 'Add photos' },
    /** When there is nothing on the globe yet. */
    addOffered: { summer: 'Add photos from this summer', year: 'Add photos from last year' },
  },

  noPlaces: {
    title: 'No places yet',
    /** `recent`: only the last 2 weeks are on the globe. `limited`: the user chose which photos the app can see. */
    body: (n: number, recent: boolean, limited: boolean) => {
      const more = limited ? 'Add more photos' : 'Add older photos';
      if (!n) return recent && !limited ? `You took no photos in the last 2 weeks. ${more} to fill your globe.` : `There are no photos to show. ${more} to fill your globe.`;
      const which = `Your ${recent && !limited ? `${n.toLocaleString('en')} recent` : n.toLocaleString('en')} ${n === 1 ? 'photo has' : 'photos have'} no location`;
      return n === 1 ? `${which}, so we can’t put it on the globe. ${more}, or place this one yourself.` : `${which}, so we can’t put them on the globe. ${more}, or place these ${n.toLocaleString('en')} yourself.`;
    },
    place: (n: number) => `Place ${count(n, 'photo', 'photos')}`,
  },

  // Design 1e: "1 upload is waiting. It continues on Wi-Fi."
  noInternet: { title: 'No internet', body: 'Some parts of the map may be missing.' },

  olderPhotos: { title: 'Add older photos', body: 'We’ll find them on your phone and put them on the globe. Nothing is uploaded.', by: { year: 'Year', month: 'Month', dates: 'Dates' },
    choose: { year: 'Choose a year', month: 'Choose a month', dates: 'Choose the first and last day' },
    add: (period: string) => `Add ${period}`,
    already: 'Already added',
    alreadyAdded: (period: string) => `${period}, already added`,
    earlier: 'Earlier years',
    previous: { year: 'Previous year', month: 'Previous month' },
    next: { year: 'Next year', month: 'Next month' },
    stop: 'Stop',
    // Here the body says "Nothing is uploaded" too, because it is still true.
    someAccess: 'You chose which photos Afterglobe can see. Add more to put them on the globe. Nothing is uploaded.',
    result: {
      done: (period: string) => `Added ${period}`,
      found: (placed: number, unplaced: number) => `${count(placed, 'photo or video is', 'photos and videos are')} on your globe.${unplaced ? ` ${unplaced.toLocaleString('en')} more ${unplaced === 1 ? 'has' : 'have'} no location.` : ''}`,
      nothing: (period: string) => `Nothing from ${period}`,
      nothingBody: 'There are no photos or videos from then on this phone.',
      noPlace: (period: string) => `No places in ${period}`,
      noPlaceBody: (n: number) => `${count(n, 'photo or video has', 'photos and videos have')} no location. Find ${n === 1 ? 'it' : 'them'} in Unplaced.`,
      failed: 'Could not add these photos',
      failedBody: 'Please try again.',
      ok: 'OK',
    },
  },
  yearMenu: { title: 'Show photos from', all: 'All years' },

  new: {
    title: 'New',
    subtitle: (n: number) => `${count(n, 'photo or video', 'photos and videos')} since your last visit`,
    from: (n: number, day: string) => `${n} from ${day}`,
    chooseIn: (place: string) => `Choose in ${place}`,
    empty: { title: 'Nothing new yet', body: 'Take a photo or video with your normal camera, then come back here.' },
    noLocation: (n: number) => `${count(n, 'photo has', 'photos have')} no location`,
    placeThem: 'Place them on the map to keep them',
    showMore: 'Show more',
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

  unplaced: { title: 'Unplaced', empty: { title: 'Every photo has a place', body: 'Photos and videos without a location will be here, so you can put them on the map.' } },

  place: {
    items: (n: number, kept: number) => `${count(n, 'photo or video', 'photos and videos')}${kept ? `, ${kept.toLocaleString('en')} kept` : ''}`,
    kept: 'Kept memories',
    phone: 'On your phone',
    select: 'Select',
    choosing: 'Choose photos',
    selected: (n: number) => `${n.toLocaleString('en')} selected`,
    all: 'All',
    allLabel: 'Select all',
    none: 'None',
    noneLabel: 'Select none',
    hint: 'Tap the ones you love. Hold one to see it large.',
    empty: { title: 'Nothing left here', body: 'These photos are not in Afterglobe any more.' },
  },

  keep: {
    button: (n: number) => (n ? `Keep ${n.toLocaleString('en')}` : 'Keep'),
    keeping: 'Keeping your memories',
    done: (n: number, place?: string) => `${n.toLocaleString('en')} kept${place ? ` in ${place}` : ''}`,
    /** The user selected more than still fit. */
    over: (left: { photos: number; videos: number }, over: { photos: number; videos: number }) => ({
      title: `You can keep ${[over.photos && manyMore(left.photos, 'photo', 'photos'), over.videos && manyMore(left.videos, 'video', 'videos')].filter(Boolean).join(' and ')}`,
      body: 'Unselect some, or remove memories you kept before.',
    }),
    onlyFirst: 'Select what fits',
    full: (video: boolean, limit: number) => ({ title: `You have kept ${limit} ${video ? 'videos' : 'photos'}`, body: `That is the most for now. Remove a ${video ? 'video' : 'photo'} from your globe to keep this one.` }),
    long: (length: string) => ({ title: `This video is ${length} long`, body: 'You can keep videos of up to 1 minute. This one stays on your globe as a phone video.' }),
    noPlace: { title: 'This has no place yet', body: 'Put it on the map first, in Unplaced. Then you can keep it.' },
    failed: (n: number) => ({ title: n === 1 ? 'This could not be kept' : `${n.toLocaleString('en')} could not be kept`, body: 'No copy could be saved. Check that your phone has free space, and internet for photos in the cloud.' }),
    madeUp: { title: 'These are test photos', body: 'You can look at them, but not keep or change them.' },
  },

  viewer: {
    noDate: 'No date',
    move: 'Move',
    remove: 'Remove from globe',
    play: 'Play',
    pause: 'Pause',
    position: 'Position in the video',
    of: (at: string, length: string) => `${at} of ${length}`,
    loading: 'Loading',
    fromCloud: (percent: number) => `Loading from iCloud, ${percent}%`,
    failed: { title: 'This cannot be opened', body: 'The file may be damaged, or it may be in the cloud and need the internet.' },
    /** `limited`: the user chose which photos the app can see, so it can still be on the phone. */
    onlyCopy: (video: boolean, limited: boolean) => ({
      title: limited ? 'Afterglobe cannot see the original' : 'The original is not on this phone',
      body: video ? 'Only this picture of the video is left.' : 'This smaller copy is the only one in Afterglobe.',
    }),
  },
  remove: {
    title: 'Remove from globe?',
    stays: 'It stays on your phone. On the globe it becomes a phone photo again.',
    lost: 'The original is not on this phone. This is the only copy, and you cannot get it back.',
    lostLimited: 'Afterglobe cannot see the original. If you deleted it from your phone, this is the only copy, and you cannot get it back.',
    button: 'Remove',
    buttonLost: 'Remove the only copy',
    keep: 'Keep it',
  },
  placeOnMap: { title: 'Move to', hint: 'Move the map until the pin is on the right place.', button: 'Move here', note: 'This changes only Afterglobe. The photo stays the same.', failed: 'This could not be saved' },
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
    version: (version: string) => `Version ${version}`,
    parts: [
      { title: 'Map', body: '© Mapbox, © OpenStreetMap' },
      { title: 'Earth picture', body: 'Land and sea: NASA Blue Marble. City lights: Solar System Scope, CC BY 4.0.' },
      { title: 'Town names', body: 'GeoNames, geonames.org, CC BY 4.0.' },
      { title: 'Example photos', body: 'Sergei Gussev, Jay Mantri, phatonlaphat thongsriphong, Benoît Prieur, Rudolfo Kithera, KafleG and rawpixel (CC0). @eugenivy_now, @darya_tryfanava, @renberrry, @levi_kyiv, @benedickt, @spencerdavis, @davidkhlr and @aberdni on Unsplash.' },
      { title: 'Fonts and icons', body: 'Inter and Schibsted Grotesk, SIL Open Font License 1.1. Lucide icons, ISC License.' },
    ],
  },

  /** For screens that a later task fills. Remove when the last one is done. */
  later: { title: 'Not ready yet', body: 'This screen comes in a later step.' },
};
