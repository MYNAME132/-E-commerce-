import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { ADMIN_EMAIL, ADMIN_PASSWORD, PUBLIC_KEY } from './constants';

export interface TokenBundle {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; role: string };
}

export function publicHeaders(): Record<string, string> {
  return { 'X-Public-Key': PUBLIC_KEY };
}

export function authHeaders(token: string): Record<string, string> {
  return { 'X-Public-Key': PUBLIC_KEY, Authorization: `Bearer ${token}` };
}

export async function registerUser(
  app: INestApplication,
  email: string,
  password = 'password123',
  name?: string,
): Promise<TokenBundle> {
  const body: Record<string, unknown> = { email, password };

  if (name !== undefined) {
    body.name = name;
  }

  const res = await request(app.getHttpServer())
    .post('/auth/register')
    .set(publicHeaders())
    .send(body)
    .expect(201);

  return res.body.data;
}

export async function login(
  app: INestApplication,
  email: string,
  password: string,
): Promise<TokenBundle> {
  const res = await request(app.getHttpServer())
    .post('/auth/login')
    .set(publicHeaders())
    .send({ email, password })
    .expect(200);

  return res.body.data;
}

export async function loginAdmin(app: INestApplication): Promise<TokenBundle> {
  return login(app, ADMIN_EMAIL, ADMIN_PASSWORD);
}
