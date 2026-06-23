import Knex from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('notifications', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.enum('type', ['like', 'comment', 'follow', 'mention', 'reel', 'story', 'post', 'repost', 'share', 'reply']).notNullable();
    table.uuid('actor_id').references('id').inTable('users');
    table.enum('target_type', ['post', 'reel', 'comment', 'user', 'story', 'repost', 'share', 'reply']).nullable();
    table.uuid('target_id').nullable();
    table.boolean('is_read').defaultTo(false);
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });

  // Create indexes
  await knex.schema.alterTable('notifications', (table) => {
    table.index(['user_id', 'created_at'], 'idx_notifications_user');
    table.index(['user_id', 'is_read'], 'idx_notifications_unread');
    table.index('actor_id');
    table.index(['target_type', 'target_id']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('notifications');
}
