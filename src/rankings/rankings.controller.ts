import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { RankingsService } from './rankings.service';
import { HistoryService } from './history.service';
import { SitemapService } from '../sitemap/sitemap.service';
import { KeywordMapService } from '../keyword-map/keyword-map.service';
import { estimateCreditsForNum } from '../serper/serper.service';
import { CheckUrlDto } from './dto/check-url.dto';
import { CheckUrlsDto } from './dto/check-urls.dto';
import { CheckAllDto } from './dto/check-all.dto';
import { CheckDictionaryDto } from './dto/check-dictionary.dto';

/** El tracking periodico mide del 1 al 100, no solo la primera pagina. */
const DICTIONARY_DEFAULT_NUM = 100;

@Controller('rankings')
export class RankingsController {
  constructor(
    private readonly rankingsService: RankingsService,
    private readonly sitemapService: SitemapService,
    private readonly keywordMap: KeywordMapService,
    private readonly history: HistoryService,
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

  /**
   * Devuelve el diccionario pagina -> queries y cuanto costaria correrlo.
   * GET /rankings/dictionary
   */
  @Get('dictionary')
  getDictionary() {
    const entries = this.keywordMap.getAll();
    const uniqueFirst = new Set(entries.map((e) => e.queries[0])).size;
    const uniqueAll = new Set(entries.flatMap((e) => e.queries)).size;

    return {
      totalPages: entries.length,
      totalQueries: this.keywordMap.totalQueries(),
      creditsIfOneQueryPerPage: uniqueFirst * estimateCreditsForNum(DICTIONARY_DEFAULT_NUM),
      creditsIfAllQueries: uniqueAll * estimateCreditsForNum(DICTIONARY_DEFAULT_NUM),
      entries,
    };
  }

  /**
   * Corre el tracking sobre el diccionario. Este es el endpoint que
   * corres periodicamente para medir posiciones.
   * POST /rankings/dictionary
   * { "queriesPerUrl": 1, "dryRun": true }
   */
  @Post('dictionary')
  checkDictionary(@Body() dto: CheckDictionaryDto) {
    const items = this.keywordMap.select({
      queriesPerUrl: dto.queriesPerUrl ?? 1,
      urlPrefix: dto.urlPrefix,
    });

    if (items.length === 0) {
      throw new BadRequestException(
        dto.urlPrefix
          ? `Ninguna pagina del diccionario coincide con el prefijo "${dto.urlPrefix}"`
          : 'El diccionario esta vacio. Generalo con: node scripts/generate-keyword-map.js',
      );
    }

    return this.rankingsService.checkItems(items, {
      ...dto,
      num: dto.num ?? DICTIONARY_DEFAULT_NUM,
      saveSnapshot: dto.saveSnapshot ?? true,
    });
  }

  /**
   * Historial de runs guardados (los que corriste con saveSnapshot).
   * GET /rankings/history
   */
  @Get('history')
  getHistory() {
    const runs = this.history.list();
    return { total: runs.length, runs };
  }

  /**
   * Un run completo por id.
   * GET /rankings/history/2026-08-17T14-30-00-000Z
   */
  @Get('history/:runId')
  getHistoryRun(@Param('runId') runId: string) {
    const run = this.history.getRun(runId);
    if (!run) throw new NotFoundException(`No existe el run "${runId}"`);
    return run;
  }
}
