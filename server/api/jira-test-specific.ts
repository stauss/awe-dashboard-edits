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

    const tests = [];

    // Test 1: Search for specific known tickets
    console.log('🔍 Testing specific ticket search...');
    const specificTicketsResponse = await fetch(`${baseUrl}/rest/api/3/search/jql`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jql: 'key in (TECH-4442, TECH-4458, TECH-4477)',
        maxResults: 10,
        fields: ['key', 'summary', 'status', 'created', 'assignee', 'project']
      })
    });

    if (specificTicketsResponse.ok) {
      const specificData = await specificTicketsResponse.json();
      tests.push({
        name: 'Specific Tickets Search',
        success: true,
        total: specificData.total,
        issues: specificData.issues?.map((issue: any) => ({
          key: issue.key,
          summary: issue.fields.summary,
          status: issue.fields.status?.name,
          statusCategory: issue.fields.status?.statusCategory?.name
        }))
      });
    } else {
      const errorText = await specificTicketsResponse.text();
      tests.push({
        name: 'Specific Tickets Search',
        success: false,
        error: `HTTP ${specificTicketsResponse.status}: ${errorText}`
      });
    }

    // Test 2: Search for all TECH project tickets
    console.log('🔍 Testing TECH project search...');
    const techProjectResponse = await fetch(`${baseUrl}/rest/api/3/search/jql`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jql: 'project = TECH',
        maxResults: 10,
        fields: ['key', 'summary', 'status', 'created', 'project']
      })
    });

    if (techProjectResponse.ok) {
      const techData = await techProjectResponse.json();
      tests.push({
        name: 'TECH Project Search',
        success: true,
        total: techData.total,
        issues: techData.issues?.slice(0, 5).map((issue: any) => ({
          key: issue.key,
          summary: issue.fields.summary,
          status: issue.fields.status?.name,
          statusCategory: issue.fields.status?.statusCategory?.name
        }))
      });
    } else {
      const errorText = await techProjectResponse.text();
      tests.push({
        name: 'TECH Project Search',
        success: false,
        error: `HTTP ${techProjectResponse.status}: ${errorText}`
      });
    }

    // Test 3: Search for active tickets in TECH project
    console.log('🔍 Testing active TECH tickets...');
    const activeTechResponse = await fetch(`${baseUrl}/rest/api/3/search/jql`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jql: 'project = TECH AND statusCategory != Done',
        maxResults: 10,
        fields: ['key', 'summary', 'status', 'created']
      })
    });

    if (activeTechResponse.ok) {
      const activeData = await activeTechResponse.json();
      tests.push({
        name: 'Active TECH Tickets',
        success: true,
        total: activeData.total,
        issues: activeData.issues?.slice(0, 5).map((issue: any) => ({
          key: issue.key,
          summary: issue.fields.summary,
          status: issue.fields.status?.name,
          statusCategory: issue.fields.status?.statusCategory?.name
        }))
      });
    } else {
      const errorText = await activeTechResponse.text();
      tests.push({
        name: 'Active TECH Tickets',
        success: false,
        error: `HTTP ${activeTechResponse.status}: ${errorText}`
      });
    }

    return {
      success: true,
      tests,
      timestamp: new Date().toISOString()
    };

  } catch (error) {
    console.error('❌ Test error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    };
  }
});
