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

    // Test 1: All tickets (no status filter)
    const allTicketsResponse = await fetch(`${baseUrl}/rest/api/3/search/jql`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jql: 'project = TECH',
        maxResults: 1000,
        fields: ['key', 'status']
      })
    });

    if (allTicketsResponse.ok) {
      const allData = await allTicketsResponse.json();
      const statusBreakdown: Record<string, number> = {};
      const categoryBreakdown: Record<string, number> = {};
      
      allData.issues?.forEach((issue: any) => {
        const status = issue.fields.status?.name || 'Unknown';
        const category = issue.fields.status?.statusCategory?.name || 'Unknown';
        
        statusBreakdown[status] = (statusBreakdown[status] || 0) + 1;
        categoryBreakdown[category] = (categoryBreakdown[category] || 0) + 1;
      });

      tests.push({
        name: 'All TECH Tickets',
        totalCount: allData.issues?.length || 0,
        statusBreakdown,
        categoryBreakdown
      });
    }

    // Test 2: Active tickets (statusCategory != Done)
    const activeResponse = await fetch(`${baseUrl}/rest/api/3/search/jql`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jql: 'project = TECH AND statusCategory != Done',
        maxResults: 1000,
        fields: ['key', 'status']
      })
    });

    if (activeResponse.ok) {
      const activeData = await activeResponse.json();
      const activeStatusBreakdown: Record<string, number> = {};
      
      activeData.issues?.forEach((issue: any) => {
        const status = issue.fields.status?.name || 'Unknown';
        activeStatusBreakdown[status] = (activeStatusBreakdown[status] || 0) + 1;
      });

      tests.push({
        name: 'Active Tickets (statusCategory != Done)',
        totalCount: activeData.issues?.length || 0,
        statusBreakdown: activeStatusBreakdown
      });
    }

    // Test 3: Completed tickets (statusCategory = Done)
    const completedResponse = await fetch(`${baseUrl}/rest/api/3/search/jql`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jql: 'project = TECH AND statusCategory = Done',
        maxResults: 100,
        fields: ['key', 'status', 'resolutiondate']
      })
    });

    if (completedResponse.ok) {
      const completedData = await completedResponse.json();
      const completedStatusBreakdown: Record<string, number> = {};
      
      completedData.issues?.forEach((issue: any) => {
        const status = issue.fields.status?.name || 'Unknown';
        completedStatusBreakdown[status] = (completedStatusBreakdown[status] || 0) + 1;
      });

      tests.push({
        name: 'Completed Tickets (statusCategory = Done)',
        totalCount: completedData.issues?.length || 0,
        statusBreakdown: completedStatusBreakdown,
        sampleCompletedTickets: completedData.issues?.slice(0, 3).map((issue: any) => ({
          key: issue.key,
          status: issue.fields.status?.name,
          statusCategory: issue.fields.status?.statusCategory?.name,
          resolutionDate: issue.fields.resolutiondate
        }))
      });
    }

    // Save results to file
    const fs = await import('fs/promises');
    await fs.writeFile(
      '/Users/caleb/Desktop/awe-dashboard/_json-testing/status-verification.json',
      JSON.stringify({ tests, timestamp: new Date().toISOString() }, null, 2)
    );

    return {
      success: true,
      message: 'Status filter verification saved to _json-testing/status-verification.json',
      summary: {
        testsRun: tests.length,
        file: '_json-testing/status-verification.json'
      },
      tests,
      timestamp: new Date().toISOString()
    };

  } catch (error) {
    console.error('❌ Status verification error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    };
  }
});
