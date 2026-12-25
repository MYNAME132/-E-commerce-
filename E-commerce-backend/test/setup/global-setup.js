"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = globalSetup;
const postgresql_1 = require("@testcontainers/postgresql");
const fs = require("fs");
const path = require("path");
async function globalSetup() {
    const container = await new postgresql_1.PostgreSqlContainer('postgres:16-alpine').start();
    const connection = {
        host: container.getHost(),
        port: container.getPort(),
        username: container.getUsername(),
        password: container.getPassword(),
        database: container.getDatabase(),
    };
    fs.writeFileSync(path.join(__dirname, '.testcontainer.json'), JSON.stringify(connection), 'utf-8');
    globalThis.__PG_CONTAINER__ = container;
}
//# sourceMappingURL=global-setup.js.map