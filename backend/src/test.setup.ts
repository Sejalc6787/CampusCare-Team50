process.env.NODE_ENV ??= 'test';
process.env.LOG_LEVEL ??= 'silent';
process.env.DATABASE_URL ??= 'postgresql://campuscare:campuscare_dev_password@localhost:5432/campuscare?schema=public';
process.env.JWT_ACCESS_SECRET ??= 'test-access-secret-0123456789012345';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-0123456789012345';
