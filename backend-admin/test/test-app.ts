import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import { randomInt } from 'crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/app.setup';
import { currentMonth, todayInIndia } from '../src/common/utils/date.util';

type Method = 'get' | 'post' | 'patch' | 'put' | 'delete';
type Body = Record<string, unknown>;

export const MONTH = currentMonth();
export const TODAY = todayInIndia();
export const PASSWORD = 'Owner@1234';

export const newPhone = () => `+919${randomInt(100_000_000, 1_000_000_000)}`;

/** Someone signed in, who sends requests with their own token. */
export class Actor {
  constructor(
    private readonly app: NestExpressApplication,
    readonly token: string,
    readonly userId = '',
    readonly phone = '',
  ) {}

  send(method: Method, path: string, body?: Body, headers: Record<string, string> = {}) {
    const call = request(this.app.getHttpServer())[method](`/v1${path}`).set(headers);
    if (this.token) call.set('Authorization', `Bearer ${this.token}`);
    return body ? call.send(body) : call;
  }

  /** Sends a request that has to succeed, and returns its body. */
  async ok(method: Method, path: string, body?: Body) {
    const response = await this.send(method, path, body);
    if (response.status >= 300) {
      throw new Error(`${method} ${path}: ${response.status} ${JSON.stringify(response.body)}`);
    }
    return response.body;
  }
}

export class TestApp {
  private constructor(readonly app: NestExpressApplication) {}

  static async start(): Promise<TestApp> {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    const app = module.createNestApplication<NestExpressApplication>({
      rawBody: true,
      logger: ['error'],
    });
    setupApp(app);
    await app.init();
    return new TestApp(app);
  }

  close() {
    return this.app.close();
  }

  get anyone() {
    return new Actor(this.app, '');
  }

  async otp(phone: string, purpose: 'login' | 'verify' | 'reset'): Promise<string> {
    const { devCode } = await this.anyone.ok('post', '/auth/otp/send', { phone, purpose });
    return devCode;
  }

  /** Signs up through the app: phone, code, then name and role. */
  async signUp(role: UserRole, phone = newPhone(), name = 'Asha Verma'): Promise<Actor> {
    const code = await this.otp(phone, 'login');
    const login = await this.anyone.ok('post', '/auth/otp/login', { phone, code });
    const session = await new Actor(this.app, login.accessToken).ok('post', '/me/onboarding', {
      name,
      role,
    });
    return new Actor(this.app, session.accessToken, session.user.id, phone);
  }

  async admin(): Promise<Actor> {
    const { accessToken } = await this.anyone.ok('post', '/admin/auth/login', {
      email: 'admin@test.local',
      password: 'Test@12345',
      totpCode: '000000',
    });
    return new Actor(this.app, accessToken);
  }

  /** An owner with one property and one room. */
  async ownerWithRoom(totalBeds = 2) {
    const owner = await this.signUp(UserRole.owner);
    const property = await owner.ok('post', '/properties', {
      name: 'Shanti PG',
      address: '12 MG Road',
      city: 'Bengaluru',
      pincode: '560001',
    });
    const base = `/properties/${property.id}`;
    const room = await owner.ok('post', `${base}/rooms`, {
      name: '101',
      floorNumber: 1,
      totalBeds,
      monthlyRent: 8000,
    });
    return { owner, property, base, room };
  }
}

export const tenantBody = (roomId: string, bedNumber: number, extra: Body = {}): Body => ({
  fullName: 'Ravi Kumar',
  phone: newPhone(),
  roomId,
  bedNumber,
  monthlyRent: 8000,
  securityDeposit: 5000,
  joiningDate: `${MONTH}-01`,
  ...extra,
});
