import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditEntry {
  actorUserId?: string;
  actorAdminId?: string;
  propertyId?: string;
  /** Dotted, like `tenant.create`. */
  action: string;
  entity: string;
  entityId?: string;
  /** Shown to people in the activity feed. */
  summary: string;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  /** Pass a transaction client to record the entry only if the change commits. */
  async log(entry: AuditEntry, db: Prisma.TransactionClient = this.prisma): Promise<void> {
    await db.auditLog.create({ data: entry });
  }
}
