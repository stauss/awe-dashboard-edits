export default defineEventHandler(async (event) => {
  try {
    const jiraUrl = process.env.JIRA_URL;
    const jiraEmail = process.env.JIRA_EMAIL;
    const jiraToken = process.env.JIRA_API_TOKEN;

    if (!jiraUrl || !jiraEmail || !jiraToken) {
      return {
        success: false,
        error: 'Missing Jira credentials',
      };
    }

    const auth = Buffer.from(`${jiraEmail}:${jiraToken}`).toString('base64');
    
    // Test 1: Use JQL Parse API to validate our queries
    console.log('🔍 Testing JQL Parse API...');
    const jqlQueries = [
      'project = "AWE Technology Team"',
      'project = "AWE Technology Team" AND statusCategory != Done',
      'project = "AWE Technology Team" AND Organizations = AWE'
    ];
    
    const parseResults = [];
    
    for (const jql of jqlQueries) {
      console.log(`🔍 Parsing JQL: ${jql}`);
      const parseResponse = await fetch(`${jiraUrl}/rest/api/3/jql/parse`, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          queries: [jql]
        })
      });
      
      const parseData = await parseResponse.json();
      console.log(`📊 Parse result:`, JSON.stringify(parseData, null, 2));
      parseResults.push({ jql, result: parseData });
    }
    
    // Test 2: Use the correct search endpoint (not deprecated)
    console.log('🔍 Testing correct search endpoint...');
    const searchResponse = await fetch(`${jiraUrl}/rest/api/3/search`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jql: 'project = "AWE Technology Team"',
        maxResults: 10,
        fields: ['key', 'status', 'resolution', 'project']
      })
    });
    
    console.log('📊 Search response status:', searchResponse.status);
    const searchData = await searchResponse.json();
    console.log('📊 Search total:', searchData.total);
    console.log('📊 Sample issues:', JSON.stringify(searchData.issues?.slice(0, 3).map((i: any) => ({
      key: i.key,
      status: i.fields?.status?.name,
      resolution: i.fields?.resolution?.name || 'Unresolved'
    })), null, 2));

    // Test 3: Get active tickets with POST method
    console.log('🔍 Testing active tickets with POST...');
    const activeResponse = await fetch(`${jiraUrl}/rest/api/3/search`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jql: 'project = "AWE Technology Team" AND statusCategory != Done',
        maxResults: 1,
        fields: ['key']
      })
    });
    
    const activeData = await activeResponse.json();
    console.log('📊 Active tickets total:', activeData.total);

    return {
      success: true,
      data: {
        parseResults,
        searchTotal: searchData.total,
        activeTotal: activeData.total,
        sampleIssues: searchData.issues?.slice(0, 3).map((i: any) => ({
          key: i.key,
          status: i.fields?.status?.name,
          resolution: i.fields?.resolution?.name || 'Unresolved'
        }))
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error('❌ JQL Test Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
      timestamp: new Date().toISOString(),
    };
  }
});
