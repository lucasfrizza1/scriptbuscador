import { BadRequestException, Injectable } from '@nestjs/common';
import { SerperService, estimateCreditsForNum } from '../serper/serper.service';
import { SerperOrganicResult, SerperSearchParams } from '../serper/serper.types';
import {
  QueryMatch,
  RankingsRunMeta,
  RankingsRunResult,
  RawOrganicEntry,
  UrlRankingResult,
} from './types/ranking-result.interface';
import { SerperSearchResponse } from '../serper/serper.types';

interface RunOptions {
  gl?: string;
  hl?: string;
  location?: string;
  num?: number;
  autocorrect?: boolean;
  dryRun?: boolean;
  includeOrganic?: boolean;
}

export interface ItemsInput {
  url: string;
  queries: string[];
}

@Injectable()
export class RankingsService {
  constructor(private readonly serper: SerperService) {}

  private normalizeUrl(url: string): string {
    try {
      const parsed = new URL(url);
      const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
      const path = parsed.pathname.replace(/\/+$/, '');
      return `${host}${path}`.toLowerCase();
    } catch {
      return url.trim().toLowerCase();
    }
  }

  private findMatch(
    organic: SerperOrganicResult[],
    targetUrl: string,
  ): { position: number; matchedUrl: string } | null {
    const target = this.normalizeUrl(targetUrl);
    const hit = organic.find((r) => this.normalizeUrl(r.link) === target);
    return hit ? { position: hit.position, matchedUrl: hit.link } : null;
  }

  private buildMeta(
    totalUrls: number,
    totalQueriesRequested: number,
    uniqueQueries: number,
    opts: { gl: string; hl: string; location: string; num: number },
    dryRun: boolean,
  ): RankingsRunMeta {
    return {
      totalUrls,
      totalQueriesRequested,
      uniqueSearchesExecuted: uniqueQueries,
      estimatedCredits: uniqueQueries * estimateCreditsForNum(opts.num),
      gl: opts.gl,
      hl: opts.hl,
      location: opts.location,
      num: opts.num,
      dryRun,
    };
  }

  private buildRawSearches(
    uniqueQueries: string[],
    resultsMap: Map<string, SerperSearchResponse>,
    resolved: { gl: string; hl: string; location: string; num: number },
    includeOrganic: boolean | undefined,
  ): Record<string, RawOrganicEntry[]> | undefined {
    if (!includeOrganic) return undefined;

    const raw: Record<string, RawOrganicEntry[]> = {};
    for (const q of uniqueQueries) {
      const key = this.serper.cacheKey({
        q,
        gl: resolved.gl,
        hl: resolved.hl,
        location: resolved.location,
        num: resolved.num,
      });
      const organic = resultsMap.get(key)?.organic ?? [];
      raw[q] = organic.map((o) => ({
        position: o.position,
        title: o.title,
        link: o.link,
      }));
    }
    return raw;
  }

  private resolveOptions(opts: RunOptions) {
    const defaults = this.serper.getDefaults();
    return {
      gl: opts.gl ?? defaults.gl,
      hl: opts.hl ?? defaults.hl,
      location: opts.location ?? defaults.location,
      num: opts.num ?? defaults.num,
      autocorrect: opts.autocorrect ?? false,
    };
  }

  /**
   * Un mismo set de queries se busca UNA vez cada una (dedupe) y se
   * chequea la posicion de cada URL dentro de cada resultado.
   * Ideal para "check-all": 266 urls x N queries -> solo N busquedas reales.
   */
  async checkShared(
    urls: string[],
    queries: string[],
    opts: RunOptions,
  ): Promise<RankingsRunResult> {
    if (urls.length === 0) throw new BadRequestException('No se recibieron URLs');
    if (queries.length === 0) throw new BadRequestException('No se recibieron queries');

    const resolved = this.resolveOptions(opts);
    const uniqueQueries = Array.from(
      new Set(queries.map((q) => q.trim()).filter(Boolean)),
    );

    const meta = this.buildMeta(
      urls.length,
      urls.length * queries.length,
      uniqueQueries.length,
      resolved,
      Boolean(opts.dryRun),
    );

    if (opts.dryRun) {
      return { meta, results: [] };
    }

    const searchParams: SerperSearchParams[] = uniqueQueries.map((q) => ({
      q,
      gl: resolved.gl,
      hl: resolved.hl,
      location: resolved.location,
      num: resolved.num,
      autocorrect: resolved.autocorrect,
    }));
    const resultsMap = await this.serper.searchMany(searchParams);

    const results: UrlRankingResult[] = urls.map((url) => {
      const foundIn: QueryMatch[] = [];
      const notFoundIn: string[] = [];

      for (const q of uniqueQueries) {
        const key = this.serper.cacheKey({
          q,
          gl: resolved.gl,
          hl: resolved.hl,
          location: resolved.location,
          num: resolved.num,
        });
        const response = resultsMap.get(key);
        const organic = response?.organic ?? [];
        const match = this.findMatch(organic, url);

        if (match) {
          foundIn.push({
            query: q,
            found: true,
            position: match.position,
            matchedUrl: match.matchedUrl,
            totalOrganicResults: organic.length,
          });
        } else {
          notFoundIn.push(q);
        }
      }

      const bestPosition = foundIn.length
        ? Math.min(...foundIn.map((f) => f.position as number))
        : null;

      return { url, bestPosition, foundIn, notFoundIn };
    });

    const rawSearches = this.buildRawSearches(
      uniqueQueries,
      resultsMap,
      resolved,
      opts.includeOrganic,
    );

    return { meta, results, rawSearches };
  }

  /**
   * Cada URL trae su propio set de queries. Las queries se dedupean
   * GLOBALMENTE (si dos URLs comparten una query, se busca una sola vez),
   * pero cada URL solo se compara contra SUS queries, no contra todas.
   */
  async checkItems(
    items: ItemsInput[],
    opts: RunOptions,
  ): Promise<RankingsRunResult> {
    if (items.length === 0) throw new BadRequestException('No se recibieron items');

    const resolved = this.resolveOptions(opts);
    const allQueries = items.flatMap((i) => i.queries.map((q) => q.trim()));
    const uniqueQueries = Array.from(new Set(allQueries.filter(Boolean)));

    const meta = this.buildMeta(
      items.length,
      allQueries.length,
      uniqueQueries.length,
      resolved,
      Boolean(opts.dryRun),
    );

    if (opts.dryRun) {
      return { meta, results: [] };
    }

    const searchParams: SerperSearchParams[] = uniqueQueries.map((q) => ({
      q,
      gl: resolved.gl,
      hl: resolved.hl,
      location: resolved.location,
      num: resolved.num,
      autocorrect: resolved.autocorrect,
    }));
    const resultsMap = await this.serper.searchMany(searchParams);

    const results: UrlRankingResult[] = items.map(({ url, queries }) => {
      const foundIn: QueryMatch[] = [];
      const notFoundIn: string[] = [];

      for (const q of Array.from(new Set(queries.map((x) => x.trim())))) {
        const key = this.serper.cacheKey({
          q,
          gl: resolved.gl,
          hl: resolved.hl,
          location: resolved.location,
          num: resolved.num,
        });
        const response = resultsMap.get(key);
        const organic = response?.organic ?? [];
        const match = this.findMatch(organic, url);

        if (match) {
          foundIn.push({
            query: q,
            found: true,
            position: match.position,
            matchedUrl: match.matchedUrl,
            totalOrganicResults: organic.length,
          });
        } else {
          notFoundIn.push(q);
        }
      }

      const bestPosition = foundIn.length
        ? Math.min(...foundIn.map((f) => f.position as number))
        : null;

      return { url, bestPosition, foundIn, notFoundIn };
    });

    const rawSearches = this.buildRawSearches(
      uniqueQueries,
      resultsMap,
      resolved,
      opts.includeOrganic,
    );

    return { meta, results, rawSearches };
  }
}
