import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  OwnerSubscription,
  Prisma,
  PropertyStatus,
  SaasPlan,
  SubscriptionPaymentStatus,
  SubscriptionStatus,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { addMonths, todayInIndia } from '../common/utils/date.util';
import { conflict } from '../common/utils/errors.util';
import { PrismaService } from '../prisma/prisma.service';
import { RazorpayClient } from './razorpay.client';
import { CreateOrderDto, VerifyPaymentDto } from './subscriptions.dto';

export const FREE_PLAN_CODE = 'free';

type SubscriptionWithPlan = OwnerSubscription & { plan: SaasPlan };

/** Whether the paid plan still counts today. */
export function isSubscriptionLive(sub: Pick<OwnerSubscription, 'status' | 'currentPeriodEnd'>) {
  const isOn =
    sub.status === SubscriptionStatus.active || sub.status === SubscriptionStatus.trialing;
  return isOn && (sub.currentPeriodEnd === null || sub.currentPeriodEnd >= todayInIndia());
}

@Injectable()
export class SubscriptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly razorpay: RazorpayClient,
    private readonly audit: AuditService,
  ) {}

  async startFreePlan(ownerId: string): Promise<void> {
    const plan = await this.freePlan(this.prisma);
    await this.prisma.ownerSubscription.upsert({
      where: { ownerId },
      update: {},
      create: { ownerId, planId: plan.id },
    });
  }

  listPlans() {
    return this.prisma.saasPlan.findMany({
      where: { isActive: true },
      orderBy: { monthlyPrice: 'asc' },
      select: { code: true, name: true, monthlyPrice: true, bedLimit: true, features: true },
    });
  }

  async getForOwner(ownerId: string) {
    const [subscription, bedsUsed, payments] = await Promise.all([
      this.requireSubscription(ownerId, this.prisma),
      this.countBeds(ownerId, this.prisma),
      this.prisma.subscriptionPayment.findMany({
        where: { ownerId, status: { not: SubscriptionPaymentStatus.pending } },
        orderBy: { createdAt: 'desc' },
        take: 24,
        include: { plan: { select: { name: true } } },
      }),
    ]);
    return {
      id: subscription.id,
      planCode: subscription.plan.code,
      planName: subscription.plan.name,
      monthlyPrice: subscription.plan.monthlyPrice,
      status: subscription.status,
      bedLimit: await this.bedLimit(subscription, this.prisma),
      bedsUsed,
      currentPeriodEnd: subscription.currentPeriodEnd,
      canPayOnline: this.razorpay.isConfigured,
      createdAt: subscription.createdAt,
      updatedAt: subscription.updatedAt,
      payments: payments.map((p) => ({
        id: p.id,
        planName: p.plan.name,
        amount: p.amount,
        status: p.status,
        paidAt: p.paidAt,
      })),
    };
  }

  /**
   * Refuses when adding `extraBeds` would pass the owner's plan. Run it in the
   * same transaction as the insert: it locks the subscription, so two requests
   * at once cannot both slip under the limit.
   */
  async assertRoomForBeds(
    propertyId: string,
    extraBeds: number,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    if (extraBeds <= 0) return;
    const { ownerId } = await tx.property.findUniqueOrThrow({
      where: { id: propertyId },
      select: { ownerId: true },
    });
    await tx.$queryRaw`SELECT id FROM owner_subscriptions WHERE owner_id = ${ownerId}::uuid FOR UPDATE`;
    const limit = await this.bedLimit(await this.requireSubscription(ownerId, tx), tx);
    if (limit !== null && (await this.countBeds(ownerId, tx)) + extraBeds > limit) {
      throw conflict(
        'BED_LIMIT_REACHED',
        `Your plan allows ${limit} beds. Upgrade your plan to add more`,
      );
    }
  }

  async createOrder(ownerId: string, { planCode }: CreateOrderDto) {
    const plan = await this.prisma.saasPlan.findFirst({
      where: { code: planCode, isActive: true },
    });
    if (!plan) throw new NotFoundException('Plan not found');
    if (plan.monthlyPrice === 0) throw new BadRequestException('This plan is free');

    const paymentId = randomUUID();
    const { orderId, keyId } = await this.razorpay.createOrder(plan.monthlyPrice, paymentId);
    await this.prisma.subscriptionPayment.create({
      data: {
        id: paymentId,
        ownerId,
        planId: plan.id,
        amount: plan.monthlyPrice,
        gatewayOrderId: orderId,
      },
    });
    return { orderId, keyId, amount: plan.monthlyPrice, planName: plan.name };
  }

  /** Called by the app after checkout. The signature proves Razorpay took the money. */
  async verifyPayment(ownerId: string, dto: VerifyPaymentDto) {
    if (!this.razorpay.isCheckoutSignatureValid(dto.orderId, dto.paymentId, dto.signature)) {
      throw new BadRequestException('This payment could not be verified');
    }
    const payment = await this.prisma.subscriptionPayment.findFirst({
      where: { gatewayOrderId: dto.orderId, ownerId },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    await this.completePayment(dto.orderId, dto.paymentId);
    return this.getForOwner(ownerId);
  }

  async handleWebhook(rawBody: Buffer | undefined, signature: string | undefined) {
    if (!rawBody || !signature || !this.razorpay.isWebhookSignatureValid(rawBody, signature)) {
      throw new BadRequestException('Invalid signature');
    }
    const event = JSON.parse(rawBody.toString('utf8'));
    const payment = event?.payload?.payment?.entity;
    if (event?.event === 'payment.captured' && payment?.order_id && payment?.id) {
      await this.completePayment(payment.order_id, payment.id);
    }
    return { received: true };
  }

  /** Safe to call twice: the app and the webhook both report the same payment. */
  private async completePayment(orderId: string, gatewayPaymentId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.subscriptionPayment.updateMany({
        where: { gatewayOrderId: orderId, status: SubscriptionPaymentStatus.pending },
        data: { status: SubscriptionPaymentStatus.paid, gatewayPaymentId, paidAt: new Date() },
      });
      if (count === 0) return;

      const payment = await tx.subscriptionPayment.findUniqueOrThrow({
        where: { gatewayOrderId: orderId },
        include: { plan: true },
      });
      const current = await this.requireSubscription(payment.ownerId, tx);
      const today = todayInIndia();
      const isRenewal =
        current.planId === payment.planId &&
        isSubscriptionLive(current) &&
        current.currentPeriodEnd !== null;
      const startsOn = isRenewal ? (current.currentPeriodEnd as string) : today;
      await tx.ownerSubscription.update({
        where: { ownerId: payment.ownerId },
        data: {
          planId: payment.planId,
          status: SubscriptionStatus.active,
          currentPeriodEnd: addMonths(startsOn, payment.months),
        },
      });
      await this.audit.log(
        {
          actorUserId: payment.ownerId,
          action: 'subscription.paid',
          entity: 'subscription',
          entityId: payment.id,
          summary: `Paid ₹${payment.amount} for the ${payment.plan.name} plan`,
        },
        tx,
      );
    });
  }

  private async bedLimit(sub: SubscriptionWithPlan, db: Prisma.TransactionClient) {
    return isSubscriptionLive(sub) ? sub.plan.bedLimit : (await this.freePlan(db)).bedLimit;
  }

  private countBeds(ownerId: string, db: Prisma.TransactionClient): Promise<number> {
    return db.bed.count({
      where: { room: { property: { ownerId, status: PropertyStatus.active } } },
    });
  }

  private async requireSubscription(ownerId: string, db: Prisma.TransactionClient) {
    const subscription = await db.ownerSubscription.findUnique({
      where: { ownerId },
      include: { plan: true },
    });
    if (!subscription) throw new NotFoundException('Subscription not found');
    return subscription;
  }

  private freePlan(db: Prisma.TransactionClient): Promise<SaasPlan> {
    return db.saasPlan.findUniqueOrThrow({ where: { code: FREE_PLAN_CODE } });
  }
}
