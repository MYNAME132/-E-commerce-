"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const request = require("supertest");
const app_1 = require("./utils/app");
const db_1 = require("./utils/db");
const auth_1 = require("./utils/auth");
const MISSING_UUID = '00000000-0000-4000-8000-000000000000';
async function createProduct(app, token, body) {
    const res = await request(app.getHttpServer())
        .post('/products')
        .set((0, auth_1.authHeaders)(token))
        .send(body)
        .expect(201);
    return res.body.data;
}
async function createCategory(app, adminToken, name) {
    const res = await request(app.getHttpServer())
        .post('/categories')
        .set((0, auth_1.authHeaders)(adminToken))
        .send({ name })
        .expect(201);
    return res.body.data;
}
describe('Products & Categories (e2e)', () => {
    let app;
    let admin;
    let userA;
    let userB;
    beforeAll(async () => {
        app = await (0, app_1.createTestApp)();
    });
    beforeEach(async () => {
        await (0, db_1.resetDatabase)(app);
        admin = await (0, auth_1.loginAdmin)(app);
        userA = await (0, auth_1.registerUser)(app, 'usera@example.com');
        userB = await (0, auth_1.registerUser)(app, 'userb@example.com');
    });
    afterAll(async () => {
        await app.close();
    });
    describe('GET /products (public)', () => {
        it('is reachable with only X-Public-Key and returns the paginated envelope', async () => {
            const res = await request(app.getHttpServer())
                .get('/products')
                .set((0, auth_1.publicHeaders)())
                .expect(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data).toMatchObject({ items: [], total: 0, page: 1, limit: 20, totalPages: 0 });
        });
        it('respects page/limit', async () => {
            await createProduct(app, userA.accessToken, { name: 'P1', price: 10 });
            await createProduct(app, userA.accessToken, { name: 'P2', price: 10 });
            await createProduct(app, userA.accessToken, { name: 'P3', price: 10 });
            const res = await request(app.getHttpServer())
                .get('/products?limit=2&page=1')
                .set((0, auth_1.publicHeaders)())
                .expect(200);
            expect(res.body.data.items).toHaveLength(2);
            expect(res.body.data.total).toBe(3);
            expect(res.body.data.totalPages).toBe(2);
        });
    });
    describe('POST /products', () => {
        it('requires authentication', async () => {
            await request(app.getHttpServer())
                .post('/products')
                .set((0, auth_1.publicHeaders)())
                .send({ name: 'No Auth', price: 10 })
                .expect(401);
        });
        it('creates a product with numeric price/stock', async () => {
            const product = await createProduct(app, userA.accessToken, {
                name: 'Widget',
                price: 49.99,
                stock: 5,
            });
            expect(product.id).toBeDefined();
            expect(product.price).toBe(49.99);
            expect(product.stock).toBe(5);
        });
        it('links categories and rejects invalid category ids', async () => {
            const category = await createCategory(app, admin.accessToken, 'Gadgets');
            const product = await createProduct(app, userA.accessToken, {
                name: 'Categorized',
                price: 20,
                categoryIds: [category.id],
            });
            expect(product.categories.map((c) => c.id)).toContain(category.id);
            await request(app.getHttpServer())
                .post('/products')
                .set((0, auth_1.authHeaders)(userA.accessToken))
                .send({ name: 'Bad Cat', price: 20, categoryIds: [MISSING_UUID] })
                .expect(400);
        });
    });
    describe('GET /products search & filter', () => {
        it('full-text searches name/description', async () => {
            await createProduct(app, userA.accessToken, {
                name: 'Red Running Shoes',
                price: 70,
                description: 'Great for marathons',
            });
            await createProduct(app, userA.accessToken, { name: 'Blue Hat', price: 15 });
            const res = await request(app.getHttpServer())
                .get('/products?q=running')
                .set((0, auth_1.publicHeaders)())
                .expect(200);
            expect(res.body.data.total).toBe(1);
            expect(res.body.data.items[0].name).toBe('Red Running Shoes');
        });
        it('filters by categoryId', async () => {
            const category = await createCategory(app, admin.accessToken, 'Footwear');
            await createProduct(app, userA.accessToken, {
                name: 'Sneaker',
                price: 60,
                categoryIds: [category.id],
            });
            await createProduct(app, userA.accessToken, { name: 'Uncategorized', price: 5 });
            const res = await request(app.getHttpServer())
                .get(`/products?categoryId=${category.id}`)
                .set((0, auth_1.publicHeaders)())
                .expect(200);
            expect(res.body.data.total).toBe(1);
            expect(res.body.data.items[0].name).toBe('Sneaker');
        });
    });
    describe('GET /products/:id', () => {
        it('returns 404 for a missing product', async () => {
            await request(app.getHttpServer())
                .get(`/products/${MISSING_UUID}`)
                .set((0, auth_1.publicHeaders)())
                .expect(404);
        });
        it('returns an existing product', async () => {
            const product = await createProduct(app, userA.accessToken, { name: 'Findable', price: 9 });
            const res = await request(app.getHttpServer())
                .get(`/products/${product.id}`)
                .set((0, auth_1.publicHeaders)())
                .expect(200);
            expect(res.body.data.id).toBe(product.id);
        });
    });
    describe('Ownership & admin rules', () => {
        it('blocks a non-owner non-admin from updating/deleting', async () => {
            const product = await createProduct(app, userA.accessToken, { name: 'Owned', price: 10 });
            await request(app.getHttpServer())
                .patch(`/products/${product.id}`)
                .set((0, auth_1.authHeaders)(userB.accessToken))
                .send({ name: 'Hijacked' })
                .expect(403);
            await request(app.getHttpServer())
                .delete(`/products/${product.id}`)
                .set((0, auth_1.authHeaders)(userB.accessToken))
                .expect(403);
        });
        it('lets the owner update and an admin update', async () => {
            const product = await createProduct(app, userA.accessToken, { name: 'Mine', price: 10 });
            await request(app.getHttpServer())
                .patch(`/products/${product.id}`)
                .set((0, auth_1.authHeaders)(userA.accessToken))
                .send({ name: 'Mine Updated' })
                .expect(200);
            await request(app.getHttpServer())
                .patch(`/products/${product.id}`)
                .set((0, auth_1.authHeaders)(admin.accessToken))
                .send({ name: 'Admin Updated' })
                .expect(200);
        });
        it('allows only admins to set relevanceScore', async () => {
            const product = await createProduct(app, userA.accessToken, { name: 'Scored', price: 10 });
            await request(app.getHttpServer())
                .patch(`/products/${product.id}`)
                .set((0, auth_1.authHeaders)(userA.accessToken))
                .send({ relevanceScore: 50 })
                .expect(403);
            const res = await request(app.getHttpServer())
                .patch(`/products/${product.id}`)
                .set((0, auth_1.authHeaders)(admin.accessToken))
                .send({ relevanceScore: 50 })
                .expect(200);
            expect(res.body.data.relevanceScore).toBe(50);
        });
    });
    describe('Categories', () => {
        it('is readable with just X-Public-Key', async () => {
            await createCategory(app, admin.accessToken, 'Readable');
            const res = await request(app.getHttpServer())
                .get('/categories')
                .set((0, auth_1.publicHeaders)())
                .expect(200);
            expect(res.body.data).toHaveLength(1);
        });
        it('blocks non-admins from mutating', async () => {
            await request(app.getHttpServer())
                .post('/categories')
                .set((0, auth_1.authHeaders)(userA.accessToken))
                .send({ name: 'Forbidden' })
                .expect(403);
        });
        it('rejects a duplicate category name with 409', async () => {
            await createCategory(app, admin.accessToken, 'Unique');
            await request(app.getHttpServer())
                .post('/categories')
                .set((0, auth_1.authHeaders)(admin.accessToken))
                .send({ name: 'Unique' })
                .expect(409);
        });
        it('lets an admin delete a category', async () => {
            const category = await createCategory(app, admin.accessToken, 'Deletable');
            await request(app.getHttpServer())
                .delete(`/categories/${category.id}`)
                .set((0, auth_1.authHeaders)(admin.accessToken))
                .expect(204);
        });
    });
});
//# sourceMappingURL=products.e2e-spec.js.map