import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { CurrentUser, JwtUserPayload } from '../common/decorators/auth.decorators';
import { Trim } from '../common/utils/transform.util';
import { PrismaService } from '../prisma/prisma.service';

class CreateTicketDto {
  @Trim() @IsString() @MinLength(3) @MaxLength(120) subject!: string;
  @Trim() @IsString() @MinLength(5) @MaxLength(2000) body!: string;
}

const TICKET_FIELDS = {
  id: true,
  subject: true,
  body: true,
  status: true,
  replyNote: true,
  createdAt: true,
  updatedAt: true,
};

@ApiTags('Support')
@ApiBearerAuth()
@Controller('support/tickets')
export class SupportController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list(@CurrentUser() user: JwtUserPayload) {
    return this.prisma.supportTicket.findMany({
      where: { userId: user.userId },
      orderBy: { createdAt: 'desc' },
      select: TICKET_FIELDS,
    });
  }

  @Post()
  create(@CurrentUser() user: JwtUserPayload, @Body() dto: CreateTicketDto) {
    return this.prisma.supportTicket.create({
      data: { ...dto, userId: user.userId },
      select: TICKET_FIELDS,
    });
  }
}
