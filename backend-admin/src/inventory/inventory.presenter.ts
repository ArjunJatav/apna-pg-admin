import { Bed, Floor, Prisma, Room, TenantStatus } from '@prisma/client';

export type BedStatus = 'available' | 'reserved' | 'occupied' | 'maintenance';

/** Stays that keep a bed from being given to someone else. */
export const CURRENT_STAY: Prisma.TenantWhereInput = {
  status: { in: [TenantStatus.upcoming, TenantStatus.active] },
};

export const ROOM_INCLUDE = {
  floor: true,
  beds: {
    orderBy: { bedNumber: 'asc' },
    include: { tenants: { where: CURRENT_STAY, select: { status: true } } },
  },
} satisfies Prisma.RoomInclude;

type BedWithStay = Bed & { tenants: { status: TenantStatus }[] };
type RoomWithBeds = Room & { floor: Floor; beds: BedWithStay[] };

export function bedStatus(bed: BedWithStay): BedStatus {
  const stay = bed.tenants[0]?.status;
  if (stay === TenantStatus.active) return 'occupied';
  if (stay === TenantStatus.upcoming) return 'reserved';
  return bed.underMaintenance ? 'maintenance' : 'available';
}

export function presentRoom(room: RoomWithBeds) {
  const beds = room.beds.map((bed) => ({ number: bed.bedNumber, status: bedStatus(bed) }));
  const numbersWith = (...statuses: BedStatus[]) =>
    beds.filter((b) => statuses.includes(b.status)).map((b) => b.number);
  return {
    id: room.id,
    propertyId: room.propertyId,
    floorId: room.floorId,
    floorNumber: room.floor.floorNumber,
    name: room.name,
    hasAc: room.hasAc,
    bathroomType: room.bathroomType,
    amenities: room.amenities,
    monthlyRent: room.monthlyRent,
    totalBeds: beds.length,
    occupiedBeds: numbersWith('occupied', 'reserved'),
    availableBeds: numbersWith('available'),
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  };
}
