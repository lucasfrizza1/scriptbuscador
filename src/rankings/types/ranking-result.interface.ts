export interface QueryMatch {
  query: string;
  /** true si rankeo EXACTAMENTE la URL trackeada. */
  found: boolean;
  /** Posicion de la URL trackeada, null si no aparecio. */
  position: number | null;
  matchedUrl: string | null;
  totalOrganicResults: number;
  /**
   * Mejor posicion de CUALQUIER URL del dominio para esta query.
   * Si `found` es false pero esto tiene valor, el sitio si rankea:
   * lo hace con otra pagina (canibalizacion / URL equivocada).
   */
  domainBestPosition: number | null;
  domainBestUrl: string | null;
  /** true si la busqueda fallo y no hay datos para esta query. */
  searchFailed?: boolean;
}

export interface UrlRankingResult {
  url: string;
  /** Mejor posicion propia entre todas sus queries. null = no rankea en ninguna. */
  bestPosition: number | null;
  bestQuery: string | null;
  queries: QueryMatch[];
}

export interface RankingsSummary {
  urlsTracked: number;
  /** URLs que rankean con su propia pagina en al menos una query. */
  urlsRanking: number;
  urlsNotRanking: number;
  averageBestPosition: number | null;
  distribution: {
    top3: number;
    top10: number;
    top20: number;
    top50: number;
    top100: number;
    notFound: number;
  };
  /**
   * Queries donde el dominio aparece pero con una pagina distinta a la
   * trackeada. Suele indicar que Google eligio otra URL para esa keyword.
   */
  queriesRankingWithWrongUrl: number;
}

export interface RankingsRunMeta {
  runId: string;
  timestamp: string;
  totalUrls: number;
  totalQueriesRequested: number;
  uniqueSearchesExecuted: number;
  estimatedCredits: number;
  gl: string;
  hl: string;
  location: string;
  num: number;
  dryRun: boolean;
  failedSearches: number;
}

export interface RawOrganicEntry {
  position: number;
  title: string;
  link: string;
}

export interface RankingDelta {
  url: string;
  previous: number | null;
  current: number | null;
  /** Positivo = mejoraste (subiste puestos). null si falta alguna punta. */
  change: number | null;
  status: 'improved' | 'worsened' | 'stable' | 'entered' | 'lost';
}

export interface RankingsRunResult {
  meta: RankingsRunMeta;
  summary: RankingsSummary;
  results: UrlRankingResult[];
  /** Queries cuya busqueda fallo (sin datos). */
  failedQueries?: Array<{ query: string; reason: string }>;
  /** Comparacion contra el run guardado inmediatamente anterior. */
  deltas?: RankingDelta[];
  /** Solo presente si se pidio includeOrganic:true. Una entrada por query unica buscada. */
  rawSearches?: Record<string, RawOrganicEntry[]>;
}
