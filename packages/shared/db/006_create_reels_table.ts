import Knex from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('reels', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.uuid('author_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.text('video_url').notNullable();
    table.text('thumbnail_url');
    table.uuid('audio_id').references('id').inTable('audio_tracks');
    table.text('caption');
    table.integer('duration_seconds').notNullable();
    table.integer('like_count').defaultTo(0);
    table.integer('comment_count').defaultTo(0);
    table.integer('share_count').defaultTo(0);
    table.integer('view_count').defaultTo(0);
    table.boolean('is_trending').defaultTo(false);
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
    table.timestamp('deleted_at').nullable();
  });

  // Create indexes
  await knex.schema.alterTable('reels', (table) => {
    table.index('author_id');
    table.index('created_at', 'idx_reels_created');
    table.index('is_trending');
    table.index(['is_trending', 'created_at'], 'idx_reels_trending');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('reels');
}
