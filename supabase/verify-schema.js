#!/usr/bin/env node

/**
 * Script to verify the database schema was created correctly
 */

import pg from 'pg';

const { Client } = pg;

async function verifySchema() {
  const dbUrl = process.env.SUPABASE_DB_URL || process.argv[2];
  
  if (!dbUrl) {
    console.error('❌ Error: Database URL not provided');
    process.exit(1);
  }

  const client = new Client({
    connectionString: dbUrl,
    ssl: {
      rejectUnauthorized: false
    }
  });

  try {
    await client.connect();
    console.log('✅ Connected to database\n');

    // Query to get all tables
    const tablesQuery = `
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name;
    `;
    
    const tablesResult = await client.query(tablesQuery);
    console.log('📋 Tables created:');
    tablesResult.rows.forEach(row => {
      console.log(`  ✓ ${row.table_name}`);
    });
    console.log(`\nTotal: ${tablesResult.rows.length} tables\n`);

    // Query to get all indexes
    const indexesQuery = `
      SELECT indexname, tablename 
      FROM pg_indexes 
      WHERE schemaname = 'public' 
      AND indexname NOT LIKE '%_pkey'
      ORDER BY tablename, indexname;
    `;
    
    const indexesResult = await client.query(indexesQuery);
    console.log('🔍 Indexes created:');
    indexesResult.rows.forEach(row => {
      console.log(`  ✓ ${row.indexname} on ${row.tablename}`);
    });
    console.log(`\nTotal: ${indexesResult.rows.length} indexes\n`);

    // Query to get all foreign keys
    const fkQuery = `
      SELECT
        tc.table_name,
        kcu.column_name,
        ccu.table_name AS foreign_table_name,
        ccu.column_name AS foreign_column_name
      FROM information_schema.table_constraints AS tc
      JOIN information_schema.key_column_usage AS kcu
        ON tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema
      JOIN information_schema.constraint_column_usage AS ccu
        ON ccu.constraint_name = tc.constraint_name
        AND ccu.table_schema = tc.table_schema
      WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_schema = 'public'
      ORDER BY tc.table_name, kcu.column_name;
    `;
    
    const fkResult = await client.query(fkQuery);
    console.log('🔗 Foreign key relationships:');
    fkResult.rows.forEach(row => {
      console.log(`  ✓ ${row.table_name}.${row.column_name} → ${row.foreign_table_name}.${row.foreign_column_name}`);
    });
    console.log(`\nTotal: ${fkResult.rows.length} foreign keys\n`);

    console.log('✅ Schema verification complete!');

  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

verifySchema().catch(error => {
  console.error('❌ Unexpected error:', error);
  process.exit(1);
});
