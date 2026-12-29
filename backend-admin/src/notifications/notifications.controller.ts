import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, JwtUserPayload } from '../common/decorators/auth.decorators';
import { UpdatePreferencesDto } from './notifications.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller()
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('notifications')
  list(@CurrentUser() user: JwtUserPayload) {
    return this.notifications.list(user.userId);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('notifications/read-all')
  markAllRead(@CurrentUser() user: JwtUserPayload) {
    return this.notifications.markAllRead(user.userId);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('notifications/:id/read')
  markRead(@CurrentUser() user: JwtUserPayload, @Param('id') id: string) {
    return this.notifications.markRead(user.userId, id);
  }

  @Get('me/preferences')
  preferences(@CurrentUser() user: JwtUserPayload) {
    return this.notifications.getPreferences(user.userId);
  }

  @Patch('me/preferences')
  updatePreferences(@CurrentUser() user: JwtUserPayload, @Body() dto: UpdatePreferencesDto) {
    return this.notifications.updatePreferences(user.userId, dto);
  }
}
