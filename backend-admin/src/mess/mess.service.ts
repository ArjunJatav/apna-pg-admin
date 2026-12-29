import { Injectable } from '@nestjs/common';
import { TenantStatus } from '@prisma/client';
import { MonthDto } from '../billing/billing.dto';
import { BillingService } from '../billing/billing.service';
import { todayInIndia } from '../common/utils/date.util';
import { invalidFields } from '../common/utils/errors.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMessPlanDto, EnrollmentDto, MenuDayDto } from './mess.dto';

const PLAN_FIELDS = { id: true, propertyId: true, name: true, monthlyFee: true, description: true };
const MENU_FIELDS = { day: true, breakfast: true, lunch: true, snacks: true, dinner: true };

@Injectable()
export class MessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly billing: BillingService,
  ) {}

  /** Plans, the week's menu, and who eats on which plan. */
  async overview(propertyId: string) {
    const [plans, weeklyMenu, tenants] = await Promise.all([
      this.prisma.messPlan.findMany({
        where: { propertyId },
        orderBy: { createdAt: 'asc' },
        select: PLAN_FIELDS,
      }),
      this.menu(propertyId),
      this.prisma.tenant.findMany({
        where: { propertyId, status: TenantStatus.active },
        orderBy: { fullName: 'asc' },
        select: {
          id: true,
          fullName: true,
          roomName: true,
          messEnrollment: { include: { plan: true } },
        },
      }),
    ]);
    return {
      plans,
      weeklyMenu,
      tenants: tenants.map(({ messEnrollment: enrollment, ...tenant }) => ({
        tenantId: tenant.id,
        tenantName: tenant.fullName,
        roomName: tenant.roomName,
        enrollment: enrollment && {
          id: enrollment.id,
          tenantId: tenant.id,
          planId: enrollment.planId,
          isActive: enrollment.isActive,
          enrolledOn: enrollment.enrolledOn,
        },
        planName: enrollment?.plan.name ?? null,
        monthlyFee: enrollment?.isActive ? enrollment.plan.monthlyFee : 0,
      })),
    };
  }

  createPlan(propertyId: string, dto: CreateMessPlanDto) {
    return this.prisma.messPlan.create({ data: { ...dto, propertyId }, select: PLAN_FIELDS });
  }

  async setEnrollment(propertyId: string, dto: EnrollmentDto) {
    const [tenant, plan] = await Promise.all([
      this.prisma.tenant.count({ where: { id: dto.tenantId, propertyId } }),
      this.prisma.messPlan.count({ where: { id: dto.planId, propertyId } }),
    ]);
    if (tenant === 0) throw invalidFields({ tenantId: 'Choose a tenant in this property' });
    if (plan === 0) throw invalidFields({ planId: 'Choose a plan of this property' });
    return this.prisma.messEnrollment.upsert({
      where: { tenantId: dto.tenantId },
      update: { planId: dto.planId, isActive: dto.isActive },
      create: { ...dto, enrolledOn: todayInIndia() },
    });
  }

  /** Puts each plan's fee on the month's bills. Running it again changes nothing. */
  async chargeMonth(propertyId: string, { month }: MonthDto) {
    const enrollments = await this.prisma.messEnrollment.findMany({
      where: { isActive: true, tenant: { propertyId, status: TenantStatus.active } },
      include: { tenant: true, plan: true },
    });
    const updatedCount = await this.prisma.$transaction(
      async (tx) => {
        let updated = 0;
        for (const { tenant, plan } of enrollments) {
          const isCharged = await this.billing.addCharge(tx, {
            field: 'messAmount',
            how: 'set',
            tenant,
            month,
            amount: plan.monthlyFee,
          });
          if (isCharged) updated += 1;
        }
        return updated;
      },
      { timeout: 30_000 },
    );
    return { updatedCount };
  }

  async setMenuDay(propertyId: string, { day, ...meals }: MenuDayDto) {
    await this.prisma.messMenuDay.upsert({
      where: { propertyId_day: { propertyId, day } },
      update: meals,
      create: { ...meals, day, propertyId },
    });
    return this.menu(propertyId);
  }

  menu(propertyId: string) {
    return this.prisma.messMenuDay.findMany({
      where: { propertyId },
      orderBy: { day: 'asc' },
      select: MENU_FIELDS,
    });
  }
}
