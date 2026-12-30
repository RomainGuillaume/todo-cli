export type DbPostgresClientOptions = {
	connection: {
		host: string;
		port?: number;
		user: string;
		password: string;
		database: string;
	};
	migrations: {
		directory: string;
	};
};
