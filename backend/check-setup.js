// Quick diagnostic script to check Supabase setup
require('dotenv').config();
const path = require('path');
const fs = require('fs');

console.log('=== Onday Boutique Setup Check (Supabase) ===\n');

// Check .env file
console.log('1. Checking .env file...');
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  console.log('   ✓ .env file exists');
  require('dotenv').config({ path: envPath });
} else {
  console.log('   ✗ .env file NOT found');
  console.log('   → Create .env file from env.example');
  process.exit(1);
}

// Check environment variables
console.log('\n2. Checking environment variables...');
const requiredVars = ['SECRET_KEY', 'JWT_SECRET', 'SUPABASE_URL', 'SUPABASE_SERVICE_KEY'];
let allVarsPresent = true;

requiredVars.forEach(varName => {
  if (process.env[varName]) {
    const value = process.env[varName];
    // Mask sensitive values
    if (varName.includes('KEY') || varName.includes('SECRET')) {
      const masked = value.substring(0, 10) + '...' + value.substring(value.length - 5);
      console.log(`   ✓ ${varName} is set (${masked})`);
    } else {
      console.log(`   ✓ ${varName} is set`);
    }
  } else {
    console.log(`   ✗ ${varName} is NOT set`);
    allVarsPresent = false;
  }
});

if (!allVarsPresent) {
  console.log('   → Please set missing variables in .env file');
  console.log('   → Get Supabase keys from: https://app.supabase.com/project/YOUR_PROJECT/settings/api');
  process.exit(1);
}

// Test Supabase connection
console.log('\n3. Testing Supabase connection...');
(async () => {
  try {
    const { supabase } = require('./database');
    
    // Test connection by querying a table
    const { data, error } = await supabase
      .from('customers')
      .select('id')
      .limit(1);
    
    if (error) {
      // If table doesn't exist, that's okay - just means schema not run yet
      if (error.code === '42P01') {
        console.log('   ✓ Supabase connection successful');
        console.log('   ⚠ Tables not created yet - run schema.sql in Supabase SQL Editor');
      } else {
        throw error;
      }
    } else {
      console.log('   ✓ Supabase connection successful');
      console.log('   ✓ Database tables exist');
    }
    
    console.log('\n=== Setup Check Complete ===');
    console.log('✓ All checks passed! You can start the server with: npm start');
    process.exit(0);
  } catch (error) {
    console.log(`   ✗ Supabase connection failed: ${error.message}`);
    
    if (error.message.includes('Invalid API key')) {
      console.log('   → Check SUPABASE_SERVICE_KEY in .env file');
      console.log('   → Make sure you\'re using Service Role Key (not anon key)');
    } else if (error.message.includes('fetch')) {
      console.log('   → Check SUPABASE_URL in .env file');
      console.log('   → Make sure URL is correct (https://xxxxx.supabase.co)');
    }
    
    process.exit(1);
  }
})();
