import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

const DATA_FILE = join(process.cwd(), 'data', 'sitemap-urls.json');

@Injectable()
export class SitemapService implements OnModuleInit {
  private readonly logger = new Logger(SitemapService.name);
  private urls: string[] = [];

  onModuleInit() {
    this.urls = this.loadFromDisk();
    this.logger.log(`Sitemap cargado: ${this.urls.length} URLs`);
  }

  private loadFromDisk(): string[] {
    if (!existsSync(DATA_FILE)) {
      return [];
    }
    const raw = readFileSync(DATA_FILE, 'utf-8');
    return JSON.parse(raw) as string[];
  }

  getAll(): string[] {
    return this.urls;
  }

  count(): number {
    return this.urls.length;
  }

  replaceAll(urls: string[]): string[] {
    const unique = Array.from(new Set(urls.map((u) => u.trim()))).filter(
      Boolean,
    );
    this.urls = unique;
    writeFileSync(DATA_FILE, JSON.stringify(unique, null, 2) + '\n');
    this.logger.log(`Sitemap actualizado: ${unique.length} URLs`);
    return unique;
  }

  /**
   * Extrae las URLs de un sitemap.xml pegado tal cual (contenido <loc>...</loc>).
   */
  static parseSitemapXml(xml: string): string[] {
    const matches = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)];
    return matches.map((m) => m[1].trim());
  }
}
