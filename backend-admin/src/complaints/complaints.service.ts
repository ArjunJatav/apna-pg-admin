import { Injectable, NotFoundException } from '@nestjs/common';
import { ComplaintStatus, NotificationKind, Prisma } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateComplaintDto, UpdateComplaintDto } from './complaints.dto';

const DETAILS = {
  room: { select: { id: true, name: true } },
  tenant: { select: { id: true, fullName: true, phone: true } },
} satisfies Prisma.ComplaintInclude;

const STATUS_LABEL: Record<ComplaintStatus, string> = {
  open: 'open again',
  in_progress: 'being worked on',
  resolved: 'resolved',
};

@Injectable()
export class ComplaintsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  list(propertyId: string) {
    return this.prisma.complaint.findMany({
      where: { propertyId },
      include: DETAILS,
      orderBy: { createdAt: 'desc' },
    });
  }

  async update(propertyId: string, id: string, dto: UpdateComplaintDto) {
    const existing = await this.prisma.complaint.findFirst({ where: { id, propertyId } });
    if (!existing) throw new NotFoundException('Complaint not found');
    const complaint = await this.prisma.complaint.update({
      where: { id },
      data: {
        ...dto,
        resolvedAt: dto.status === ComplaintStatus.resolved ? new Date() : null,
      },
      include: { ...DETAILS, tenant: true },
    });
    if (existing.status !== dto.status) {
      await this.notifications.notify([complaint.tenant.userId], {
        kind: NotificationKind.complaint,
        title: 'Complaint updated',
        body: `"${complaint.title}" is ${STATUS_LABEL[dto.status]}`,
      });
    }
    const { id: tenantId, fullName, phone } = complaint.tenant;
    return { ...complaint, tenant: { id: tenantId, fullName, phone } };
  }

  listForTenant(tenantId: string) {
    return this.prisma.complaint.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(
    tenant: { id: string; propertyId: string; fullName: string; roomId: string | null },
    dto: CreateComplaintDto,
  ) {
    const { property, ...complaint } = await this.prisma.complaint.create({
      data: {
        ...dto,
        tenantId: tenant.id,
        propertyId: tenant.propertyId,
        roomId: tenant.roomId,
      },
      include: { property: { select: { ownerId: true, name: true } } },
    });
    await this.notifications.notify([property.ownerId], {
      kind: NotificationKind.complaint,
      title: 'New complaint',
      body: `${tenant.fullName}: ${complaint.title} (${property.name})`,
    });
    return complaint;
  }
}
