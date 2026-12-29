import { Injectable, NotFoundException } from '@nestjs/common';
import { DepositTransaction, DepositType } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { todayInIndia } from '../common/utils/date.util';
import { invalidFields } from '../common/utils/errors.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDepositDto } from './deposits.dto';

/** What can still be given back: money in, less refunds and deductions. */
export function refundableAmount(
  transactions: Pick<DepositTransaction, 'type' | 'amount'>[],
): number {
  return transactions.reduce(
    (sum, t) => (t.type === DepositType.deposit ? sum + t.amount : sum - t.amount),
    0,
  );
}

@Injectable()
export class DepositsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Every tenant with their deposit history. */
  async list(propertyId: string) {
    const tenants = await this.prisma.tenant.findMany({
      where: { propertyId },
      orderBy: [{ status: 'asc' }, { fullName: 'asc' }],
      select: {
        id: true,
        fullName: true,
        roomName: true,
        deposits: { orderBy: { createdAt: 'desc' } },
      },
    });
    return tenants.map((t) => ({
      tenantId: t.id,
      tenantName: t.fullName,
      roomName: t.roomName,
      transactions: t.deposits,
    }));
  }

  async create(userId: string, propertyId: string, dto: CreateDepositDto) {
    return this.prisma.$transaction(async (tx) => {
      // Holds the tenant so two refunds at once cannot exceed the deposit.
      const [tenant] = await tx.$queryRaw<{ full_name: string }[]>`
        SELECT full_name FROM tenants
        WHERE id = ${dto.tenantId}::uuid AND property_id = ${propertyId}::uuid FOR UPDATE`;
      if (!tenant) throw new NotFoundException('Tenant not found');

      if (dto.type !== DepositType.deposit) {
        const past = await tx.depositTransaction.findMany({ where: { tenantId: dto.tenantId } });
        const refundable = refundableAmount(past);
        if (dto.amount > refundable) {
          throw invalidFields({
            amount: `Only ₹${refundable.toLocaleString('en-IN')} of the deposit is left`,
          });
        }
      }
      const transaction = await tx.depositTransaction.create({
        data: { ...dto, propertyId, date: todayInIndia() },
      });
      await this.audit.log(
        {
          actorUserId: userId,
          propertyId,
          action: `deposit.${dto.type}`,
          entity: 'deposit',
          entityId: transaction.id,
          summary: `Deposit ${dto.type} of ₹${dto.amount.toLocaleString('en-IN')} for ${tenant.full_name}`,
        },
        tx,
      );
      return transaction;
    });
  }
}
