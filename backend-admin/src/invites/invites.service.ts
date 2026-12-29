import { GoneException, Injectable, NotFoundException } from '@nestjs/common';
import { InviteStatus, NotificationKind, Prisma, TenantInvite } from '@prisma/client';
import { randomBytes } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { conflict, invalidFields, replaceDuplicate } from '../common/utils/errors.util';
import { DAY_MS } from '../config/env';
import { CURRENT_STAY } from '../inventory/inventory.presenter';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { TenantsService } from '../tenants/tenants.service';
import { ImageStore, UploadedImage } from '../uploads/image-store.service';
import { CreateInviteDto, ReviewInviteDto, SubmitApplicationDto } from './invites.dto';
import {
  currentStatus,
  presentApplication,
  presentInvite,
  presentPublicInvite,
  PUBLIC_INVITE_INCLUDE,
} from './invites.presenter';

const INVITE_DAYS = 7;
const ROOM = { room: { select: { id: true, name: true } } } satisfies Prisma.TenantInviteInclude;

/** States in which the tenant may still fill in the form. */
const FILLABLE: InviteStatus[] = [
  InviteStatus.sent,
  InviteStatus.opened,
  InviteStatus.changes_requested,
];

const noBeds = () => conflict('NO_AVAILABLE_BEDS', 'This room has no free bed');

@Injectable()
export class InvitesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenants: TenantsService,
    private readonly images: ImageStore,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  // ------------------------------------------------------------------- owner

  async list(propertyId: string) {
    const invites = await this.prisma.tenantInvite.findMany({
      where: { propertyId },
      include: ROOM,
      orderBy: { createdAt: 'desc' },
    });
    return invites.map(presentInvite);
  }

  async create(userId: string, propertyId: string, dto: CreateInviteDto) {
    const room = await this.prisma.room.count({ where: { id: dto.roomId, propertyId } });
    if (room === 0) throw invalidFields({ roomId: 'Choose a room in this property' });
    const invite = await this.prisma.tenantInvite.create({
      data: {
        ...dto,
        propertyId,
        token: randomBytes(24).toString('base64url'),
        expiresAt: new Date(Date.now() + INVITE_DAYS * DAY_MS),
      },
      include: ROOM,
    });
    await this.audit.log({
      actorUserId: userId,
      propertyId,
      action: 'invite.create',
      entity: 'invite',
      entityId: invite.id,
      summary: `Invited ${invite.tenantName}`,
    });
    return presentInvite(invite);
  }

  async getApplication(propertyId: string, inviteId: string) {
    const { application } = await this.requireInvite(propertyId, inviteId);
    return { application: application && presentApplication(application) };
  }

  async readIdDocument(propertyId: string, inviteId: string) {
    const { application } = await this.requireInvite(propertyId, inviteId);
    if (!application?.idFrontFile) throw new NotFoundException('Document not found');
    return this.images.readPrivate(application.idFrontFile);
  }

  async deleteIdDocument(userId: string, propertyId: string, inviteId: string): Promise<void> {
    const { application, tenantName } = await this.requireInvite(propertyId, inviteId);
    if (!application?.idFrontFile) return;
    await this.images.deletePrivate(application.idFrontFile);
    await this.prisma.tenantApplication.update({
      where: { id: application.id },
      data: { idFrontFile: null },
    });
    await this.audit.log({
      actorUserId: userId,
      propertyId,
      action: 'invite.delete_document',
      entity: 'invite',
      entityId: inviteId,
      summary: `Deleted the ID photo of ${tenantName}`,
    });
  }

  /** Accepts the application and gives the tenant the first free bed. */
  async approve(userId: string, propertyId: string, inviteId: string) {
    const invite = await this.requireInvite(propertyId, inviteId);
    if (invite.status !== InviteStatus.submitted) {
      throw conflict('INVITE_NOT_SUBMITTED', 'The tenant has not sent their details yet');
    }
    const { application } = invite;
    if (!application) throw new NotFoundException('Application not found');

    return this.prisma
      .$transaction(async (tx) => {
        await this.moveStatus(tx, inviteId, [InviteStatus.submitted], {
          status: InviteStatus.approved,
        });
        const bed = await tx.bed.findFirst({
          where: {
            roomId: invite.roomId,
            underMaintenance: false,
            tenants: { none: CURRENT_STAY },
          },
          orderBy: { bedNumber: 'asc' },
          select: { id: true },
        });
        if (!bed) throw noBeds();
        return this.tenants.startStay(tx, {
          userId,
          propertyId,
          bedId: bed.id,
          stay: {
            fullName: application.fullName,
            phone: application.phone,
            monthlyRent: invite.monthlyRent,
            securityDeposit: invite.securityDeposit,
            joiningDate: invite.joiningDate,
            idType: application.idType,
            idLast4: application.idLast4,
            emergencyContactName: application.emergencyName,
            emergencyContactPhone: application.emergencyPhone,
          },
        });
      })
      .catch(replaceDuplicate(noBeds()));
  }

  async review(propertyId: string, inviteId: string, dto: ReviewInviteDto) {
    await this.requireInvite(propertyId, inviteId);
    const isReopened = dto.status === InviteStatus.changes_requested;
    await this.moveStatus(
      this.prisma,
      inviteId,
      isReopened ? [InviteStatus.submitted] : [...FILLABLE, InviteStatus.submitted],
      {
        status: dto.status,
        reviewNotes: dto.reviewNotes ?? null,
        // A tenant asked for changes gets the full time again.
        ...(isReopened ? { expiresAt: new Date(Date.now() + INVITE_DAYS * DAY_MS) } : {}),
      },
    );
    return presentInvite(await this.requireInvite(propertyId, inviteId));
  }

  // ------------------------------------------------- tenant, through the link

  async getByToken(token: string) {
    const invite = await this.requireByToken(token);
    if (invite.status === InviteStatus.sent && currentStatus(invite) === InviteStatus.sent) {
      await this.prisma.tenantInvite.updateMany({
        where: { id: invite.id, status: InviteStatus.sent },
        data: { status: InviteStatus.opened },
      });
      invite.status = InviteStatus.opened;
    }
    return presentPublicInvite(invite);
  }

  async submit(token: string, dto: SubmitApplicationDto): Promise<void> {
    const { consentAccepted: _consent, ...details } = dto;
    const invite = await this.requireFillable(token);
    await this.prisma.$transaction(async (tx) => {
      await this.moveStatus(tx, invite.id, FILLABLE, { status: InviteStatus.submitted });
      await tx.tenantApplication.upsert({
        where: { inviteId: invite.id },
        update: { ...details, submittedAt: new Date() },
        create: { ...details, inviteId: invite.id },
      });
    });
    await this.notifications.notify([invite.property.ownerId], {
      kind: NotificationKind.invite,
      title: 'New tenant details',
      body: `${dto.fullName} sent their details for ${invite.property.name}`,
    });
  }

  /** The ID photo is sent after the details, and only for this application. */
  async attachIdDocument(token: string, file: UploadedImage | undefined): Promise<void> {
    const invite = await this.requireByToken(token);
    if (invite.status !== InviteStatus.submitted || !invite.application) {
      throw conflict('INVITE_NOT_SUBMITTED', 'Send your details before the photo');
    }
    const previous = invite.application.idFrontFile;
    const idFrontFile = await this.images.savePrivate(file);
    await this.prisma.tenantApplication.update({
      where: { id: invite.application.id },
      data: { idFrontFile },
    });
    if (previous) await this.images.deletePrivate(previous);
  }

  /** Changes the status only from one of the expected ones. */
  private async moveStatus(
    db: Prisma.TransactionClient,
    id: string,
    from: InviteStatus[],
    data: Prisma.TenantInviteUpdateManyMutationInput,
  ): Promise<void> {
    const { count } = await db.tenantInvite.updateMany({
      where: { id, status: { in: from } },
      data,
    });
    if (count === 0) {
      throw conflict('INVITE_STATE_CHANGED', 'This invite has changed. Refresh and try again');
    }
  }

  private async requireInvite(propertyId: string, id: string) {
    const invite = await this.prisma.tenantInvite.findFirst({
      where: { id, propertyId },
      include: { ...ROOM, application: true },
    });
    if (!invite) throw new NotFoundException('Invite not found');
    return invite;
  }

  private async requireByToken(token: string) {
    const invite = await this.prisma.tenantInvite.findUnique({
      where: { token },
      include: PUBLIC_INVITE_INCLUDE,
    });
    if (!invite) throw new NotFoundException('This invite link is not valid');
    this.assertNotExpired(invite);
    return invite;
  }

  private async requireFillable(token: string) {
    const invite = await this.requireByToken(token);
    if (!FILLABLE.includes(invite.status)) {
      throw conflict('ALREADY_SUBMITTED', 'You have already sent your details');
    }
    return invite;
  }

  private assertNotExpired(invite: TenantInvite): void {
    if (currentStatus(invite) === InviteStatus.expired) {
      throw new GoneException({
        code: 'INVITE_EXPIRED',
        message: 'This invite link has expired. Ask the owner for a new one',
      });
    }
  }
}
