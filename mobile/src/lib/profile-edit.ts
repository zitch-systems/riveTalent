/**
 * Edit-profile save gate.
 *
 * The edit screen writes the whole form back: the name, then bio / links /
 * experience through PATCH /api/profile. Two things made that destructive:
 *
 *   - useProfile() starts with the demo profile ("Ada Obi"), and the screen
 *     seeded its name field from it once. Saving before the real profile
 *     arrived — or with no profile row at all — renamed the user.
 *   - fetchDetails() turns a failed read into empty values, so saving after a
 *     slow or failed load wrote bio:'', links:{}, experience:[] over real data.
 *
 * Save is allowed only once both reads have come back from the server.
 */
export type DetailsLoad = 'loading' | 'ready' | 'error';

export function canSaveProfileEdit(state: {
  profileLoading: boolean;
  profileFound: boolean;
  details: DetailsLoad;
}): boolean {
  return !state.profileLoading && state.profileFound && state.details === 'ready';
}
