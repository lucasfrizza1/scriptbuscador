import { BadRequestException, Injectable } from '@nestjs/common';
import { SerperService, estimateCreditsForNum } from '../serper/serper.service';
import {
  SerperOrganicResult,
  SerperQueryFailure,
  SerperSearchParams,
  SerperSearchResponse,
} from '../serper/serper.types';
import { HistoryService } from './history.service';
import {
  QueryMatch,
  RankingsRunMeta,
  RankingsRunResult,
  RankingsSummary,
  RawOrganicEntry,
  UrlRankingResult,
} from './types/ranking-result.interface';

interface RunOptions {
  gl?: string;
  hl?: string;
  location?: string;
  num?: number;
  autocorrect?: boolean;
  dryRun?: boolean;
  includeOrganic?: boolean;
  /** Guarda el run en data/runs/ y lo compara contra el anterior. */
  saveSnapshot?: boolean;
}

export interface ItemsInput {
  url: string;
  queries: string[];
}

interface ResolvedOptions {
  gl: string;
  hl: string;
  location: string;
  num: number;
  autocorrect: boolean;
}

@Injectable()
export class RankingsService {
  constructor(
    private readonly serper: SerperService,
    private readonly history: HistoryService,
  ) {}

  /** motozuni.com/motos/zanella -> "motozuni.com/motos/zanella" (sin www, sin barra final) */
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

  private hostOf(url: string): string | null {
    try {
      return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
    } catch {
      return null;
    }
  }

  /**
   * Devuelve dos cosas por query:
   *  - el match exacto de la URL trackeada
   *  - el mejor resultado de CUALQUIER pagina del mismo dominio
   * El segundo es el que te dice "rankeas, pero con otra URL".
   */
  private analyzeOrganic(
    organic: SerperOrganicResult[],
    targetUrl: string,
  ): {
    exact: { position: number; matchedUrl: string } | null;
    domain: { position: number; matchedUrl: string } | null;
  } {
    const target = this.normalizeUrl(targetUrl);
    const targetHost = this.hostOf(targetUrl);

    let exact: { position: number; matchedUrl: string } | null = null;
    let domain: { position: number; matchedUrl: string } | null = null;

    for (const r of organic) {
      if (!exact && this.normalizeUrl(r.link) === target) {
        exact = { position: r.position, matchedUrl: r.link };
      }
      if (!domain && targetHost && this.hostOf(r.link) === targetHost) {
        domain = { position: r.position, matchedUrl: r.link };
      }
      if (exact && domain) break;
    }

    return { exact, domain };
  }

  private resolveOptions(opts: RunOptions): ResolvedOptions {
    const defaults = this.serper.getDefaults();
    return {
      gl: opts.gl ?? defaults.gl,
      hl: opts.hl ?? defaults.hl,
      location: opts.location ?? defaults.location,
      num: opts.num ?? defaults.num,
      autocorrect: opts.autocorrect ?? false,
    };
  }

  private buildSummary(results: UrlRankingResult[]): RankingsSummary {
    const ranking = results.filter((r) => r.bestPosition !== null);
    const positions = ranking.map((r) => r.bestPosition as number);

    const countUpTo = (max: number) => positions.filter((p) => p <= max).length;

    const wrongUrl = results.reduce(
      (n, r) =>
        n +
        r.queries.filter(
          (q) => !q.found && !q.searchFailed && q.domainBestPosition !== null,
        ).length,
      0,
    );

    return {
      urlsTracked: results.length,
      urlsRanking: ranking.length,
      urlsNotRanking: results.length - ranking.length,
      averageBestPosition: positions.length
        ? Math.round(
            (positions.reduce((a, b) => a + b, 0) / positions.length) * 10,
          ) / 10
        : null,
      distribution: {
        top3: countUpTo(3),
        top10: countUpTo(10),
        top20: countUpTo(20),
        top50: countUpTo(50),
        top100: countUpTo(100),
        notFound: results.length - ranking.length,
      },
      queriesRankingWithWrongUrl: wrongUrl,
    };
  }

  private buildRawSearches(
    uniqueQueries: string[],
    resultsMap: Map<string, SerperSearchResponse>,
    resolved: ResolvedOptions,
  ): Record<string, RawOrganicEntry[]> {
    const raw: Record<string, RawOrganicEntry[]> = {};
    for (const q of uniqueQueries) {
      const organic = resultsMap.get(this.keyFor(q, resolved))?.organic ?? [];
      raw[q] = organic.map((o) => ({
        position: o.position,
        title: o.title,
        link: o.link,
      }));
    }
    return raw;
  }

  private keyFor(q: string, resolved: ResolvedOptions): string {
    return this.serper.cacheKey({
      q,
      gl: resolved.gl,
      hl: resolved.hl,
      location: resolved.location,
      num: resolved.num,
    });
  }

  /**
   * Motor unico: cada item trae su URL y SUS queries. Las queries se
   * dedupean globalmente, asi que si 50 paginas comparten una keyword
   * se busca (y se paga) una sola vez.
   */
  async checkItems(
    items: ItemsInput[],
    opts: RunOptions,
  ): Promise<RankingsRunResult> {
    if (items.length === 0) throw new BadRequestException('No se recibieron items');

    const resolved = this.resolveOptions(opts);

    const cleanedItems = items.map((i) => ({
      url: i.url,
      queries: Array.from(new Set(i.queries.map((q) => q.trim()).filter(Boolean))),
    }));

    const totalQueriesRequested = cleanedItems.reduce(
      (n, i) => n + i.queries.length,
      0,
    );
    const uniqueQueries = Array.from(
      new Set(cleanedItems.flatMap((i) => i.queries)),
    );

    if (uniqueQueries.length === 0) {
      throw new BadRequestException('No se recibieron queries');
    }

    const timestamp = new Date().toISOString();
    const meta: RankingsRunMeta = {
      runId: timestamp.replace(/[:.]/g, '-'),
      timestamp,
      totalUrls: cleanedItems.length,
      totalQueriesRequested,
      uniqueSearchesExecuted: uniqueQueries.length,
      estimatedCredits: uniqueQueries.length * estimateCreditsForNum(resolved.num),
      gl: resolved.gl,
      hl: resolved.hl,
      location: resolved.location,
      num: resolved.num,
      dryRun: Boolean(opts.dryRun),
      failedSearches: 0,
    };

    if (opts.dryRun) {
      return {
        meta,
        summary: this.buildSummary([]),
        results: [],
      };
    }

    const searchParams: SerperSearchParams[] = uniqueQueries.map((q) => ({
      q,
      ...resolved,
    }));
    const { results: resultsMap, failed } =
      await this.serper.searchMany(searchParams);

    meta.failedSearches = failed.length;

    const results: UrlRankingResult[] = cleanedItems.map(({ url, queries }) => {
      const matches: QueryMatch[] = queries.map((q) => {
        const response = resultsMap.get(this.keyFor(q, resolved));

        if (!response) {
          return {
            query: q,
            found: false,
            position: null,
            matchedUrl: null,
            totalOrganicResults: 0,
            domainBestPosition: null,
            domainBestUrl: null,
            searchFailed: true,
          };
        }

        const organic = response.organic ?? [];
        const { exact, domain } = this.analyzeOrganic(organic, url);

        return {
          query: q,
          found: Boolean(exact),
          position: exact?.position ?? null,
          matchedUrl: exact?.matchedUrl ?? null,
          totalOrganicResults: organic.length,
          domainBestPosition: domain?.position ?? null,
          domainBestUrl: domain?.matchedUrl ?? null,
        };
      });

      const found = matches.filter((m) => m.found);
      const best = found.reduce<QueryMatch | null>(
        (acc, m) =>
          acc === null || (m.position as number) < (acc.position as number) ? m : acc,
        null,
      );

      return {
        url,
        bestPosition: best?.position ?? null,
        bestQuery: best?.query ?? null,
        queries: matches,
      };
    });

    const run: RankingsRunResult = {
      meta,
      summary: this.buildSummary(results),
      results,
    };

    if (failed.length > 0) {
      run.failedQueries = failed as SerperQueryFailure[];
    }
    if (opts.includeOrganic) {
      run.rawSearches = this.buildRawSearches(uniqueQueries, resultsMap, resolved);
    }

    // Un run donde fallaron TODAS las busquedas no tiene datos: guardarlo
    // ensuciaria el historial y haria que el proximo run compare contra
    // ceros (todo figuraria como "entered"). Pasa, por ejemplo, cuando la
    // SERPER_API_KEY no esta configurada y Serper devuelve 401 en todo.
    const allFailed = failed.length === uniqueQueries.length;

    if (opts.saveSnapshot && !allFailed) {
      const previous = this.history.getLatest();
      if (previous) {
        run.deltas = this.history.computeDeltas(previous.results, results);
      }
      this.history.save(run);
    }

    return run;
  }

  /**
   * Un mismo set de queries para todas las URLs. Es el caso particular
   * de checkItems donde todos los items comparten la misma lista.
   */
  async checkShared(
    urls: string[],
    queries: string[],
    opts: RunOptions,
  ): Promise<RankingsRunResult> {
    if (urls.length === 0) throw new BadRequestException('No se recibieron URLs');
    if (queries.length === 0) throw new BadRequestException('No se recibieron queries');

    return this.checkItems(
      urls.map((url) => ({ url, queries })),
      opts,
    );
  }
}
