import Knex from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('user_key_bundles', (table) => {
    table.uuid('user_id').primary().notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.binary('identity_key_public').notNullable();
    table.binary('signed_prekey_public').notNullable();
    table.binary('signed_prekey_signature').notNullable();
    table.timestamp('signed_prekey_updated_at').defaultTo(knex.fn.now());
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('user_key_bundles');
}
