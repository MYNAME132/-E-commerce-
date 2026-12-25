import { INestApplication } from '@nestjs/common';
export declare function uniqueDbName(): string;
export declare function createDatabase(name: string): Promise<void>;
export declare function resetDatabase(app: INestApplication): Promise<void>;
