import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { conflict, invalidFields, replaceDuplicate } from '../common/utils/errors.util';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import {
  BuildingDto,
  CreateBedDto,
  CreateFloorDto,
  CreateRoomDto,
  UpdateBedDto,
  UpdateFloorDto,
  UpdateRoomDto,
} from './inventory.dto';
import { CURRENT_STAY, presentRoom, ROOM_INCLUDE } from './inventory.presenter';

/** The mobile app has no buildings, so its rooms go into this one. */
const DEFAULT_BUILDING = 'Main Building';

const floorName = (floorNumber: number) =>
  floorNumber === 0 ? 'Ground floor' : `Floor ${floorNumber}`;

const roomNameTaken = () =>
  conflict('ROOM_EXISTS', 'This floor already has a room with that name', {
    name: 'Already used on this floor',
  });

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  createBuilding(propertyId: string, dto: BuildingDto) {
    return this.prisma.building
      .create({ data: { ...dto, propertyId } })
      .catch(replaceDuplicate(invalidFields({ name: 'A building with this name exists' })));
  }

  async updateBuilding(propertyId: string, id: string, dto: BuildingDto) {
    await this.requireBuilding(propertyId, id);
    return this.prisma.building
      .update({ where: { id }, data: dto })
      .catch(replaceDuplicate(invalidFields({ name: 'A building with this name exists' })));
  }

  async createFloor(propertyId: string, dto: CreateFloorDto) {
    await this.requireBuilding(propertyId, dto.buildingId);
    return this.prisma.floor
      .create({ data: dto })
      .catch(replaceDuplicate(invalidFields({ floorNumber: 'This floor already exists' })));
  }

  async updateFloor(propertyId: string, id: string, dto: UpdateFloorDto) {
    await this.requireFloor(propertyId, id);
    return this.prisma.floor
      .update({ where: { id }, data: dto })
      .catch(replaceDuplicate(invalidFields({ floorNumber: 'This floor already exists' })));
  }

  async listRooms(propertyId: string) {
    const rooms = await this.prisma.room.findMany({
      where: { propertyId },
      include: ROOM_INCLUDE,
      orderBy: [{ floor: { floorNumber: 'asc' } }, { name: 'asc' }],
    });
    return rooms.map(presentRoom);
  }

  async createRoom(userId: string, propertyId: string, dto: CreateRoomDto) {
    const { totalBeds, floorId, floorNumber = 0, ...details } = dto;
    if (floorId) await this.requireFloor(propertyId, floorId);

    const room = await this.prisma
      .$transaction(async (tx) => {
        await this.subscriptions.assertRoomForBeds(propertyId, totalBeds, tx);
        const created = await tx.room.create({
          data: {
            ...details,
            propertyId,
            floorId: floorId ?? (await this.mainFloorId(tx, propertyId, floorNumber)),
            beds: {
              create: Array.from({ length: totalBeds }, (_, index) => ({
                bedNumber: index + 1,
                monthlyRent: dto.monthlyRent,
              })),
            },
          },
          include: ROOM_INCLUDE,
        });
        await this.audit.log(
          {
            actorUserId: userId,
            propertyId,
            action: 'room.create',
            entity: 'room',
            entityId: created.id,
            summary: `Added room ${created.name} with ${totalBeds} beds`,
          },
          tx,
        );
        return created;
      })
      .catch(replaceDuplicate(roomNameTaken()));
    return presentRoom(room);
  }

  async updateRoom(propertyId: string, id: string, dto: UpdateRoomDto) {
    const { totalBeds, floorNumber, ...details } = dto;
    const room = await this.prisma
      .$transaction(async (tx) => {
        const current = await tx.room.findFirst({
          where: { id, propertyId },
          include: ROOM_INCLUDE,
        });
        if (!current) throw new NotFoundException('Room not found');

        if (totalBeds !== undefined) await this.resizeRoom(tx, current, totalBeds);
        if (dto.monthlyRent !== undefined && dto.monthlyRent !== current.monthlyRent) {
          // Beds priced differently from their room keep their own rent.
          await tx.bed.updateMany({
            where: { roomId: id, monthlyRent: current.monthlyRent },
            data: { monthlyRent: dto.monthlyRent },
          });
        }
        const isMoving = floorNumber !== undefined && floorNumber !== current.floor.floorNumber;
        return tx.room.update({
          where: { id },
          data: {
            ...details,
            ...(isMoving
              ? { floorId: await this.floorIdIn(tx, current.floor.buildingId, floorNumber) }
              : {}),
          },
          include: ROOM_INCLUDE,
        });
      })
      .catch(replaceDuplicate(roomNameTaken()));
    return presentRoom(room);
  }

  async deleteRoom(userId: string, propertyId: string, id: string): Promise<void> {
    const room = await this.requireRoom(propertyId, id);
    const stays = await this.prisma.tenant.count({
      where: { ...CURRENT_STAY, bed: { roomId: id } },
    });
    if (stays > 0) {
      throw conflict('ROOM_HAS_TENANTS', 'Move out the tenants in this room before deleting it');
    }
    await this.prisma.room.delete({ where: { id } });
    await this.audit.log({
      actorUserId: userId,
      propertyId,
      action: 'room.delete',
      entity: 'room',
      entityId: id,
      summary: `Deleted room ${room.name}`,
    });
  }

  async createBed(propertyId: string, roomId: string, dto: CreateBedDto) {
    await this.requireRoom(propertyId, roomId);
    return this.prisma
      .$transaction(async (tx) => {
        await this.subscriptions.assertRoomForBeds(propertyId, 1, tx);
        return tx.bed.create({ data: { ...dto, roomId } });
      })
      .catch(replaceDuplicate(invalidFields({ bedNumber: 'This room already has that bed' })));
  }

  async updateBed(propertyId: string, id: string, dto: UpdateBedDto) {
    const bed = await this.prisma.bed.findFirst({
      where: { id, room: { propertyId } },
      include: { tenants: { where: CURRENT_STAY, select: { id: true } } },
    });
    if (!bed) throw new NotFoundException('Bed not found');
    if (dto.underMaintenance && bed.tenants.length > 0) {
      throw conflict('BED_IN_USE', 'This bed has a tenant, so it cannot go under maintenance');
    }
    return this.prisma.bed.update({ where: { id }, data: dto });
  }

  /** Adds beds after the highest number, or removes empty beds from the end. */
  private async resizeRoom(
    tx: Prisma.TransactionClient,
    room: Prisma.RoomGetPayload<{ include: typeof ROOM_INCLUDE }>,
    totalBeds: number,
  ): Promise<void> {
    const change = totalBeds - room.beds.length;
    if (change > 0) {
      await this.subscriptions.assertRoomForBeds(room.propertyId, change, tx);
      const highest = Math.max(0, ...room.beds.map((b) => b.bedNumber));
      await tx.bed.createMany({
        data: Array.from({ length: change }, (_, index) => ({
          roomId: room.id,
          bedNumber: highest + index + 1,
          monthlyRent: room.monthlyRent,
        })),
      });
    } else if (change < 0) {
      const removed = room.beds.slice(totalBeds);
      if (removed.some((bed) => bed.tenants.length > 0)) {
        throw conflict('BED_IN_USE', 'A bed you are removing has a tenant', {
          totalBeds: 'Move out the tenants in the last beds first',
        });
      }
      await tx.bed.deleteMany({ where: { id: { in: removed.map((b) => b.id) } } });
    }
  }

  private async mainFloorId(
    tx: Prisma.TransactionClient,
    propertyId: string,
    floorNumber: number,
  ): Promise<string> {
    const building =
      (await tx.building.findFirst({ where: { propertyId }, orderBy: { createdAt: 'asc' } })) ??
      (await tx.building.create({ data: { propertyId, name: DEFAULT_BUILDING } }));
    return this.floorIdIn(tx, building.id, floorNumber);
  }

  private async floorIdIn(tx: Prisma.TransactionClient, buildingId: string, floorNumber: number) {
    const floor = await tx.floor.upsert({
      where: { buildingId_floorNumber: { buildingId, floorNumber } },
      update: {},
      create: { buildingId, floorNumber, name: floorName(floorNumber) },
    });
    return floor.id;
  }

  private async requireBuilding(propertyId: string, id: string): Promise<void> {
    if ((await this.prisma.building.count({ where: { id, propertyId } })) === 0) {
      throw new NotFoundException('Building not found');
    }
  }

  private async requireFloor(propertyId: string, id: string): Promise<void> {
    if ((await this.prisma.floor.count({ where: { id, building: { propertyId } } })) === 0) {
      throw new NotFoundException('Floor not found');
    }
  }

  private async requireRoom(propertyId: string, id: string) {
    const room = await this.prisma.room.findFirst({ where: { id, propertyId } });
    if (!room) throw new NotFoundException('Room not found');
    return room;
  }
}
