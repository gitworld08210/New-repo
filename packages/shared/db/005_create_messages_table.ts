import Knex from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('messages', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.uuid('conversation_id').notNullable().references('id').inTable('conversations').onDelete('CASCADE');
    table.uuid('sender_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.enum('message_type', ['text', 'image', 'video', 'audio', 'document', 'location']).notNullable();
    table.binary('encrypted_content').notNullable();
    table.binary('ephemeral_key').notNullable();
    table.integer('message_number').notNullable();
    table.integer('previous_chain_length').nullable();
    table.enum('state', ['sent', 'delivered', 'read']).defaultTo('sent');
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('edited_at').nullable();
    table.timestamp('deleted_at').nullable();
  });

  // Create indexes
  await knex.schema.alterTable('messages', (table) => {
    table.index(['conversation_id', 'created_at'], 'idx_messages_conversation');
    table.index('sender_id');
    table.index('state');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('messages');
}
