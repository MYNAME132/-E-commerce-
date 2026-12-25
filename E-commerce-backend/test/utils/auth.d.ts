import { INestApplication } from '@nestjs/common';
export interface TokenBundle {
    accessToken: string;
    refreshToken: string;
    user: {
        id: string;
        email: string;
        role: string;
    };
}
export declare function publicHeaders(): Record<string, string>;
export declare function authHeaders(token: string): Record<string, string>;
export declare function registerUser(app: INestApplication, email: string, password?: string, name?: string): Promise<TokenBundle>;
export declare function login(app: INestApplication, email: string, password: string): Promise<TokenBundle>;
export declare function loginAdmin(app: INestApplication): Promise<TokenBundle>;
