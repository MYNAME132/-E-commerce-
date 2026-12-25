"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const request = require("supertest");
const app_1 = require("./utils/app");
const db_1 = require("./utils/db");
const auth_1 = require("./utils/auth");
describe('Auth (e2e)', () => {
    let app;
    beforeAll(async () => {
        app = await (0, app_1.createTestApp)();
    });
    beforeEach(async () => {
        await (0, db_1.resetDatabase)(app);
    });
    afterAll(async () => {
        await app.close();
    });
    describe('X-Public-Key enforcement', () => {
        it('rejects requests with no X-Public-Key header', async () => {
            await request(app.getHttpServer())
                .post('/auth/login')
                .send({ email: 'x@example.com', password: 'password123' })
                .expect(401);
        });
        it('rejects an unknown public key', async () => {
            await request(app.getHttpServer())
                .post('/auth/login')
                .set('X-Public-Key', '11111111-1111-4111-8111-111111111111')
                .send({ email: 'x@example.com', password: 'password123' })
                .expect(401);
        });
    });
    describe('POST /auth/register', () => {
        it('creates a user and returns the token envelope', async () => {
            const res = await request(app.getHttpServer())
                .post('/auth/register')
                .set((0, auth_1.publicHeaders)())
                .send({ email: 'new@example.com', password: 'password123', name: 'New User' })
                .expect(201);
            expect(res.body.success).toBe(true);
            expect(typeof res.body.data.accessToken).toBe('string');
            expect(typeof res.body.data.refreshToken).toBe('string');
            expect(res.body.data.user).toMatchObject({ email: 'new@example.com', role: 'user' });
            expect(res.body.data.user.password).toBeUndefined();
        });
        it('returns 409 for a duplicate email', async () => {
            await (0, auth_1.registerUser)(app, 'dupe@example.com');
            await request(app.getHttpServer())
                .post('/auth/register')
                .set((0, auth_1.publicHeaders)())
                .send({ email: 'dupe@example.com', password: 'password123' })
                .expect(409);
        });
        it('returns 400 for an unknown body field (forbidNonWhitelisted)', async () => {
            await request(app.getHttpServer())
                .post('/auth/register')
                .set((0, auth_1.publicHeaders)())
                .send({ email: 'y@example.com', password: 'password123', isAdmin: true })
                .expect(400);
        });
        it('returns 400 for a too-short password', async () => {
            await request(app.getHttpServer())
                .post('/auth/register')
                .set((0, auth_1.publicHeaders)())
                .send({ email: 'z@example.com', password: 'short' })
                .expect(400);
        });
    });
    describe('POST /auth/login', () => {
        it('returns 401 for a wrong password', async () => {
            await (0, auth_1.registerUser)(app, 'user@example.com', 'password123');
            await request(app.getHttpServer())
                .post('/auth/login')
                .set((0, auth_1.publicHeaders)())
                .send({ email: 'user@example.com', password: 'wrongpassword' })
                .expect(401);
        });
        it('logs in with valid credentials', async () => {
            const bundle = await (0, auth_1.loginAdmin)(app);
            expect(bundle.accessToken).toBeDefined();
        });
    });
    describe('GET /auth/me', () => {
        it('returns 401 without an access token', async () => {
            await request(app.getHttpServer())
                .get('/auth/me')
                .set((0, auth_1.publicHeaders)())
                .expect(401);
        });
        it('returns the current user with a valid token', async () => {
            const { accessToken } = await (0, auth_1.registerUser)(app, 'me@example.com');
            const res = await request(app.getHttpServer())
                .get('/auth/me')
                .set((0, auth_1.authHeaders)(accessToken))
                .expect(200);
            expect(res.body.data.email).toBe('me@example.com');
        });
    });
    describe('POST /auth/refresh', () => {
        it('issues a working access token from a refresh token', async () => {
            const { refreshToken } = await (0, auth_1.registerUser)(app, 'refresh@example.com');
            const res = await request(app.getHttpServer())
                .post('/auth/refresh')
                .set((0, auth_1.publicHeaders)())
                .send({ refreshToken })
                .expect(200);
            const newToken = res.body.data.accessToken;
            expect(typeof newToken).toBe('string');
            await request(app.getHttpServer())
                .get('/auth/me')
                .set((0, auth_1.authHeaders)(newToken))
                .expect(200);
        });
        it('returns 401 for an invalid refresh token', async () => {
            await request(app.getHttpServer())
                .post('/auth/refresh')
                .set((0, auth_1.publicHeaders)())
                .send({ refreshToken: 'garbage.token.value' })
                .expect(401);
        });
    });
    describe('POST /auth/logout', () => {
        it('invalidates the session so the token stops working', async () => {
            const { accessToken } = await (0, auth_1.registerUser)(app, 'logout@example.com');
            await request(app.getHttpServer())
                .post('/auth/logout')
                .set((0, auth_1.authHeaders)(accessToken))
                .expect(204);
            await request(app.getHttpServer())
                .get('/auth/me')
                .set((0, auth_1.authHeaders)(accessToken))
                .expect(401);
        });
    });
});
//# sourceMappingURL=auth.e2e-spec.js.map