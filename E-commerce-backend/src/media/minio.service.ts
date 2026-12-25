import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from 'minio';

@Injectable()
export class MinioService implements OnModuleInit {
  private readonly logger = new Logger(MinioService.name);
  private readonly client: Client;
  private readonly bucket: string;
  private readonly publicUrl: string;
  private bucketReady = false;

  constructor(private readonly configService: ConfigService) {
    this.bucket    = this.configService.get<string>('minio.bucket') as string;
    this.publicUrl = this.configService.get<string>('minio.publicUrl') as string;

    this.client = new Client({
      endPoint:  this.configService.get<string>('minio.endPoint') as string,
      port:      this.configService.get<number>('minio.port') as number,
      useSSL:    this.configService.get<boolean>('minio.useSSL') as boolean,
      accessKey: this.configService.get<string>('minio.accessKey') as string,
      secretKey: this.configService.get<string>('minio.secretKey') as string,
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.ensureBucket();
    } catch (err) {
      this.logger.warn(
        `MinIO not reachable at startup — bucket setup deferred. ` +
        `Ensure MinIO is running (MINIO_ENDPOINT=${this.configService.get('minio.endPoint')}:${this.configService.get('minio.port')}). ` +
        `Error: ${(err as Error).message}`,
      );
    }
  }

  private async ensureBucket(): Promise<void> {
    if (this.bucketReady) {
      return;
    }

    const exists = await this.client.bucketExists(this.bucket);

    if (!exists) {
      await this.client.makeBucket(this.bucket, 'us-east-1');
      this.logger.log(`Bucket "${this.bucket}" created`);
    }

    const policy = JSON.stringify({
      Version: '2012-10-17',
      Statement: [
        {
          Effect: 'Allow',
          Principal: { AWS: ['*'] },
          Action: ['s3:GetObject'],
          Resource: [`arn:aws:s3:::${this.bucket}/*`],
        },
      ],
    });

    try {
      await this.client.setBucketPolicy(this.bucket, policy);
      this.logger.log(`Bucket "${this.bucket}" ready with public-read policy`);
    } catch {
      this.logger.warn(`Bucket policy not applied (non-fatal — real MinIO applies this, local dev stubs may skip it)`);
    }

    this.bucketReady = true;
  }

  async upload(key: string, buffer: Buffer, mimeType: string, size: number): Promise<void> {
    await this.ensureBucket();
    await this.client.putObject(this.bucket, key, buffer, size, { 'Content-Type': mimeType });
  }

  async delete(key: string): Promise<void> {
    await this.client.removeObject(this.bucket, key);
  }

  buildPublicUrl(key: string): string {
    return `${this.publicUrl}/${this.bucket}/${key}`;
  }
}
