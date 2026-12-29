import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const SETTINGS_KEY = 'platform_settings';

export interface PlatformSettings {
  /** Shown at the top of the web panel and the app; null hides it. */
  maintenanceBanner: string | null;
}

@Injectable()
export class AppConfigService {
  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<PlatformSettings> {
    const row = await this.prisma.appConfig.findUnique({ where: { key: SETTINGS_KEY } });
    const saved = row?.value as Partial<PlatformSettings> | undefined;
    return { maintenanceBanner: saved?.maintenanceBanner ?? null };
  }

  async set({ maintenanceBanner }: PlatformSettings): Promise<PlatformSettings> {
    const value = { maintenanceBanner };
    await this.prisma.appConfig.upsert({
      where: { key: SETTINGS_KEY },
      update: { value },
      create: { key: SETTINGS_KEY, value },
    });
    return value;
  }
}
