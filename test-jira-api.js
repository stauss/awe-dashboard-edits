#!/usr/bin/env node

/**
 * Test script for Jira API integration
 * Run with: node test-jira-api.js
 */

import { JiraApiClient } from './server/api/jira-fetch.ts';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

async function testJiraConnection() {
  console.log('🧪 Testing Jira API Connection...\n');

  try {
    // Check environment variables
    console.log('1️⃣ Checking environment variables...');
    const requiredVars = ['JIRA_URL', 'JIRA_EMAIL', 'JIRA_API_TOKEN'];
    const missingVars = requiredVars.filter(varName => !process.env[varName]);
    
    if (missingVars.length > 0) {
      console.error('❌ Missing environment variables:', missingVars.join(', '));
      console.log('💡 Make sure to copy .env.example to .env and fill in your credentials');
      return;
    }
    console.log('✅ All environment variables present\n');

    // Initialize client
    console.log('2️⃣ Initializing Jira client...');
    const jiraClient = new JiraApiClient();
    console.log('✅ Jira client initialized\n');

    // Test individual functions
    console.log('3️⃣ Testing individual API functions...\n');

    // Test 1: Get total active tickets
    console.log('   📊 Testing getTotalActiveTickets()...');
    const startTime1 = Date.now();
    const totalActive = await jiraClient.getTotalActiveTickets();
    const duration1 = Date.now() - startTime1;
    console.log(`   ✅ Total active tickets: ${totalActive} (${duration1}ms)\n`);

    // Test 2: Get tickets by organization
    console.log('   🏢 Testing getActiveTicketsByOrganization()...');
    const startTime2 = Date.now();
    const ticketsByOrg = await jiraClient.getActiveTicketsByOrganization();
    const duration2 = Date.now() - startTime2;
    console.log(`   ✅ Tickets by organization (${duration2}ms):`);
    Object.entries(ticketsByOrg).forEach(([org, count]) => {
      console.log(`      ${org}: ${count} tickets`);
    });
    console.log();

    // Test 3: Get average resolution time
    console.log('   ⏱️  Testing getAverageResolutionTime()...');
    const startTime3 = Date.now();
    const avgResolution = await jiraClient.getAverageResolutionTime();
    const duration3 = Date.now() - startTime3;
    console.log(`   ✅ Average resolution time: ${avgResolution.toFixed(2)} days (${duration3}ms)\n`);

    // Test 4: Get comprehensive statistics
    console.log('4️⃣ Testing comprehensive getTicketStatistics()...');
    const startTime4 = Date.now();
    const stats = await jiraClient.getTicketStatistics();
    const duration4 = Date.now() - startTime4;
    console.log(`   ✅ Comprehensive stats retrieved (${duration4}ms):`);
    console.log('   📈 Results:');
    console.log(`      Total Active: ${stats.totalActiveTickets}`);
    console.log(`      Avg Resolution: ${stats.averageResolutionTime} days`);
    console.log('      By Organization:');
    Object.entries(stats.ticketsByOrganization).forEach(([org, count]) => {
      console.log(`        ${org}: ${count} tickets`);
    });

    console.log('\n🎉 All tests passed successfully!');
    console.log(`📊 Total test duration: ${Date.now() - startTime1}ms`);

  } catch (error) {
    console.error('\n❌ Test failed with error:');
    console.error('Error message:', error.message);
    
    if (error.response) {
      console.error('HTTP Status:', error.response.status);
      console.error('Response data:', error.response.data);
    }
    
    console.log('\n🔍 Troubleshooting tips:');
    console.log('1. Verify your Jira URL is correct (e.g., https://yourcompany.atlassian.net)');
    console.log('2. Check that your email address is correct');
    console.log('3. Ensure your API token is valid and has proper permissions');
    console.log('4. Verify your Jira instance is accessible');
  }
}

// Run the test
testJiraConnection();
