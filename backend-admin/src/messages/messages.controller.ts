import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { OwnerOfProperty } from '../common/decorators/auth.decorators';
import { IsIndianPhone } from '../common/utils/phone.util';
import { Trim } from '../common/utils/transform.util';
import { PrismaService } from '../prisma/prisma.service';

class LogMessageDto {
  @IsIndianPhone() recipientPhone!: string;
  @Trim() @IsString() @MinLength(2) @MaxLength(80) templateName!: string;
}

const RECENT_COUNT = 50;

/** WhatsApp messages the owner opened from the panel or the app. */
@ApiTags('Messages')
@OwnerOfProperty()
@Controller('properties/:propertyId/messages')
export class MessagesController {
  constructor(private readonly prisma: PrismaService) {}

  /** The latest ones, newest first. */
  @Get()
  list(@Param('propertyId') propertyId: string) {
    return this.prisma.messageLog.findMany({
      where: { propertyId },
      orderBy: { createdAt: 'desc' },
      take: RECENT_COUNT,
    });
  }

  @Post()
  log(@Param('propertyId') propertyId: string, @Body() dto: LogMessageDto) {
    return this.prisma.messageLog.create({ data: { ...dto, propertyId } });
  }
}
