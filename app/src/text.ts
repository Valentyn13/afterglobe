const count = (n: number, one: string, many: string) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
const manyMore = (n: number, one: string, many: string) => (n ? `${n.toLocaleString('en')} more ${n === 1 ? one : many}` : `no more ${many}`);

/**
 * Every text in the app is here, so the wording is easy to change.
 *
 * People log in with a code instead of a password, so some texts differ from the designs. The full list is in tasks/reference.md.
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
    upload: { local: 'only on this phone', waiting: 'waiting to upload', preparing: 'uploading', uploading: 'uploading', failed: 'not uploaded' },
  },

  welcome: { title: 'See your photos where you took them', body: 'Keep the ones you love and light up your globe.', start: 'Get started', logIn: 'Log in', offline: { title: 'No internet', body: 'Connect to create an account or log in.' } },

  account: {
    create: { title: 'Create an account', body: 'It saves the memories you keep, so you can open them on any phone. We’ll send a 6-digit code to your email, so you don’t need a password.', note: 'We upload only the photos you choose to keep.', other: 'Already have an account?', otherButton: 'Log in' },
    logIn: { title: 'Log in', body: 'Open your kept memories on this phone. We’ll send a 6-digit code to your email.', other: 'New here?', otherButton: 'Create an account' },
    email: 'Email',
    example: 'name@example.com',
    send: 'Send code',
    sending: 'Sending…',
    code: { title: 'Check your email', body: (email: string) => `We sent a 6-digit code to\n${email}`, label: '6-digit code', wait: (left: string) => `Send a new code in ${left}`, again: 'Send a new code', sent: 'We sent a new code. The old one no longer works.', confirm: 'Confirm', checking: 'Checking…' },
    logOut: {
      title: 'Log out?',
      body: 'Your memories, trips and hidden areas leave this phone. They stay in your account and come back when you log in again. The photos on your phone stay.',
      button: 'Log out',
      anyway: 'Log out anyway',
      keep: 'Stay logged in',
      /** `lost`: this many have no original on this phone. `quiet`: no numbers, because they would say how many are in hidden areas. */
      waiting: (n: number, lost: number, quiet: boolean) => {
        const them = n === 1 && !quiet ? 'it' : 'them';
        const gone = !lost ? 'The originals stay on your phone.' : lost === n ? `The original${them === 'it' ? ' is' : 's are'} not on this phone, so you cannot get ${them} back.` : `${quiet ? 'Some' : lost.toLocaleString('en')} of them ${lost === 1 && !quiet ? 'has' : 'have'} no original on this phone, so you cannot get ${lost === 1 && !quiet ? 'it' : 'those'} back.`;
        return { title: `${quiet ? 'Some memories are' : count(n, 'memory is', 'memories are')} not uploaded`, body: `If you log out now, you lose ${them} from your globe. ${gone} To upload ${them} first, open Memories.` };
      },
      /** `clash`: two trips have the same days, so the account has only one of them. */
      changes: (clash: boolean) => ({
        title: 'Not everything is saved',
        body: `Your last changes, for example to a trip or a place, are not in your account yet. If you log out now, you lose them. ${clash ? 'Two of your trips have the same days. Change one of them in Memories, Trips.' : 'They are saved as soon as you are online.'}`,
      }),
    },
    delete: { title: 'Delete your account?', /** `lost`: some memories are not in the photos of this phone. */ body: (lost: boolean) => `Your account and everything we uploaded are deleted for good. ${lost ? 'Of memories without the original on this phone, only a small picture stays here' : 'Your memories stay on this phone'}. To see them again, you need a new account.`, button: 'Delete account', busy: 'Deleting…', keep: 'Keep my account' },
    problems: {
      email: 'Check the email address.',
      noAccount: 'There is no account with this email. Check it, or create an account.',
      code: 'This code is wrong or too old. Check it, or send a new one.',
      offline: 'There is no connection. Check your internet and try again.',
      wait: 'Too many tries. Wait a few minutes, then try again.',
      other: 'Something went wrong. Try again in a moment.',
    },
  },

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
      body: 'Photos you keep are safe in your account, even if you lose your phone. The rest stay on your phone.',
      with: { family: 'with my family', partner: 'with my partner', friends: 'with my friends', me: 'just me' },
    },
    older: {
      title: 'Which older photos should we add first?',
      body: 'Your globe starts with the last 2 weeks.\nYou can add more at any time.',
      answers: { summer: 'This summer', year: 'Last year', none: 'Not now' },
      button: 'Create account',
    },
  },

  access: { title: 'Put your photos on the globe', body: 'Your phone will ask for access to your photos and videos. They stay on your phone. We upload only the ones you choose to keep.' },

  globe: {
    phonePhotos: 'Phone photos',
    filter: 'Filter',
    filterLabel: 'Filter, showing everything',
    older: 'Older',
    unplaced: (n: number) => `Unplaced, ${count(n, 'photo has', 'photos have')} no location`,
    newIn: (place: string) => `New in ${place}`,
    onlyYear: (year: number) => `Showing photos from ${year}`,
    onlyTrip: (name: string) => `Showing only the trip ${name}`,
    activeTrip: (name: string) => `Active trip: ${name}`,
    /** After the name of a town, for a group with memories from several towns: "Lviv and more". */
    andMore: 'and more',
    placing: 'Placing your photos',
    /** After logging in, until the account has answered. */
    looking: 'Your globe opens in a moment.',
    lookingOffline: 'Your globe opens when you are online.',
    of: (done: number, total: number) => `${done.toLocaleString('en')} of ${total.toLocaleString('en')}`,
    mapFailed: { title: 'The map did not load', body: 'Your photos are fine. Close the app and open it again.' },
  },

  noAccess: { title: 'Photo access is off', body: 'Turn it on in Settings to see your photos on the globe. They stay on your phone unless you keep them.', button: 'Open Settings' },
  someAccess: {
    title: (n: number) => `Showing ${count(n, 'photo', 'photos')}`,
    body: 'You chose which photos Afterglobe can see. Add more to fill in your globe.',
    button: 'Add more photos',
    short: 'More',
  },
  firstPhotos: {
    // Design 5d: "Nothing has been uploaded." But memories that were kept before are uploaded at once.
    rule: { title: 'Only on your phone', body: 'We upload only what you keep. Tap a place and keep the photos you love to light up your globe.' },
    offer: { title: { summer: 'Add your photos from this summer?', year: 'Add your photos from last year?' }, body: 'They stay on your phone. We upload only the ones you keep.', add: 'Add photos' },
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

  noInternet: {
    title: 'No internet',
    body: 'Some parts of the map may be missing.',
    waiting: (n: number | null, mobile: boolean) => `${n == null ? 'Uploads are' : count(n, 'upload is', 'uploads are')} waiting. ${n === 1 ? 'It continues' : 'They continue'} ${mobile ? 'when you are online again' : 'on Wi-Fi'}.`,
  },

  /** Kept memories on their way to the account. Without a number for someone with hidden areas, because it would say how many are hidden. */
  uploads: {
    upload: 'Upload',
    now: (n: number | null) => (n == null ? 'uploading' : `uploading ${n.toLocaleString('en')}`),
    failedMany: (n: number | null) => ({ title: `${n == null ? 'Some memories' : count(n, 'memory', 'memories')} could not be uploaded`, body: 'Open one with a red sign to see why.' }),
    coming: (n: number | null) => (n == null ? 'getting pictures' : `getting ${count(n, 'picture', 'pictures')}`),
    comingMany: (n: number | null, what: 'wifi' | 'internet') => ({ title: `${n == null ? 'Pictures from your account are' : `${count(n, 'picture', 'pictures')} from your account ${n === 1 ? 'is' : 'are'}`} waiting for ${what === 'wifi' ? 'Wi-Fi' : 'the internet'}`, body: what === 'wifi' ? 'You can allow mobile data in Settings.' : undefined }),
    localMany: (n: number | null) => ({ title: `${n == null ? 'Some memories' : count(n, 'memory', 'memories')} only on this phone`, body: 'They are not in your account yet.' }),
    waitingMany: (n: number | null, what: 'wifi' | 'internet') => ({ title: `${n == null ? 'Uploads are' : count(n, 'upload is', 'uploads are')} waiting for ${what === 'wifi' ? 'Wi-Fi' : 'the internet'}`, body: what === 'wifi' ? 'You can allow mobile data in Settings.' : undefined }),
    local: 'Only on this phone',
    localHint: 'To save it in your account, tap Upload in Memories.',
    waiting: { wifi: 'Waiting for Wi-Fi', internet: 'Waiting for the internet', turn: 'Waiting to upload' },
    preparingVideo: 'Preparing video',
    uploading: (percent = 0) => (percent ? `Uploading, ${percent}%` : 'Uploading'),
    keepOriginal: 'Do not delete the original before it is uploaded.',
    quality: 'The video is uploaded in 1080p.',
    videoQuality: { title: 'We save videos in 1080p', body: 'Your original stays on your phone.' },
    /** `again`: trying again can help. */
    problem: (why: string | null, video: boolean) => {
      const what = video ? 'video' : 'photo';
      if (why === 'full') return { title: 'Your account is full', body: `Remove a ${what} from your globe. Then this one is uploaded.`, again: true };
      if (why === 'big') return { title: `This ${what} is too large to upload`, body: `The most is ${video ? '200' : '100'} MB. It is saved only on this phone.`, again: false };
      if (why === 'long') return { title: 'This video is too long to upload', body: 'The most is 1 minute. It is saved only on this phone.', again: false };
      return { title: 'This could not be uploaded', body: 'It is saved only on this phone, so do not delete the original.', again: true };
    },
  },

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
      /** For someone with hidden areas, because some can be there. */
      nothingToShow: 'There is nothing to show from then.',
      noPlace: (period: string) => `No places in ${period}`,
      noPlaceBody: (n: number) => `${count(n, 'photo or video has', 'photos and videos have')} no location. Find ${n === 1 ? 'it' : 'them'} in Unplaced.`,
      failed: 'Could not add these photos',
      failedBody: 'Please try again.',
      ok: 'OK',
    },
  },
  filter: { title: 'Show on the globe', all: 'Everything', trips: 'One trip', years: 'One year' },

  trips: {
    title: 'Trips',
    start: 'Start a trip',
    since: (day: string) => `Since ${day}`,
    /** When the user gives it no name. */
    unnamed: (day: string) => `Trip from ${day}`,
    active: 'Active now',
    items: (n: number, kept: number) => `${n ? count(n, 'photo or video', 'photos and videos') : 'No photos yet'}${kept ? `, ${kept.toLocaleString('en')} kept` : ''}`,
    empty: { title: 'No trips yet', body: 'Start a trip, and everything you take joins it until you end it.' },
    /** One trip, with nothing in it. */
    nothing: {
      active: { title: 'Nothing here yet', body: 'Use your normal camera. New photos and videos join this trip by themselves.' },
      ended: { title: 'Nothing here', body: 'Photos and videos from these days show here. You can change the days, or add a photo when you open it.' },
    },
    seeGlobe: 'See on the globe',
    edit: 'Edit',
    /** When the user made them on two phones without the internet. */
    twoPhones: (one: string, other: string) => ({ title: `${one} and ${other} have some of the same days`, body: 'Trips cannot overlap. Until you change one of them, only one is in your account.' }),
    editLabel: 'Edit this trip',
    choose: 'Choose',
    chooseLabel: 'Choose photos for another trip',
    chooseHint: 'Tap the ones that belong to another trip, or to none.',
    /** Some days of the trip are older than what is on the globe. */
    missing: { title: 'Some days are not here yet', body: 'Afterglobe has not read all photos from these days.', add: 'Add them' },
    noLocation: (n: number) => `${count(n, 'photo has', 'photos have')} no location`,
    placeThem: 'Place them on the map to see them on the globe',
    placeFirst: 'Put it on the map first. Then you can keep it.',
    onGlobe: {
      nothing: (name: string) => ({ title: `Nothing from ${name} yet`, body: 'New photos and videos will show here.' }),
      nothingEnded: (name: string) => ({ title: `Nothing from ${name}`, body: 'This trip has no photos.' }),
      noPlaces: (name: string, n: number) => ({ title: `No places in ${name} yet`, body: `${count(n, 'photo has', 'photos have')} no location.` }),
      place: 'Place',
      hidden: (name: string) => ({ title: 'Phone photos are hidden', body: `Nothing from ${name} is kept yet.` }),
      show: 'Show',
    },
    change: {
      new: 'Start a trip',
      edit: 'Edit trip',
      body: 'Everything you take joins the trip until you end it.',
      name: 'Name',
      example: 'Name, for example Portugal',
      first: 'First day',
      last: 'Last day',
      now: 'Now',
      notYet: 'Not yet',
      startsNow: 'Starts now',
      goesOn: 'Still going on',
      start: 'Start trip',
      add: 'Add trip',
      save: 'Save',
      remove: 'Delete trip',
      ends: (name: string) => ({ title: `${name} is still going on`, body: 'Only one trip can be active, so it ends when this one starts.' }),
      endAndStart: 'End it and start this one',
      clash: (name: string, days: string) => ({ title: `${name} has some of these days`, body: `${days}. Choose other days, because trips cannot overlap.` }),
      failed: 'This could not be saved',
    },
    end: {
      title: (name: string) => `End ${name}?`,
      body: 'New photos will not join it any more. Everything in it stays.',
      now: 'End now',
      earlier: 'It ended earlier',
      cancel: 'Not yet',
      button: 'End trip',
    },
    still: { title: 'Still on your trip?', body: (name: string, day: string) => `${name} started on ${day}. New photos join it until you end it.`, yes: 'Still travelling' },
    remove: { title: (name: string) => `Delete ${name}?`, body: 'Only the trip goes. All its photos and videos stay, on your phone and on your globe.', button: 'Delete trip', keep: 'Keep it' },
    pick: {
      title: (n: number) => (n > 1 ? `Which trip for these ${n.toLocaleString('en')}?` : 'Which trip?'),
      none: 'No trip',
      button: 'Trip',
      choose: 'Choose a trip',
      label: 'Choose a trip for these',
      noTrip: 'No trip',
      viewer: (name?: string) => (name ? `Trip: ${name}. Change it` : 'In no trip. Choose one'),
      done: (n: number, name?: string) => `${n.toLocaleString('en')} ${name ? `in ${name}` : 'taken out of the trip'}`,
      failed: 'This could not be saved',
    },
  },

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
    by: { places: 'Places', dates: 'Dates', trips: 'Trips' },
    keptWhen: (kept: number, when: string) => `${kept} kept, ${when}`,
    empty: { title: 'Nothing kept yet', body: 'Keep a photo you love, and its place on the globe lights up.', button: 'Go to the globe' },
    /** On a new phone, until the account has answered. */
    looking: { title: 'Looking in your account', body: 'What you saved before will show here.' },
  },

  profile: {
    title: 'Profile',
    kept: 'Kept memories',
    photos: 'Photos',
    videos: 'Videos',
    used: (used: number, limit: number) => `${used} of ${limit}`,
    look: { title: 'Globe view', names: { dark: 'Dark', night: 'Night', color: 'Color' } },
    grouping: {
      title: 'Photo groups',
      body: 'Photos that are close together show as one group. Choose when they join and when they split.',
      join: { title: 'Join when zooming out', names: { early: 'Early', normal: 'Normal', late: 'Late', latest: 'Latest' } },
      split: { title: 'Split when zooming in', names: { late: 'Late', normal: 'Normal', early: 'Early', earliest: 'Earliest' } },
    },
    hiddenCount: 'Memories in hidden areas are not in these numbers, but they count for the limit too.',
    settings: 'Settings',
    hiddenAreas: 'Hidden areas',
    help: 'Help and support',
  },

  settings: {
    title: 'Settings',
    account: 'Account',
    globe: 'Globe',
    showPhonePhotos: 'Show phone photos',
    access: 'Photo access',
    accessIs: { all: 'All photos', limited: 'Selected photos', none: 'Off' },
    selectMore: 'Select more photos',
    accessOff: 'Photo access is off, so the globe shows only the memories you kept.',
    uploads: 'Uploads',
    autoUpload: 'Upload automatically',
    mobileData: 'Use mobile data',
    videoQuality: 'Video quality',
    uploadsNote: (auto: boolean, mobile: boolean) => {
      const how = mobile ? 'Uploads, and pictures from your account, use Wi-Fi and mobile data.' : 'Uploads, and pictures from your account, use Wi-Fi only. A video that you play can use mobile data.';
      return `${auto ? how : `What you keep stays on this phone until you tap Upload in Memories. ${how}`} Your original videos stay on your phone.`;
    },
    storage: 'Storage',
    clear: 'Clear temporary pictures',
    cleared: 'Cleared',
    temporary: 'Temporary pictures',
    temporaryNote: 'These are small copies that make your lists open faster. Clearing them does not touch your photos or your kept memories.',
    megabytes: (bytes: number) => `${Math.round(bytes / 1_000_000).toLocaleString('en')} MB`,
    about: 'About',
    privacy: 'Privacy',
    credits: 'Credits',
    version: 'Version',
    testOptions: 'The test options are in Profile now.',
  },

  unplaced: {
    title: 'Unplaced',
    in: (trip: string) => `Unplaced in ${trip}`,
    empty: { title: 'Every photo has a place', body: 'Photos and videos without a location will be here, so you can put them on the map.' },
    count: (n: number) => `${count(n, 'photo or video has', 'photos and videos have')} no location`,
    hint: 'Hold a photo to select it, or select a whole day. Then put them on the map.',
    hintSelecting: 'Tap the ones from the same place. Hold one to see it large.',
    noDate: 'No date',
    select: (n: number) => `Select ${n.toLocaleString('en')}`,
    selectLabel: (n: number, day: string) => `Select ${n.toLocaleString('en')} from ${day}`,
    unselect: 'Unselect',
    unselectLabel: (day: string) => `Unselect all from ${day}`,
    button: (n: number) => (n ? `Place ${n.toLocaleString('en')} on the map` : 'Place on the map'),
  },

  place: {
    items: (n: number, kept: number) => `${count(n, 'photo or video', 'photos and videos')}${kept ? `, ${kept.toLocaleString('en')} kept` : ''}`,
    keepAll: (n: number) => (n > 1 ? `Keep all ${n.toLocaleString('en')}` : 'Keep'),
    undo: 'Undo',
    removed: 'Removed from globe',
    moveLabel: 'Move photos to another place',
    moveButton: (n: number) => (n ? `Move ${n.toLocaleString('en')}` : 'Move'),
    choosing: 'Choose photos',
    selected: (n: number) => `${n.toLocaleString('en')} selected`,
    all: 'All',
    allLabel: 'Select all',
    none: 'None',
    noneLabel: 'Select none',
    hint: 'Hold a photo to keep it, or to take it off your globe.',
    holdHint: 'Hold to keep it, or to take it off your globe',
    moveHint: 'Tap the ones that belong to another place.',
    empty: { title: 'Nothing left here', body: 'These photos are not in Afterglobe any more.' },
  },

  keep: {
    button: (n: number) => (n ? `Keep ${n.toLocaleString('en')}` : 'Keep'),
    keeping: 'Keeping your memories',
    done: (n: number, place?: string) => `${n.toLocaleString('en')} kept${place ? ` in ${place}` : ''}`,
    /** The user selected more than still fit. */
    over: (left: { photos: number; videos: number }, over: { photos: number; videos: number }) => ({
      title: `You can keep ${[over.photos && manyMore(left.photos, 'photo', 'photos'), over.videos && manyMore(left.videos, 'video', 'videos')].filter(Boolean).join(' and ')}`,
      body: 'Hold the ones you love most, or remove memories you kept before.',
    }),
    whatFits: 'Keep what fits',
    full: (video: boolean, limit: number) => ({ title: `You have kept ${limit} ${video ? 'videos' : 'photos'}`, body: `That is the most for now. Remove a ${video ? 'video' : 'photo'} from your globe to keep this one.` }),
    /** For someone with hidden areas. It must not say how many are hidden, or whether any are. */
    overHidden: { title: 'There is no room for all of these', body: 'Hold the ones you love most, or remove memories you kept before. Memories in hidden areas count too.' },
    fullHidden: (video: boolean, limit: number) => ({ title: `There is no room for more ${video ? 'videos' : 'photos'}`, body: `You can keep ${limit}, and memories in hidden areas count too. Remove one from your globe to keep this one.` }),
    long: (length: string) => ({ title: `This video is ${length} long`, body: 'You can keep videos of up to 1 minute. This one stays on your globe as a phone video.' }),
    noPlace: { title: 'This has no place yet', body: 'Put it on the map first, in Unplaced. Then you can keep it.' },
    failed: (n: number) => ({ title: n === 1 ? 'This could not be kept' : `${n.toLocaleString('en')} could not be kept`, body: 'No copy could be saved. Check that your phone has free space, and internet for photos in the cloud.' }),
    madeUp: { title: 'These are test photos', body: 'You can look at them, but not keep or change them.' },
  },

  viewer: {
    noDate: 'No date',
    noPlace: 'No location',
    place: 'Place on the map',
    move: 'Move',
    remove: 'Remove from globe',
    play: 'Play',
    pause: 'Pause',
    position: 'Position in the video',
    of: (at: string, length: string) => `${at} of ${length}`,
    loading: 'Loading',
    fromCloud: (percent: number) => `Loading from iCloud, ${percent}%`,
    failed: { title: 'This cannot be opened', body: 'The file may be damaged, or it may be in the cloud and need the internet.' },
    /** It is not on the phone. */
    failedAccount: { title: 'This cannot be opened now', body: 'It is in your account, so your phone needs the internet to open it.' },
    /** Not in the account either. `limited`: the user chose which photos the app can see, so it can still be on the phone. */
    onlyCopy: (video: boolean, limited: boolean) => ({
      title: limited ? 'Afterglobe cannot see the original' : 'The original is not on this phone',
      body: video ? 'Only this picture of the video is left.' : 'This smaller copy is the only one in Afterglobe.',
    }),
  },
  /** `saved`: it is in the account. */
  remove: {
    title: 'Remove from globe?',
    stays: (saved: boolean) => `It stays on your phone. On the globe it becomes a phone photo again.${saved ? ' The copy in your account is deleted.' : ''}`,
    lost: (saved: boolean) => `The original is not on this phone. ${saved ? 'The copy in your account is deleted too' : 'This is the only copy'}, and you cannot get it back.`,
    lostLimited: (saved: boolean) => `Afterglobe cannot see the original. If you deleted it from your phone, ${saved ? 'you cannot get it back, because the copy in your account is deleted too.' : 'this is the only copy, and you cannot get it back.'}`,
    button: 'Remove',
    buttonLost: 'Remove the only copy',
    keep: 'Keep it',
    done: (place: string) => (place ? `Removed from ${place}` : 'Removed from your globe'),
    failed: { title: 'This could not be removed', body: 'Please try again.' },
  },
  placeOnMap: {
    title: { place: 'Place on the map', move: 'Move to' },
    hint: 'Move the map until the pin is on the right place.',
    note: 'This changes only Afterglobe. The photo stays the same.',
    button: { place: (n: number) => (n > 1 ? `Place ${n.toLocaleString('en')} here` : 'Place here'), move: (n: number) => (n > 1 ? `Move ${n.toLocaleString('en')} here` : 'Move here') },
    failed: 'This could not be saved',
    nowhere: 'Where was this?',
    search: 'Search for a town',
    closeSearch: 'Close the search',
    searchHint: 'The search works without the internet, and nobody sees what you look for.',
    noTown: (typed: string) => `No town with the name “${typed}”. For a small village, search for a larger town nearby, and then move the map.`,
    suggested: (manyDays: boolean) => `Suggested, because other photos from ${manyDays ? 'these days' : 'the same day'} were taken here. Check it before you confirm.`,
    sameDay: (manyDays: boolean) => (manyDays ? 'From these days' : 'From the same day'),
    goTo: (town: string) => `Go to ${town}, where other photos were taken`,
    inHidden: (name: string) => `This is inside your hidden area “${name}”, so nothing here shows in Afterglobe.`,
    moved: (n: number, town: string) => (n > 1 ? `${n.toLocaleString('en')} moved to ${town}` : `Moved to ${town}`),
    toUnplaced: 'Take off the map',
    toOwn: 'Use the place from the photo',
    undo: 'Undo',
    done: 'Done',
    placed: (n: number, town: string) => (n > 1 ? `${n.toLocaleString('en')} placed in ${town}` : `Placed in ${town}`),
    keepThem: 'Keep the ones you love to light up this place.',
    keepIt: 'Keep it to light up this place.',
    noLong: 'Videos of more than 1 minute cannot be kept, but they are on your globe.',
    chooseKeep: 'Choose which to keep',
    kept: (n: number, town: string) => `${n.toLocaleString('en')} kept in ${town}`,
    keptBody: 'Your globe is brighter now.',
    seeGlobe: 'See on the globe',
    hidden: (n: number, name: string) => {
      const [title, it] = n > 1 ? ['These are hidden now', 'they do'] : ['This is hidden now', 'it does'];
      return { title, body: `The place is inside your hidden area “${name}”, so ${it} not show anywhere in Afterglobe. Nothing is deleted. You can undo this, or change the area in Hidden areas.` };
    },
  },
  hiddenAreas: {
    title: 'Hidden areas',
    empty: { title: 'No hidden areas', body: 'Hide a place, such as your home, and its photos will not show in Afterglobe.' },
    add: 'Add a hidden area',
    note: 'Photos and videos from these places do not show in Afterglobe, also the ones you kept. Nothing is deleted.',
    only: 'This works only inside Afterglobe. Other apps, such as your phone’s gallery, still show them.',
    size: (meters: number) => (meters < 1000 ? `${meters} m` : `${meters / 1000} km`),
    around: (size: string) => `${size} around the middle`,
    unnamed: 'Hidden area',
    edit: { new: 'Hide an area', change: 'Change area', name: 'Name', example: 'Name, for example Home', sizes: 'Size, from the middle to the edge', hint: 'Move the map until the circle covers the place.', save: 'Hide this area', saveChange: 'Save', remove: 'Remove', failed: 'This could not be saved' },
    remove: { title: (name: string) => `Show “${name}” again?`, body: 'The area is removed from this list. Photos and videos from there show in Afterglobe again.', button: 'Remove the area', keep: 'Keep it hidden' },
  },
  // Everything here must be true for the app as it is now.
  help: {
    title: 'Help and support',
    parts: [
      {
        title: 'Why is a photo missing?',
        body: [
          'Your globe starts with the last 2 weeks. For earlier photos, tap Older on the globe and choose a year, a month or days.',
          'If you gave Afterglobe only some photos, it cannot see the others. You can change this in Profile, Settings, Photo access.',
          'Look at the globe too: phone photos can be turned off there, or it can show only one year or one trip.',
          'Photos from your hidden areas do not show. Screenshots and screen recordings never do.',
        ],
      },
      {
        title: 'Why does a photo have no place?',
        body: {
          ios: [
            'Your camera saves the place only when it may use your location. On your iPhone, open Settings, Privacy & Security, Location Services, Camera, and choose While Using the App. This works for new photos.',
            'Photos that somebody sent you in a chat have often lost their place.',
            'These photos are in Unplaced. There you can put them on the map yourself.',
          ],
          android: [
            'Your camera saves the place only when this is turned on. Open your camera app and its settings, and turn on location tags. The name can be a little different on your phone. This works for new photos.',
            'Photos that somebody sent you in a chat have often lost their place.',
            'These photos are in Unplaced. There you can put them on the map yourself.',
          ],
        },
      },
      {
        title: 'My photos are in iCloud or Google Photos',
        body: {
          ios: [
            'Photos in iCloud Photos show in Afterglobe. When the large version is not on your iPhone, it is downloaded from iCloud as you open it, so you need the internet.',
            'Photos that are only in Google Photos are not on your iPhone, so Afterglobe cannot see them. Save them to your iPhone first.',
          ],
          android: ['Afterglobe sees only what is on this phone. Photos that are only in Google Photos or iCloud do not show. Download them to your phone first.'],
        },
      },
      {
        title: 'What does Keep do?',
        body: [
          'It lights up the place on your globe, and uploads the photo or video to your account. Photos keep their full quality, and videos are uploaded in up to 1080p.',
          'Afterglobe also saves a small picture on your phone, so you see your memories without the internet.',
          'Hold a photo in a place to keep it. Hold it again to take it off your globe. A tap opens it.',
          'You can keep 500 photos and 50 videos. A video can be up to 1 minute long.',
        ],
      },
      {
        title: 'When are my memories uploaded?',
        body: [
          'By themselves, while Afterglobe is open and you are on Wi-Fi. If you close the app, uploading continues the next time you open it.',
          'A clock on a photo means that it waits, and an arrow that it is being uploaded. With no sign, it is safe in your account. A red sign means that it did not work. Open the photo to see why.',
          'In Settings you can allow mobile data, or turn off automatic uploading. Then your memories stay on this phone until you tap Upload in Memories.',
        ],
      },
      {
        title: 'What is a trip?',
        body: [
          'Tap Filter on the globe, and then Start a trip. Everything you take joins it until you end it, also photos without a location. You do not need to open Afterglobe in between.',
          'The photos show on your globe as always. To see only one trip, choose it in Filter, or open it in Memories.',
          'If you forgot to start or end a trip, change its days. You can also open a photo and choose its trip there.',
          'Deleting a trip deletes no photos.',
        ],
      },
      {
        title: 'Can I delete the originals of what I kept?',
        body: ['Better not. What was uploaded opens in Afterglobe also without the original, when you have the internet. But the app cannot put it back into your phone’s photos yet, and videos are saved in up to 1080p. Afterglobe is not a backup.'],
      },
      {
        title: 'What if I delete the app or change my phone?',
        body: {
          ios: [
            'Install Afterglobe and log in with the same email. Everything that was uploaded comes back, and so do your trips and hidden areas. Before that, look in Memories if something still waits to be uploaded.',
            'The photos on your iPhone stay. For photos that you did not keep, a place or trip that you chose yourself is only on this iPhone, and is deleted with the app.',
          ],
          android: [
            'Install Afterglobe and log in with the same email. Everything that was uploaded comes back, and so do your trips and hidden areas. Before that, look in Memories if something still waits to be uploaded.',
            'The photos on your phone stay. For photos that you did not keep, a place or trip that you chose yourself is only on this phone, and is deleted with the app.',
          ],
        },
      },
      {
        title: 'Can I use two phones?',
        body: [
          'Yes. Log in with the same email on both. What you keep, move or remove on one phone changes on the other the next time you open Afterglobe there. Your trips and hidden areas are the same on both, too.',
          'When the photo itself is on the phone too, Afterglobe recognizes it, so it shows only once.',
          'Trips cannot overlap. If you make two with the same days, one on each phone, Memories asks you to change one of them.',
        ],
      },
      {
        title: 'What happens when I log out?',
        body: ['Your memories, trips and hidden areas leave this phone, and stay in your account. They come back when you log in again. If something is not uploaded yet, Afterglobe tells you before you log out. The photos on your phone stay.'],
      },
    ] as Part[],
  },
  privacy: {
    title: 'Privacy',
    parts: [
      {
        title: 'Only what you keep is uploaded',
        body: [
          'All other photos and videos stay on your phone, and so do the places where you took them.',
          'When you keep a photo or video, the file goes to your account. With it go its date, its place, the name of the town, and another place or a trip if you chose one. The file of a photo does not change, so it can hold more, such as the model of your camera.',
          'When you take it off your globe, it is deleted from your account too.',
        ],
      },
      {
        title: 'Your trips and hidden areas',
        body: ['They are saved in your account too, so they are the same on every phone. Of a trip, that is its name and its days. Of a hidden area, it is its name, its size and where it is on the map.'],
      },
      {
        title: 'Where your memories are',
        body: [
          'The photos and videos are saved at Cloudflare, in the European Union. The list of them, with dates and places, is saved at Supabase, in Ireland, together with your trips and hidden areas. Both see your internet address when your phone sends or opens something.',
          'Only someone who is logged in to your account can open them in Afterglobe. They are not locked with a key that only you have, so the people who run Afterglobe could open them too, and see where your hidden areas are.',
          'When you log out, your memories, trips and hidden areas leave the phone, and stay in your account.',
        ],
      },
      {
        title: 'Your account',
        body: [
          'Your account has your email address and the times when you logged in. They are saved at Supabase, in Ireland.',
          'When you log in, your email address goes to Resend, which sends you the code. Supabase also sees your internet address.',
          'You can delete your account in Settings. Everything in it is deleted too. Supabase and Resend can keep their own records of what they did for some time after that.',
        ],
      },
      {
        title: 'Backups',
        body: {
          ios: ['If your iPhone makes backups, in iCloud or on a computer, they include what is saved inside Afterglobe.'],
          android: ['Afterglobe is not in the Google backup of your phone.'],
        },
      },
      {
        title: 'The map comes from Mapbox',
        body: [
          'To show the map, your phone asks Mapbox for the parts on your screen. So Mapbox can see your internet address and which areas you look at. This includes places that the globe opens by itself, such as where your newest photo is.',
          'Mapbox does not receive your photos or a list of your places. Searching for a town works on your phone, without Mapbox.',
        ],
      },
      {
        title: 'What Mapbox counts',
        body: [
          'Mapbox can collect reports about how people use its maps. Afterglobe turns these reports off each time it opens.',
          'Mapbox still gets a short message when the map opens, to count how many people use it. It has a random number for this app, and facts such as the model of your phone.',
        ],
      },
      { title: 'Where you are now', body: ['Afterglobe never asks for your location, and it cannot see it.'] },
      { title: 'Hidden areas', body: ['They work only inside Afterglobe. Other apps, such as your phone’s gallery, still show those photos.', 'A photo that you keep is uploaded with its place, also when it is in a hidden area.'] },
    ] as Part[],
  },
  credits: {
    title: 'Credits',
    parts: [
      { title: 'Map', body: ['© Mapbox, © OpenStreetMap contributors. OpenStreetMap data: Open Database License, openstreetmap.org/copyright.'] },
      { title: 'Pictures of the Earth', body: ['Land and sea: NASA Blue Marble.', 'City lights: Solar System Scope, solarsystemscope.com, CC BY 4.0. We put them together and drew them as a globe.'] },
      { title: 'Names of towns', body: ['GeoNames, geonames.org, CC BY 4.0. We use a part of the list, in a shorter form.'] },
      { title: 'The license CC BY 4.0', body: ['creativecommons.org/licenses/by/4.0'] },
      {
        title: 'Example photos',
        body: [
          'On Unsplash: @eugenivy_now, @darya_tryfanava, @renberrry, @levi_kyiv, @benedickt, @spencerdavis, @davidkhlr and @aberdni.',
          'Free for everyone (CC0): Sergei Gussev, Jay Mantri, phatonlaphat thongsriphong, Benoît Prieur, Rudolfo Kithera, KafleG and rawpixel.',
        ],
      },
      { title: 'Fonts and icons', body: ['Inter and Schibsted Grotesk, SIL Open Font License 1.1.', 'Lucide icons, ISC License.'] },
    ] as Part[],
    software: 'Software licenses',
    licenses: 'Licenses',
    license: 'License',
    softwareNote: 'Afterglobe uses software that other people made. Here is each part, with its license.',
    readOnline: 'Read the license online',
  },
};

/** A short text with a heading. Some answers are not the same on both systems. */
export type Part = { title: string; body: string[] | { ios: string[]; android: string[] } };
