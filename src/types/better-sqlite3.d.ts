declare module 'better-sqlite3' {
  namespace Database {
    interface Database {
      exec(source: string): this;
      close(): this;
      prepare(source: string): Statement;
      pragma(name: string): any;
    }

    interface Statement {
      run(...params: any[]): RunResult;
      get(...params: any[]): any;
      all(...params: any[]): any[];
    }

    interface RunResult {
      changes: number;
      lastInsertRowid: number;
    }
  }

  interface DatabaseConstructor {
    new (filename: string, options?: any): Database.Database;
    (filename: string, options?: any): Database.Database;
  }

  const Database: DatabaseConstructor;
  export = Database;
}