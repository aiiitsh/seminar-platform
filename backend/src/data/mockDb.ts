import { seedData } from "./seed.js";
import type { MockDatabaseShape, TableName } from "../models/types.js";

export class MockDb {
  private data: MockDatabaseShape = structuredClone(seedData);
  private counters = new Map<TableName, number>();

  table<K extends TableName>(name: K): MockDatabaseShape[K] {
    return this.data[name];
  }

  nextId(prefix: string, table: TableName): string {
    const next = (this.counters.get(table) ?? this.table(table).length + 1) + 1;
    this.counters.set(table, next);
    return `${prefix}-${next}`;
  }
}

export const mockDb = new MockDb();
