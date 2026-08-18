export interface SerperSearchParams {
  q: string;
  gl?: string;
  hl?: string;
  location?: string;
  num?: number;
  page?: number;
  autocorrect?: boolean;
}

export interface SerperOrganicResult {
  title: string;
  link: string;
  snippet?: string;
  position: number;
  sitelinks?: Array<{ title: string; link: string }>;
}

export interface SerperQueryFailure {
  query: string;
  reason: string;
}

export interface SerperSearchResponse {
  searchParameters: SerperSearchParams & { type: string; engine?: string };
  organic: SerperOrganicResult[];
  answerBox?: unknown;
  knowledgeGraph?: unknown;
  peopleAlsoAsk?: unknown[];
  relatedSearches?: unknown[];
  credits?: number;
}
