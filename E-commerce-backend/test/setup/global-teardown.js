"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = globalTeardown;
const fs = require("fs");
const path = require("path");
async function globalTeardown() {
    const container = globalThis.__PG_CONTAINER__;
    if (container) {
        await container.stop();
    }
    const connFile = path.join(__dirname, '.testcontainer.json');
    if (fs.existsSync(connFile)) {
        fs.unlinkSync(connFile);
    }
}
//# sourceMappingURL=global-teardown.js.map