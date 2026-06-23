import Knex from 'knex';
import path from 'path';
import fs from 'fs';

/**
 * Database migration configuration
 */
export interface MigrationConfig {
  databaseUrl: string;
  migrationsDir?: string;
  schemaName?: string;
}

/**
 * Create a Knex instance for database migrations
 */
export function createKnexInstance(config: MigrationConfig): Knex {
  return Knex({
    client: 'pg',
    connection: config.databaseUrl,
    pool: {
      min: 2,
      max: 10,
    },
    migrations: {
      tableName: 'knex_migrations',
      directory: config.migrationsDir || path.join(__dirname, 'migrations'),
      extension: 'ts',
    },
  });
}

/**
 * Run pending migrations
 */
export async function runMigrations(config: MigrationConfig): Promise<void> {
  const knex = createKnexInstance(config);
  
  try {
    await knex.migrate.latest();
    console.log('Migrations completed successfully');
  } catch (error) {
    console.error('Migration failed:', error);
    throw error;
  } finally {
    await knex.destroy();
  }
}

/**
 * Rollback the last batch of migrations
 */
export async function rollbackMigrations(config: MigrationConfig): Promise<void> {
  const knex = createKnexInstance(config);
  
  try {
    await knex.migrate.rollback();
    console.log('Migration rollback completed');
  } catch (error) {
    console.error('Migration rollback failed:', error);
    throw error;
  } finally {
    await knex.destroy();
  }
}

/**
 * Check migration status
 */
export async function getMigrationStatus(config: MigrationConfig): Promise<{ pending: string[]; completed: string[] }> {
  const knex = createKnexInstance(config);
  
  try {
    const [pending, completed] = await Promise.all([
      knex.migrate.list(),
      knex('knex_migrations').select('*').orderBy('id'),
    ]);
    
    return {
      pending: pending[0] || [],
      completed: completed.map((m: any) => m.name),
    };
  } catch (error) {
    console.error('Failed to get migration status:', error);
    throw error;
  } finally {
    await knex.destroy();
  }
}
