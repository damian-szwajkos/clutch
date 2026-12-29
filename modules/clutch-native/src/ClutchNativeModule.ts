import { NativeModule, requireNativeModule } from 'expo';

import type {
  ActiveSession,
  ClutchNativeEvents,
  FinishedSession,
  LaunchableApp,
  NativePermissions,
  Outcome,
  PermissionKey,
  StartRequest,
} from './ClutchNative.types';

declare class ClutchNativeModule extends NativeModule<ClutchNativeEvents> {
  /** Smoke test for milestone 0. */
  hello(): string;
  /** iOS: the test build for a free Apple account, without NFC and blocking. Android: always false. */
  isFreeBuild(): boolean;

  getPermissions(): Promise<NativePermissions>;
  openPermissionSettings(which: PermissionKey): void;
  /** Runtime prompts: notifications (both), screenTime (iOS). Resolves to the new state. */
  requestPermission(which: 'notifications' | 'screenTime'): Promise<boolean>;

  /** Android: apps with a launcher icon, minus the ones Clutch never blocks. iOS: empty. */
  listLaunchableApps(): Promise<LaunchableApp[]>;
  /** iOS: opens the Screen Time app picker for this list. Resolves to the number of apps and categories picked. */
  pickApps(blockListId: string): Promise<number>;
  /** iOS: apps and categories stored for this list. Android: 0. */
  pickedCount(blockListId: string): number;

  /** Raw payload of the last egg read by the system, consumed once. Android only; iOS returns null. */
  takePendingEgg(): string | null;

  startSession(request: StartRequest): Promise<void>;
  endSessionEarly(): Promise<void>;
  /** Stop the clock and unblock the apps. False if nothing runs or the pause time is used up. */
  pauseSession(): Promise<boolean>;
  /** Go on and block the apps again. By itself this happens when the pause time is used up. */
  resumeSession(): Promise<boolean>;
  getActiveSession(): ActiveSession | null;
  /** Finished sessions not yet confirmed. Kept until confirmSaved. */
  takeFinishedSessions(): FinishedSession[];
  confirmSaved(sessionId: string): void;

  /** Developer builds only: end the running session now, with this outcome. */
  debugFinish(outcome: Outcome): void;
  /**
   * Developer builds only: let the running session skip ahead by `ms`, always
   * leaving a second so it ends the normal way. `reschedule` also moves the
   * iOS block's end to the new time; Android always follows.
   */
  debugSkip(ms: number, reschedule: boolean): void;
}

export default requireNativeModule<ClutchNativeModule>('ClutchNative');
