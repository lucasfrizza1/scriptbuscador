import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { SerperService } from './serper.service';

@Module({
  imports: [HttpModule],
  providers: [SerperService],
  exports: [SerperService],
})
export class SerperModule {}
