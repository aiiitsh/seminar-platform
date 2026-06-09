import { mockDb } from "../data/mockDb.js";
import type { MockDatabaseShape, TableName } from "../models/types.js";

type Row<K extends TableName> = MockDatabaseShape[K][number] & { id: string };

export class BaseRepository<K extends TableName> {
  constructor(
    private tableName: K,
    private idPrefix: string,
  ) {}

  all(): Row<K>[] {
    return mockDb.table(this.tableName) as Row<K>[];
  }

  findById(id: string): Row<K> | undefined {
    return this.all().find((row) => row.id === id);
  }

  findMany(predicate: (row: Row<K>) => boolean): Row<K>[] {
    return this.all().filter(predicate);
  }

  findOne(predicate: (row: Row<K>) => boolean): Row<K> | undefined {
    return this.all().find(predicate);
  }

  create(data: Omit<Row<K>, "id"> & Partial<Pick<Row<K>, "id">>): Row<K> {
    const row = {
      ...data,
      id: data.id ?? mockDb.nextId(this.idPrefix, this.tableName),
    } as Row<K>;
    this.all().push(row);
    return row;
  }

  update(id: string, patch: Partial<Row<K>>): Row<K> | undefined {
    const row = this.findById(id);
    if (!row) return undefined;
    Object.assign(row, patch);
    return row;
  }

  delete(id: string): boolean {
    const table = this.all();
    const index = table.findIndex((row) => row.id === id);
    if (index === -1) return false;
    table.splice(index, 1);
    return true;
  }
}
