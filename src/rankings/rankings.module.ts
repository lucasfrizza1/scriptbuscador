import { Module } from '@nestjs/common';
import { RankingsController } from './rankings.controller';
import { RankingsService } from './rankings.service';
import { HistoryService } from './history.service';
import { SerperModule } from '../serper/serper.module';
import { SitemapModule } from '../sitemap/sitemap.module';
import { KeywordMapModule } from '../keyword-map/keyword-map.module';

@Module({
  imports: [SerperModule, SitemapModule, KeywordMapModule],
  controllers: [RankingsController],
  providers: [RankingsService, HistoryService],
})
export class RankingsModule {}
