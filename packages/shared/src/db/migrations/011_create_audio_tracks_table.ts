import Knex from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('audio_tracks', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.string('title', 255).notNullable();
    table.string('artist', 255);
    table.text('audio_url').notNullable();
    table.integer('duration_seconds').notNullable();
    table.integer('view_count').defaultTo(0);
    table.integer('usage_count').defaultTo(0);
    table.boolean('is_featured').defaultTo(false);
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
    table.timestamp('deleted_at').nullable();
  });

  // Create indexes
  await knex.schema.alterTable('audio_tracks', (table) => {
    table.index('title');
    table.index('artist');
    table.index('is_featured');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('audio_tracks');
}
