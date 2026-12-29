import { Injectable, NotFoundException } from '@nestjs/common';
import { NotificationKind, Prisma, UserPreference } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpdatePreferencesDto } from './notifications.dto';

const LIST_SIZE = 100;

type Preferences = Pick<UserPreference, 'rentReminders' | 'complaintAlerts' | 'inviteAlerts'>;

/** The setting that switches a kind off. Notices and system messages always arrive. */
const SETTING_FOR_KIND: Partial<Record<NotificationKind, keyof Preferences>> = {
  payment: 'rentReminders',
  complaint: 'complaintAlerts',
  invite: 'inviteAlerts',
};

const PREFERENCE_FIELDS = {
  rentReminders: true,
  complaintAlerts: true,
  inviteAlerts: true,
} satisfies Prisma.UserPreferenceSelect;

export interface NewNotification {
  kind: NotificationKind;
  title: string;
  body: string;
}

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Notifies each person once, skipping those who switched this kind off. */
  async notify(userIds: (string | null)[], notification: NewNotification): Promise<number> {
    const setting = SETTING_FOR_KIND[notification.kind];
    const recipients = await this.prisma.user.findMany({
      where: {
        id: { in: userIds.filter((id): id is string => id !== null) },
        deletedAt: null,
        ...(setting ? { NOT: { preferences: { [setting]: false } } } : {}),
      },
      select: { id: true },
    });
    const { count } = await this.prisma.notification.createMany({
      data: recipients.map(({ id }) => ({ userId: id, ...notification })),
    });
    return count;
  }

  async list(userId: string) {
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: LIST_SIZE,
        select: { id: true, kind: true, title: true, body: true, readAt: true, createdAt: true },
      }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);
    return { items, unreadCount };
  }

  async markRead(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.notification.updateMany({
      where: { id, userId },
      data: { readAt: new Date() },
    });
    if (count === 0) throw new NotFoundException('Notification not found');
  }

  async markAllRead(userId: string): Promise<void> {
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
  }

  async getPreferences(userId: string): Promise<Preferences> {
    const saved = await this.prisma.userPreference.findUnique({
      where: { userId },
      select: PREFERENCE_FIELDS,
    });
    return saved ?? { rentReminders: true, complaintAlerts: true, inviteAlerts: true };
  }

  updatePreferences(userId: string, dto: UpdatePreferencesDto): Promise<Preferences> {
    return this.prisma.userPreference.upsert({
      where: { userId },
      update: dto,
      create: { userId, ...dto },
      select: PREFERENCE_FIELDS,
    });
  }
}
