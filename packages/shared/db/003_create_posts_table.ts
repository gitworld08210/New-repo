import Knex from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('posts', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.uuid('author_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.text('content');
    table.enum('post_type', ['text', 'image', 'carousel', 'video']).notNullable();
    table.integer('like_count').defaultTo(0);
    table.integer('comment_count').defaultTo(0);
    table.integer('share_count').defaultTo(0);
    table.integer('save_count').defaultTo(0);
    table.boolean('is_edited').defaultTo(false);
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
    table.timestamp('deleted_at').nullable();
  });

  // Create indexes
  await knex.schema.alterTable('posts', (table) => {
    table.index('author_id');
    table.index('created_at', 'idx_posts_created');
    table.index('post_type');
    table.index('post_type', 'idx_posts_type_created');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('posts');
}
