import { ArrayMinSize, IsArray, IsOptional, IsString, IsUrl } from 'class-validator';
import { SearchOptionsDto } from './search-options.dto';

export class CheckAllDto extends SearchOptionsDto {
  /**
   * Queries a chequear contra TODAS las URLs guardadas del sitemap
   * (GET /sitemap para verlas / POST /sitemap para actualizarlas).
   */
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  queries!: string[];

  /**
   * Opcional: si se manda, se usa esta lista en vez de las 266 del sitemap
   * guardado (por si queres correr el check sobre un subconjunto).
   */
  @IsOptional()
  @IsArray()
  @IsUrl({ require_protocol: true }, { each: true })
  urls?: string[];
}
