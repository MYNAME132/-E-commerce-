"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createTestApp = createTestApp;
const common_1 = require("@nestjs/common");
const testing_1 = require("@nestjs/testing");
const throttler_1 = require("@nestjs/throttler");
const app_module_1 = require("../../src/app.module");
const response_interceptor_1 = require("../../src/common/interceptors/response.interceptor");
const outbox_processor_service_1 = require("../../src/payments/services/outbox-processor.service");
const db_1 = require("./db");
const noopThrottlerStorage = {
    increment: async () => ({
        totalHits: 0,
        timeToExpire: 0,
        isBlocked: false,
        timeToBlockExpire: 0,
    }),
};
async function createTestApp() {
    const dbName = (0, db_1.uniqueDbName)();
    await (0, db_1.createDatabase)(dbName);
    process.env.DB_NAME = dbName;
    const moduleRef = await testing_1.Test.createTestingModule({
        imports: [app_module_1.AppModule],
    })
        .overrideProvider(throttler_1.ThrottlerStorage)
        .useValue(noopThrottlerStorage)
        .overrideProvider(outbox_processor_service_1.OutboxProcessorService)
        .useValue({ onModuleInit() { }, onModuleDestroy() { } })
        .compile();
    const app = moduleRef.createNestApplication();
    app.useGlobalPipes(new common_1.ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
    }));
    app.useGlobalInterceptors(new response_interceptor_1.ResponseInterceptor());
    await app.init();
    return app;
}
//# sourceMappingURL=app.js.map