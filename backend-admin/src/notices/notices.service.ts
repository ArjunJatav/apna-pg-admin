import { Injectable, NotFoundException } from '@nestjs/common';
import { Notice, NotificationKind, TenantStatus } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateNoticeDto, UpdateNoticeDto } from './notices.dto';

@Injectable()
export class NoticesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  list(propertyId: string, onlyPublished = false): Promise<Notice[]> {
    return this.prisma.notice.findMany({
      where: { propertyId, ...(onlyPublished ? { isPublished: true } : {}) },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(propertyId: string, dto: CreateNoticeDto): Promise<Notice> {
    const notice = await this.prisma.notice.create({ data: { ...dto, propertyId } });
    if (notice.isPublished) await this.tellTenants(notice);
    return notice;
  }

  async update(propertyId: string, id: string, dto: UpdateNoticeDto): Promise<Notice> {
    const before = await this.prisma.notice.findFirst({ where: { id, propertyId } });
    if (!before) throw new NotFoundException('Notice not found');
    const notice = await this.prisma.notice.update({ where: { id }, data: dto });
    if (notice.isPublished && !before.isPublished) await this.tellTenants(notice);
    return notice;
  }

  async delete(propertyId: string, id: string): Promise<void> {
    const { count } = await this.prisma.notice.deleteMany({ where: { id, propertyId } });
    if (count === 0) throw new NotFoundException('Notice not found');
  }

  private async tellTenants(notice: Notice): Promise<void> {
    const tenants = await this.prisma.tenant.findMany({
      where: { propertyId: notice.propertyId, status: TenantStatus.active },
      select: { userId: true },
    });
    await this.notifications.notify(
      tenants.map((t) => t.userId),
      { kind: NotificationKind.notice, title: notice.title, body: notice.body },
    );
  }
}
