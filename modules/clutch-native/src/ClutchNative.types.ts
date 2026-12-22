/**
 * The contract between JavaScript and the native side. The native side owns
 * the running session (timing, blocking, the finish) and survives the app
 * being closed. JavaScript asks it what is happening, draws the screens and
 * saves results. Android: Kotlin. iOS: Swift. Same API.
 */

export type SessionPlan = {
  id: string;
  dragonId: string;
  plannedMinutes: number;
  /** Epoch ms, for display. Native timing uses a monotonic clock. */
  startedAt: number;
  endsAt: number;
};

/** The running session. `endsAt` includes the rest of a running pause. */
export type ActiveSession = SessionPlan & {
  /** When the running pause ends by itself, or null. */
  pausedUntil: number | null;
  /** Pause time this session has left. */
  pauseLeftMs: number;
};

export type Outcome = 'completed' | 'ended_early' | 'interrupted';

export type FinishedSession = SessionPlan & {
  endedAt: number;
  /** Focus time without pauses, from a monotonic clock. For `interrupted`, up to the last saved heartbeat. */
  elapsedMs: number;
  /** All pauses together. */
  pausedMs: number;
  outcome: Outcome;
};

export type NativePermissions = {
  platform: 'android' | 'ios';
  /** The phone has an NFC reader. */
  nfcAvailable: boolean;
  /** NFC is switched on (Android). Always equal to nfcAvailable on iOS. */
  nfcOn: boolean;
  /** Android 16+: the user lets this app be opened by tags. Always true elsewhere. */
  tagLaunch: boolean;
  /** Android: usage access, to see which app is in front. Always true on iOS. */
  usageAccess: boolean;
  /** Android: display over other apps, for the block screen. Always true on iOS. */
  overlay: boolean;
  /** iOS: Screen Time (Family Controls) approved. Always true on Android. */
  screenTime: boolean;
  notifications: boolean;
};

export type PermissionKey =
  | 'nfc'
  | 'tagLaunch'
  | 'usageAccess'
  | 'overlay'
  | 'notifications'
  | 'screenTime'
  | 'app';

/** `icon` is a small PNG as a data URI (Android). */
export type LaunchableApp = { packageName: string; label: string; icon?: string | null };

/** Texts and art for the native block screen (Android) or shield (iOS). `{minutes}` is filled in natively. */
export type BlockScreen = {
  title: string;
  body: string;
  button: string;
  /** Local file:// URI of a PNG, or null. */
  spriteUri: string | null;
};

export type FinishNotice = { title: string; body: string };

export type StartRequest = {
  session: SessionPlan;
  /** Block list the iOS picker selection is stored under. */
  blockListId: string;
  /** Android package names. iOS uses the selection stored for blockListId. */
  blockedPackages: string[];
  blockScreen: BlockScreen;
  runningNotice: FinishNotice;
  finishNotice: FinishNotice;
  /** Android: the running notification during a pause. */
  pausedNotice: FinishNotice;
  /** Shown when a pause ran out and the session went on by itself. */
  resumeNotice: FinishNotice;
  /** All pauses of the session together. */
  pauseLimitMs: number;
};

export type ClutchNativeEvents = {
  /** A tag was read while the app was alive. Call takePendingEgg() to get it. */
  onEggTapped: (e: { at: number }) => void;
  /** A session ended. Call takeFinishedSessions() to get it. */
  onSessionFinished: (e: { id: string }) => void;
};
