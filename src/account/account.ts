/**
 * Whose data this is. For now always this phone: no sign-in and no network.
 * Signing in with Apple or Google goes here later, and stays optional.
 */
export type Account = { kind: 'phone' } | { kind: 'signed-in'; userId: string };

export const currentAccount = (): Account => ({ kind: 'phone' });
