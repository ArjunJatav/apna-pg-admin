import { Injectable, NotFoundException } from '@nestjs/common';
import { Property, PropertyStatus, TenantStatus } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { conflict } from '../common/utils/errors.util';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { CreatePropertyDto, UpdatePropertyDto } from './properties.dto';

@Injectable()
export class PropertiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  list(ownerId: string, includeArchived: boolean): Promise<Property[]> {
    return this.prisma.property.findMany({
      where: { ownerId, ...(includeArchived ? {} : { status: PropertyStatus.active }) },
      orderBy: { createdAt: 'asc' },
    });
  }

  async create(ownerId: string, dto: CreatePropertyDto): Promise<Property> {
    const property = await this.prisma.property.create({ data: { ...dto, ownerId } });
    await this.audit.log({
      actorUserId: ownerId,
      propertyId: property.id,
      action: 'property.create',
      entity: 'property',
      entityId: property.id,
      summary: `Added property ${property.name}`,
    });
    return property;
  }

  update(propertyId: string, dto: UpdatePropertyDto): Promise<Property> {
    return this.prisma.property.update({ where: { id: propertyId }, data: dto });
  }

  async archive(ownerId: string, propertyId: string): Promise<Property> {
    await this.requireOwned(ownerId, propertyId);
    const tenants = await this.prisma.tenant.count({
      where: { propertyId, status: { in: [TenantStatus.active, TenantStatus.upcoming] } },
    });
    if (tenants > 0) {
      throw conflict(
        'PROPERTY_HAS_TENANTS',
        'Move out all tenants before you archive this property',
      );
    }
    return this.setStatus(ownerId, propertyId, PropertyStatus.archived);
  }

  /** Archived beds do not count towards the plan, so restoring checks the limit. */
  async restore(ownerId: string, propertyId: string): Promise<Property> {
    const property = await this.requireOwned(ownerId, propertyId);
    if (property.status === PropertyStatus.active) return property;
    await this.prisma.$transaction(async (tx) => {
      const beds = await tx.bed.count({ where: { room: { propertyId } } });
      await this.subscriptions.assertRoomForBeds(propertyId, beds, tx);
    });
    return this.setStatus(ownerId, propertyId, PropertyStatus.active);
  }

  private async setStatus(ownerId: string, id: string, status: PropertyStatus) {
    const property = await this.prisma.property.update({ where: { id }, data: { status } });
    const verb = status === PropertyStatus.archived ? 'Archived' : 'Restored';
    await this.audit.log({
      actorUserId: ownerId,
      propertyId: id,
      action: `property.${status}`,
      entity: 'property',
      entityId: id,
      summary: `${verb} property ${property.name}`,
    });
    return property;
  }

  private async requireOwned(ownerId: string, id: string): Promise<Property> {
    const property = await this.prisma.property.findFirst({ where: { id, ownerId } });
    if (!property) throw new NotFoundException('Property not found');
    return property;
  }
}
