import Knex from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Create conversations table
  await knex.schema.createTable('conversations', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.enum('type', ['direct', 'group']).notNullable();
    table.string('name', 100);
    table.uuid('created_by').references('id').inTable('users');
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
    table.timestamp('deleted_at').nullable();
  });

  // Create conversation participants table
  await knex.schema.createTable('conversation_participants', (table) => {
    table.uuid('conversation_id').notNullable().references('id').inTable('conversations').onDelete('CASCADE');
    table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.timestamp('joined_at').defaultTo(knex.fn.now());
    table.timestamp('last_read_at').nullable();
    table.primary(['conversation_id', 'user_id']);
  });

  // Create indexes
  await knex.schema.alterTable('conversations', (table) => {
    table.index('type');
    table.index('created_by');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('conversation_participants');
  await knex.schema.dropTable('conversations');
}
