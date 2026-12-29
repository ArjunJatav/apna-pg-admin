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
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, JwtUserPayload, OwnerOfProperty } from '../common/decorators/auth.decorators';
import {
  BuildingDto,
  CreateBedDto,
  CreateFloorDto,
  CreateRoomDto,
  UpdateBedDto,
  UpdateFloorDto,
  UpdateRoomDto,
} from './inventory.dto';
import { InventoryService } from './inventory.service';

@ApiTags('Rooms & beds')
@OwnerOfProperty()
@Controller('properties/:propertyId')
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Post('buildings')
  createBuilding(@Param('propertyId') propertyId: string, @Body() dto: BuildingDto) {
    return this.inventory.createBuilding(propertyId, dto);
  }

  @Patch('buildings/:id')
  updateBuilding(
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: BuildingDto,
  ) {
    return this.inventory.updateBuilding(propertyId, id, dto);
  }

  @Post('floors')
  createFloor(@Param('propertyId') propertyId: string, @Body() dto: CreateFloorDto) {
    return this.inventory.createFloor(propertyId, dto);
  }

  @Patch('floors/:id')
  updateFloor(
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: UpdateFloorDto,
  ) {
    return this.inventory.updateFloor(propertyId, id, dto);
  }

  @Get('rooms')
  listRooms(@Param('propertyId') propertyId: string) {
    return this.inventory.listRooms(propertyId);
  }

  @Post('rooms')
  createRoom(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId') propertyId: string,
    @Body() dto: CreateRoomDto,
  ) {
    return this.inventory.createRoom(user.userId, propertyId, dto);
  }

  @Patch('rooms/:id')
  updateRoom(
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: UpdateRoomDto,
  ) {
    return this.inventory.updateRoom(propertyId, id, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('rooms/:id')
  deleteRoom(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
  ) {
    return this.inventory.deleteRoom(user.userId, propertyId, id);
  }

  @Post('rooms/:roomId/beds')
  createBed(
    @Param('propertyId') propertyId: string,
    @Param('roomId') roomId: string,
    @Body() dto: CreateBedDto,
  ) {
    return this.inventory.createBed(propertyId, roomId, dto);
  }

  @Patch('beds/:id')
  updateBed(
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: UpdateBedDto,
  ) {
    return this.inventory.updateBed(propertyId, id, dto);
  }
}
