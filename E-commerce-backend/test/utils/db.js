"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.uniqueDbName = uniqueDbName;
exports.createDatabase = createDatabase;
exports.resetDatabase = resetDatabase;
const typeorm_1 = require("typeorm");
const pg_1 = require("pg");
const crypto_1 = require("crypto");
function uniqueDbName() {
    const worker = process.env.JEST_WORKER_ID ?? '1';
    return `e2e_${worker}_${(0, crypto_1.randomUUID)().replace(/-/g, '')}`;
}
async function createDatabase(name) {
    const client = new pg_1.Client({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_MAINTENANCE_DB,
    });
    await client.connect();
    await client.query(`CREATE DATABASE "${name}"`);
    await client.end();
}
const TABLES_IN_ORDER = [
    'payment_outbox_events',
    'payment_transactions',
    'order_items',
    'orders',
    'product_categories',
    'media',
    'products',
    'categories',
    'sessions',
];
async function resetDatabase(app) {
    const dataSource = app.get(typeorm_1.DataSource);
    for (const table of TABLES_IN_ORDER) {
        await dataSource.query(`DELETE FROM ${table}`);
    }
    await dataSource.query(`DELETE FROM users WHERE role <> 'admin'`);
}
//# sourceMappingURL=db.js.map