import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { SearchOptionsDto } from './search-options.dto';

/**
 * Corre el tracking sobre data/keyword-map.json (el diccionario
 * pagina -> queries). Sin body corre 1 query por pagina con num=100.
 */
export class CheckDictionaryDto extends SearchOptionsDto {
  /**
   * Cuantas queries por pagina usar, tomadas en orden desde el
   * diccionario. 1 = solo la keyword principal (mas barato).
   * Por defecto 1.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  queriesPerUrl?: number;

  /**
   * Filtra el diccionario por prefijo de URL, para correr solo una
   * parte (ej. "https://motozuni.com/sucursales" o ".../motos/modelo").
   */
  @IsOptional()
  @IsString()
  urlPrefix?: string;
}
