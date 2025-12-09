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

    // Test different JQL approaches
    const tests = [];

    // Test 1: Simple TECH project count
    console.log('🔍 Testing TECH project total count...');
    const techResponse = await fetch(`${baseUrl}/rest/api/3/search/jql`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jql: 'project = TECH AND statusCategory != Done',
        maxResults: 1,
        fields: ['key']
      })
    });

    if (techResponse.ok) {
      const techData = await techResponse.json();
      console.log('📊 Full TECH response:', JSON.stringify(techData, null, 2));
      tests.push({
        name: 'TECH Active Count',
        success: true,
        fullResponse: techData,
        total: techData.total,
        maxResults: techData.maxResults,
        startAt: techData.startAt
      });
    } else {
      const errorText = await techResponse.text();
      tests.push({
        name: 'TECH Active Count',
        success: false,
        error: `HTTP ${techResponse.status}: ${errorText}`
      });
    }

    // Test 2: CB prefix search with different syntax
    console.log('🔍 Testing CB prefix search...');
    const cbResponse = await fetch(`${baseUrl}/rest/api/3/search/jql`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jql: 'project = TECH AND summary ~ "CB-" AND statusCategory != Done',
        maxResults: 5,
        fields: ['key', 'summary', 'status']
      })
    });

    if (cbResponse.ok) {
      const cbData = await cbResponse.json();
      console.log('📊 CB search response:', JSON.stringify(cbData, null, 2));
      tests.push({
        name: 'CB Prefix Search',
        success: true,
        fullResponse: cbData,
        total: cbData.total,
        issues: cbData.issues?.map((issue: any) => ({
          key: issue.key,
          summary: issue.fields.summary
        }))
      });
    } else {
      const errorText = await cbResponse.text();
      tests.push({
        name: 'CB Prefix Search',
        success: false,
        error: `HTTP ${cbResponse.status}: ${errorText}`
      });
    }

    return {
      success: true,
      tests,
      timestamp: new Date().toISOString()
    };

  } catch (error) {
    console.error('❌ Debug error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    };
  }
});
