/** Database shortcuts for the test panel. Developer builds only. */
import type { Sex } from '@/domain/rules';
import { getDb } from './client';

/** Back to 0 XP. Its sessions go too, so XP and sessions still add up in a backup. */
export async function resetDragon(id: string, keep: { sex: Sex | null; name: string | null }) {
  if (!__DEV__) return;
  const db = await getDb();
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync('DELETE FROM session WHERE dragon_id = ?', id);
    await txn.runAsync('UPDATE dragon SET xp = 0, hatched_at = NULL, sex = ?, name = ? WHERE id = ?', keep.sex, keep.name, id);
  });
}
