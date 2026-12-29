import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { MonthDto } from '../billing/billing.dto';
import {
  CurrentUser,
  Idempotent,
  JwtUserPayload,
  OwnerOfProperty,
} from '../common/decorators/auth.decorators';
import { CreateExpenseDto, UpdateExpenseDto } from './expenses.dto';
import { ExpensesService } from './expenses.service';

@ApiTags('Expenses')
@OwnerOfProperty()
@Controller('properties/:propertyId/expenses')
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get()
  list(@Param('propertyId') propertyId: string, @Query() query: MonthDto) {
    return this.expenses.list(propertyId, query.month);
  }

  @Idempotent()
  @Post()
  create(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId') propertyId: string,
    @Body() dto: CreateExpenseDto,
  ) {
    return this.expenses.create(user.userId, propertyId, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: UpdateExpenseDto,
  ) {
    return this.expenses.update(user.userId, propertyId, id, dto);
  }

  /** Voids the expense; it stays on record. */
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':id')
  void(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
  ) {
    return this.expenses.void(user.userId, propertyId, id);
  }
}
