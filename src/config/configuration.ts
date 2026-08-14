export interface AppConfig {
  port: number;
  serper: {
    apiKey: string;
    defaultGl: string;
    defaultHl: string;
    defaultLocation: string;
    defaultNum: number;
    concurrency: number;
  };
}

export default (): AppConfig => ({
  port: parseInt(process.env.PORT ?? '3000', 10),
  serper: {
    apiKey: process.env.SERPER_API_KEY ?? '',
    defaultGl: process.env.SERPER_DEFAULT_GL ?? 'ar',
    defaultHl: process.env.SERPER_DEFAULT_HL ?? 'es',
    defaultLocation:
      process.env.SERPER_DEFAULT_LOCATION ??
      'Buenos Aires, Buenos Aires, Argentina',
    defaultNum: parseInt(process.env.SERPER_DEFAULT_NUM ?? '10', 10),
    concurrency: parseInt(process.env.SERPER_CONCURRENCY ?? '5', 10),
  },
});
