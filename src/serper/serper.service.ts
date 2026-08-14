import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { AxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import { AppConfig } from '../config/configuration';
import { SerperSearchParams, SerperSearchResponse } from './serper.types';

const SERPER_SEARCH_URL = 'https://google.serper.dev/search';
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 800;

/**
 * Serper cobra 1 credito por busqueda con num <= 10, y 2 creditos
 * cuando num esta entre 11 y 100 (una unica llamada, sin paginar).
 */
export function estimateCreditsForNum(num: number): 1 | 2 {
  return num > 10 ? 2 : 1;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

@Injectable()
export class SerperService {
  private readonly logger = new Logger(SerperService.name);
  private readonly serperConfig: AppConfig['serper'];

  constructor(
    private readonly http: HttpService,
    private readonly configService: ConfigService,
  ) {
    this.serperConfig = this.configService.get<AppConfig['serper']>(
      'serper',
    ) as AppConfig['serper'];

    if (!this.serperConfig.apiKey) {
      this.logger.warn(
        'SERPER_API_KEY no esta configurada. Definila en el archivo .env',
      );
    }
  }

  getDefaults() {
    return {
      gl: this.serperConfig.defaultGl,
      hl: this.serperConfig.defaultHl,
      location: this.serperConfig.defaultLocation,
      num: this.serperConfig.defaultNum,
      concurrency: this.serperConfig.concurrency,
    };
  }

  async search(params: SerperSearchParams): Promise<SerperSearchResponse> {
    const body: SerperSearchParams = {
      q: params.q,
      gl: params.gl ?? this.serperConfig.defaultGl,
      hl: params.hl ?? this.serperConfig.defaultHl,
      location: params.location ?? this.serperConfig.defaultLocation,
      num: params.num ?? this.serperConfig.defaultNum,
      autocorrect: params.autocorrect ?? false,
    };

    let lastError: unknown;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const response = await firstValueFrom(
          this.http.post<SerperSearchResponse>(SERPER_SEARCH_URL, body, {
            headers: {
              'X-API-KEY': this.serperConfig.apiKey,
              'Content-Type': 'application/json',
            },
            timeout: 15000,
          }),
        );
        return response.data;
      } catch (err) {
        lastError = err;
        const axiosErr = err as AxiosError;
        const status = axiosErr.response?.status;

        // Reintentamos solo en rate limit / errores transitorios del server.
        const retryable = status === 429 || (status && status >= 500);
        if (!retryable || attempt === MAX_RETRIES) {
          break;
        }
        await sleep(RETRY_DELAY_MS * (attempt + 1));
      }
    }

    const axiosErr = lastError as AxiosError<{ message?: string }>;
    const message =
      axiosErr.response?.data?.message ??
      axiosErr.message ??
      'Error desconocido consultando Serper';
    this.logger.error(
      `Fallo la busqueda para "${params.q}": ${message}`,
    );
    throw new InternalServerErrorException(
      `Error consultando Serper para "${params.q}": ${message}`,
    );
  }

  /**
   * Ejecuta varias queries respetando un limite de concurrencia
   * para no disparar 200 requests en simultaneo contra la API.
   */
  async searchMany(
    queries: SerperSearchParams[],
  ): Promise<Map<string, SerperSearchResponse>> {
    const concurrency = Math.max(1, this.serperConfig.concurrency);
    const results = new Map<string, SerperSearchResponse>();
    const queue = [...queries];

    const workers = Array.from({ length: concurrency }, async () => {
      let item: SerperSearchParams | undefined;
      // eslint-disable-next-line no-cond-assign
      while ((item = queue.shift())) {
        const response = await this.search(item);
        results.set(this.cacheKey(item), response);
      }
    });

    await Promise.all(workers);
    return results;
  }

  cacheKey(params: SerperSearchParams): string {
    return [
      params.q.trim().toLowerCase(),
      params.gl ?? this.serperConfig.defaultGl,
      params.hl ?? this.serperConfig.defaultHl,
      params.location ?? this.serperConfig.defaultLocation,
      params.num ?? this.serperConfig.defaultNum,
    ].join('::');
  }
}
