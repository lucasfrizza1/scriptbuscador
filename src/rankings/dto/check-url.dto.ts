import { ArrayMinSize, IsArray, IsString, IsUrl } from 'class-validator';
import { SearchOptionsDto } from './search-options.dto';

export class CheckUrlDto extends SearchOptionsDto {
  @IsUrl({ require_protocol: true })
  url!: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  queries!: string[];
}
