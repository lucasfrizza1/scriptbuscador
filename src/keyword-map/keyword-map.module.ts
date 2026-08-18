import { Module } from '@nestjs/common';
import { KeywordMapService } from './keyword-map.service';

@Module({
  providers: [KeywordMapService],
  exports: [KeywordMapService],
})
export class KeywordMapModule {}
