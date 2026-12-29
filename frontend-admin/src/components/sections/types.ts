import type { Capabilities, Section } from '@/domain/permissions';
import type { ConsoleUser } from '@/types/auth';
import type { Dataset } from '@/types/console';

export interface SectionProps {
  user: ConsoleUser;
  can: Capabilities;
  /** The rows that match the search box. */
  data: Dataset;
  /** Everything, for menus and totals. */
  all: Dataset;
  search: string;
  /** Runs a change, then loads the latest data. Throws when the change fails. */
  save: (change: () => Promise<unknown>) => Promise<void>;
  onNavigate: (section: Section) => void;
}
