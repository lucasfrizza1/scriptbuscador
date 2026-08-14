import { BadRequestException, Body, Controller, Post } from '@nestjs/common';
import { RankingsService } from './rankings.service';
import { SitemapService } from '../sitemap/sitemap.service';
import { CheckUrlDto } from './dto/check-url.dto';
import { CheckUrlsDto } from './dto/check-urls.dto';
import { CheckAllDto } from './dto/check-all.dto';

@Controller('rankings')
export class RankingsController {
  constructor(
    private readonly rankingsService: RankingsService,
    private readonly sitemapService: SitemapService,
  ) {}

  /**
   * Chequea UNA url contra una o varias queries.
   * POST /rankings/url
   * { "url": "https://motozuni.com/motos/zanella", "queries": ["motos zanella precio"] }
   */
  @Post('url')
  checkUrl(@Body() dto: CheckUrlDto) {
    return this.rankingsService.checkShared([dto.url], dto.queries, dto);
  }

  /**
   * Chequea varias urls. Dos modos:
   *  a) { "urls": [...], "queries": [...] }  -> mismo set de queries para todas (dedupe)
   *  b) { "items": [{ "url": "...", "queries": [...] }, ...] } -> queries propias por url
   * POST /rankings/urls
   */
  @Post('urls')
  checkUrls(@Body() dto: CheckUrlsDto) {
    if (dto.items && dto.items.length > 0) {
      return this.rankingsService.checkItems(dto.items, dto);
    }
    if (dto.urls && dto.urls.length > 0 && dto.queries && dto.queries.length > 0) {
      return this.rankingsService.checkShared(dto.urls, dto.queries, dto);
    }
    throw new BadRequestException(
      'Enviá "items": [{url, queries}] o bien "urls": [...] + "queries": [...]',
    );
  }

  /**
   * Chequea TODAS las urls guardadas del sitemap (266 por defecto)
   * contra el/los queries indicados. Usá dryRun:true primero para
   * ver cuantos creditos consumiria antes de dispararlo.
   * POST /rankings/all
   * { "queries": ["motos 110cc baratas"], "dryRun": true }
   */
  @Post('all')
  checkAll(@Body() dto: CheckAllDto) {
    const urls = dto.urls && dto.urls.length > 0 ? dto.urls : this.sitemapService.getAll();
    if (urls.length === 0) {
      throw new BadRequestException(
        'No hay URLs guardadas. Cargalas primero con POST /sitemap.',
      );
    }
    return this.rankingsService.checkShared(urls, dto.queries, dto);
  }
}
