import { createHmac } from 'crypto';
import { addMonths } from '../src/common/utils/date.util';
import { JobsService } from '../src/jobs/jobs.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { Actor, tenantBody, TestApp, TODAY } from './test-app';

const sign = (payload: string, secret: string) =>
  createHmac('sha256', secret).update(payload).digest('hex');

describe('Plans and the super admin', () => {
  let t: TestApp;
  let admin: Actor;
  beforeAll(async () => {
    t = await TestApp.start();
    admin = await t.admin();
  });
  afterAll(() => t.close());

  /** An order as Razorpay would have created it; no request leaves the machine. */
  const orderFor = async (ownerId: string, code: string) => {
    const prisma = t.app.get(PrismaService);
    const plan = await prisma.saasPlan.findUniqueOrThrow({ where: { code } });
    const gatewayOrderId = `order_${ownerId}`;
    await prisma.subscriptionPayment.create({
      data: { ownerId, planId: plan.id, amount: plan.monthlyPrice, gatewayOrderId },
    });
    return gatewayOrderId;
  };

  it('activates a plan only with Razorpay’s signature, and only once', async () => {
    const { owner } = await t.ownerWithRoom();
    const orderId = await orderFor(owner.userId, 'starter');
    const paymentId = `pay_${owner.userId}`;
    const verify = (signature: string) =>
      owner.send('post', '/subscription/verify', { orderId, paymentId, signature });
    expect((await verify('0'.repeat(64))).status).toBe(400);

    const good = sign(`${orderId}|${paymentId}`, 'local-key-secret');
    const expected = { planCode: 'starter', bedLimit: 30, currentPeriodEnd: addMonths(TODAY, 1) };
    expect((await verify(good)).body).toMatchObject(expected);

    const event = JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: paymentId, order_id: orderId } } },
    });
    const webhook = (signature: string) =>
      t.anyone
        .send('post', '/webhooks/razorpay', undefined, {
          'Content-Type': 'application/json',
          'x-razorpay-signature': signature,
        })
        .send(event);
    expect((await webhook('nope')).status).toBe(400);
    expect((await webhook(sign(event, 'local-webhook-secret'))).status).toBe(200);
    expect(await owner.ok('get', '/subscription')).toMatchObject(expected);

    await t.app.get(JobsService).expireSubscriptions(addMonths(TODAY, 2));
    expect(await owner.ok('get', '/subscription')).toMatchObject({
      status: 'past_due',
      bedLimit: 10,
    });
  });

  it('keeps owners out of admin routes and admins out of owner routes', async () => {
    const { owner } = await t.ownerWithRoom();
    expect((await owner.send('get', '/admin/users')).status).toBe(401);
    expect((await admin.send('get', '/properties')).status).toBe(401);
    const wrongCode = await t.anyone.send('post', '/admin/auth/login', {
      email: 'admin@test.local',
      password: 'Test@12345',
      totpCode: '123456',
    });
    expect(wrongCode.status).toBe(401);
  });

  it('limits what each admin role can do, and switches an admin off at once', async () => {
    const email = `support-${Date.now()}@test.local`;
    const { admin: created, totpUri } = await admin.ok('post', '/admin/admins', {
      name: 'Sana',
      email,
      password: 'Support@123',
      role: 'support',
    });
    expect(totpUri).toContain('otpauth://totp/');
    const login = await t.anyone.ok('post', '/admin/auth/login', {
      email,
      password: 'Support@123',
      totpCode: '000000',
    });
    const support = new Actor(t.app, login.accessToken);
    await support.ok('get', '/admin/tickets');
    expect((await support.send('get', '/admin/payments')).status).toBe(403);
    expect((await support.send('get', '/admin/audit-logs')).status).toBe(403);
    await admin.ok('patch', `/admin/admins/${created.id}`, { isActive: false });
    expect((await support.send('get', '/admin/tickets')).status).toBe(401);
  });

  it('suspends an owner, and opens an account read-only', async () => {
    const { owner, base } = await t.ownerWithRoom();
    const { accessToken } = await admin.ok('post', `/admin/users/${owner.userId}/impersonate`);
    const viewer = new Actor(t.app, accessToken);
    await viewer.ok('get', '/console');
    expect((await viewer.send('patch', base, { name: 'Changed' })).status).toBe(403);

    await admin.ok('patch', `/admin/users/${owner.userId}`, { status: 'suspended' });
    const code = await t.otp(owner.phone, 'login');
    const login = await t.anyone.send('post', '/auth/otp/login', { phone: owner.phone, code });
    expect(login.status).toBe(403);
  });

  it('extends plans, records refunds, and protects the free plan', async () => {
    const { owner } = await t.ownerWithRoom();
    const plans = await admin.ok('get', '/admin/saas-plans');
    const find = (code: string) => plans.find((p: { code: string }) => p.code === code);
    const extended = await admin.ok('post', `/admin/subscriptions/${owner.userId}/extend`, {
      planId: find('pro').id,
      months: 3,
    });
    expect(extended.currentPeriodEnd).toBe(addMonths(TODAY, 3));

    const { code, name, bedLimit, features } = find('free');
    const broken = await admin.send('put', `/admin/saas-plans/${find('free').id}`, {
      code,
      name,
      bedLimit,
      features,
      monthlyPrice: 10,
      isActive: true,
    });
    expect(broken.body.error.code).toBe('FREE_PLAN_FIXED');
  });

  it('answers tickets, sends broadcasts and shows the banner', async () => {
    const { owner } = await t.ownerWithRoom();
    const ticket = await owner.ok('post', '/support/tickets', {
      subject: 'Need help',
      body: 'How do I add a room?',
    });
    await admin.ok('patch', `/admin/tickets/${ticket.id}`, {
      status: 'resolved',
      replyNote: 'Open Rooms and tap Add',
    });
    const [answered] = await owner.ok('get', '/support/tickets');
    expect(answered).toMatchObject({ status: 'resolved', replyNote: 'Open Rooms and tap Add' });

    await admin.ok('post', '/admin/broadcasts', {
      title: 'Hello owners',
      body: 'Welcome to Apna PG',
      targetRole: 'owner',
      targetCity: 'bengaluru',
    });
    const { items } = await owner.ok('get', '/notifications');
    expect(items[0].title).toBe('Hello owners');

    await admin.ok('put', '/admin/settings', { maintenanceBanner: 'Down at 2 AM' });
    expect(await t.anyone.ok('get', '/app-config')).toEqual({ maintenanceBanner: 'Down at 2 AM' });
    await admin.ok('put', '/admin/settings', { maintenanceBanner: '' });
    expect(await t.anyone.ok('get', '/app-config')).toEqual({ maintenanceBanner: null });
  });

  it('deletes an account and its details, but not while tenants live there', async () => {
    const { owner, base, room } = await t.ownerWithRoom();
    const tenant = await owner.ok('post', `${base}/tenants`, tenantBody(room.id, 1));
    const remove = () => admin.send('delete', `/admin/users/${owner.userId}`);
    expect((await remove()).body.error.code).toBe('OWNER_HAS_TENANTS');
    await owner.ok('post', `${base}/tenants/${tenant.id}/move-out`, {});
    expect((await remove()).status).toBe(204);
    const { total } = await admin.ok('get', `/admin/users?search=${owner.phone.slice(1)}`);
    expect(total).toBe(0);
    await t.signUp('owner', owner.phone);
  });

  it('loads every super admin screen', async () => {
    const paths = ['auth/me', 'stats', 'console', 'subscriptions', 'payments', 'broadcasts'];
    for (const path of [...paths, 'tickets', 'settings', 'admins', 'audit-logs?page=1&limit=5']) {
      await admin.ok('get', `/admin/${path}`);
    }
    for (const type of ['owners', 'subscriptions', 'tenants', 'payments', 'dues', 'expenses']) {
      const report = await admin.send('get', `/admin/reports/${type}?from=${TODAY}&to=${TODAY}`);
      expect(report.status).toBe(200);
    }
  });
});
