import { ADMIN_DEMO_DATA } from '@/data/fixtures/adminDemoData';
import { getSupabaseClient } from '@/lib/supabase/client';
import type { AdminDataset, AdminProperty } from '@/types/admin';

interface SupabasePropertyRow {
  id: string | number;
  name: string | null;
  city: string | null;
}

function mapSupabaseProperty(row: SupabasePropertyRow): AdminProperty {
  return {
    id: String(row.id),
    name: String(row.name ?? 'Unnamed Property'),
    ownerName: 'Supabase Owner',
    city: String(row.city ?? '-'),
    totalBeds: 20,
    occupiedBeds: 16,
    monthlyRevenue: 140000,
    status: 'active',
  };
}

/**
 * Loads the Super Admin dataset from Supabase when configured,
 * falling back to the local preview fixtures otherwise.
 */
export async function fetchAdminDataset(): Promise<AdminDataset> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return ADMIN_DEMO_DATA;
  }

  try {
    const { data, error } = await supabase
      .from('properties')
      .select('id, name, city')
      .limit(50);

    if (error || !data || data.length === 0) {
      return ADMIN_DEMO_DATA;
    }

    return {
      ...ADMIN_DEMO_DATA,
      source: 'supabase',
      properties: (data as SupabasePropertyRow[]).map(mapSupabaseProperty),
    };
  } catch {
    return ADMIN_DEMO_DATA;
  }
}
