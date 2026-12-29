import { Module } from '@nestjs/common';
import { TenantsModule } from '../tenants/tenants.module';
import { InvitesController, PublicInvitesController } from './invites.controller';
import { InvitesService } from './invites.service';

@Module({
  imports: [TenantsModule],
  controllers: [InvitesController, PublicInvitesController],
  providers: [InvitesService],
})
export class InvitesModule {}
