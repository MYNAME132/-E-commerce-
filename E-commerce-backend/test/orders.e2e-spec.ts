import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp } from './utils/app';
import { resetDatabase } from './utils/db';
import {
  authHeaders,
  loginAdmin,
  publicHeaders,
  registerUser,
  TokenBundle,
} from './utils/auth';

async function getStock(app: INestApplication, productId: string): Promise<number> {
  const res = await request(app.getHttpServer())
    .get(`/products/${productId}`)
    .set(publicHeaders())
    .expect(200);

  return res.body.data.stock;
}

describe('Orders & stock (e2e)', () => {
  let app: INestApplication;
  let admin: TokenBundle;
  let userA: TokenBundle;
  let userB: TokenBundle;
  let productId: string;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(app);
    admin = await loginAdmin(app);
    userA = await registerUser(app, 'buyera@example.com');
    userB = await registerUser(app, 'buyerb@example.com');

    // Product is created by the admin, so both regular users may order it.
    const res = await request(app.getHttpServer())
      .post('/products')
      .set(authHeaders(admin.accessToken))
      .send({ name: 'Orderable', price: 20, stock: 10 })
      .expect(201);
    productId = res.body.data.id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates an order and decrements stock atomically', async () => {
    const res = await request(app.getHttpServer())
      .post('/orders')
      .set(authHeaders(userA.accessToken))
      .send({ items: [{ productId, quantity: 3 }] })
      .expect(201);

    expect(res.body.data.totalPrice).toBe(60);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].quantity).toBe(3);
    expect(res.body.data.items[0].unitPrice).toBe(20);

    expect(await getStock(app, productId)).toBe(7);
  });

  it('rejects an order exceeding available stock', async () => {
    await request(app.getHttpServer())
      .post('/orders')
      .set(authHeaders(userA.accessToken))
      .send({ items: [{ productId, quantity: 999 }] })
      .expect(400);

    expect(await getStock(app, productId)).toBe(10);
  });

  it('rejects ordering your own product', async () => {
    await request(app.getHttpServer())
      .post('/orders')
      .set(authHeaders(admin.accessToken))
      .send({ items: [{ productId, quantity: 1 }] })
      .expect(400);
  });

  it('rejects an empty items list', async () => {
    await request(app.getHttpServer())
      .post('/orders')
      .set(authHeaders(userA.accessToken))
      .send({ items: [] })
      .expect(400);
  });

  it('scopes order lists by user, and admin sees all', async () => {
    await request(app.getHttpServer())
      .post('/orders')
      .set(authHeaders(userA.accessToken))
      .send({ items: [{ productId, quantity: 1 }] })
      .expect(201);

    await request(app.getHttpServer())
      .post('/orders')
      .set(authHeaders(userB.accessToken))
      .send({ items: [{ productId, quantity: 1 }] })
      .expect(201);

    const aList = await request(app.getHttpServer())
      .get('/orders')
      .set(authHeaders(userA.accessToken))
      .expect(200);
    expect(aList.body.data.total).toBe(1);

    const adminList = await request(app.getHttpServer())
      .get('/orders')
      .set(authHeaders(admin.accessToken))
      .expect(200);
    expect(adminList.body.data.total).toBe(2);
  });

  it("returns 404 when fetching another user's order", async () => {
    const created = await request(app.getHttpServer())
      .post('/orders')
      .set(authHeaders(userA.accessToken))
      .send({ items: [{ productId, quantity: 1 }] })
      .expect(201);

    await request(app.getHttpServer())
      .get(`/orders/${created.body.data.id}`)
      .set(authHeaders(userB.accessToken))
      .expect(404);
  });

  it('allows only admins to update order status', async () => {
    const created = await request(app.getHttpServer())
      .post('/orders')
      .set(authHeaders(userA.accessToken))
      .send({ items: [{ productId, quantity: 1 }] })
      .expect(201);

    const orderId = created.body.data.id;

    await request(app.getHttpServer())
      .patch(`/orders/${orderId}/status`)
      .set(authHeaders(userA.accessToken))
      .send({ status: 'shipped' })
      .expect(403);

    const res = await request(app.getHttpServer())
      .patch(`/orders/${orderId}/status`)
      .set(authHeaders(admin.accessToken))
      .send({ status: 'shipped' })
      .expect(200);

    expect(res.body.data.status).toBe('shipped');
  });
});
