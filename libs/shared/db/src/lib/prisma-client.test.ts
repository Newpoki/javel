import { createPrismaClient } from './prisma-client.ts';

describe('createPrismaClient', () => {
  it('creates a client without connecting to the database', () => {
    const prisma = createPrismaClient('postgresql://user:password@localhost:5432/db');

    expect(prisma.user).toBeDefined();
    expect(prisma.session).toBeDefined();
  });
});
