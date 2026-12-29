import { Prisma } from '@prisma/client';

export const TENANT_INCLUDE = {
  bed: { select: { room: { include: { floor: { select: { floorNumber: true } } } } } },
} satisfies Prisma.TenantInclude;

export type TenantWithBed = Prisma.TenantGetPayload<{ include: typeof TENANT_INCLUDE }>;

export function presentTenant({ bed, ...tenant }: TenantWithBed) {
  return {
    id: tenant.id,
    propertyId: tenant.propertyId,
    userId: tenant.userId,
    fullName: tenant.fullName,
    phone: tenant.phone,
    roomName: tenant.roomName,
    bedNumber: tenant.bedNumber,
    monthlyRent: tenant.monthlyRent,
    securityDeposit: tenant.securityDeposit,
    joiningDate: tenant.joiningDate,
    moveOutDate: tenant.moveOutDate,
    status: tenant.status,
    kycStatus: tenant.kycStatus,
    idType: tenant.idType,
    idLast4: tenant.idLast4,
    emergencyContactName: tenant.emergencyContactName,
    emergencyContactPhone: tenant.emergencyContactPhone,
    /** Null once the room was deleted; `roomName` still says where they stayed. */
    room: bed && {
      id: bed.room.id,
      name: bed.room.name,
      floorNumber: bed.room.floor.floorNumber,
      hasAc: bed.room.hasAc,
    },
    createdAt: tenant.createdAt,
    updatedAt: tenant.updatedAt,
  };
}
