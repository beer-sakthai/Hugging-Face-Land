import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema.ts";

declare global {
	var _postgresPool: Pool | undefined;
	var _drizzleDb: NodePgDatabase<typeof schema> | undefined;
}

export function isDatabaseConfigured(): boolean {
	return Boolean(process.env.SQL_HOST?.trim());
}

export const createPool = () => {
	if (!global._postgresPool) {
		global._postgresPool = new Pool({
			host: process.env.SQL_HOST,
			user: process.env.SQL_USER,
			password: process.env.SQL_PASSWORD,
			database: process.env.SQL_DB_NAME,
			max: 10,
			connectionTimeoutMillis: 15000,
		});

		global._postgresPool.on("error", (err) => {
			console.error("Unexpected error on idle SQL pool client:", err);
		});
	}
	return global._postgresPool;
};

export function getDb(): NodePgDatabase<typeof schema> {
	if (!global._drizzleDb) {
		global._drizzleDb = drizzle(createPool(), { schema });
	}
	return global._drizzleDb;
}

// Lazy proxy avoids constructing a pg.Pool on module import in zero-cost local mode
export const db: NodePgDatabase<typeof schema> = new Proxy(
	{} as NodePgDatabase<typeof schema>,
	{
		get(_target, prop, receiver) {
			const instance = getDb();
			const value = Reflect.get(instance, prop, receiver);
			return typeof value === "function" ? value.bind(instance) : value;
		},
	},
);
