export const configuration = () => ({
  port: parseInt(process.env.PORT ?? '3000', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  db: {
    host: process.env.DB_HOST ?? 'localhost',
    port: parseInt(process.env.DB_PORT ?? '5432', 10),
    name: process.env.DB_NAME ?? 'ecommerce',
    user: process.env.DB_USER ?? 'postgres',
    password: process.env.DB_PASSWORD ?? 'postgres',
  },
  jwt: {
    secret: process.env.JWT_SECRET ?? 'secret',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '10m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d',
  },
  seed: {
    projectName: process.env.DEFAULT_PROJECT_NAME ?? null,
    projectPublicKey: process.env.DEFAULT_PROJECT_PUBLIC_KEY ?? null,
    adminEmail: process.env.DEFAULT_ADMIN_EMAIL ?? null,
    adminPassword: process.env.DEFAULT_ADMIN_PASSWORD ?? null,
  },
  minio: {
    endPoint:  process.env.MINIO_ENDPOINT  ?? 'localhost',
    port:      parseInt(process.env.MINIO_PORT ?? '9000', 10),
    useSSL:    process.env.MINIO_USE_SSL === 'true',
    accessKey: process.env.MINIO_ACCESS_KEY ?? 'minioadmin',
    secretKey: process.env.MINIO_SECRET_KEY ?? 'minioadmin',
    bucket:    process.env.MINIO_BUCKET     ?? 'media',
    publicUrl: process.env.MINIO_PUBLIC_URL ?? 'http://localhost:9000',
  },
  appBaseUrl: process.env.APP_BASE_URL ?? 'http://localhost:3000',
});
