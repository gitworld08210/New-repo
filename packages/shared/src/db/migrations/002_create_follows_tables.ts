import Knex from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Create follows table
  await knex.schema.createTable('follows', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.uuid('follower_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.uuid('followee_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.unique(['follower_id', 'followee_id']);
  });

  // Create blocks table
  await knex.schema.createTable('blocks', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.uuid('blocker_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.uuid('blocked_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.unique(['blocker_id', 'blocked_id']);
  });

  // Create follow requests table
  await knex.schema.createTable('follow_requests', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.uuid('requester_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.uuid('target_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.enum('status', ['pending', 'approved', 'declined']).defaultTo('pending');
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
    table.unique(['requester_id', 'target_id']);
  });

  // Create indexes
  await knex.schema.alterTable('follows', (table) => {
    table.index('follower_id');
    table.index('followee_id');
    table.index('created_at', 'idx_follows_created');
  });

  await knex.schema.alterTable('blocks', (table) => {
    table.index('blocker_id');
    table.index('blocked_id');
  });

  await knex.schema.alterTable('follow_requests', (table) => {
    table.index('requester_id');
    table.index('target_id');
    table.index('status');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('follow_requests');
  await knex.schema.dropTable('blocks');
  await knex.schema.dropTable('follows');
}
