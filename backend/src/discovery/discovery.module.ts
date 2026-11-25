import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DiscoveryController } from './discovery.controller';
import { DiscoveryService } from './discovery.service';
import { MatchAlertService } from './match-alert/match-alert.service';
import { PriceInsightService } from './pricing/price-insight.service';
import { RecommendationService } from './recommendation/recommendation.service';
import { ListingSnapshotService } from './snapshot/listing-snapshot.service';
import { BehaviorTrackingService } from './tracking/behavior-tracking.service';
import { TrackingController } from './tracking/tracking.controller';

@Module({
  imports: [AuthModule],
  controllers: [DiscoveryController, TrackingController],
  providers: [DiscoveryService, BehaviorTrackingService, ListingSnapshotService, RecommendationService, PriceInsightService, MatchAlertService],
  exports: [BehaviorTrackingService, ListingSnapshotService, RecommendationService, PriceInsightService],
})
export class DiscoveryModule {}
