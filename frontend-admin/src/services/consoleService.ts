import { publicRequest, request } from '@/lib/api/client';
import type { UserRole } from '@/types/auth';
import type { Dataset } from '@/types/console';

/** Everything the signed-in person may see, in one read. */
export function fetchDataset(role: UserRole): Promise<Dataset> {
  return request(role === 'super_admin' ? '/admin/console' : '/console');
}

export function fetchAppConfig(): Promise<{ maintenanceBanner: string | null }> {
  return publicRequest('/app-config');
}
