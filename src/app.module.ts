import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration';
import { SerperModule } from './serper/serper.module';
import { SitemapModule } from './sitemap/sitemap.module';
import { RankingsModule } from './rankings/rankings.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    SerperModule,
    SitemapModule,
    RankingsModule,
  ],
})
export class AppModule {}
