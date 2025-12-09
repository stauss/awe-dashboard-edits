export default defineEventHandler(async (event) => {
  try {
    const jiraUrl = process.env.JIRA_URL;
    const jiraEmail = process.env.JIRA_EMAIL;
    const jiraApiToken = process.env.JIRA_API_TOKEN;

    if (!jiraUrl || !jiraEmail || !jiraApiToken) {
      throw new Error('Missing Jira credentials');
    }

    const baseUrl = jiraUrl.endsWith('/') ? jiraUrl.slice(0, -1) : jiraUrl;
    const auth = Buffer.from(`${jiraEmail}:${jiraApiToken}`).toString('base64');

    // Test 1: Get available fields from Jira
    console.log('🔍 Getting available Jira fields...');
    const fieldsResponse = await fetch(`${baseUrl}/rest/api/3/field`, {
      method: 'GET',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
      }
    });

    let availableFields = [];
    if (fieldsResponse.ok) {
      availableFields = await fieldsResponse.json();
    }

    // Test 2: Get a sample ticket with all fields to see actual data structure
    console.log('🔍 Getting sample ticket with all fields...');
    const sampleResponse = await fetch(`${baseUrl}/rest/api/3/search/jql`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jql: 'project = TECH',
        maxResults: 1,
        fields: ['*all'] // Get all available fields
      })
    });

    let sampleTicket = null;
    if (sampleResponse.ok) {
      const sampleData = await sampleResponse.json();
      sampleTicket = sampleData.issues?.[0];
    }

    // Test 3: Get field schema information
    console.log('🔍 Getting field schema...');
    const schemaResponse = await fetch(`${baseUrl}/rest/api/3/search/jql`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jql: 'project = TECH',
        maxResults: 1,
        fields: ['*all'],
        expand: ['names', 'schema']
      })
    });

    let schemaInfo = null;
    if (schemaResponse.ok) {
      schemaInfo = await schemaResponse.json();
    }

    return {
      success: true,
      data: {
        availableFields: availableFields.slice(0, 50), // Limit to first 50 for readability
        totalFieldCount: availableFields.length,
        sampleTicketFields: sampleTicket ? Object.keys(sampleTicket.fields || {}) : [],
        sampleTicketData: sampleTicket ? {
          key: sampleTicket.key,
          fields: sampleTicket.fields
        } : null,
        schemaNames: schemaInfo?.names || null,
        schemaInfo: schemaInfo?.schema || null
      },
      timestamp: new Date().toISOString()
    };

  } catch (error) {
    console.error('❌ Fields test error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    };
  }
});
