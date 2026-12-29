import { InviteStatus, Prisma, TenantApplication, TenantInvite } from '@prisma/client';

export const PUBLIC_INVITE_INCLUDE = {
  property: { select: { name: true, address: true, city: true, rules: true, ownerId: true } },
  room: {
    select: { id: true, name: true, hasAc: true, floor: { select: { floorNumber: true } } },
  },
  application: true,
} satisfies Prisma.TenantInviteInclude;

export type InviteWithDetails = Prisma.TenantInviteGetPayload<{
  include: typeof PUBLIC_INVITE_INCLUDE;
}>;

const CLOSED: InviteStatus[] = [InviteStatus.approved, InviteStatus.rejected];

/** A sent invite past its date reads as expired even before the nightly job. */
export function currentStatus(invite: Pick<TenantInvite, 'status' | 'expiresAt'>): InviteStatus {
  const isPending = !CLOSED.includes(invite.status) && invite.status !== InviteStatus.submitted;
  return isPending && invite.expiresAt < new Date() ? InviteStatus.expired : invite.status;
}

export function presentInvite(invite: TenantInvite & { room: { id: string; name: string } }) {
  return {
    id: invite.id,
    propertyId: invite.propertyId,
    roomId: invite.roomId,
    token: invite.token,
    tenantName: invite.tenantName,
    tenantPhone: invite.tenantPhone,
    monthlyRent: invite.monthlyRent,
    securityDeposit: invite.securityDeposit,
    joiningDate: invite.joiningDate,
    status: currentStatus(invite),
    expiresAt: invite.expiresAt,
    reviewNotes: invite.reviewNotes,
    createdAt: invite.createdAt,
    updatedAt: invite.updatedAt,
    room: { id: invite.room.id, name: invite.room.name },
  };
}

export function presentPublicInvite(invite: InviteWithDetails) {
  const { ownerId: _ownerId, ...property } = invite.property;
  return {
    ...presentInvite(invite),
    property,
    room: {
      id: invite.room.id,
      name: invite.room.name,
      hasAc: invite.room.hasAc,
      floorNumber: invite.room.floor.floorNumber,
    },
  };
}

export function presentApplication({ idFrontFile, ...application }: TenantApplication) {
  return { ...application, hasIdDocument: idFrontFile !== null };
}
