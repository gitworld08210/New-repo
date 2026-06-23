import Knex from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Enable row-level security on relevant tables
  // Note: These need to be executed with raw SQL since Knex doesn't have direct RLS support
  
  await knex.raw(`
    -- Enable RLS on users table
    ALTER TABLE users ENABLE ROW LEVEL SECURITY;
    
    -- Enable RLS on follows table
    ALTER TABLE follows ENABLE ROW LEVEL SECURITY;
    
    -- Enable RLS on blocks table
    ALTER TABLE blocks ENABLE ROW LEVEL SECURITY;
    
    -- Enable RLS on posts table
    ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
    
    -- Enable RLS on conversations table
    ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
    
    -- Enable RLS on messages table
    ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
    
    -- Enable RLS on reels table
    ALTER TABLE reels ENABLE ROW LEVEL SECURITY;
    
    -- Enable RLS on stories table
    ALTER TABLE stories ENABLE ROW LEVEL SECURITY;
    
    -- Enable RLS on notifications table
    ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
  `);
}

export async function down(knex: Knex): Promise<void> {
  // Disable RLS on all tables
  await knex.raw(`
    ALTER TABLE notifications DISABLE ROW LEVEL SECURITY;
    ALTER TABLE stories DISABLE ROW LEVEL SECURITY;
    ALTER TABLE reels DISABLE ROW LEVEL SECURITY;
    ALTER TABLE messages DISABLE ROW LEVEL SECURITY;
    ALTER TABLE conversations DISABLE ROW LEVEL SECURITY;
    ALTER TABLE posts DISABLE ROW LEVEL SECURITY;
    ALTER TABLE blocks DISABLE ROW LEVEL SECURITY;
    ALTER TABLE follows DISABLE ROW LEVEL SECURITY;
    ALTER TABLE users DISABLE ROW LEVEL SECURITY;
  `);
}
