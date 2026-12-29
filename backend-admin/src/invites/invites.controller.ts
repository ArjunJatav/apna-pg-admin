import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  StreamableFile,
  UploadedFile,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  CurrentUser,
  JwtUserPayload,
  OwnerOfProperty,
  Public,
} from '../common/decorators/auth.decorators';
import { ImageUpload } from '../uploads/image-upload.decorator';
import type { UploadedImage } from '../uploads/image-store.service';
import { CreateInviteDto, ReviewInviteDto, SubmitApplicationDto } from './invites.dto';
import { InvitesService } from './invites.service';

@ApiTags('Invites')
@OwnerOfProperty()
@Controller('properties/:propertyId/invites')
export class InvitesController {
  constructor(private readonly invites: InvitesService) {}

  @Get()
  list(@Param('propertyId') propertyId: string) {
    return this.invites.list(propertyId);
  }

  @Post()
  create(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId') propertyId: string,
    @Body() dto: CreateInviteDto,
  ) {
    return this.invites.create(user.userId, propertyId, dto);
  }

  @Get(':id/application')
  application(@Param('propertyId') propertyId: string, @Param('id') id: string) {
    return this.invites.getApplication(propertyId, id);
  }

  @Header('Cache-Control', 'no-store')
  @Get(':id/id-document')
  async idDocument(@Param('propertyId') propertyId: string, @Param('id') id: string) {
    const { data, contentType } = await this.invites.readIdDocument(propertyId, id);
    return new StreamableFile(data, { type: contentType });
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':id/id-document')
  deleteIdDocument(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
  ) {
    return this.invites.deleteIdDocument(user.userId, propertyId, id);
  }

  @HttpCode(HttpStatus.OK)
  @Post(':id/approve')
  approve(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
  ) {
    return this.invites.approve(user.userId, propertyId, id);
  }

  @HttpCode(HttpStatus.OK)
  @Post(':id/review')
  review(
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: ReviewInviteDto,
  ) {
    return this.invites.review(propertyId, id, dto);
  }
}

/** Opened from the link in WhatsApp; the token is the only key. */
@ApiTags('Invites')
@Public()
@Throttle({ default: { limit: 30, ttl: 60_000 } })
@Controller('invites/by-token/:token')
export class PublicInvitesController {
  constructor(private readonly invites: InvitesService) {}

  @Get()
  get(@Param('token') token: string) {
    return this.invites.getByToken(token);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('application')
  submit(@Param('token') token: string, @Body() dto: SubmitApplicationDto) {
    return this.invites.submit(token, dto);
  }

  @ImageUpload()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('id-document')
  uploadIdDocument(@Param('token') token: string, @UploadedFile() file?: UploadedImage) {
    return this.invites.attachIdDocument(token, file);
  }
}
