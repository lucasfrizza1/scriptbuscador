import { Module } from '@nestjs/common';
import { RankingsController } from './rankings.controller';
import { RankingsService } from './rankings.service';
import { SerperModule } from '../serper/serper.module';
import { SitemapModule } from '../sitemap/sitemap.module';

@Module({
  imports: [SerperModule, SitemapModule],
  controllers: [RankingsController],
  providers: [RankingsService],
})
export class RankingsModule {}
