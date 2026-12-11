import { canSavePreferences, canSaveProfileEdit } from './profile-edit';

describe('canSaveProfileEdit', () => {
  it('allows saving once the profile and its details have loaded', () => {
    expect(canSaveProfileEdit({ profileLoading: false, profileFound: true, details: 'ready' })).toBe(true);
  });

  it('blocks saving while the profile is loading (the form still holds the demo name)', () => {
    expect(canSaveProfileEdit({ profileLoading: true, profileFound: false, details: 'ready' })).toBe(false);
  });

  it('blocks saving when no profile row came back (demo profile shown)', () => {
    expect(canSaveProfileEdit({ profileLoading: false, profileFound: false, details: 'ready' })).toBe(false);
  });

  it('blocks saving while details are loading or failed to load (fields would be written empty)', () => {
    expect(canSaveProfileEdit({ profileLoading: false, profileFound: true, details: 'loading' })).toBe(false);
    expect(canSaveProfileEdit({ profileLoading: false, profileFound: true, details: 'error' })).toBe(false);
  });
});

describe('canSavePreferences', () => {
  it('allows saving once the stored preferences have loaded', () => {
    expect(canSavePreferences({ configured: true, load: 'ready' })).toBe(true);
  });

  it('blocks saving while loading or after a failed load (skills / target role would be wiped)', () => {
    expect(canSavePreferences({ configured: true, load: 'loading' })).toBe(false);
    expect(canSavePreferences({ configured: true, load: 'error' })).toBe(false);
  });

  it('does not gate demo mode, which has nothing to load', () => {
    expect(canSavePreferences({ configured: false, load: 'loading' })).toBe(true);
  });
});
