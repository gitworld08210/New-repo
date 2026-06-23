import Knex from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('stories', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.uuid('author_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.text('media_url').notNullable();
    table.enum('media_type', ['image', 'video']).notNullable();
    table.integer('duration_seconds').nullable();
    table.timestamp('expires_at').notNullable();
    table.integer('view_count').defaultTo(0);
    table.boolean('is_close_friends').defaultTo(false);
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
    table.timestamp('deleted_at').nullable();
  });

  // Create indexes
  await knex.schema.alterTable('stories', (table) => {
    table.index(['author_id', 'created_at'], 'idx_stories_author');
    table.index('expires_at');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('stories');
}
