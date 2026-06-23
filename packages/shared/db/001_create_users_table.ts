import Knex from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('users', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.string('username', 30).notNullable().unique();
    table.string('email', 255).notNullable().unique();
    table.string('password_hash', 255);
    table.string('display_name', 50);
    table.string('bio', 150);
    table.text('avatar_url');
    table.boolean('is_verified').defaultTo(false);
    table.boolean('is_private').defaultTo(false);
    table.boolean('is_banned').defaultTo(false);
    table.integer('strike_count').defaultTo(0);
    table.integer('follower_count').defaultTo(0);
    table.integer('following_count').defaultTo(0);
    table.integer('post_count').defaultTo(0);
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
    table.timestamp('deleted_at').nullable();
    table.timestamp('last_seen_at').nullable();
  });

  // Create indexes
  await knex.schema.alterTable('users', (table) => {
    table.index('username');
    table.index('email');
    table.index('created_at', 'idx_users_created_at');
    table.index('is_verified');
    table.index('is_private');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('users');
}
