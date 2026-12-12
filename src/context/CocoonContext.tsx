import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { DEFAULT_COCOON_RECORDS, DEFAULT_TYPE_SETTINGS } from '../data/seedData';
import {
  COCOON_TYPES,
  type AdminProfile,
  type CocoonRecord,
  type CocoonRecordInput,
  type CocoonType,
  type CocoonTypeInput,
  type CocoonTypeSetting,
} from '../types/cocoon';

const DEMO_RECORDS_KEY = 'ptir_cocoon_demo_records_v1';
const DEMO_SETTINGS_KEY = 'ptir_cocoon_demo_settings_v1';

interface CocoonContextValue {
  records: CocoonRecord[];
  typeSettings: CocoonTypeSetting[];
  availableCocoonTypes: CocoonType[];
  loading: boolean;
  authLoading: boolean;
  error: string | null;
  connectionMode: 'supabase' | 'demo';
  realtimeConnected: boolean;
  user: User | null;
  adminProfile: AdminProfile | null;
  isAdmin: boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  refreshRecords: () => Promise<void>;
  addRecord: (input: CocoonRecordInput) => Promise<CocoonRecord>;
  updateRecord: (id: number, updates: Partial<CocoonRecordInput>) => Promise<CocoonRecord>;
  deleteRecord: (id: number) => Promise<void>;
  addCocoonType: (input: CocoonTypeInput) => Promise<CocoonTypeSetting>;
  updateCocoonType: (originalType: CocoonType, input: CocoonTypeInput) => Promise<CocoonTypeSetting>;
  deleteCocoonType: (cocoonType: CocoonType) => Promise<void>;
  updateTypeSetting: (
    cocoonType: CocoonType,
    updates: Pick<CocoonTypeSetting, 'optimal_threshold_kg' | 'target_shell_ratio'>
  ) => Promise<void>;
  resetDemoData: () => void;
  signIn: (identifier: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  verifyAdminCredentials: (input: {
    email: string;
    username: string;
    password: string;
  }) => Promise<void>;
  updateAdminCredentials: (input: {
    currentPassword: string;
    newEmail: string;
    newUsername: string;
    newPassword?: string;
  }) => Promise<void>;
  clearError: () => void;
}

const CocoonContext = createContext<CocoonContextValue | undefined>(undefined);

function normalizeRecord(row: Record<string, unknown>): CocoonRecord {
  return {
    id: Number(row.id),
    batch_no: String(row.batch_no ?? ''),
    farmer_name: String(row.farmer_name ?? ''),
    cocoon_type: (row.cocoon_type as CocoonType) ?? 'Mulberry',
    strain: String(row.strain ?? 'Bivoltine Hybrid'),
    grade: (row.grade as CocoonRecord['grade']) ?? 'Grade A',
    weight: Number(row.weight ?? 0),
    moisture: Number(row.moisture ?? 11.5),
    shell_ratio: Number(row.shell_ratio ?? 18.0),
    record_date: String(row.record_date ?? new Date().toISOString().split('T')[0]),
    notes: row.notes ? String(row.notes) : null,
    created_by: row.created_by ? String(row.created_by) : null,
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

function normalizeSetting(row: Record<string, unknown>): CocoonTypeSetting {
  return {
    cocoon_type: String(row.cocoon_type ?? ''),
    scientific_name: String(row.scientific_name ?? ''),
    description: row.description ? String(row.description) : null,
    dot_color: row.dot_color ? String(row.dot_color) : null,
    optimal_threshold_kg: Number(row.optimal_threshold_kg ?? 150),
    target_shell_ratio: Number(row.target_shell_ratio ?? 18),
    updated_at: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function loadDemoRecords(): CocoonRecord[] {
  try {
    const raw = localStorage.getItem(DEMO_RECORDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_COCOON_RECORDS;
}

function loadDemoSettings(): CocoonTypeSetting[] {
  try {
    const raw = localStorage.getItem(DEMO_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_TYPE_SETTINGS;
}

export const CocoonProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [records, setRecords] = useState<CocoonRecord[]>([]);
  const [typeSettings, setTypeSettings] = useState<CocoonTypeSetting[]>(DEFAULT_TYPE_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured && Boolean(supabase));
  const [error, setError] = useState<string | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const connectionMode: 'supabase' | 'demo' =
    isSupabaseConfigured && supabase ? 'supabase' : 'demo';

  const isAdmin =
    connectionMode === 'demo' ||
    Boolean(user && adminProfile?.role === 'admin' && adminProfile?.is_active);

  const loadAdminProfile = useCallback(async (userId: string): Promise<AdminProfile | null> => {
    if (!supabase || !isSupabaseConfigured) return null;
    const { data, error: profileErr } = await supabase
      .from('users')
      .select('id, email, full_name, username, role, is_active')
      .eq('id', userId)
      .maybeSingle();

    if (profileErr || !data) return null;
    return data as AdminProfile;
  }, []);

  const refreshRecords = useCallback(async () => {
    setLoading(true);
    setError(null);

    if (!supabase || !isSupabaseConfigured) {
      setRecords(loadDemoRecords());
      setTypeSettings(loadDemoSettings());
      setLoading(false);
      return;
    }

    try {
      const [recordsRes, settingsRes] = await Promise.all([
        supabase
          .from('cocoon_records')
          .select('*')
          .order('record_date', { ascending: false })
          .order('id', { ascending: false }),
        supabase.from('cocoon_type_settings').select('*'),
      ]);

      if (recordsRes.error) throw recordsRes.error;
      setRecords((recordsRes.data ?? []).map((r) => normalizeRecord(r)));

      if (!settingsRes.error && settingsRes.data) {
        setTypeSettings(settingsRes.data.map((s) => normalizeSetting(s)));
      } else {
        setTypeSettings(DEFAULT_TYPE_SETTINGS);
      }
    } catch (err) {
      let message = 'Failed to load cocoon records from Supabase.';
      if (err instanceof Error) {
        message = err.message;
      } else if (err && typeof err === 'object' && 'message' in err) {
        const sbErr = err as { message?: string; hint?: string };
        message = sbErr.hint ? `${sbErr.message} (${sbErr.hint})` : String(sbErr.message);
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshRecords();
  }, [refreshRecords]);

  useEffect(() => {
    const client = supabase;
    if (!client || !isSupabaseConfigured) {
      setAuthLoading(false);
      return;
    }

    let active = true;
    client.auth.getSession().then(async ({ data }) => {
      const currentUser = data.session?.user ?? null;
      if (!active) return;
      setUser(currentUser);
      if (currentUser) {
        const profile = await loadAdminProfile(currentUser.id);
        if (!active) return;
        setAdminProfile(profile);
      } else {
        setAdminProfile(null);
      }
      setAuthLoading(false);
    });

    const { data: authSub } = client.auth.onAuthStateChange(async (_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        const profile = await loadAdminProfile(nextUser.id);
        setAdminProfile(profile);
      } else {
        setAdminProfile(null);
      }
      setAuthLoading(false);
    });

    const channel = client
      .channel('cocoon_records_live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'cocoon_records' },
        () => {
          refreshRecords();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'cocoon_type_settings' },
        () => {
          refreshRecords();
        }
      )
      .subscribe((status) => {
        setRealtimeConnected(status === 'SUBSCRIBED');
      });

    return () => {
      active = false;
      authSub.subscription.unsubscribe();
      client.removeChannel(channel);
    };
  }, [refreshRecords, loadAdminProfile]);

  const persistDemoRecords = (next: CocoonRecord[]) => {
    setRecords(next);
    try {
      localStorage.setItem(DEMO_RECORDS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const addRecord = useCallback(
    async (input: CocoonRecordInput): Promise<CocoonRecord> => {
      setError(null);
      if (!supabase || !isSupabaseConfigured) {
        const duplicate = records.some(
          (r) => r.batch_no.toLowerCase() === input.batch_no.trim().toLowerCase()
        );
        if (duplicate) {
          throw new Error(`Batch ID "${input.batch_no}" already exists.`);
        }
        const nextId = records.reduce((max, r) => Math.max(max, r.id), 0) + 1;
        const created: CocoonRecord = {
          ...input,
          id: nextId,
          created_at: new Date().toISOString(),
        };
        persistDemoRecords([created, ...records]);
        return created;
      }

      const payload = {
        ...input,
        created_by: user?.id ?? null,
      };
      const { data, error: insertError } = await supabase
        .from('cocoon_records')
        .insert(payload)
        .select('*')
        .single();

      if (insertError) throw new Error(insertError.message);
      const created = normalizeRecord(data);
      setRecords((prev) => [created, ...prev.filter((r) => r.id !== created.id)]);
      return created;
    },
    [records, user]
  );

  const updateRecord = useCallback(
    async (id: number, updates: Partial<CocoonRecordInput>): Promise<CocoonRecord> => {
      setError(null);
      if (!supabase || !isSupabaseConfigured) {
        let updatedItem: CocoonRecord | null = null;
        const next = records.map((r) => {
          if (r.id === id) {
            updatedItem = { ...r, ...updates };
            return updatedItem;
          }
          return r;
        });
        if (!updatedItem) throw new Error('Record not found.');
        persistDemoRecords(next);
        return updatedItem;
      }

      const { data, error: updateError } = await supabase
        .from('cocoon_records')
        .update(updates)
        .eq('id', id)
        .select('*')
        .single();

      if (updateError) throw new Error(updateError.message);
      const updated = normalizeRecord(data);
      setRecords((prev) => prev.map((r) => (r.id === id ? updated : r)));
      return updated;
    },
    [records]
  );

  const deleteRecord = useCallback(
    async (id: number): Promise<void> => {
      setError(null);
      if (!supabase || !isSupabaseConfigured) {
        persistDemoRecords(records.filter((r) => r.id !== id));
        return;
      }

      const { error: deleteError } = await supabase
        .from('cocoon_records')
        .delete()
        .eq('id', id);

      if (deleteError) throw new Error(deleteError.message);
      setRecords((prev) => prev.filter((r) => r.id !== id));
    },
    [records]
  );

  const availableCocoonTypes = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const s of typeSettings) {
      if (s.cocoon_type && !seen.has(s.cocoon_type)) {
        seen.add(s.cocoon_type);
        list.push(s.cocoon_type);
      }
    }
    for (const r of records) {
      if (r.cocoon_type && !seen.has(r.cocoon_type)) {
        seen.add(r.cocoon_type);
        list.push(r.cocoon_type);
      }
    }
    if (list.length === 0) {
      return [...COCOON_TYPES];
    }
    return list;
  }, [typeSettings, records]);

  const addCocoonType = useCallback(
    async (input: CocoonTypeInput): Promise<CocoonTypeSetting> => {
      setError(null);
      const name = input.cocoon_type.trim();
      if (!name) throw new Error('Cocoon type name is required.');

      const exists = availableCocoonTypes.some(
        (t) => t.toLowerCase() === name.toLowerCase()
      );
      if (exists) {
        throw new Error(`Cocoon type "${name}" already exists.`);
      }

      const created: CocoonTypeSetting = {
        cocoon_type: name,
        scientific_name: input.scientific_name.trim() || name,
        description: input.description?.trim() || null,
        dot_color: input.dot_color || '#22c55e',
        optimal_threshold_kg: Number(input.optimal_threshold_kg) || 150,
        target_shell_ratio: Number(input.target_shell_ratio) || 18,
        updated_at: new Date().toISOString(),
      };

      if (!supabase || !isSupabaseConfigured) {
        const nextSettings = [...typeSettings, created];
        setTypeSettings(nextSettings);
        try {
          localStorage.setItem(DEMO_SETTINGS_KEY, JSON.stringify(nextSettings));
        } catch {
          // ignore
        }
        return created;
      }

      const { data, error: insertError } = await supabase
        .from('cocoon_type_settings')
        .insert({
          cocoon_type: created.cocoon_type,
          scientific_name: created.scientific_name,
          description: created.description,
          dot_color: created.dot_color,
          optimal_threshold_kg: created.optimal_threshold_kg,
          target_shell_ratio: created.target_shell_ratio,
          updated_at: created.updated_at,
        })
        .select('*')
        .single();

      if (insertError) throw new Error(insertError.message);
      const normalized = normalizeSetting(data);
      setTypeSettings((prev) => [...prev, normalized]);
      return normalized;
    },
    [availableCocoonTypes, typeSettings]
  );

  const updateCocoonType = useCallback(
    async (originalType: CocoonType, input: CocoonTypeInput): Promise<CocoonTypeSetting> => {
      setError(null);
      const newName = input.cocoon_type.trim();
      if (!newName) throw new Error('Cocoon type name is required.');

      const renamed = newName.toLowerCase() !== originalType.toLowerCase();
      if (renamed) {
        const conflict = availableCocoonTypes.some(
          (t) => t.toLowerCase() === newName.toLowerCase()
        );
        if (conflict) {
          throw new Error(`Cocoon type "${newName}" already exists.`);
        }
      }

      const updated: CocoonTypeSetting = {
        cocoon_type: newName,
        scientific_name: input.scientific_name.trim() || newName,
        description: input.description?.trim() || null,
        dot_color: input.dot_color || '#22c55e',
        optimal_threshold_kg: Number(input.optimal_threshold_kg) || 150,
        target_shell_ratio: Number(input.target_shell_ratio) || 18,
        updated_at: new Date().toISOString(),
      };

      if (!supabase || !isSupabaseConfigured) {
        const existsInSettings = typeSettings.some((s) => s.cocoon_type === originalType);
        const nextSettings = existsInSettings
          ? typeSettings.map((s) => (s.cocoon_type === originalType ? updated : s))
          : [...typeSettings, updated];
        setTypeSettings(nextSettings);
        try {
          localStorage.setItem(DEMO_SETTINGS_KEY, JSON.stringify(nextSettings));
        } catch {
          // ignore
        }
        if (newName !== originalType) {
          persistDemoRecords(
            records.map((r) =>
              r.cocoon_type === originalType ? { ...r, cocoon_type: newName } : r
            )
          );
        }
        return updated;
      }

      const existsInSettings = typeSettings.some((s) => s.cocoon_type === originalType);
      if (existsInSettings) {
        const { error: updateErr } = await supabase
          .from('cocoon_type_settings')
          .update({
            cocoon_type: updated.cocoon_type,
            scientific_name: updated.scientific_name,
            description: updated.description,
            dot_color: updated.dot_color,
            optimal_threshold_kg: updated.optimal_threshold_kg,
            target_shell_ratio: updated.target_shell_ratio,
            updated_at: updated.updated_at,
          })
          .eq('cocoon_type', originalType);

        if (updateErr) throw new Error(updateErr.message);
      } else {
        const { error: insertErr } = await supabase.from('cocoon_type_settings').insert({
          cocoon_type: updated.cocoon_type,
          scientific_name: updated.scientific_name,
          description: updated.description,
          dot_color: updated.dot_color,
          optimal_threshold_kg: updated.optimal_threshold_kg,
          target_shell_ratio: updated.target_shell_ratio,
          updated_at: updated.updated_at,
        });
        if (insertErr) throw new Error(insertErr.message);
      }

      if (newName !== originalType) {
        const { error: recErr } = await supabase
          .from('cocoon_records')
          .update({ cocoon_type: newName })
          .eq('cocoon_type', originalType);
        if (recErr) throw new Error(recErr.message);
        setRecords((prev) =>
          prev.map((r) => (r.cocoon_type === originalType ? { ...r, cocoon_type: newName } : r))
        );
      }

      setTypeSettings((prev) =>
        existsInSettings
          ? prev.map((s) => (s.cocoon_type === originalType ? updated : s))
          : [...prev, updated]
      );
      return updated;
    },
    [availableCocoonTypes, typeSettings, records]
  );

  const deleteCocoonType = useCallback(
    async (cocoonType: CocoonType): Promise<void> => {
      setError(null);
      const usedCount = records.filter((r) => r.cocoon_type === cocoonType).length;
      if (usedCount > 0) {
        const msg = `Cannot delete "${cocoonType}" because ${usedCount} batch(es) currently use it. Delete or reassign those batches in Batches/Lots first.`;
        setError(msg);
        throw new Error(msg);
      }

      if (!supabase || !isSupabaseConfigured) {
        const nextSettings = typeSettings.filter((s) => s.cocoon_type !== cocoonType);
        setTypeSettings(nextSettings);
        try {
          localStorage.setItem(DEMO_SETTINGS_KEY, JSON.stringify(nextSettings));
        } catch {
          // ignore
        }
        return;
      }

      const { error: deleteErr } = await supabase
        .from('cocoon_type_settings')
        .delete()
        .eq('cocoon_type', cocoonType);

      if (deleteErr) throw new Error(deleteErr.message);
      setTypeSettings((prev) => prev.filter((s) => s.cocoon_type !== cocoonType));
    },
    [records, typeSettings]
  );

  const updateTypeSetting = useCallback(
    async (
      cocoonType: CocoonType,
      updates: Pick<CocoonTypeSetting, 'optimal_threshold_kg' | 'target_shell_ratio'>
    ) => {
      setError(null);
      const nextSettings = typeSettings.map((s) =>
        s.cocoon_type === cocoonType
          ? { ...s, ...updates, updated_at: new Date().toISOString() }
          : s
      );

      if (!supabase || !isSupabaseConfigured) {
        setTypeSettings(nextSettings);
        try {
          localStorage.setItem(DEMO_SETTINGS_KEY, JSON.stringify(nextSettings));
        } catch {
          // ignore
        }
        return;
      }

      const existing = typeSettings.find((s) => s.cocoon_type === cocoonType);
      const { error: upsertError } = await supabase
        .from('cocoon_type_settings')
        .upsert({
          cocoon_type: cocoonType,
          scientific_name: existing?.scientific_name ?? cocoonType,
          ...updates,
          updated_at: new Date().toISOString(),
        });

      if (upsertError) throw new Error(upsertError.message);
      setTypeSettings(nextSettings);
    },
    [typeSettings]
  );

  const resetDemoData = useCallback(() => {
    persistDemoRecords(DEFAULT_COCOON_RECORDS);
    setTypeSettings(DEFAULT_TYPE_SETTINGS);
    try {
      localStorage.removeItem(DEMO_SETTINGS_KEY);
    } catch {
      // ignore
    }
  }, []);

  const signIn = useCallback(
    async (identifier: string, password: string) => {
      if (!supabase || !isSupabaseConfigured) {
        throw new Error('Configure Supabase .env keys to use Admin Login.');
      }

      const trimmed = identifier.trim();
      let emailToUse = trimmed;

      const { data: resolvedEmail, error: rpcError } = await supabase.rpc(
        'resolve_admin_login_email',
        { identifier: trimmed }
      );

      if (rpcError) {
        if (!trimmed.includes('@')) {
          throw new Error(
            'Username login requires supabase/create_admin.sql to be executed in Supabase SQL Editor.'
          );
        }
      } else {
        if (!resolvedEmail) {
          throw new Error('Invalid email/username or password.');
        }
        emailToUse = String(resolvedEmail);
      }

      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: emailToUse,
        password,
      });
      if (authError) throw new Error(authError.message);

      if (data.user) {
        const profile = await loadAdminProfile(data.user.id);
        if (!profile || profile.role !== 'admin' || !profile.is_active) {
          await supabase.auth.signOut();
          setUser(null);
          setAdminProfile(null);
          throw new Error(
            'Access denied: This account is not registered as an active Admin in public.users.'
          );
        }
        setAdminProfile(profile);
      }
    },
    [loadAdminProfile]
  );

  const signOut = useCallback(async () => {
    if (!supabase || !isSupabaseConfigured) return;
    await supabase.auth.signOut();
    setUser(null);
    setAdminProfile(null);
  }, []);

  const verifyAdminCredentials = useCallback(
    async ({
      email,
      username,
      password,
    }: {
      email: string;
      username: string;
      password: string;
    }) => {
      if (!supabase || !isSupabaseConfigured || !user || !adminProfile) {
        throw new Error('You must be signed in as Admin to verify credentials.');
      }

      const emailMatch =
        email.trim().toLowerCase() === adminProfile.email.trim().toLowerCase();
      const usernameMatch =
        username.trim().toLowerCase() === adminProfile.username.trim().toLowerCase();

      if (!emailMatch || !usernameMatch) {
        throw new Error('Original email, username, or password is incorrect.');
      }

      const { error: authError } = await supabase.auth.signInWithPassword({
        email: adminProfile.email,
        password,
      });

      if (authError) {
        throw new Error('Original email, username, or password is incorrect.');
      }
    },
    [user, adminProfile]
  );

  const updateAdminCredentials = useCallback(
    async ({
      currentPassword,
      newEmail,
      newUsername,
      newPassword,
    }: {
      currentPassword: string;
      newEmail: string;
      newUsername: string;
      newPassword?: string;
    }) => {
      if (!supabase || !isSupabaseConfigured || !user || !adminProfile) {
        throw new Error('You must be signed in as Admin to update credentials.');
      }

      const cleanEmail = newEmail.trim().toLowerCase();
      const cleanUsername = newUsername.trim();
      const cleanPassword = newPassword?.trim() || '';

      const { error: rpcErr } = await supabase.rpc('update_admin_credentials', {
        new_email: cleanEmail,
        new_username: cleanUsername,
        new_password: cleanPassword || null,
      });

      if (rpcErr) {
        throw new Error(rpcErr.message);
      }

      const { data: reauthData, error: reauthErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPassword || currentPassword,
      });

      if (!reauthErr && reauthData.user) {
        setUser(reauthData.user);
        const refreshed = await loadAdminProfile(reauthData.user.id);
        setAdminProfile(refreshed);
      } else {
        const refreshed = await loadAdminProfile(user.id);
        setAdminProfile(refreshed);
      }
    },
    [user, adminProfile, loadAdminProfile]
  );

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<CocoonContextValue>(
    () => ({
      records,
      typeSettings,
      availableCocoonTypes,
      loading,
      authLoading,
      error,
      connectionMode,
      realtimeConnected,
      user,
      adminProfile,
      isAdmin,
      searchQuery,
      setSearchQuery,
      refreshRecords,
      addRecord,
      updateRecord,
      deleteRecord,
      addCocoonType,
      updateCocoonType,
      deleteCocoonType,
      updateTypeSetting,
      resetDemoData,
      signIn,
      signOut,
      verifyAdminCredentials,
      updateAdminCredentials,
      clearError,
    }),
    [
      records,
      typeSettings,
      availableCocoonTypes,
      loading,
      authLoading,
      error,
      connectionMode,
      realtimeConnected,
      user,
      adminProfile,
      isAdmin,
      searchQuery,
      refreshRecords,
      addRecord,
      updateRecord,
      deleteRecord,
      addCocoonType,
      updateCocoonType,
      deleteCocoonType,
      updateTypeSetting,
      resetDemoData,
      signIn,
      signOut,
      verifyAdminCredentials,
      updateAdminCredentials,
      clearError,
    ]
  );

  return <CocoonContext.Provider value={value}>{children}</CocoonContext.Provider>;
};

export function useCocoon(): CocoonContextValue {
  const ctx = useContext(CocoonContext);
  if (!ctx) throw new Error('useCocoon must be used inside CocoonProvider');
  return ctx;
}
