/** The part of expo-sqlite that the app uses, on top of the SQLite that is built into Node. The tests run real SQL. */
type Value = string | number | null;
const { DatabaseSync } = (process as any).getBuiltinModule('node:sqlite');

export class TestDatabase {
  private db = new DatabaseSync(':memory:');
  private statement(sql: string, values: unknown[]) {
    return [this.db.prepare(sql), (Array.isArray(values[0]) ? values[0] : values) as Value[]] as const;
  }
  async execAsync(sql: string) {
    this.db.exec(sql);
  }
  async runAsync(sql: string, ...values: unknown[]) {
    const [statement, all] = this.statement(sql, values);
    const { changes, lastInsertRowid } = statement.run(...all);
    return { changes: Number(changes), lastInsertRowId: Number(lastInsertRowid) };
  }
  async getAllAsync(sql: string, ...values: unknown[]) {
    const [statement, all] = this.statement(sql, values);
    return statement.all(...all).map((row: object) => ({ ...row }));
  }
  async getFirstAsync(sql: string, ...values: unknown[]) {
    return (await this.getAllAsync(sql, ...values))[0] ?? null;
  }
  async withTransactionAsync(task: () => Promise<void>) {
    this.db.exec('BEGIN');
    try {
      await task();
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
}

/** Like files on the phone: they stay when the app is closed. */
const files = new Map<string, TestDatabase>();
export const openDatabaseAsync = async (name: string) => {
  if (!files.has(name)) files.set(name, new TestDatabase());
  return files.get(name)!;
};
export const deleteAll = () => files.clear();
