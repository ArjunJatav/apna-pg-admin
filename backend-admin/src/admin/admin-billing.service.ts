import { Injectable, NotFoundException } from '@nestjs/common';
import { NotificationKind, SubscriptionPaymentStatus, SubscriptionStatus } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { addMonths, todayInIndia } from '../common/utils/date.util';
import { conflict, invalidFields, replaceDuplicate } from '../common/utils/errors.util';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { FREE_PLAN_CODE } from '../subscriptions/subscriptions.service';
import { ExtendSubscriptionDto, SaasPlanDto } from './admin.dto';

const PAYMENT_LIST_SIZE = 500;
const OWNER = { select: { id: true, name: true, phone: true } };

/** Apna PG's own plans, owners' subscriptions and what they paid. */
@Injectable()
export class AdminBillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  listPlans() {
    return this.prisma.saasPlan.findMany({
      orderBy: { monthlyPrice: 'asc' },
      include: { _count: { select: { subscriptions: true } } },
    });
  }

  async createPlan(adminId: string, dto: SaasPlanDto) {
    const plan = await this.prisma.saasPlan
      .create({ data: dto })
      .catch(replaceDuplicate(invalidFields({ code: 'This code is already used' })));
    await this.logPlan(adminId, plan, 'create', 'Added');
    return plan;
  }

  async updatePlan(adminId: string, id: string, dto: SaasPlanDto) {
    const existing = await this.prisma.saasPlan.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Plan not found');
    // New owners start on this plan, so it has to stay as it is known in code.
    const isFreePlanBroken =
      existing.code === FREE_PLAN_CODE &&
      (dto.code !== FREE_PLAN_CODE || dto.monthlyPrice !== 0 || !dto.isActive);
    if (isFreePlanBroken) {
      throw conflict('FREE_PLAN_FIXED', 'The free plan must keep its code, stay free and stay on');
    }
    const plan = await this.prisma.saasPlan
      .update({ where: { id }, data: { ...dto, bedLimit: dto.bedLimit ?? null } })
      .catch(replaceDuplicate(invalidFields({ code: 'This code is already used' })));
    await this.logPlan(adminId, plan, 'update', 'Changed');
    return plan;
  }

  listSubscriptions() {
    return this.prisma.ownerSubscription.findMany({
      where: { owner: { deletedAt: null } },
      include: { owner: OWNER, plan: true },
      orderBy: { updatedAt: 'desc' },
    });
  }

  /** Gives months by hand, for example after a bank transfer. */
  async extend(adminId: string, ownerId: string, { planId, months }: ExtendSubscriptionDto) {
    const [plan, current] = await Promise.all([
      this.prisma.saasPlan.findUnique({ where: { id: planId } }),
      this.requireSubscription(ownerId),
    ]);
    if (!plan) throw invalidFields({ planId: 'Choose a plan' });
    const today = todayInIndia();
    const isSamePlan = current.planId === planId;
    const startsOn =
      isSamePlan && current.currentPeriodEnd && current.currentPeriodEnd > today
        ? current.currentPeriodEnd
        : today;
    const currentPeriodEnd = plan.monthlyPrice === 0 ? null : addMonths(startsOn, months);
    const subscription = await this.prisma.ownerSubscription.update({
      where: { ownerId },
      data: { planId, status: SubscriptionStatus.active, currentPeriodEnd },
      include: { owner: OWNER, plan: true },
    });
    await this.audit.log({
      actorAdminId: adminId,
      action: 'subscription.extend',
      entity: 'subscription',
      entityId: subscription.id,
      summary: `${subscription.owner.name}: ${plan.name} until ${currentPeriodEnd ?? 'always'}`,
    });
    await this.notifications.notify([ownerId], {
      kind: NotificationKind.system,
      title: 'Plan updated',
      body: currentPeriodEnd
        ? `Your ${plan.name} plan is active until ${currentPeriodEnd}`
        : `You are on the ${plan.name} plan`,
    });
    return subscription;
  }

  async setSubscriptionStatus(adminId: string, ownerId: string, status: SubscriptionStatus) {
    await this.requireSubscription(ownerId);
    const subscription = await this.prisma.ownerSubscription.update({
      where: { ownerId },
      data: { status },
      include: { owner: OWNER, plan: true },
    });
    await this.audit.log({
      actorAdminId: adminId,
      action: 'subscription.status',
      entity: 'subscription',
      entityId: subscription.id,
      summary: `${subscription.owner.name}: subscription ${status.replace('_', ' ')}`,
    });
    return subscription;
  }

  listPayments() {
    return this.prisma.subscriptionPayment.findMany({
      include: { owner: OWNER, plan: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: PAYMENT_LIST_SIZE,
    });
  }

  /** Records a refund made in the Razorpay dashboard. It moves no money itself. */
  async refund(adminId: string, id: string, note: string) {
    const { count } = await this.prisma.subscriptionPayment.updateMany({
      where: { id, status: SubscriptionPaymentStatus.paid },
      data: { status: SubscriptionPaymentStatus.refunded, refundNote: note },
    });
    if (count === 0) throw conflict('NOT_REFUNDABLE', 'Only a paid payment can be refunded');
    const payment = await this.prisma.subscriptionPayment.findUniqueOrThrow({
      where: { id },
      include: { owner: OWNER, plan: { select: { name: true } } },
    });
    await this.audit.log({
      actorAdminId: adminId,
      action: 'subscription.refund',
      entity: 'subscription_payment',
      entityId: id,
      summary: `Marked ₹${payment.amount} from ${payment.owner.name} as refunded`,
    });
    return payment;
  }

  private async requireSubscription(ownerId: string) {
    const subscription = await this.prisma.ownerSubscription.findUnique({ where: { ownerId } });
    if (!subscription) throw new NotFoundException('Subscription not found');
    return subscription;
  }

  private logPlan(
    adminId: string,
    plan: { id: string; name: string },
    action: string,
    verb: string,
  ) {
    return this.audit.log({
      actorAdminId: adminId,
      action: `plan.${action}`,
      entity: 'plan',
      entityId: plan.id,
      summary: `${verb} the ${plan.name} plan`,
    });
  }
}
