import { Module } from '@nestjs/common';
import { PropertiesModule } from '../properties/properties.module';
import { FavoritesController } from './favorites/favorites.controller';
import { FavoritesService } from './favorites/favorites.service';
import { InteractionsController } from './interactions/interactions.controller';
import { InteractionsService } from './interactions/interactions.service';
import { LeadsController } from './leads/leads.controller';
import { LeadsService } from './leads/leads.service';
import { AppointmentAutomationService } from './leads/appointment-automation.service';
import { NotificationsController } from './notifications/notifications.controller';
import { NotificationsService } from './notifications/notifications.service';
import { PreferencesController } from './preferences/preferences.controller';
import { PreferencesService } from './preferences/preferences.service';
import { ReportsController } from './reports/reports.controller';
import { ReportsService } from './reports/reports.service';

@Module({
  imports: [PropertiesModule],
  controllers: [
    FavoritesController,
    LeadsController,
    InteractionsController,
    PreferencesController,
    NotificationsController,
    ReportsController,
  ],
  providers: [
    FavoritesService,
    LeadsService,
    AppointmentAutomationService,
    InteractionsService,
    PreferencesService,
    NotificationsService,
    ReportsService,
  ],
})
export class EngagementModule {}
