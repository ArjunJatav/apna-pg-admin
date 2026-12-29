import { Injectable, NotFoundException } from '@nestjs/common';
import { KycStatus, Prisma, TenantStatus, UserRole } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { todayInIndia } from '../common/utils/date.util';
import { conflict, invalidFields, replaceDuplicate } from '../common/utils/errors.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTenantDto } from './tenants.dto';
import { presentTenant, TENANT_INCLUDE } from './tenants.presenter';

const bedTaken = () =>
  conflict('BED_TAKEN', 'This bed is already taken. Choose another bed', {
    bedNumber: 'This bed is already taken',
  });

/** What a stay needs, whether the owner typed it or an invite was approved. */
type NewStay = Omit<
  Prisma.TenantUncheckedCreateInput,
  'propertyId' | 'bedId' | 'roomName' | 'bedNumber' | 'status' | 'userId'
>;

@Injectable()
export class TenantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(propertyId: string) {
    const tenants = await this.prisma.tenant.findMany({
      where: { propertyId },
      include: TENANT_INCLUDE,
      // The enum order puts upcoming and active stays before past ones.
      orderBy: [{ status: 'asc' }, { fullName: 'asc' }],
    });
    return tenants.map(presentTenant);
  }

  async get(propertyId: string, id: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: { id, propertyId },
      include: TENANT_INCLUDE,
    });
    if (!tenant) throw new NotFoundException('Tenant not found');
    return presentTenant(tenant);
  }

  async create(userId: string, propertyId: string, dto: CreateTenantDto) {
    const { bedId, roomId, bedNumber, ...stay } = dto;
    const bed = await this.prisma.bed.findFirst({
      where: { room: { propertyId }, ...(bedId ? { id: bedId } : { roomId, bedNumber }) },
      select: { id: true },
    });
    if (!bed) throw invalidFields({ bedNumber: 'Choose a bed in this property' });
    return this.prisma
      .$transaction((tx) => this.startStay(tx, { userId, propertyId, bedId: bed.id, stay }))
      .catch(replaceDuplicate(bedTaken()));
  }

  /** Puts a tenant in a bed. The database allows one current stay per bed. */
  async startStay(
    tx: Prisma.TransactionClient,
    params: { userId: string; propertyId: string; bedId: string; stay: NewStay },
  ) {
    const { userId, propertyId, bedId, stay } = params;
    if (stay.moveOutDate && stay.moveOutDate <= stay.joiningDate) {
      throw invalidFields({ moveOutDate: 'Must be after the joining date' });
    }
    const bed = await tx.bed.findUniqueOrThrow({
      where: { id: bedId },
      include: { room: { select: { name: true } } },
    });
    if (bed.underMaintenance) {
      throw conflict('BED_UNDER_MAINTENANCE', 'This bed is under maintenance');
    }
    const account = await tx.user.findFirst({
      where: { phone: stay.phone, role: UserRole.tenant, deletedAt: null },
      select: { id: true },
    });
    const tenant = await tx.tenant.create({
      data: {
        ...stay,
        propertyId,
        bedId,
        roomName: bed.room.name,
        bedNumber: bed.bedNumber,
        userId: account?.id ?? null,
        status: stay.joiningDate > todayInIndia() ? TenantStatus.upcoming : TenantStatus.active,
      },
      include: TENANT_INCLUDE,
    });
    await this.audit.log(
      {
        actorUserId: userId,
        propertyId,
        action: 'tenant.create',
        entity: 'tenant',
        entityId: tenant.id,
        summary: `Added ${tenant.fullName} to room ${tenant.roomName}, bed ${tenant.bedNumber}`,
      },
      tx,
    );
    return presentTenant(tenant);
  }

  /** The tenant arrived; the stay starts today. */
  async checkIn(userId: string, propertyId: string, id: string) {
    await this.changeStay(propertyId, id, TenantStatus.upcoming, {
      status: TenantStatus.active,
      joiningDate: todayInIndia(),
    });
    return this.logged(userId, propertyId, id, 'tenant.check_in', 'Checked in');
  }

  async setKyc(userId: string, propertyId: string, id: string, kycStatus: KycStatus) {
    await this.get(propertyId, id);
    await this.prisma.tenant.update({ where: { id }, data: { kycStatus } });
    return this.logged(
      userId,
      propertyId,
      id,
      'tenant.kyc',
      `Marked the ID check ${kycStatus} for`,
    );
  }

  async moveOut(userId: string, propertyId: string, id: string, moveOutDate = todayInIndia()) {
    const tenant = await this.get(propertyId, id);
    if (moveOutDate < tenant.joiningDate && tenant.status === TenantStatus.active) {
      throw invalidFields({ moveOutDate: 'Cannot be before the joining date' });
    }
    if (tenant.status === TenantStatus.upcoming) {
      await this.changeStay(propertyId, id, TenantStatus.upcoming, {
        status: TenantStatus.inactive,
        moveOutDate: tenant.joiningDate,
      });
      return this.logged(userId, propertyId, id, 'tenant.cancel', 'Cancelled the booking of');
    }
    const isPlanned = moveOutDate > todayInIndia();
    await this.changeStay(propertyId, id, TenantStatus.active, {
      moveOutDate,
      ...(isPlanned ? {} : { status: TenantStatus.inactive }),
    });
    return this.logged(
      userId,
      propertyId,
      id,
      'tenant.move_out',
      isPlanned ? `Planned move-out on ${moveOutDate} for` : 'Moved out',
    );
  }

  /** Changes a stay only while it is still in the expected state. */
  private async changeStay(
    propertyId: string,
    id: string,
    from: TenantStatus,
    data: Prisma.TenantUpdateManyMutationInput,
  ): Promise<void> {
    const { count } = await this.prisma.tenant.updateMany({
      where: { id, propertyId, status: from },
      data,
    });
    if (count === 0) {
      throw conflict('TENANT_STATE_CHANGED', 'This tenant’s stay has changed. Refresh and retry');
    }
  }

  private async logged(
    userId: string,
    propertyId: string,
    id: string,
    action: string,
    verb: string,
  ) {
    const tenant = await this.get(propertyId, id);
    await this.audit.log({
      actorUserId: userId,
      propertyId,
      action,
      entity: 'tenant',
      entityId: id,
      summary: `${verb} ${tenant.fullName}`,
    });
    return tenant;
  }
}
