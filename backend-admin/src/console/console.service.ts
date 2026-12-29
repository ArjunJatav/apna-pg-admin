import { Injectable } from '@nestjs/common';
import { TenantStatus, UserRole } from '@prisma/client';
import { invoiceBalance, invoiceStatus } from '../billing/invoice.rules';
import { addMonths, currentMonth } from '../common/utils/date.util';
import { bedStatus, ROOM_INCLUDE } from '../inventory/inventory.presenter';
import { PrismaService } from '../prisma/prisma.service';

const HISTORY_MONTHS = 24;
const RECENT_ITEMS = 200;

/** One owner's data, or the whole platform when `ownerId` is left out. */
export interface ConsoleScope {
  ownerId?: string;
}

/** Everything the web console shows, in one read. */
@Injectable()
export class ConsoleService {
  constructor(private readonly prisma: PrismaService) {}

  async getDataset({ ownerId }: ConsoleScope) {
    const firstMonth = addMonths(`${currentMonth()}-01`, -HISTORY_MONTHS).slice(0, 7);
    const ofOwner = { property: { ownerId } };

    const [owners, properties, buildings, floors, rooms, tenants, invoices, payments] =
      await Promise.all([
        this.prisma.user.findMany({
          where: { id: ownerId, role: UserRole.owner, deletedAt: null },
          include: { subscription: { include: { plan: true } } },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.property.findMany({
          where: { ownerId },
          include: { owner: { select: { name: true } } },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.building.findMany({ where: ofOwner, orderBy: { createdAt: 'asc' } }),
        this.prisma.floor.findMany({
          where: { building: ofOwner },
          orderBy: { floorNumber: 'asc' },
        }),
        this.prisma.room.findMany({
          where: ofOwner,
          include: ROOM_INCLUDE,
          orderBy: { name: 'asc' },
        }),
        this.prisma.tenant.findMany({ where: ofOwner, orderBy: { createdAt: 'desc' } }),
        this.prisma.rentInvoice.findMany({
          where: { ...ofOwner, billingMonth: { gte: firstMonth } },
          orderBy: [{ billingMonth: 'desc' }, { createdAt: 'desc' }],
        }),
        this.prisma.rentPayment.findMany({
          where: {
            voidedAt: null,
            invoice: ofOwner,
            receivedAt: { gte: new Date(`${firstMonth}-01`) },
          },
          include: { invoice: { select: { propertyId: true } } },
          orderBy: { receivedAt: 'desc' },
        }),
      ]);
    const [expenses, complaints, messages, activity] = await Promise.all([
      this.prisma.expense.findMany({
        where: { ...ofOwner, expenseDate: { gte: `${firstMonth}-01` } },
        orderBy: { expenseDate: 'desc' },
      }),
      this.prisma.complaint.findMany({ where: ofOwner, orderBy: { createdAt: 'desc' } }),
      this.prisma.messageLog.findMany({
        where: ofOwner,
        orderBy: { createdAt: 'desc' },
        take: RECENT_ITEMS,
      }),
      this.prisma.auditLog.findMany({
        where: { propertyId: { not: null }, ...ofOwner },
        orderBy: { createdAt: 'desc' },
        take: RECENT_ITEMS,
      }),
    ]);

    const propertyName = new Map(properties.map((p) => [p.id, p.name]));
    const tenantName = new Map(tenants.map((t) => [t.id, t.fullName]));
    const nameOf = (propertyId: string) => propertyName.get(propertyId) ?? '';
    const bedsIn = (propertyId: string) =>
      rooms.filter((r) => r.propertyId === propertyId).reduce((sum, r) => sum + r.beds.length, 0);
    const activeIn = (propertyId: string) =>
      tenants.filter((t) => t.propertyId === propertyId && t.status === TenantStatus.active);

    const propertyRows = properties.map(({ owner, ...property }) => {
      const active = activeIn(property.id);
      return {
        id: property.id,
        ownerId: property.ownerId,
        ownerName: owner.name,
        name: property.name,
        city: property.city,
        address: property.address,
        pincode: property.pincode,
        description: property.description,
        pgType: property.pgType,
        rules: property.rules ?? '',
        checkInTime: property.checkInTime,
        checkOutTime: property.checkOutTime,
        amenities: property.amenities,
        latitude: property.latitude,
        longitude: property.longitude,
        totalBeds: bedsIn(property.id),
        occupiedBeds: active.length,
        monthlyRevenue: active.reduce((sum, t) => sum + t.monthlyRent, 0),
        status: property.status,
      };
    });

    return {
      properties: propertyRows,
      owners: owners.map((owner) => {
        const owned = propertyRows.filter((p) => p.ownerId === owner.id);
        return {
          id: owner.id,
          name: owner.name,
          phone: owner.phone,
          email: owner.email,
          accountStatus: owner.status,
          propertiesCount: owned.length,
          totalBeds: owned.reduce((sum, p) => sum + p.totalBeds, 0),
          plan: owner.subscription?.plan.name ?? '',
          subscriptionStatus: owner.subscription?.status ?? 'active',
          currentPeriodEnd: owner.subscription?.currentPeriodEnd ?? null,
        };
      }),
      buildings: buildings.map(({ id, propertyId, name, notes }) => ({
        id,
        propertyId,
        name,
        notes,
      })),
      floors: floors.map(({ id, buildingId, floorNumber, name }) => ({
        id,
        buildingId,
        floorNumber,
        name,
      })),
      rooms: rooms.map((room) => ({
        id: room.id,
        floorId: room.floorId,
        roomNumber: room.name,
        bedCount: room.beds.length,
        bathroomType: room.bathroomType,
        hasAc: room.hasAc,
        monthlyRent: room.monthlyRent,
        amenities: room.amenities,
      })),
      beds: rooms.flatMap((room) =>
        room.beds.map((bed) => ({
          id: bed.id,
          roomId: room.id,
          bedNumber: String(bed.bedNumber),
          monthlyRent: bed.monthlyRent,
          status: bedStatus(bed),
        })),
      ),
      tenants: tenants.map((t) => ({
        id: t.id,
        propertyId: t.propertyId,
        bedId: t.bedId,
        name: t.fullName,
        phone: t.phone,
        propertyName: nameOf(t.propertyId),
        roomBed: `${t.roomName} · Bed ${t.bedNumber}`,
        monthlyRent: t.monthlyRent,
        status: t.status,
        checkInDate: t.joiningDate,
        checkOutDate: t.moveOutDate,
        kycStatus: t.kycStatus,
        idMasked: t.idLast4 ? `${t.idType ?? 'ID'} •••• ${t.idLast4}` : '',
      })),
      invoices: invoices.map((invoice) => ({
        id: invoice.id,
        propertyId: invoice.propertyId,
        tenantId: invoice.tenantId,
        tenantName: tenantName.get(invoice.tenantId) ?? '',
        propertyName: nameOf(invoice.propertyId),
        billingMonth: invoice.billingMonth,
        rent: invoice.rentAmount,
        electricity: invoice.electricityAmount,
        mess: invoice.messAmount,
        lateFee: invoice.lateFee,
        paidAmount: invoice.paidAmount,
        balanceDue: invoiceBalance(invoice),
        dueDate: invoice.dueDate,
        status: invoiceStatus(invoice),
      })),
      payments: payments.map((payment) => ({
        id: payment.id,
        invoiceId: payment.invoiceId,
        propertyId: payment.invoice.propertyId,
        amount: payment.amount,
        method: payment.mode,
        reference: payment.reference,
        receiptNumber: payment.receiptNumber,
        receivedAt: payment.receivedAt,
      })),
      expenses: expenses.map((expense) => ({
        id: expense.id,
        propertyId: expense.propertyId,
        category: expense.category,
        description: expense.title,
        amount: expense.amount,
        expenseDate: expense.expenseDate,
        status: expense.voidedAt ? ('voided' as const) : ('active' as const),
        voidedAt: expense.voidedAt,
      })),
      complaints: complaints.map((complaint) => ({
        id: complaint.id,
        propertyId: complaint.propertyId,
        propertyName: nameOf(complaint.propertyId),
        tenantName: tenantName.get(complaint.tenantId) ?? '',
        title: complaint.title,
        description: complaint.description,
        category: complaint.category,
        photoUrl: complaint.photoUrl,
        ownerNotes: complaint.ownerNotes,
        status: complaint.status,
        createdAt: complaint.createdAt,
      })),
      whatsAppLogs: messages.map((message) => ({
        id: message.id,
        propertyId: message.propertyId,
        recipientPhone: message.recipientPhone,
        templateName: message.templateName,
        propertyName: nameOf(message.propertyId),
        createdAt: message.createdAt,
      })),
      activities: activity.map((entry) => ({
        id: entry.id,
        propertyId: entry.propertyId ?? '',
        title: entry.summary,
        details: nameOf(entry.propertyId ?? ''),
        occurredAt: entry.createdAt,
      })),
    };
  }
}
