import { newPhone, PASSWORD, TestApp } from './test-app';

describe('Signing in', () => {
  let t: TestApp;
  beforeAll(async () => (t = await TestApp.start()));
  afterAll(() => t.close());

  const register = async (phone = newPhone()) => {
    const otpCode = await t.otp(phone, 'verify');
    return t.anyone.send('post', '/auth/register', {
      name: 'Neha Shah',
      organization: 'Neha Homes',
      email: `${phone.slice(1)}@example.com`,
      phone,
      password: PASSWORD,
      otpCode,
    });
  };

  it('registers an owner on the web, who can then sign in by email or phone', async () => {
    const phone = newPhone();
    const created = await register(phone);
    expect(created.status).toBe(201);
    expect(created.body.user).toMatchObject({ role: 'owner', phone });
    expect(JSON.stringify(created.body)).not.toContain('passwordHash');

    for (const identifier of [phone.slice(3), `${phone.slice(1)}@EXAMPLE.com`]) {
      const login = await t.anyone.send('post', '/auth/login', { identifier, password: PASSWORD });
      expect(login.status).toBe(200);
    }
    const wrong = await t.anyone.send('post', '/auth/login', {
      identifier: phone,
      password: 'Wrong@1234',
    });
    expect(wrong.status).toBe(401);
  });

  it('does not register a phone twice, or without its code', async () => {
    const phone = newPhone();
    await register(phone);
    expect((await register(phone)).body.error.code).toBe('PHONE_TAKEN');

    const guessed = await t.anyone.send('post', '/auth/register', {
      name: 'Eve',
      organization: 'Eve PG',
      email: 'eve@example.com',
      phone: newPhone(),
      password: PASSWORD,
      otpCode: '123456',
    });
    expect(guessed.status).toBe(401);
  });

  it('uses each code once and blocks guessing after five tries', async () => {
    const phone = newPhone();
    const code = await t.otp(phone, 'login');
    const attempt = (value: string) =>
      t.anyone.send('post', '/auth/otp/login', { phone, code: value });
    expect((await attempt(code)).status).toBe(200);
    expect((await attempt(code)).status).toBe(401);

    const next = await t.otp(phone, 'login');
    const wrong = next === '111111' ? '222222' : '111111';
    for (let i = 0; i < 5; i += 1) expect((await attempt(wrong)).status).toBe(401);
    expect((await attempt(next)).status).toBe(401);
  });

  it('rotates refresh tokens; an old one stops working', async () => {
    const { refreshToken } = (await register()).body;
    const first = await t.anyone.send('post', '/auth/refresh', { refreshToken });
    expect(first.status).toBe(200);
    expect((await t.anyone.send('post', '/auth/refresh', { refreshToken })).status).toBe(401);
    await t.anyone.send('post', '/auth/logout', { refreshToken: first.body.refreshToken });
    const after = await t.anyone.send('post', '/auth/refresh', {
      refreshToken: first.body.refreshToken,
    });
    expect(after.status).toBe(401);
  });

  it('resets a password by phone and signs out other devices', async () => {
    const phone = newPhone();
    const { refreshToken } = (await register(phone)).body;
    const code = await t.otp(phone, 'reset');
    const newPassword = 'Fresh@5678';
    await t.anyone.ok('post', '/auth/password/reset', { phone, code, newPassword });
    expect((await t.anyone.send('post', '/auth/refresh', { refreshToken })).status).toBe(401);
    const login = await t.anyone.send('post', '/auth/login', {
      identifier: phone,
      password: newPassword,
    });
    expect(login.status).toBe(200);
  });

  it('lets a person choose their role only once', async () => {
    const tenant = await t.signUp('tenant');
    const again = await tenant.send('post', '/me/onboarding', { name: 'Asha', role: 'owner' });
    expect(again.body.error.code).toBe('ROLE_ALREADY_SET');
    expect((await tenant.send('get', '/properties')).status).toBe(403);
  });

  it('names every wrong field', async () => {
    const response = await t.anyone.send('post', '/auth/register', { phone: '123' });
    expect(response.status).toBe(400);
    expect(response.body.error).toMatchObject({
      code: 'VALIDATION_FAILED',
      fields: { phone: 'Enter a valid 10-digit mobile number' },
    });
  });
});
