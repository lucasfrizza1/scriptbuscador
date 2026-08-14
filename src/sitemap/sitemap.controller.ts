import { Body, Controller, Get, Post } from '@nestjs/common';
import { IsArray, IsOptional, IsString } from 'class-validator';
import { SitemapService } from './sitemap.service';

class ReplaceSitemapDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  urls?: string[];

  @IsOptional()
  @IsString()
  xml?: string;
}

@Controller('sitemap')
export class SitemapController {
  constructor(private readonly sitemapService: SitemapService) {}

  @Get()
  getAll() {
    const urls = this.sitemapService.getAll();
    return { total: urls.length, urls };
  }

  /**
   * Permite reemplazar la lista guardada pasando un array de URLs
   * o pegando directamente el XML del sitemap (campo "xml").
   */
  @Post()
  replace(@Body() dto: ReplaceSitemapDto) {
    let urls = dto.urls ?? [];
    if (dto.xml) {
      urls = [...urls, ...SitemapService.parseSitemapXml(dto.xml)];
    }
    if (urls.length === 0) {
      return { error: 'Debes enviar "urls" (array) o "xml" (string)' };
    }
    const saved = this.sitemapService.replaceAll(urls);
    return { total: saved.length, urls: saved };
  }
}
