import { IsBoolean, IsOptional } from 'class-validator';

export class UpdatePreferencesDto {
  @IsOptional() @IsBoolean() rentReminders?: boolean;
  @IsOptional() @IsBoolean() complaintAlerts?: boolean;
  @IsOptional() @IsBoolean() inviteAlerts?: boolean;
}
