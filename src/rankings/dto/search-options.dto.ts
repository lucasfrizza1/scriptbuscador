import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class SearchOptionsDto {
  @IsOptional()
  @IsString()
  gl?: string;

  @IsOptional()
  @IsString()
  hl?: string;

  @IsOptional()
  @IsString()
  location?: string;

  /**
   * Resultados a traer por query. <=10 cuesta 1 credito, 11-100 cuesta 2.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  num?: number;

  /**
   * Si es true, no se llama a Serper: solo devuelve la estimacion de
   * creditos/consultas que se harian.
   */
  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  dryRun?: boolean;

  /**
   * Por defecto false: busca la query literal, sin que Google la
   * "corrija" a otra distinta (mas fiel para tracking de posiciones).
   */
  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  autocorrect?: boolean;

  /**
   * Si es true, la respuesta incluye el listado completo de resultados
   * organicos que devolvio Google para cada query (title/link/position),
   * no solo si tu URL matcheo o no. Util para inspeccionar quien esta
   * rankeando arriba tuyo o por que no se encontro un match.
   */
  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  includeOrganic?: boolean;

  /**
   * Guarda el run en data/runs/ y lo compara contra el anterior para
   * darte los deltas de posicion. Por defecto true en /rankings/dictionary
   * (que es el que corres periodicamente) y false en el resto.
   */
  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  saveSnapshot?: boolean;
}
