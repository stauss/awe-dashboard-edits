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

    // Calculate date 6 months ago
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const dateString = sixMonthsAgo.toISOString().split('T')[0];

    console.log(`🗓️ Looking for resolved tickets since: ${dateString}`);

    const tests = [];

    // Test 1: Check if any resolved tickets exist
    const resolvedResponse = await fetch(`${baseUrl}/rest/api/3/search/jql`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jql: `project = TECH AND statusCategory = Done AND resolutiondate >= "${dateString}"`,
        maxResults: 10,
        fields: ['key', 'summary', 'created', 'resolutiondate', 'status']
      })
    });

    if (resolvedResponse.ok) {
      const resolvedData = await resolvedResponse.json();
      const issues = resolvedData.issues || [];
      
      // Calculate resolution times
      const resolutionTimes = issues.map((issue: any) => {
        if (issue.fields.resolutiondate && issue.fields.created) {
          const createdDate = new Date(issue.fields.created);
          const resolvedDate = new Date(issue.fields.resolutiondate);
          const resolutionTimeMs = resolvedDate.getTime() - createdDate.getTime();
          const resolutionTimeDays = resolutionTimeMs / (1000 * 60 * 60 * 24);
          
          return {
            key: issue.key,
            summary: issue.fields.summary,
            created: issue.fields.created,
            resolved: issue.fields.resolutiondate,
            resolutionTimeDays: Math.round(resolutionTimeDays * 100) / 100,
            status: issue.fields.status?.name
          };
        }
        return null;
      }).filter(Boolean);

      const avgResolutionTime = resolutionTimes.length > 0 
        ? resolutionTimes.reduce((sum, ticket) => sum + (ticket?.resolutionTimeDays || 0), 0) / resolutionTimes.length
        : 0;

      tests.push({
        name: 'Resolved Tickets Analysis',
        dateFilter: dateString,
        totalFound: issues.length,
        withValidDates: resolutionTimes.length,
        averageResolutionDays: Math.round(avgResolutionTime * 100) / 100,
        sampleTickets: resolutionTimes.slice(0, 5)
      });
    }

    // Test 2: Check broader date range if no recent resolved tickets
    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
    const yearDateString = oneYearAgo.toISOString().split('T')[0];

    const yearResolvedResponse = await fetch(`${baseUrl}/rest/api/3/search/jql`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jql: `project = TECH AND statusCategory = Done AND resolutiondate >= "${yearDateString}"`,
        maxResults: 50,
        fields: ['key', 'created', 'resolutiondate', 'status']
      })
    });

    if (yearResolvedResponse.ok) {
      const yearData = await yearResolvedResponse.json();
      const yearIssues = yearData.issues || [];
      
      tests.push({
        name: 'Resolved Tickets (1 Year)',
        dateFilter: yearDateString,
        totalFound: yearIssues.length,
        sampleStatuses: yearIssues.slice(0, 5).map((issue: any) => ({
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
      '/Users/caleb/Desktop/awe-dashboard/_json-testing/resolution-time-analysis.json',
      JSON.stringify({ tests, timestamp: new Date().toISOString() }, null, 2)
    );

    return {
      success: true,
      message: 'Resolution time analysis saved to _json-testing/resolution-time-analysis.json',
      tests,
      timestamp: new Date().toISOString()
    };

  } catch (error) {
    console.error('❌ Resolution time test error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    };
  }
});
