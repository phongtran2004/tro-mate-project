import { Module } from '@nestjs/common';
import { DiscoveryModule } from '../discovery/discovery.module';
import { RoomOccupancyService } from './occupancy/room-occupancy.service';
import { PropertiesController } from './properties.controller';
import { PropertiesService } from './properties.service';
@Module({
  imports: [DiscoveryModule],
  controllers: [PropertiesController],
  providers: [PropertiesService, RoomOccupancyService],
  exports: [PropertiesService, RoomOccupancyService],
})
export class PropertiesModule {}
