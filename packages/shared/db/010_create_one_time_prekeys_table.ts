import Knex from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('one_time_prekeys', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.integer('prekey_id').notNullable();
    table.binary('public_key').notNullable();
    table.boolean('is_used').defaultTo(false);
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
  });

  // Create indexes
  await knex.schema.alterTable('one_time_prekeys', (table) => {
    table.index(['user_id', 'is_used'], 'idx_prekeys_available');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('one_time_prekeys');
}
