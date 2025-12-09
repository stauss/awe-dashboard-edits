<template>
  <div class="container mx-auto p-6">
    <h1 class="text-3xl font-bold mb-6">🧪 Jira API Test Dashboard</h1>
    
    <!-- Test Controls -->
    <div class="bg-gray-100 p-4 rounded-lg mb-6">
      <div class="flex gap-4 mb-4">
        <button 
          @click="testConnection" 
          :disabled="loading"
          class="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 disabled:opacity-50"
        >
          {{ loading ? 'Testing...' : 'Test Connection' }}
        </button>
        
        <button 
          @click="testIndividualFunctions" 
          :disabled="loading"
          class="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 disabled:opacity-50"
        >
          Test Individual Functions
        </button>
        
        <button 
          @click="clearResults" 
          class="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600"
        >
          Clear Results
        </button>
      </div>
      
      <div v-if="loading" class="text-blue-600">
        ⏳ Testing in progress... This may take a few moments.
      </div>
    </div>

    <!-- Results Display -->
    <div v-if="results" class="space-y-6">
      <!-- Success/Error Status -->
      <div :class="results.success ? 'bg-green-100 border-green-500' : 'bg-red-100 border-red-500'" 
           class="border-l-4 p-4 rounded">
        <div class="flex items-center">
          <span v-if="results.success" class="text-green-600 text-xl mr-2">✅</span>
          <span v-else class="text-red-600 text-xl mr-2">❌</span>
          <h2 class="text-lg font-semibold">
            {{ results.success ? 'Test Successful!' : 'Test Failed' }}
          </h2>
        </div>
        <p class="text-sm text-gray-600 mt-1">{{ results.timestamp }}</p>
      </div>

      <!-- Error Details -->
      <div v-if="!results.success" class="bg-red-50 p-4 rounded-lg">
        <h3 class="font-semibold text-red-800 mb-2">Error Details:</h3>
        <p class="text-red-700 mb-2">{{ results.error }}</p>
        
        <div v-if="results.details" class="text-sm">
          <p><strong>HTTP Status:</strong> {{ results.details.status }}</p>
          <p><strong>Status Text:</strong> {{ results.details.statusText }}</p>
          <details class="mt-2">
            <summary class="cursor-pointer font-medium">Response Data</summary>
            <pre class="bg-gray-100 p-2 mt-2 rounded text-xs overflow-auto">{{ JSON.stringify(results.details.data, null, 2) }}</pre>
          </details>
        </div>
      </div>

      <!-- Success Data -->
      <div v-if="results.success && results.data" class="bg-white border rounded-lg p-6">
        <h3 class="text-xl font-semibold mb-4">📊 Jira Statistics</h3>
        
        <!-- Test Mode Results -->
        <div v-if="results.testMode" class="space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div class="bg-blue-50 p-4 rounded-lg">
              <h4 class="font-semibold text-blue-800">Total Active Tickets</h4>
              <p class="text-2xl font-bold text-blue-600">{{ results.data.totalActiveTickets }}</p>
            </div>
            
            <div class="bg-green-50 p-4 rounded-lg">
              <h4 class="font-semibold text-green-800">Organizations</h4>
              <p class="text-2xl font-bold text-green-600">{{ Object.keys(results.data.ticketsByOrganization).length }}</p>
            </div>
            
            <div class="bg-purple-50 p-4 rounded-lg">
              <h4 class="font-semibold text-purple-800">Avg Resolution Time</h4>
              <p class="text-2xl font-bold text-purple-600">{{ results.data.averageResolutionTime.toFixed(1) }} days</p>
            </div>
          </div>
          
          <!-- Tickets by Organization -->
          <div class="bg-gray-50 p-4 rounded-lg">
            <h4 class="font-semibold mb-3">🏢 Tickets by Organization</h4>
            <div class="grid grid-cols-2 md:grid-cols-4 gap-2">
              <div v-for="(count, org) in results.data.ticketsByOrganization" :key="org" 
                   class="bg-white p-2 rounded text-center">
                <div class="font-semibold">{{ org }}</div>
                <div class="text-lg text-blue-600">{{ count }}</div>
              </div>
            </div>
          </div>
        </div>
        
        <!-- Normal Mode Results -->
        <div v-else class="space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div class="bg-blue-50 p-4 rounded-lg">
              <h4 class="font-semibold text-blue-800">Total Active Tickets</h4>
              <p class="text-2xl font-bold text-blue-600">{{ results.data.totalActiveTickets }}</p>
            </div>
            
            <div class="bg-green-50 p-4 rounded-lg">
              <h4 class="font-semibold text-green-800">Organizations</h4>
              <p class="text-2xl font-bold text-green-600">{{ Object.keys(results.data.ticketsByOrganization).length }}</p>
            </div>
            
            <div class="bg-purple-50 p-4 rounded-lg">
              <h4 class="font-semibold text-purple-800">Avg Resolution Time</h4>
              <p class="text-2xl font-bold text-purple-600">{{ results.data.averageResolutionTime.toFixed(1) }} days</p>
            </div>
          </div>
          
          <!-- Tickets by Organization -->
          <div class="bg-gray-50 p-4 rounded-lg">
            <h4 class="font-semibold mb-3">🏢 Tickets by Organization</h4>
            <div class="grid grid-cols-2 md:grid-cols-4 gap-2">
              <div v-for="(count, org) in results.data.ticketsByOrganization" :key="org" 
                   class="bg-white p-2 rounded text-center">
                <div class="font-semibold">{{ org }}</div>
                <div class="text-lg text-blue-600">{{ count }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Raw JSON Data -->
      <details class="bg-gray-50 p-4 rounded-lg">
        <summary class="cursor-pointer font-medium">🔍 Raw JSON Response</summary>
        <pre class="bg-gray-100 p-4 mt-2 rounded text-xs overflow-auto">{{ JSON.stringify(results, null, 2) }}</pre>
      </details>
    </div>

    <!-- Instructions -->
    <div class="mt-8 bg-yellow-50 border-yellow-200 border p-4 rounded-lg">
      <h3 class="font-semibold text-yellow-800 mb-2">💡 Testing Instructions</h3>
      <ul class="text-sm text-yellow-700 space-y-1">
        <li><strong>Test Connection:</strong> Tests the full API with comprehensive statistics</li>
        <li><strong>Test Individual Functions:</strong> Tests each API method separately for debugging</li>
        <li><strong>Check Console:</strong> Open browser dev tools to see detailed logs</li>
        <li><strong>Environment:</strong> Ensure your .env file has JIRA_URL, JIRA_EMAIL, and JIRA_API_TOKEN</li>
      </ul>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const loading = ref(false)
const results = ref(null)

async function testConnection() {
  loading.value = true
  results.value = null
  
  try {
    console.log('🧪 Starting Jira API test...')
    const response = await $fetch('/api/jira-fetch')
    results.value = response
    console.log('✅ Test completed:', response)
  } catch (error) {
    console.error('❌ Test failed:', error)
    results.value = {
      success: false,
      error: error.message || 'Network error occurred',
      timestamp: new Date().toISOString()
    }
  } finally {
    loading.value = false
  }
}

async function testIndividualFunctions() {
  loading.value = true
  results.value = null
  
  try {
    console.log('🧪 Starting individual function tests...')
    const response = await $fetch('/api/jira-fetch?test=true')
    results.value = response
    console.log('✅ Individual tests completed:', response)
  } catch (error) {
    console.error('❌ Individual tests failed:', error)
    results.value = {
      success: false,
      error: error.message || 'Network error occurred',
      timestamp: new Date().toISOString()
    }
  } finally {
    loading.value = false
  }
}

function clearResults() {
  results.value = null
}
</script>

<style scoped>
.container {
  max-width: 1200px;
}
</style>
