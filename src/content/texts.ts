/**
 * Every text the user sees, in one file, so it can be translated later.
 * Voice: short, warm, a little funny. The egg is "it". Never shame stopping.
 */
import { Platform } from 'react-native';
import { isBuiltInType } from '@/domain/focusTypes';
import { pronoun, type Sex } from '@/domain/rules';

const ios = Platform.OS === 'ios';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const numberWords = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
export const countWord = (n: number) => numberWords[n] ?? String(n);

/** 45 min, 2 h, 3 h 20 min */
export const fmtMinutes = (n: number) => {
  const h = Math.floor(n / 60);
  const m = n % 60;
  return h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} min`;
};

/** The name of a focus type. A type the user made is its own name. */
export const focusTypeName = (type: string | null): string =>
  type === null ? t.custom.types.anything : isBuiltInType(type) ? t.custom.types[type] : type;

export const fmtXp = (n: number) => n.toLocaleString('en-US');

const onOff = (on: boolean) => (on ? 'on' : 'off');

export const t = {
  appName: 'Clutch',

  tabs: { nest: 'Nest', dragons: 'Dragons', scan: 'Scan', growth: 'Growth', stats: 'Stats' },

  common: {
    save: 'Save',
    cancel: 'Cancel',
    done: 'Done',
    theEgg: 'The egg',
    back: 'Back',
    openSettings: 'Open settings',
    minutes: (n: number) => `${n} min`,
    xp: (n: number) => `${fmtXp(n)} XP`,
  },

  tap: {
    scanButton: 'Scan the egg',
    hintTitle: 'Hold your phone to the egg',
    hintBody: ios
      ? 'Press Scan the egg, then hold the top of your iPhone against the egg until it buzzes.'
      : 'Hold the back of your phone, near the camera, against the egg. The phone must be awake and unlocked. Clutch opens by itself.',
    scanPrompt: 'Hold your iPhone near the egg.',
    scanSuccess: 'Got it.',
    scanAgain: 'Almost. Keep your iPhone still on the egg.',
    unreadable: 'The egg slipped away before Clutch could read it. Hold your iPhone still on it and scan again.',
    unknownTag: 'That tag isn\u2019t an egg Clutch knows. Try another one.',
    newerTag: 'This egg needs a newer Clutch. Update the app and tap again.',
    unknownKind: 'This egg is a kind Clutch doesn\u2019t know yet. Update the app and tap again.',
    busy: (name: string, minutesLeft: number) =>
      `${name} is busy for ${minutesLeft} more ${plural(minutesLeft, 'minute', 'minutes')}. Tap that egg after.`,
    nfcOff: 'NFC is off, so Clutch can\u2019t hear your egg.',
    nfcMissing: 'This phone can\u2019t read eggs. Clutch needs NFC.',
    tagLaunchOff: 'Your phone stops eggs from opening Clutch.',
  },

  nest: {
    eggTitle: (cracks: number) => (cracks === 0 ? 'An egg!' : 'It moved!'),
    eggSubtitle: (kind: string, level: number) => `${kind} egg, level ${level}`,
    dragonSubtitle: (stage: string, level: number) => `${stage}, level ${level}`,
    eggXp: (xp: number, of: number) => `${fmtXp(xp)} of ${fmtXp(of)} XP`,
    hatchesAt: (level: number) => `Hatches at level ${level}`,
    evolvesAt: (level: number) => `Evolves at level ${level}`,
    topStage: 'Fully grown',
    xpOf: (into: number, span: number) => `${fmtXp(into)} of ${fmtXp(span)} XP`,
    eggStory: (cracks: number, sessionsLeft: number) =>
      [
        `It\u2019s cold. Your focus keeps it warm. ${countWord(sessionsLeft)} sessions of 25 minutes and something will hatch.`,
        `One crack. It heard you. ${countWord(sessionsLeft)} more ${plural(sessionsLeft, 'session', 'sessions')} to go.`,
        `Two sessions, two cracks. Something inside is scratching. ${countWord(sessionsLeft)} more and you\u2019ll meet it.`,
        `Three cracks. It\u2019s nearly out. ${countWord(sessionsLeft)} more ${plural(sessionsLeft, 'session', 'sessions')}.`,
      ][Math.min(cracks, 3)],
    eggStoryBold: (cracks: number) => ['It\u2019s cold.', 'One crack.', 'Two sessions, two cracks.', 'Three cracks.'][Math.min(cracks, 3)],
    firstTapNote: ios
      ? 'From now on, press Scan the egg and hold your iPhone to it.'
      : 'From now on, one tap on the egg opens the app and starts.',
    startFirst: 'Start the first session',
    tapToStart: ios ? 'Scan the egg to start.' : 'Tap your phone on the egg to start.',
    dragonLine: (name: string, minutesToNext: number | null) =>
      minutesToNext === null
        ? `${name} is as big as dragons get.`
        : `${minutesToNext} more focus minutes and ${name} grows up.`,
    noDragons: 'No egg yet',
    noDragonsBody: ios
      ? 'Press Scan the egg and hold your iPhone to an egg sticker to connect it.'
      : 'Tap your phone on an egg sticker to connect it.',
    toNextLevel: 'To the next level',
    toHatch: 'Until it hatches',
    thisWeek: 'This week',
    pickTitle: 'Who goes in the nest?',
    position: (n: number, count: number) => `${n} of ${count}`,
    switchHint: 'Swipe up or down for another dragon.',
  },

  start: {
    title: (who: string, minutes: number) => `${who} is ready\nfor ${minutes} minutes`,
    startsIn: (seconds: number) => `Starting in ${seconds} ${plural(seconds, 'second', 'seconds')}`,
    minutesShort: 'min',
    earn: 'You earn',
    earnValue: (minutes: number) => `${fmtXp(minutes * 10)} XP`,
    blockList: 'Blocked',
    blockListValue: (name: string, count: number) => `${name}, ${count} ${plural(count, 'app', 'apps')}`,
    stillGetsThrough: 'Still open',
    stillGetsThroughValue: ios ? 'Calls, apps you didn\u2019t pick' : 'Calls, Messages, Settings',
    startNow: 'Start now',
    cancel: 'Cancel',
    failed: 'The session couldn\u2019t start. Check the permissions in Setup.',
  },

  focus: {
    titleEgg: 'Keeping the egg warm',
    titleDragon: (name: string) => `${name} is training`,
    soFar: (xp: number) => `${fmtXp(xp)} XP so far`,
    scanToStop: 'Scan to pause or stop',
    needToStop: 'Need to pause or stop? Tap the egg.',
    endTitle: 'Pause or end?',
    pauseBody: 'A pause opens your apps.',
    endBody: 'If you end, you keep the XP for every full minute.',
    pauseButton: (minutes: number) => `Pause, ${minutes} min left`,
    pauseUsed: 'The 10 minutes of pause for this session are used up.',
    pausedTitle: (who: string) => `${who} is resting`,
    pausedBody: (left: string) =>
      `Paused, and your apps are open. ${ios ? 'Scan' : 'Tap'} the egg to continue. In ${left} it continues by itself.`,
    continueButton: 'Scan the egg to continue',
    pausedNoticeTitle: (who: string) => `${who} is resting`,
    pausedNoticeBody: 'Tap the egg to continue.',
    resumeNoticeTitle: 'The pause is over',
    resumeNoticeBody: (who: string) => `${who} is focusing again, and your apps are blocked.`,
    endWait: (seconds: number) => `End works in ${seconds} s`,
    endButton: 'End now',
    keepGoing: 'Keep going',
    blockingOff: 'Blocking is off. Turn the permission back on in Setup; the timer goes on.',
    devSpeed: (n: number) => `Speed ${n}×`,
    devSkipEnd: 'To the end',
    devPanel: 'Panel',
    runningNoticeTitle: (who: string) => `${who} is focusing`,
    runningNoticeBody: 'Tap to see the timer.',
    finishNoticeTitle: (minutes: number) => `${minutes} minutes, done`,
    finishNoticeBody: (who: string) => `${who} felt every minute. Open Clutch to see.`,
  },

  block: {
    title: (name: string) => `${name} is sitting on this app`,
    titleEgg: 'The egg is sitting on this app',
    body: (name: string) => `You have {minutes} minutes left. ${name} moves when you\u2019re done.`,
    bodyEgg: 'You have {minutes} minutes left. It moves when you\u2019re done.',
    button: 'Back to work',
  },

  reward: {
    title: (minutes: number) => `${minutes} ${plural(minutes, 'minute', 'minutes')},\nall yours`,
    xpFor: (name: string) => `for ${name}, forever`,
    level: (n: number) => `Level ${n}`,
    lookCloser: 'Look closer',
    backToNest: 'Back to the nest',
    glowing: (name: string) => `Wait. ${name} is glowing.`,
    interrupted: 'The phone stopped the session. You keep every full minute.',
    endedEarly: 'Stopped early. Every full minute counts.',
  },

  hatch: {
    title: 'It hatched!',
    body: (sex: Sex, minutes: number) =>
      `Level 5, and it\u2019s a ${sex === 'm' ? 'boy' : 'girl'}. You kept the egg warm for ${minutes} minutes.`,
    nameLabel: 'Name your dragon, if you like',
    nameHint: (sex: Sex, fallback: string) => `Leave it empty to call ${pronoun(sex, 'object')} ${fallback}. You can change it later.`,
    note: ios
      ? 'Scanning the egg on your keys now wakes this dragon.'
      : 'The egg on your keys now wakes this dragon.',
    sayHello: 'Say hello',
  },

  evolve: {
    title: (name: string, stage: string) => `${name} became a ${stage}`,
    meet: (name: string) => `Meet the new ${name}`,
  },

  growth: {
    title: 'Growing up',
    levels: (from: number, to: number | null) => (to === null ? `Level ${from}` : `Level ${from} to ${to}`),
    hereNow: (level: number) => `You are here, level ${level}.`,
    toGo: (minutes: number) => {
      const h = Math.floor(minutes / 60);
      const m = minutes % 60;
      return `${h ? `${h} h ` : ''}${m} min to go`;
    },
    passed: 'Done',
    eggHint: 'Keep it warm with focus',
  },

  stats: {
    title: 'Your focus',
    empty: 'Nothing to count yet',
    emptyBody: 'Finish a session and it shows up here.',
    all: 'All dragons',
    thisWeek: 'This week',
    lastWeek: 'Last week',
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    weekBefore: (time: string) => `The week before: ${time}.`,
    earlier: 'Earlier week',
    later: 'Later week',
    hours: 'Time of day',
    bestHour: 'Best hour',
    bestHourValue: (from: number) => `${from} to ${from + 1}`,
    finished: 'Finished',
    finishedValue: (done: number, all: number) => `${done} of ${all}`,
    noHours: 'None yet',
    hoursNote: 'Each bar is one hour, by when a session started.',
    sessions: 'Sessions',
    outcomes: { completed: 'Finished', ended_early: 'Stopped early', interrupted: 'Stopped by the phone' },
    paused: 'Time paused',
    records: 'Records',
    total: 'All focus',
    longest: 'Longest session',
    bestDay: 'Best day',
    dragons: 'Dragons',
    dragonCount: (all: number, hatched: number) =>
      `${all} ${plural(all, 'dragon', 'dragons')}, ${hatched === all ? 'all' : hatched === 0 ? 'none' : hatched} hatched.`,
  },

  dragons: {
    title: 'Your dragons',
    rowMeta: (type: string, minutes: number) => `${type}, ${minutes} min`,
    /** The end of rowMeta, when the type stands apart. */
    metaTime: (minutes: number) => `, ${minutes} min`,
    level: (n: number) => `Level ${n}`,
    unnamedEgg: (kind: string) => `${kind} egg`,
    help: ios
      ? 'Scan an egg to wake its dragon. Tap a dragon to rename it or choose its focus. There, tap its picture to show it in the nest.'
      : 'Tap an egg to wake its dragon. Tap a dragon to rename it or choose its focus. There, tap its picture to show it in the nest.',
    another: 'Got another egg?',
    anotherBody: 'Connect it and start warming it.',
    connect: 'Connect an egg',
    connectHint: ios
      ? 'Hold your iPhone to the new egg.'
      : 'Tap your phone on the new egg. It shows up here at level 1.',
    current: 'In the nest',
  },

  settings: {
    title: 'Settings',
    exportEmpty: 'No sessions yet.',
    look: 'Look',
    themes: { light: { label: 'Light', detail: 'White screens' }, dark: { label: 'Dark', detail: 'Easy on the eyes' } },
    lookHint: 'The sky behind your dragon follows the time of day.',
    rows: {
      apps: { title: 'Apps to block', body: 'What stays shut while you focus.' },
      setup: { title: 'Setup', body: 'The permissions Clutch needs.' },
      backup: { title: 'Backup and restore', body: 'Keep your dragons safe in a file.' },
      sessions: { title: 'Share session list', body: 'Every session as text.' },
      /** Developer builds only. */
      dev: { title: 'Test panel', body: 'Speed, XP, stages, eggs and sample data. Only in development builds.' },
    },
  },

  backup: {
    title: 'Backup',
    intro:
      'Your dragons live only on this phone. Save a backup file and keep it somewhere safe, so a new or wiped phone can get them back.',
    last: (when: string) => `Last backup: ${when}.`,
    never: 'No backup yet.',
    save: 'Save a backup',
    saveBody: 'Choose where to keep the file: your files, a drive or an email to yourself.',
    saved: 'Backup ready. Keep the file somewhere safe.',
    shareUnavailable: "This phone can't share files.",
    restore: 'Restore from a file',
    restoreBody: 'Adds the dragons and sessions this phone doesn\'t have. Nothing here is deleted or lowered.',
    iosApps: 'Apps to block are not in the file on iPhone. Pick them again in Setup.',
    confirmTitle: 'Restore this backup?',
    confirmBody: (dragons: number, sessions: number, when: string) =>
      `It has ${dragons} ${dragons === 1 ? 'dragon' : 'dragons'} and ${sessions} ${
        sessions === 1 ? 'session' : 'sessions'
      }, saved ${when}. Restoring twice is safe.`,
    confirm: 'Restore',
    otherPhone: 'Apps to block come from another kind of phone, so pick them again in Setup.',
    done: (s: { newDragons: number; mergedDragons: number; newSessions: number; xpAdded: number }) =>
      s.newSessions === 0 && s.newDragons === 0
        ? 'Nothing new. This phone already has everything in that file.'
        : `Restored ${s.newDragons + s.mergedDragons} ${s.newDragons + s.mergedDragons === 1 ? 'dragon' : 'dragons'} and ${
            s.newSessions
          } ${s.newSessions === 1 ? 'session' : 'sessions'} (+${fmtXp(s.xpAdded)} XP).`,
    errors: {
      'not-json': "That file isn't a Clutch backup.",
      'not-clutch': "That file isn't a Clutch backup.",
      'newer-format': 'That backup is from a newer Clutch. Update the app first.',
      invalid: 'That backup is damaged. Nothing was changed.',
      'unknown-kind': 'That backup has a dragon kind this version doesn\'t know. Update the app first.',
      read: "Couldn't read that file. Nothing was changed.",
      write: "Couldn't save the backup. Try again.",
    },
  },

  custom: {
    /** `name` is null for an egg. */
    trainsFor: (name: string | null) => (name ? `What is ${name} training for?` : 'What keeps the egg warm?'),
    types: { anything: 'Anything', work: 'Work', study: 'Study', reading: 'Reading', chores: 'Chores' },
    addType: '+ Your own',
    addTypeLabel: 'Add your own type of focus',
    typePlaceholder: 'Guitar, say',
    add: 'Add',
    removeType: (type: string) => `Remove \u201c${type}\u201d`,
    removeTypeTitle: (type: string) => `Remove \u201c${type}\u201d?`,
    removeTypeBody: (others: string) => `${others} will train for anything instead. No XP is lost.`,
    remove: 'Remove',
    focusTime: (name: string | null) => (name ? `${name}\u2019s focus time` : 'Focus time for the egg'),
    name: 'Name',
    nameHint: (fallback: string) => `Leave it empty for the default name, ${fallback}.`,
    blockList: 'Block list',
    sameAsDefault: 'Same as default',
    ownList: (count: number) => `Own list, ${count} ${plural(count, 'app', 'apps')}`,
    useOwnList: 'Use its own block list',
    editList: 'Edit',
    summary: (name: string, minutes: number) => `Tap the egg and ${name} starts ${minutes} minutes.`,
    shortcutTitle: 'Tap-and-go with Shortcuts',
    shortcutBody:
      'iPhone can open Clutch when the egg touches it. In Shortcuts, add a Personal Automation \u201cNFC\u201d, scan this egg, then add \u201cOpen URLs\u201d with the link below and turn off \u201cAsk Before Running\u201d.',
    copyLink: 'Copy link',
    copied: 'Copied',
    showInNest: 'Show in the nest',
  },

  blockList: {
    title: 'Block list',
    search: 'Search apps',
    never: 'Calls, messages, settings and the home screen are never blocked.',
    iosPick: 'Choose apps',
    iosBody: 'Pick the apps and categories to block during a session. iPhone keeps the list private, even from Clutch.',
    iosCount: (n: number) => (n ? `${n} picked` : 'Nothing picked yet'),
    defaultName: 'Default',
  },

  setup: {
    title: 'Setup',
    intro: ios
      ? 'Clutch needs a few things once. Each one is a switch you can turn off later.'
      : 'Clutch needs a few switches once. Each one is in Android settings, and you can turn it off later.',
    steps: {
      nfc: { title: 'NFC on', body: 'So the phone can hear the egg.' },
      tagLaunch: { title: 'Let eggs open Clutch', body: 'Android lets you stop apps from opening by tags. Allow it for Clutch.' },
      notifications: { title: 'Notifications', body: 'Shows the running session and tells you when it\u2019s done.' },
      usageAccess: { title: 'Usage access', body: 'Lets Clutch see which app is in front, so it can cover blocked ones.' },
      overlay: { title: 'Display over other apps', body: 'Lets Clutch show its screen over a blocked app.' },
      screenTime: { title: 'Screen Time', body: 'Lets Clutch block the apps you pick. Nothing leaves your phone.' },
      apps: { title: 'Apps to block', body: 'Pick what stays shut while you focus.' },
    },
    allow: 'Allow',
    awake: ios
      ? 'Eggs are read when you press Scan the egg.'
      : 'Taps work when the phone is awake and unlocked. The first time, open Clutch by hand.',
    finish: 'All set',
    later: 'Skip for now',
  },

  /** The iPhone test build for a free Apple account. It can't read NFC or block apps. */
  freeBuild: {
    noDragons: 'This is the test build. It needs no sticker: add a dragon in the test panel.',
    openPanel: 'Add a dragon',
    tap: 'Tap the egg (test)',
    firstTapNote: 'This test build needs no sticker. The button acts as a tap on the egg.',
    setup: 'This test build can\u2019t read eggs or block apps. A button acts as the tap instead.',
    noBlocking: 'This test build can\u2019t block apps. That needs the paid Apple developer account.',
    nothing: 'Nothing, test build',
    focus: 'Test build: no apps are blocked.',
  },

  /** Test panel, developer builds only. */
  dev: {
    title: 'Test panel',
    add: 'Add a dragon',
    addHint: (perMinuteXp: number, hatchXp: number) =>
      `An egg hatches at ${fmtXp(hatchXp)} XP, which is ${hatchXp / perMinuteXp} minutes of focus. At 60\u00d7, a 25-minute session takes 25 seconds.`,
    addStart: (speed: number) => `Add and start hatching at ${speed}\u00d7`,
    addHatch: 'Add and hatch it now',
    addEgg: 'Only add the egg',
    added: (kind: string) => `${kind} egg added. It is in the nest.`,
    session: 'Session',
    notRunning: 'No session is running. The speed also counts for the next one.',
    running: (name: string, m: number, s: number) => `${name}: ${m} min ${s} s left`,
    paused: (s: number) => `Paused. Continues by itself in ${Math.floor(s / 60)} min ${s % 60} s, which is part of the time above.`,
    tapEgg: 'Act as if I tapped the egg',
    speed: 'Speed while Clutch is open',
    skip: 'Skip ahead',
    minutes: (n: number) => `${n} min`,
    leaveSeconds: (n: number) => `Leave only ${n} seconds`,
    leaveSecondsHint: 'Then lock the phone, to check the notification and that the apps open again.',
    endAs: 'End now as',
    outcomes: { completed: 'Completed', ended_early: 'Ended early', interrupted: 'Stopped by a restart' },
    start: (name: string) => `Start a session: ${name}`,
    dragon: 'Dragon',
    noDragon: 'No dragon yet. Add one above.',
    dragonNow: (stage: string, level: number, xp: number) => `${stage}, level ${level}, ${fmtXp(xp)} XP`,
    afterSession: 'End the session first to change XP.',
    jump: 'Jump to a stage and see it happen',
    backToEgg: 'Back to a fresh egg',
    boost: 'Add XP',
    forceSex: 'Next hatch',
    sex: { m: 'Boy', f: 'Girl', random: 'Random' },
    eggs: 'Eggs',
    write: (kind: string) => `Write a sticker: ${kind}`,
    writePrompt: 'Hold a sticker to the phone, still, until this closes.',
    written: (payload: string, bytes: number) => `Written and checked: ${payload} (${bytes} bytes)`,
    writeFailed: 'This sticker was not confirmed. Don\u2019t use it. Write it again until it says \u201cWritten and checked\u201d.',
    tooBig: (bytes: number) => `Too big for an NTAG213: ${bytes} bytes`,
    fakeTap: (name: string) => `Fake tap: ${name}`,
    fakeNewEgg: (kind: string) => `Fake a new egg: ${kind}`,
    daytime: 'Sky in the nest',
    daytimes: { morning: 'Morning', day: 'Day', evening: 'Evening', night: 'Night' },
    byClock: "By the phone's clock",
    data: 'App',
    perms: (nfc: boolean, blocking: boolean, notifications: boolean) =>
      `NFC ${onOff(nfc)}, blocking ${onOff(blocking)}, notifications ${onOff(notifications)}`,
    openSetup: 'Open Setup',
    samples: 'Add a sample dragon of each stage',
    history: 'Add 4 weeks of sample sessions',
    historyHint: 'Fills the statistics. The sessions are shared out over your dragons and give them XP.',
    account: (dragons: number, sessions: number) =>
      `Account: this phone only. Marked for a later sync: ${dragons} ${plural(dragons, 'dragon', 'dragons')}, ${sessions} ${plural(sessions, 'session', 'sessions')}. Nothing is sent.`,
    reset: 'Delete all data',
    resetTitle: 'Delete all data?',
    resetBody: 'Every dragon, session and setting on this phone goes. There is no undo.',
    resetDone: 'All data deleted.',
  },
} as const;
