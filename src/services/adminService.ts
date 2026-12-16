import { ADMIN_DEMO_DATA } from '@/data/fixtures/adminDemoData';
import { getSupabaseClient } from '@/lib/supabase/client';
import type { AdminDataset, AdminProperty } from '@/types/admin';
import type { AdminUser } from '@/types/auth';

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

function withNewOwnerStarterProperty(dataset: AdminDataset, user?: AdminUser | null): AdminDataset {
  if (!user || user.role !== 'pg_owner') {
    return dataset;
  }

  const normalizedName = user.fullName.trim().toLowerCase();
  const hasExistingProperties = dataset.properties.some(
    p => p.ownerName.trim().toLowerCase() === normalizedName,
  );

  if (hasExistingProperties) {
    return dataset;
  }

  return {
    ...dataset,
    properties: [
      ...dataset.properties,
      {
        id: `prop-owner-${user.id}`,
        name: user.organization || `${user.fullName} PG`,
        ownerName: user.fullName,
        city: 'Bengaluru',
        totalBeds: 20,
        occupiedBeds: 0,
        monthlyRevenue: 0,
        status: 'active',
      },
    ],
  };
}

/**
 * Loads the admin dataset from Supabase when configured,
 * falling back to the local preview fixtures otherwise.
 */
export async function fetchAdminDataset(user?: AdminUser | null): Promise<AdminDataset> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return withNewOwnerStarterProperty(ADMIN_DEMO_DATA, user);
  }

  try {
    const { data, error } = await supabase
      .from('properties')
      .select('id, name, city')
      .limit(50);

    if (error || !data || data.length === 0) {
      return withNewOwnerStarterProperty(ADMIN_DEMO_DATA, user);
    }

    return withNewOwnerStarterProperty(
      {
        ...ADMIN_DEMO_DATA,
        source: 'supabase',
        properties: (data as SupabasePropertyRow[]).map(mapSupabaseProperty),
      },
      user,
    );
  } catch {
    return withNewOwnerStarterProperty(ADMIN_DEMO_DATA, user);
  }
}
