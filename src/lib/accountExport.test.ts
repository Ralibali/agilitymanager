import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fixtures = vi.hoisted(() => ({
  user: { id: 'fixture-user', email: 'person@example.test', created_at: '2026-12-14', user_metadata: {} },
  auth: vi.fn(), exportOwn: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: { getUser: fixtures.auth },
  from: () => {
    const query = {
      select: () => query, eq: () => query, order: () => query,
      range: async () => ({ data: [], error: null }),
    };
    return query;
  },
} }));
vi.mock('@/features/club-planning/api', () => ({ planningApi: { exportOwn: fixtures.exportOwn } }));
import { downloadAccountData } from './accountExport';

describe('account export after closing club planning', () => {
  let exported: Blob | undefined;
  beforeEach(() => {
    vi.stubEnv('VITE_CLUB_PLANNING_ENABLED', 'false');
    fixtures.auth.mockResolvedValue({ data: { user: fixtures.user }, error: null });
    fixtures.exportOwn.mockResolvedValue([{ id: 'own-session' }]);
    vi.stubGlobal('document', { createElement: () => ({ click: vi.fn(), href: '', download: '' }) });
    vi.stubGlobal('window', { setTimeout: vi.fn() });
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      if (!(blob instanceof Blob)) throw new Error('Expected an account export Blob');
      exported = blob;
      return 'blob:fixture';
    });
  });
  afterEach(() => { exported = undefined; vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

  it('still includes existing own sessions when the planning UI is off', async () => {
    await downloadAccountData();
    expect(fixtures.exportOwn).toHaveBeenCalledOnce();
    const data = JSON.parse(await exported!.text());
    expect(data.sections.club_planning_sessions).toEqual([{ id: 'own-session' }]);
    expect(data.unavailable).toEqual([]);
  });

  it('reports an unavailable planning backend while keeping the rest of the export', async () => {
    fixtures.exportOwn.mockRejectedValue(new Error('RPC unavailable'));
    expect(await downloadAccountData()).toEqual({ unavailable: ['club_planning_sessions'] });
    const data = JSON.parse(await exported!.text());
    expect(data.sections).toHaveProperty('profiles');
    expect(data.sections).not.toHaveProperty('club_planning_sessions');
    expect(data.unavailable).toContain('club_planning_sessions');
  });

  it('does not request planning data without a verified signed-in user', async () => {
    fixtures.auth.mockResolvedValue({ data: { user: null }, error: null });
    await expect(downloadAccountData()).rejects.toThrow('Logga in');
    expect(fixtures.exportOwn).not.toHaveBeenCalled();
    expect(exported).toBeUndefined();
  });
});
