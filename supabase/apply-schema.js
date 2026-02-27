#!/usr/bin/env node

/**
 * Script to apply the database schema to Supabase
 * 
 * Usage:
 *   node supabase/apply-schema.js
 * 
 * Environment variables:
 *   SUPABASE_DB_URL - PostgreSQL connection string
 *   Example: postgresql://postgres:password@db.xxx.supabase.co:5432/postgres
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';

const { Client } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function applySchema() {
  // Get database URL from environment or command line
  const dbUrl = process.env.SUPABASE_DB_URL || process.argv[2];
  
  if (!dbUrl) {
    console.error('❌ Error: Database URL not provided');
    console.error('');
    console.error('Usage:');
    console.error('  node supabase/apply-schema.js <database-url>');
    console.error('  OR');
    console.error('  SUPABASE_DB_URL=<database-url> node supabase/apply-schema.js');
    console.error('');
    console.error('Example:');
    console.error('  node supabase/apply-schema.js "postgresql://postgres:password@db.xxx.supabase.co:5432/postgres"');
    process.exit(1);
  }

  // Read schema file
  const schemaPath = path.join(__dirname, 'schema.sql');
  let schema;
  
  try {
    schema = fs.readFileSync(schemaPath, 'utf8');
    console.log('✅ Schema file loaded successfully');
  } catch (error) {
    console.error('❌ Error reading schema file:', error.message);
    process.exit(1);
  }

  // Connect to database
  const client = new Client({
    connectionString: dbUrl,
    ssl: {
      rejectUnauthorized: false
    }
  });

  try {
    console.log('🔌 Connecting to database...');
    await client.connect();
    console.log('✅ Connected to database');

    console.log('📝 Applying schema...');
    await client.query(schema);
    console.log('✅ Schema applied successfully!');

    console.log('');
    console.log('Database schema created with:');
    console.log('  - 10 tables (profiles, invite_codes, drivers, race_weekends, sessions, bets, transactions, odds_cache, cron_logs, race_results)');
    console.log('  - Foreign key relationships');
    console.log('  - Performance indexes');
    console.log('  - Automatic timestamp triggers');
    console.log('');
    console.log('Next steps:');
    console.log('  1. Set up Row Level Security (RLS) policies');
    console.log('  2. Seed the database with 2026 F1 data');
    console.log('  3. Create initial admin user');

  } catch (error) {
    console.error('❌ Error applying schema:', error.message);
    console.error('');
    console.error('Details:', error);
    process.exit(1);
  } finally {
    await client.end();
    console.log('🔌 Database connection closed');
  }
}

// Run the script
applySchema().catch(error => {
  console.error('❌ Unexpected error:', error);
  process.exit(1);
});
