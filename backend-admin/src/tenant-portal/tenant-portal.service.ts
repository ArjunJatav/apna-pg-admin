import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TenantStatus } from '@prisma/client';
import { BillingService } from '../billing/billing.service';
import { ComplaintsService } from '../complaints/complaints.service';
import { CreateComplaintDto } from '../complaints/complaints.dto';
import { CURRENT_STAY } from '../inventory/inventory.presenter';
import { MessService } from '../mess/mess.service';
import { NoticesService } from '../notices/notices.service';
import { PrismaService } from '../prisma/prisma.service';
import { presentTenant, TENANT_INCLUDE } from '../tenants/tenants.presenter';

const STAY_INCLUDE = {
  ...TENANT_INCLUDE,
  property: {
    select: {
      id: true,
      name: true,
      address: true,
      city: true,
      upiId: true,
      owner: { select: { upiId: true, phone: true } },
    },
  },
} satisfies Prisma.TenantInclude;

/** Everything a tenant sees. Each call starts from their own stay. */
@Injectable()
export class TenantPortalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly billing: BillingService,
    private readonly complaints: ComplaintsService,
    private readonly mess: MessService,
    private readonly notices: NoticesService,
  ) {}

  /** Null until an owner adds this phone number to a room. */
  async profile(userId: string) {
    const stay = await this.findStay(userId);
    if (!stay) return { tenant: null };
    const { property, ...tenant } = stay;
    const { owner, ...place } = property;
    return {
      tenant: {
        ...presentTenant(tenant),
        property: { ...place, upiId: place.upiId ?? owner.upiId, ownerPhone: owner.phone },
      },
    };
  }

  async invoices(userId: string) {
    return this.billing.listForTenant((await this.requireStay(userId)).id);
  }

  async listComplaints(userId: string) {
    return this.complaints.listForTenant((await this.requireStay(userId)).id);
  }

  async createComplaint(userId: string, dto: CreateComplaintDto) {
    const { id, propertyId, fullName, bed } = await this.requireStay(userId);
    return this.complaints.create({ id, propertyId, fullName, roomId: bed?.room.id ?? null }, dto);
  }

  async listNotices(userId: string) {
    return this.notices.list((await this.requireStay(userId)).propertyId, true);
  }

  async messMenu(userId: string) {
    return this.mess.menu((await this.requireStay(userId)).propertyId);
  }

  private findStay(userId: string) {
    return this.prisma.tenant.findFirst({
      where: { userId, ...CURRENT_STAY },
      include: STAY_INCLUDE,
      // An active stay comes before one that has not started.
      orderBy: { status: 'desc' },
    });
  }

  private async requireStay(userId: string) {
    const stay =
      (await this.findStay(userId)) ??
      (await this.prisma.tenant.findFirst({
        where: { userId, status: TenantStatus.inactive },
        include: STAY_INCLUDE,
        orderBy: { moveOutDate: 'desc' },
      }));
    if (!stay) throw new NotFoundException('You are not added to a PG yet');
    return stay;
  }
}
