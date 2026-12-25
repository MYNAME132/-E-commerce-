"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.publicHeaders = publicHeaders;
exports.authHeaders = authHeaders;
exports.registerUser = registerUser;
exports.login = login;
exports.loginAdmin = loginAdmin;
const request = require("supertest");
const constants_1 = require("./constants");
function publicHeaders() {
    return { 'X-Public-Key': constants_1.PUBLIC_KEY };
}
function authHeaders(token) {
    return { 'X-Public-Key': constants_1.PUBLIC_KEY, Authorization: `Bearer ${token}` };
}
async function registerUser(app, email, password = 'password123', name) {
    const body = { email, password };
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
async function login(app, email, password) {
    const res = await request(app.getHttpServer())
        .post('/auth/login')
        .set(publicHeaders())
        .send({ email, password })
        .expect(200);
    return res.body.data;
}
async function loginAdmin(app) {
    return login(app, constants_1.ADMIN_EMAIL, constants_1.ADMIN_PASSWORD);
}
//# sourceMappingURL=auth.js.map