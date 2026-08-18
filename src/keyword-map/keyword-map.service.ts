import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

const DATA_FILE = join(process.cwd(), 'data', 'keyword-map.json');

export interface KeywordMapEntry {
  url: string;
  queries: string[];
}

@Injectable()
export class KeywordMapService implements OnModuleInit {
  private readonly logger = new Logger(KeywordMapService.name);
  private entries: KeywordMapEntry[] = [];

  onModuleInit() {
    this.entries = this.loadFromDisk();
    this.logger.log(
      `Diccionario cargado: ${this.entries.length} paginas, ${this.totalQueries()} queries`,
    );
  }

  private loadFromDisk(): KeywordMapEntry[] {
    if (!existsSync(DATA_FILE)) {
      this.logger.warn(
        'data/keyword-map.json no existe. Generalo con: node scripts/generate-keyword-map.js',
      );
      return [];
    }
    return JSON.parse(readFileSync(DATA_FILE, 'utf-8')) as KeywordMapEntry[];
  }

  getAll(): KeywordMapEntry[] {
    return this.entries;
  }

  totalQueries(): number {
    return this.entries.reduce((n, e) => n + e.queries.length, 0);
  }

  /**
   * Recorta cada pagina a sus primeras N queries. La primera query del
   * diccionario es siempre la mas representativa, asi que queriesPerUrl:1
   * te da la foto mas barata sin perder la keyword principal.
   */
  select(opts: { queriesPerUrl?: number; urlPrefix?: string } = {}): KeywordMapEntry[] {
    const limit = opts.queriesPerUrl;
    return this.entries
      .filter((e) => !opts.urlPrefix || e.url.startsWith(opts.urlPrefix))
      .map((e) => ({
        url: e.url,
        queries: limit && limit > 0 ? e.queries.slice(0, limit) : e.queries,
      }))
      .filter((e) => e.queries.length > 0);
  }

  replaceAll(entries: KeywordMapEntry[]): KeywordMapEntry[] {
    this.entries = entries;
    writeFileSync(DATA_FILE, JSON.stringify(entries, null, 2) + '\n');
    this.logger.log(`Diccionario actualizado: ${entries.length} paginas`);
    return entries;
  }
}
