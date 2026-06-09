# Seminar Platform Backend

Node.js + Express + TypeScript REST API for the seminar platform.

The app intentionally uses a mock database layer in `src/data/mockDb.ts` with seeded arrays from `src/data/seed.ts`. Routes call services, services call repositories, and repositories are the only layer that reads/writes the mock database.

## Run
```bash
npm install
npm run dev
```

Backend URL: `http://localhost:4000/api`
