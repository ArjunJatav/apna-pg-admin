import { Injectable } from '@nestjs/common';
import { Prisma, TenantStatus } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { BillingService } from '../billing/billing.service';
import { splitEqually } from '../billing/invoice.rules';
import { invalidFields } from '../common/utils/errors.util';
import { PrismaService } from '../prisma/prisma.service';
import { PostBillDto, PreviewSplitDto } from './electricity.dto';

const BILL_INCLUDE = {
  shares: { include: { tenant: { select: { fullName: true, roomName: true } } } },
} satisfies Prisma.ElectricityBillInclude;

type BillWithShares = Prisma.ElectricityBillGetPayload<{ include: typeof BILL_INCLUDE }>;

function presentBill({ shares, ...bill }: BillWithShares) {
  return {
    ...bill,
    shares: shares.map(({ tenantId, amount, tenant }) => ({
      tenantId,
      tenantName: tenant.fullName,
      roomName: tenant.roomName,
      shareAmount: amount,
    })),
  };
}

@Injectable()
export class ElectricityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly billing: BillingService,
    private readonly audit: AuditService,
  ) {}

  async list(propertyId: string) {
    const bills = await this.prisma.electricityBill.findMany({
      where: { propertyId },
      include: BILL_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    return bills.map(presentBill);
  }

  /** An equal split between everyone staying now; nothing is saved. */
  async preview(propertyId: string, dto: PreviewSplitDto) {
    const tenants = await this.prisma.tenant.findMany({
      where: { propertyId, status: TenantStatus.active },
      orderBy: [{ roomName: 'asc' }, { bedNumber: 'asc' }],
      select: { id: true, fullName: true, roomName: true },
    });
    const amounts = splitEqually(dto.totalAmount, tenants.length);
    return tenants.map((tenant, index) => ({
      tenantId: tenant.id,
      tenantName: tenant.fullName,
      roomName: tenant.roomName,
      shareAmount: amounts[index],
    }));
  }

  /** Saves the bill and adds each share to that tenant's rent bill. */
  async post(userId: string, propertyId: string, { shares, ...bill }: PostBillDto) {
    if (shares.reduce((sum, s) => sum + s.shareAmount, 0) !== bill.totalAmount) {
      throw invalidFields({ shares: 'The shares must add up to the bill amount' });
    }
    const tenants = await this.prisma.tenant.findMany({
      where: { propertyId, id: { in: shares.map((s) => s.tenantId) } },
    });
    if (tenants.length !== shares.length) {
      throw invalidFields({ shares: 'Some tenants are not in this property' });
    }
    const amountOf = new Map(shares.map((s) => [s.tenantId, s.shareAmount]));

    const created = await this.prisma.$transaction(
      async (tx) => {
        const saved = await tx.electricityBill.create({
          data: {
            ...bill,
            propertyId,
            shares: {
              create: shares.map((s) => ({ tenantId: s.tenantId, amount: s.shareAmount })),
            },
          },
          include: BILL_INCLUDE,
        });
        for (const tenant of tenants) {
          await this.billing.addCharge(tx, {
            field: 'electricityAmount',
            how: 'increment',
            tenant,
            month: bill.billingMonth,
            amount: amountOf.get(tenant.id) ?? 0,
          });
        }
        await this.audit.log(
          {
            actorUserId: userId,
            propertyId,
            action: 'electricity.post',
            entity: 'electricity_bill',
            entityId: saved.id,
            summary: `Split a ₹${bill.totalAmount.toLocaleString('en-IN')} electricity bill between ${shares.length} tenants`,
          },
          tx,
        );
        return saved;
      },
      { timeout: 30_000 },
    );
    return presentBill(created);
  }
}
