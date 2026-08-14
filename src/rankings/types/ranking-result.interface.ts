export interface QueryMatch {
  query: string;
  found: boolean;
  position: number | null;
  matchedUrl: string | null;
  totalOrganicResults: number;
}

export interface UrlRankingResult {
  url: string;
  bestPosition: number | null;
  foundIn: QueryMatch[];
  notFoundIn: string[];
}

export interface RankingsRunMeta {
  totalUrls: number;
  totalQueriesRequested: number;
  uniqueSearchesExecuted: number;
  estimatedCredits: number;
  gl: string;
  hl: string;
  location: string;
  num: number;
  dryRun: boolean;
}

export interface RawOrganicEntry {
  position: number;
  title: string;
  link: string;
}

export interface RankingsRunResult {
  meta: RankingsRunMeta;
  results: UrlRankingResult[];
  /** Solo presente si se pidio includeOrganic:true. Una entrada por query unica buscada. */
  rawSearches?: Record<string, RawOrganicEntry[]>;
}
