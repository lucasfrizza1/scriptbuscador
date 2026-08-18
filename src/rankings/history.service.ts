import { Injectable, Logger } from '@nestjs/common';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import {
  RankingDelta,
  RankingsRunResult,
  UrlRankingResult,
} from './types/ranking-result.interface';

const RUNS_DIR = join(process.cwd(), 'data', 'runs');

export interface RunSummaryEntry {
  runId: string;
  timestamp: string;
  urlsTracked: number;
  urlsRanking: number;
  averageBestPosition: number | null;
}

@Injectable()
export class HistoryService {
  private readonly logger = new Logger(HistoryService.name);

  private ensureDir() {
    if (!existsSync(RUNS_DIR)) mkdirSync(RUNS_DIR, { recursive: true });
  }

  /** Ordenados del mas viejo al mas nuevo (el runId es un timestamp ISO). */
  private runFiles(): string[] {
    this.ensureDir();
    return readdirSync(RUNS_DIR)
      .filter((f) => f.endsWith('.json'))
      .sort();
  }

  save(result: RankingsRunResult): void {
    this.ensureDir();
    const file = join(RUNS_DIR, `${result.meta.runId}.json`);
    writeFileSync(file, JSON.stringify(result, null, 2) + '\n');
    this.logger.log(`Run guardado en data/runs/${result.meta.runId}.json`);
  }

  getRun(runId: string): RankingsRunResult | null {
    // El runId viene de la URL: solo aceptamos el formato que generamos
    // nosotros, para que no se pueda leer cualquier archivo del disco.
    if (!/^[0-9A-Za-z-]+$/.test(runId)) return null;

    const file = join(RUNS_DIR, `${runId}.json`);
    if (!existsSync(file)) return null;
    return JSON.parse(readFileSync(file, 'utf-8')) as RankingsRunResult;
  }

  getLatest(): RankingsRunResult | null {
    const files = this.runFiles();
    if (files.length === 0) return null;
    const last = files[files.length - 1];
    return JSON.parse(
      readFileSync(join(RUNS_DIR, last), 'utf-8'),
    ) as RankingsRunResult;
  }

  list(): RunSummaryEntry[] {
    return this.runFiles().map((f) => {
      const run = JSON.parse(
        readFileSync(join(RUNS_DIR, f), 'utf-8'),
      ) as RankingsRunResult;
      return {
        runId: run.meta.runId,
        timestamp: run.meta.timestamp,
        urlsTracked: run.summary.urlsTracked,
        urlsRanking: run.summary.urlsRanking,
        averageBestPosition: run.summary.averageBestPosition,
      };
    });
  }

  /**
   * Compara la mejor posicion de cada URL contra un run anterior.
   * `change` positivo = subiste puestos (de la posicion 12 a la 5 -> +7).
   * Solo se comparan URLs presentes en ambos runs.
   */
  computeDeltas(
    previous: UrlRankingResult[],
    current: UrlRankingResult[],
  ): RankingDelta[] {
    const prevByUrl = new Map(previous.map((r) => [r.url, r.bestPosition]));
    const deltas: RankingDelta[] = [];

    for (const r of current) {
      if (!prevByUrl.has(r.url)) continue;

      const prev = prevByUrl.get(r.url) ?? null;
      const curr = r.bestPosition;
      if (prev === null && curr === null) continue;

      let status: RankingDelta['status'];
      let change: number | null = null;

      if (prev === null) status = 'entered';
      else if (curr === null) status = 'lost';
      else {
        change = prev - curr;
        status = change > 0 ? 'improved' : change < 0 ? 'worsened' : 'stable';
      }

      deltas.push({ url: r.url, previous: prev, current: curr, change, status });
    }

    // Lo que mas se movio primero, y los movimientos antes que lo estable.
    const weight = (d: RankingDelta) =>
      d.status === 'stable' ? -1 : Math.abs(d.change ?? 1000);
    return deltas.sort((a, b) => weight(b) - weight(a));
  }
}
