import {
  ArrayMinSize,
  IsArray,
  IsOptional,
  IsString,
  IsUrl,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { SearchOptionsDto } from './search-options.dto';

class UrlQueriesItemDto {
  @IsUrl({ require_protocol: true })
  url!: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  queries!: string[];
}

/**
 * Dos modos de uso:
 *  - "items": cada URL con sus propias queries.
 *  - "urls" + "queries": mismo set de queries compartido por todas las URLs
 *    (las busquedas se dedupan: cada query unica se consulta UNA sola vez
 *    contra Serper y despues se revisa la posicion de cada URL en ese resultado).
 */
export class CheckUrlsDto extends SearchOptionsDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UrlQueriesItemDto)
  items?: UrlQueriesItemDto[];

  @IsOptional()
  @IsArray()
  @IsUrl({ require_protocol: true }, { each: true })
  urls?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  queries?: string[];
}
