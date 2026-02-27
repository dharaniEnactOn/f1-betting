#!/usr/bin/env node

/**
 * F1 Betting Platform - Database Seeding Script
 * 
 * This script seeds the Supabase database with 2026 F1 season data:
 * - 24 races from the 2026 F1 calendar
 * - 22 drivers from the 2026 roster
 * - Initial admin user setup
 * 
 * USAGE:
 *   node supabase/seed.js
 * 
 * REQUIREMENTS:
 *   - SUPABASE_URL environment variable
 *   - SUPABASE_SERVICE_ROLE_KEY environment variable
 *   - @supabase/supabase-js package installed
 */

import { createClient } from '@supabase/supabase-js';

// ============================================================================
// CONFIGURATION
// ============================================================================

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Error: Missing required environment variables');
  console.error('   Required: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

// Create Supabase client with service role key (bypasses RLS)
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// ============================================================================
// SEED DATA
// ============================================================================

const DRIVERS_2026 = [
  // McLaren
  { name: 'Lando Norris', team: 'McLaren', teamColor: '#FF8000', driverNumber: 1 },
  { name: 'Oscar Piastri', team: 'McLaren', teamColor: '#FF8000', driverNumber: 81 },
  
  // Red Bull Racing
  { name: 'Max Verstappen', team: 'Red Bull Racing', teamColor: '#3671C6', driverNumber: 3 },
  { name: 'Isack Hadjar', team: 'Red Bull Racing', teamColor: '#3671C6', driverNumber: 6 },
  
  // Mercedes
  { name: 'George Russell', team: 'Mercedes', teamColor: '#27F4D2', driverNumber: 63 },
  { name: 'Andrea Kimi Antonelli', team: 'Mercedes', teamColor: '#27F4D2', driverNumber: 12 },
  
  // Ferrari
  { name: 'Charles Leclerc', team: 'Ferrari', teamColor: '#E8002D', driverNumber: 16 },
  { name: 'Lewis Hamilton', team: 'Ferrari', teamColor: '#E8002D', driverNumber: 44 },
  
  // Aston Martin
  { name: 'Fernando Alonso', team: 'Aston Martin', teamColor: '#229971', driverNumber: 14 },
  { name: 'Lance Stroll', team: 'Aston Martin', teamColor: '#229971', driverNumber: 18 },
  
  // Williams
  { name: 'Alex Albon', team: 'Williams', teamColor: '#64C4FF', driverNumber: 23 },
  { name: 'Carlos Sainz', team: 'Williams', teamColor: '#64C4FF', driverNumber: 55 },
  
  // Racing Bulls
  { name: 'Liam Lawson', team: 'Racing Bulls', teamColor: '#6692FF', driverNumber: 30 },
  { name: 'Arvid Lindblad', team: 'Racing Bulls', teamColor: '#6692FF', driverNumber: 41 },
  
  // Haas
  { name: 'Esteban Ocon', team: 'Haas', teamColor: '#B6BABD', driverNumber: 31 },
  { name: 'Oliver Bearman', team: 'Haas', teamColor: '#B6BABD', driverNumber: 87 },
  
  // Audi
  { name: 'Nico Hulkenberg', team: 'Audi', teamColor: '#000000', driverNumber: 27 },
  { name: 'Gabriel Bortoleto', team: 'Audi', teamColor: '#000000', driverNumber: 5 },
  
  // Alpine
  { name: 'Pierre Gasly', team: 'Alpine', teamColor: '#0093CC', driverNumber: 10 },
  { name: 'Franco Colapinto', team: 'Alpine', teamColor: '#0093CC', driverNumber: 43 },
  
  // Cadillac
  { name: 'Sergio Perez', team: 'Cadillac', teamColor: '#FFD700', driverNumber: 11 },
  { name: 'Valtteri Bottas', team: 'Cadillac', teamColor: '#FFD700', driverNumber: 77 }
];

const RACES_2026 = [
  { name: 'Australian Grand Prix', circuit: 'Albert Park Circuit', country: 'Australia', scheduledDate: '2026-03-08' },
  { name: 'Chinese Grand Prix', circuit: 'Shanghai International Circuit', country: 'China', scheduledDate: '2026-03-15' },
  { name: 'Japanese Grand Prix', circuit: 'Suzuka Circuit', country: 'Japan', scheduledDate: '2026-03-29' },
  { name: 'Bahrain Grand Prix', circuit: 'Bahrain International Circuit', country: 'Bahrain', scheduledDate: '2026-04-12' },
  { name: 'Saudi Arabian Grand Prix', circuit: 'Jeddah Corniche Circuit', country: 'Saudi Arabia', scheduledDate: '2026-04-19' },
  { name: 'Miami Grand Prix', circuit: 'Miami International Autodrome', country: 'USA', scheduledDate: '2026-05-03' },
  { name: 'Canadian Grand Prix', circuit: 'Circuit Gilles Villeneuve', country: 'Canada', scheduledDate: '2026-05-24' },
  { name: 'Monaco Grand Prix', circuit: 'Circuit de Monaco', country: 'Monaco', scheduledDate: '2026-06-07' },
  { name: 'Barcelona-Catalunya Grand Prix', circuit: 'Circuit de Barcelona-Catalunya', country: 'Spain', scheduledDate: '2026-06-14' },
  { name: 'Austrian Grand Prix', circuit: 'Red Bull Ring', country: 'Austria', scheduledDate: '2026-06-28' },
  { name: 'British Grand Prix', circuit: 'Silverstone Circuit', country: 'United Kingdom', scheduledDate: '2026-07-05' },
  { name: 'Belgian Grand Prix', circuit: 'Circuit de Spa-Francorchamps', country: 'Belgium', scheduledDate: '2026-07-19' },
  { name: 'Hungarian Grand Prix', circuit: 'Hungaroring', country: 'Hungary', scheduledDate: '2026-07-26' },
  { name: 'Dutch Grand Prix', circuit: 'Circuit Zandvoort', country: 'Netherlands', scheduledDate: '2026-08-23' },
  { name: 'Italian Grand Prix', circuit: 'Autodromo Nazionale di Monza', country: 'Italy', scheduledDate: '2026-09-06' },
  { name: 'Spanish Grand Prix', circuit: 'IFEMA Madrid Street Circuit', country: 'Spain', scheduledDate: '2026-09-13' },
  { name: 'Azerbaijan Grand Prix', circuit: 'Baku City Circuit', country: 'Azerbaijan', scheduledDate: '2026-09-26' },
  { name: 'Singapore Grand Prix', circuit: 'Marina Bay Street Circuit', country: 'Singapore', scheduledDate: '2026-10-11' },
  { name: 'United States Grand Prix', circuit: 'Circuit of the Americas', country: 'USA', scheduledDate: '2026-10-25' },
  { name: 'Mexico City Grand Prix', circuit: 'Autódromo Hermanos Rodríguez', country: 'Mexico', scheduledDate: '2026-11-01' },
  { name: 'São Paulo Grand Prix', circuit: 'Autódromo José Carlos Pace', country: 'Brazil', scheduledDate: '2026-11-08' },
  { name: 'Las Vegas Grand Prix', circuit: 'Las Vegas Street Circuit', country: 'USA', scheduledDate: '2026-11-21' },
  { name: 'Qatar Grand Prix', circuit: 'Lusail International Circuit', country: 'Qatar', scheduledDate: '2026-11-29' },
  { name: 'Abu Dhabi Grand Prix', circuit: 'Yas Marina Circuit', country: 'UAE', scheduledDate: '2026-12-06' }
];

// ============================================================================
// SEEDING FUNCTIONS
// ============================================================================

async function seedDrivers() {
  console.log('📦 Seeding drivers...');
  
  let insertedCount = 0;
  let skippedCount = 0;
  
  for (const driver of DRIVERS_2026) {
    // Check if driver already exists
    const { data: existing } = await supabase
      .from('drivers')
      .select('driver_number')
      .eq('driver_number', driver.driverNumber)
      .single();
    
    if (existing) {
      skippedCount++;
      continue;
    }
    
    // Insert driver
    const { error } = await supabase
      .from('drivers')
      .insert({
        name: driver.name,
        team: driver.team,
        team_color: driver.teamColor,
        driver_number: driver.driverNumber
      });
    
    if (error) {
      console.error(`   ❌ Error inserting driver ${driver.name}:`, error.message);
    } else {
      insertedCount++;
    }
  }
  
  console.log(`   ✅ Inserted ${insertedCount} drivers`);
  if (skippedCount > 0) {
    console.log(`   ⏭️  Skipped ${skippedCount} existing drivers`);
  }
}

async function seedRaces() {
  console.log('📦 Seeding race weekends...');
  
  let insertedCount = 0;
  let skippedCount = 0;
  
  for (const race of RACES_2026) {
    // Check if race already exists
    const { data: existing } = await supabase
      .from('race_weekends')
      .select('id')
      .eq('name', race.name)
      .eq('scheduled_date', race.scheduledDate)
      .single();
    
    if (existing) {
      skippedCount++;
      continue;
    }
    
    // Insert race
    const { error } = await supabase
      .from('race_weekends')
      .insert({
        name: race.name,
        circuit: race.circuit,
        country: race.country,
        scheduled_date: race.scheduledDate,
        status: 'upcoming',
        current_stage: 0
      });
    
    if (error) {
      console.error(`   ❌ Error inserting race ${race.name}:`, error.message);
    } else {
      insertedCount++;
    }
  }
  
  console.log(`   ✅ Inserted ${insertedCount} races`);
  if (skippedCount > 0) {
    console.log(`   ⏭️  Skipped ${skippedCount} existing races`);
  }
}

async function setupAdminTrigger() {
  console.log('📦 Setting up admin user trigger...');
  
  // Note: The trigger is created via SQL migration (003_seed_2026_season.sql)
  // This function just verifies it exists
  
  const { data, error } = await supabase.rpc('pg_get_functiondef', {
    funcid: 'set_first_user_as_admin'
  });
  
  if (error) {
    console.log('   ⚠️  Admin trigger function not found (will be created by migration)');
  } else {
    console.log('   ✅ Admin trigger function exists');
  }
}

async function displaySummary() {
  console.log('\n============================================');
  console.log('📊 SEEDING SUMMARY');
  console.log('============================================');
  
  // Count drivers
  const { count: driverCount } = await supabase
    .from('drivers')
    .select('*', { count: 'exact', head: true });
  
  console.log(`Drivers in database: ${driverCount}`);
  
  // Count races
  const { count: raceCount } = await supabase
    .from('race_weekends')
    .select('*', { count: 'exact', head: true });
  
  console.log(`Races in database: ${raceCount}`);
  
  // Count profiles
  const { count: profileCount } = await supabase
    .from('profiles')
    .select('*', { count: 'exact', head: true });
  
  console.log(`Users registered: ${profileCount || 0}`);
  
  // Check for admin users
  const { count: adminCount } = await supabase
    .from('profiles')
    .select('*', { count: 'exact', head: true })
    .eq('is_admin', true);
  
  console.log(`Admin users: ${adminCount || 0}`);
  
  console.log('============================================\n');
}

// ============================================================================
// MAIN EXECUTION
// ============================================================================

async function main() {
  console.log('\n🏎️  F1 BETTING PLATFORM - DATABASE SEEDING');
  console.log('============================================\n');
  
  try {
    await seedDrivers();
    await seedRaces();
    await setupAdminTrigger();
    await displaySummary();
    
    console.log('✅ Seeding completed successfully!\n');
  } catch (error) {
    console.error('\n❌ Seeding failed:', error);
    process.exit(1);
  }
}

main();
