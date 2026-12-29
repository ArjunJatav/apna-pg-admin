import { addDays, addMonths } from '../src/common/utils/date.util';
import { JobsService } from '../src/jobs/jobs.service';
import { MONTH, newPhone, tenantBody, TestApp, TODAY } from './test-app';

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(32),
]);

describe('Running a PG', () => {
  let t: TestApp;
  beforeAll(async () => (t = await TestApp.start()));
  afterAll(() => t.close());

  it('keeps one owner out of another owner’s property', async () => {
    const mine = await t.ownerWithRoom();
    const other = await t.ownerWithRoom();
    const tenant = await mine.owner.ok('post', `${mine.base}/tenants`, tenantBody(mine.room.id, 1));

    for (const path of [
      '/rooms',
      '/tenants',
      `/tenants/${tenant.id}`,
      `/invoices?month=${MONTH}`,
    ]) {
      expect((await other.owner.send('get', mine.base + path)).status).toBe(404);
    }
    // Their own property, but someone else's ids inside it.
    expect((await other.owner.send('get', `${other.base}/tenants/${tenant.id}`)).status).toBe(404);
    const pay = await other.owner.send('post', `${other.base}/payments`, {
      tenantId: tenant.id,
      month: MONTH,
      mode: 'cash',
    });
    expect(pay.status).toBe(404);
    const dataset = await other.owner.ok('get', '/console');
    expect(JSON.stringify(dataset)).not.toContain(tenant.id);
    expect((await t.anyone.send('get', '/console')).status).toBe(401);
  });

  it('gives a bed to one tenant only, even when two are added at once', async () => {
    const { owner, base, room } = await t.ownerWithRoom();
    const results = await Promise.all(
      [1, 2, 3].map(() => owner.send('post', `${base}/tenants`, tenantBody(room.id, 1))),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    const [listed] = await owner.ok('get', `${base}/rooms`);
    expect(listed).toMatchObject({ occupiedBeds: [1], availableBeds: [2], floorNumber: 1 });
    const removal = await owner.send('delete', `${base}/rooms/${room.id}`);
    expect(removal.body.error.code).toBe('ROOM_HAS_TENANTS');
  });

  it('stops at the plan’s bed limit, also for requests at the same time', async () => {
    const { owner, base } = await t.ownerWithRoom(8);
    const add = (name: string) =>
      owner.send('post', `${base}/rooms`, { name, floorNumber: 1, totalBeds: 2, monthlyRent: 1 });
    const results = await Promise.all([add('A'), add('B'), add('C')]);
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    const refused = results.find((r) => r.status === 409);
    expect(refused?.body.error.code).toBe('BED_LIMIT_REACHED');
  });

  it('changes the number of beds but never removes a taken one', async () => {
    const { owner, base, room } = await t.ownerWithRoom(3);
    await owner.ok('post', `${base}/tenants`, tenantBody(room.id, 3));
    const path = `${base}/rooms/${room.id}`;
    expect((await owner.send('patch', path, { totalBeds: 2 })).body.error.code).toBe('BED_IN_USE');
    const grown = await owner.ok('patch', path, {
      totalBeds: 4,
      monthlyRent: 9000,
      floorNumber: 2,
    });
    expect(grown).toMatchObject({ totalBeds: 4, monthlyRent: 9000, floorNumber: 2 });
  });

  it('bills a month once, takes part payments, and refuses too much', async () => {
    const { owner, base, room } = await t.ownerWithRoom();
    const tenant = await owner.ok('post', `${base}/tenants`, tenantBody(room.id, 1));
    const generate = () => owner.ok('post', `${base}/invoices/generate`, { month: MONTH });
    expect(await generate()).toEqual({ createdCount: 1 });
    expect(await generate()).toEqual({ createdCount: 0 });

    const pay = (body: object) =>
      owner.send('post', `${base}/payments`, {
        tenantId: tenant.id,
        month: MONTH,
        mode: 'upi',
        ...body,
      });
    const part = await pay({ amount: 3000, lateFee: 100 });
    expect(part.body).toMatchObject({ totalAmount: 8100, balanceDue: 5100, status: 'partial' });
    expect((await pay({ amount: 5101 })).status).toBe(400);
    expect((await pay({})).body).toMatchObject({ balanceDue: 0, status: 'paid' });
    expect((await pay({})).body.error.code).toBe('ALREADY_PAID');

    const undone = await owner.ok('post', `${base}/payments/void`, {
      tenantId: tenant.id,
      month: MONTH,
    });
    expect(undone).toMatchObject({ paidAmount: 0, balanceDue: 8100, lastPayment: null });
  });

  it('counts simultaneous and repeated payments correctly', async () => {
    const { owner, base, room } = await t.ownerWithRoom();
    const tenant = await owner.ok('post', `${base}/tenants`, tenantBody(room.id, 1));
    const body = { tenantId: tenant.id, month: MONTH, mode: 'cash', amount: 5000 };
    const both = await Promise.all([1, 2].map(() => owner.send('post', `${base}/payments`, body)));
    expect(both.map((r) => r.status).sort()).toEqual([201, 400]);

    const key = { 'Idempotency-Key': `retry-${tenant.id}` };
    const small = { ...body, amount: 1000 };
    const send = () => owner.send('post', `${base}/payments`, small, key);
    const clicks = await Promise.all([send(), send(), send()]);
    expect(clicks.filter((r) => r.status === 201).length).toBeGreaterThan(0);
    expect((await send()).body.paidAmount).toBe(6000);
    const [invoice] = await owner.ok('get', `${base}/invoices?month=${MONTH}`);
    expect(invoice.paidAmount).toBe(6000);
  });

  it('splits electricity and adds mess to the same bill', async () => {
    const { owner, base, room } = await t.ownerWithRoom(3);
    for (const bed of [1, 2, 3]) {
      await owner.ok('post', `${base}/tenants`, tenantBody(room.id, bed));
    }
    const bill = { billingMonth: MONTH, totalAmount: 1000 };
    const shares = await owner.ok('post', `${base}/electricity-bills/preview`, bill);
    expect(shares.map((s: { shareAmount: number }) => s.shareAmount)).toEqual([334, 333, 333]);

    const wrong = await owner.send('post', `${base}/electricity-bills`, {
      ...bill,
      shares: shares.slice(1),
    });
    expect(wrong.status).toBe(400);
    await owner.ok('post', `${base}/electricity-bills`, { ...bill, shares });

    const plan = await owner.ok('post', `${base}/mess/plans`, { name: 'Veg', monthlyFee: 2500 });
    const tenantId = shares[0].tenantId;
    await owner.ok('put', `${base}/mess/enrollments`, {
      tenantId,
      planId: plan.id,
      isActive: true,
    });
    await owner.ok('post', `${base}/mess/charges`, { month: MONTH });
    await owner.ok('post', `${base}/mess/charges`, { month: MONTH });
    const [invoice] = await owner.ok('get', `${base}/tenants/${tenantId}/invoices`);
    expect(invoice).toMatchObject({ electricityAmount: 334, messAmount: 2500, totalAmount: 10834 });
  });

  it('never refunds more than the deposit', async () => {
    const { owner, base, room } = await t.ownerWithRoom();
    const tenant = await owner.ok('post', `${base}/tenants`, tenantBody(room.id, 1));
    const record = (type: string, amount: number) =>
      owner.send('post', `${base}/deposits`, {
        tenantId: tenant.id,
        type,
        amount,
        reason: 'Security deposit',
      });
    expect((await record('refund', 1)).status).toBe(400);
    expect((await record('deposit', 5000)).status).toBe(201);
    const both = await Promise.all([record('refund', 3000), record('deduction', 3000)]);
    expect(both.map((r) => r.status).sort()).toEqual([201, 400]);
  });

  it('reserves a bed for a later joining date, then starts the stay on that day', async () => {
    const { owner, base, room } = await t.ownerWithRoom();
    const joiningDate = addDays(TODAY, 5);
    const tenant = await owner.ok(
      'post',
      `${base}/tenants`,
      tenantBody(room.id, 1, { joiningDate }),
    );
    expect(tenant.status).toBe('upcoming');
    await t.app.get(JobsService).updateStays(joiningDate);
    expect((await owner.ok('get', `${base}/tenants/${tenant.id}`)).status).toBe('active');
  });

  it('frees the bed after a move-out', async () => {
    const { owner, base, room } = await t.ownerWithRoom(1);
    const tenant = await owner.ok('post', `${base}/tenants`, tenantBody(room.id, 1));
    const moved = await owner.ok('post', `${base}/tenants/${tenant.id}/move-out`, {});
    expect(moved).toMatchObject({ status: 'inactive', moveOutDate: TODAY });
    await owner.ok('post', `${base}/tenants`, tenantBody(room.id, 1));
  });

  it('takes an invited tenant from the link to a bed, keeping the ID photo private', async () => {
    const { owner, base, room } = await t.ownerWithRoom(1);
    const phone = newPhone();
    const invite = await owner.ok('post', `${base}/invites`, {
      roomId: room.id,
      tenantName: 'Meera',
      tenantPhone: phone,
      monthlyRent: 7500,
      securityDeposit: 5000,
      joiningDate: TODAY,
    });
    const link = `/invites/by-token/${invite.token}`;
    const opened = await t.anyone.ok('get', link);
    expect(opened).toMatchObject({ status: 'opened', property: { name: 'Shanti PG' } });
    expect(JSON.stringify(opened)).not.toContain('ownerId');

    const details = {
      fullName: 'Meera Nair',
      phone,
      permanentAddress: '4 Lake View',
      city: 'Kochi',
      state: 'Kerala',
      pincode: '682001',
      idType: 'Aadhaar',
      idLast4: '4321',
      emergencyName: 'Anil Nair',
      emergencyRelation: 'Father',
      emergencyPhone: newPhone(),
      occupationType: 'Working',
      organizationName: 'Infosys',
      consentAccepted: true,
      signatureName: 'Meera Nair',
    };
    const wholeNumber = await t.anyone.send('post', `${link}/application`, {
      ...details,
      idLast4: '123412341234',
    });
    expect(wholeNumber.status).toBe(400);
    await t.anyone.ok('post', `${link}/application`, details);
    const twice = await t.anyone.send('post', `${link}/application`, details);
    expect(twice.body.error.code).toBe('ALREADY_SUBMITTED');

    const notAPhoto = await t.anyone
      .send('post', `${link}/id-document`)
      .attach('file', Buffer.from('<script>alert(1)</script>'), 'id.png');
    expect(notAPhoto.status).toBe(400);
    const photo = await t.anyone.send('post', `${link}/id-document`).attach('file', PNG, 'id.png');
    expect(photo.status).toBe(204);

    const documentPath = `${base}/invites/${invite.id}/id-document`;
    expect((await t.anyone.send('get', documentPath)).status).toBe(401);
    const stranger = await t.ownerWithRoom();
    expect((await stranger.owner.send('get', documentPath)).status).toBe(404);
    const viewed = await owner.send('get', documentPath);
    expect(viewed.headers['content-type']).toBe('image/png');

    const tenant = await owner.ok('post', `${base}/invites/${invite.id}/approve`);
    expect(tenant).toMatchObject({ fullName: 'Meera Nair', bedNumber: 1, idLast4: '4321' });
    await owner.ok('delete', documentPath);
    expect((await owner.send('get', documentPath)).status).toBe(404);
  });

  it('shows a tenant their own bills, complaints and published notices', async () => {
    const { owner, base, room } = await t.ownerWithRoom();
    const phone = newPhone();
    const stay = await owner.ok('post', `${base}/tenants`, tenantBody(room.id, 1, { phone }));
    await owner.ok('post', `${base}/invoices/generate`, { month: MONTH });

    const stranger = await t.signUp('tenant');
    expect(await stranger.ok('get', '/tenant/profile')).toEqual({ tenant: null });

    const tenant = await t.signUp('tenant', phone, 'Ravi Kumar');
    const { tenant: profile } = await tenant.ok('get', '/tenant/profile');
    expect(profile).toMatchObject({ id: stay.id, property: { name: 'Shanti PG' } });
    expect(await tenant.ok('get', '/tenant/invoices')).toHaveLength(1);

    const complaint = await tenant.ok('post', '/tenant/complaints', {
      category: 'Plumbing',
      title: 'Leaking tap',
      description: 'The bathroom tap leaks',
    });
    const { items } = await owner.ok('get', '/notifications');
    expect(items[0]).toMatchObject({ kind: 'complaint', readAt: null });
    await owner.ok('patch', `${base}/complaints/${complaint.id}`, {
      status: 'resolved',
      ownerNotes: 'Washer changed',
    });
    const [seen] = await tenant.ok('get', '/tenant/complaints');
    expect(seen).toMatchObject({ status: 'resolved', ownerNotes: 'Washer changed' });

    await owner.ok('post', `${base}/notices`, {
      title: 'Draft',
      body: 'Later',
      isPublished: false,
    });
    await owner.ok('post', `${base}/notices`, {
      title: 'Water',
      body: 'Off at 2',
      isPublished: true,
    });
    const notices = await tenant.ok('get', '/tenant/notices');
    expect(notices.map((n: { title: string }) => n.title)).toEqual(['Water']);

    expect(await tenant.ok('get', '/tenant/mess-menu')).toEqual([]);
    const monday = { day: 'Mon', breakfast: 'Poha', lunch: 'Dal', snacks: 'Tea', dinner: 'Roti' };
    await owner.ok('put', `${base}/mess/menu`, monday);
    expect(await tenant.ok('get', '/tenant/mess-menu')).toEqual([monday]);
    expect((await owner.send('get', '/tenant/mess-menu')).status).toBe(403);

    await tenant.ok('patch', '/me/preferences', { complaintAlerts: false });
    await owner.ok('patch', `${base}/complaints/${complaint.id}`, { status: 'open' });
    const { items: received } = await tenant.ok('get', '/notifications');
    expect(received.filter((n: { kind: string }) => n.kind === 'complaint')).toHaveLength(1);
  });

  it('lets the owner decide on KYC and see the messages that were sent', async () => {
    const { owner, base, room } = await t.ownerWithRoom();
    const other = await t.ownerWithRoom();
    const tenant = await owner.ok('post', `${base}/tenants`, tenantBody(room.id, 1));
    const kycPath = `/tenants/${tenant.id}/kyc`;

    await owner.ok('patch', base + kycPath, { status: 'verified' });
    expect(await owner.ok('get', `${base}/tenants/${tenant.id}`)).toMatchObject({
      kycStatus: 'verified',
    });
    expect((await owner.send('patch', base + kycPath, { status: 'maybe' })).status).toBe(400);
    const foreign = await other.owner.send('patch', other.base + kycPath, { status: 'rejected' });
    expect(foreign.status).toBe(404);

    const message = { recipientPhone: tenant.phone, templateName: 'tenant_invite' };
    await owner.ok('post', `${base}/messages`, message);
    expect(await owner.ok('get', `${base}/messages`)).toEqual([expect.objectContaining(message)]);
    expect((await other.owner.send('get', `${base}/messages`)).status).toBe(404);
  });

  it('archives an empty property and keeps it read-only', async () => {
    const { owner, property, base, room } = await t.ownerWithRoom();
    const tenant = await owner.ok('post', `${base}/tenants`, tenantBody(room.id, 1));
    expect((await owner.send('post', `${base}/archive`)).body.error.code).toBe(
      'PROPERTY_HAS_TENANTS',
    );
    await owner.ok('post', `${base}/tenants/${tenant.id}/move-out`, {});
    await owner.ok('post', `${base}/archive`);
    expect(await owner.ok('get', '/properties')).toEqual([]);
    const edit = await owner.send('patch', base, { name: 'New name' });
    expect(edit.body.error.code).toBe('PROPERTY_ARCHIVED');
    await owner.ok('post', `${base}/restore`);
    expect((await owner.ok('get', '/properties'))[0].id).toBe(property.id);
  });

  it('downloads reports of the owner’s own records', async () => {
    const { owner, base, room } = await t.ownerWithRoom();
    await owner.ok('post', `${base}/tenants`, tenantBody(room.id, 1, { fullName: '=SUM(A1)' }));
    const range = `from=${addMonths(TODAY, -1)}&to=${TODAY}`;
    const report = await owner.send('get', `/reports/tenants?${range}`);
    expect(report.headers['content-type']).toContain('text/csv');
    expect(report.text.split('\r\n')).toHaveLength(2);
    expect(report.text).toContain(`"'=SUM(A1)"`);
    expect((await owner.send('get', `/reports/owners?${range}`)).status).toBe(400);
  });
});
