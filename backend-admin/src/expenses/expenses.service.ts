import { Injectable, NotFoundException } from '@nestjs/common';
import { Expense } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateExpenseDto, UpdateExpenseDto } from './expenses.dto';

@Injectable()
export class ExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  list(propertyId: string, month: string): Promise<Expense[]> {
    return this.prisma.expense.findMany({
      where: { propertyId, voidedAt: null, expenseDate: { startsWith: `${month}-` } },
      orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async create(userId: string, propertyId: string, dto: CreateExpenseDto): Promise<Expense> {
    const expense = await this.prisma.expense.create({ data: { ...dto, propertyId } });
    await this.logChange(userId, expense, 'create', 'Added expense');
    return expense;
  }

  async update(userId: string, propertyId: string, id: string, dto: UpdateExpenseDto) {
    await this.changeActive(propertyId, id, dto);
    const expense = await this.prisma.expense.findUniqueOrThrow({ where: { id } });
    await this.logChange(userId, expense, 'update', 'Changed expense');
    return expense;
  }

  async void(userId: string, propertyId: string, id: string): Promise<void> {
    await this.changeActive(propertyId, id, { voidedAt: new Date() });
    const expense = await this.prisma.expense.findUniqueOrThrow({ where: { id } });
    await this.logChange(userId, expense, 'void', 'Voided expense');
  }

  private async changeActive(
    propertyId: string,
    id: string,
    data: UpdateExpenseDto & { voidedAt?: Date },
  ): Promise<void> {
    const { count } = await this.prisma.expense.updateMany({
      where: { id, propertyId, voidedAt: null },
      data,
    });
    if (count === 0) throw new NotFoundException('Expense not found');
  }

  private logChange(userId: string, expense: Expense, action: string, verb: string) {
    return this.audit.log({
      actorUserId: userId,
      propertyId: expense.propertyId,
      action: `expense.${action}`,
      entity: 'expense',
      entityId: expense.id,
      summary: `${verb} ${expense.title} (₹${expense.amount.toLocaleString('en-IN')})`,
    });
  }
}
