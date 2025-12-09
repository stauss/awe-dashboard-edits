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

    // Calculate date 60 days ago
    const sixtyDaysAgo = new Date();
    sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);
    const dateString = sixtyDaysAgo.toISOString().split('T')[0];

    console.log(`🗓️ Looking for resolved tickets since: ${dateString} (60 days ago)`);

    const response = await fetch(`${baseUrl}/rest/api/3/search/jql`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jql: `project = TECH AND statusCategory = Done AND resolutiondate >= "${dateString}" ORDER BY resolutiondate DESC`,
        maxResults: 50,
        fields: ['key', 'summary', 'created', 'resolutiondate', 'status']
      })
    });

    if (!response.ok) {
      throw new Error(`Jira API error: ${response.status}`);
    }

    const data = await response.json();
    const issues = data.issues || [];
    
    // Calculate resolution times in hours
    const resolutionTimes = issues.map((issue: any) => {
      if (issue.fields.resolutiondate && issue.fields.created) {
        const createdDate = new Date(issue.fields.created);
        const resolvedDate = new Date(issue.fields.resolutiondate);
        const resolutionTimeMs = resolvedDate.getTime() - createdDate.getTime();
        const resolutionTimeHours = resolutionTimeMs / (1000 * 60 * 60);
        
        return {
          key: issue.key,
          summary: issue.fields.summary,
          created: issue.fields.created,
          resolved: issue.fields.resolutiondate,
          resolutionTimeHours: Math.round(resolutionTimeHours * 100) / 100,
          status: issue.fields.status?.name
        };
      }
      return null;
    }).filter(Boolean);

    const avgResolutionTime = resolutionTimes.length > 0 
      ? resolutionTimes.reduce((sum: number, ticket: any) => sum + (ticket?.resolutionTimeHours || 0), 0) / resolutionTimes.length
      : 0;

    const result = {
      dateFilter: dateString,
      daysBack: 60,
      totalFound: issues.length,
      withValidDates: resolutionTimes.length,
      averageResolutionHours: Math.round(avgResolutionTime * 100) / 100,
      sampleTickets: resolutionTimes.slice(0, 10)
    };

    // Save results to file
    const fs = await import('fs/promises');
    await fs.writeFile(
      '/Users/caleb/Desktop/awe-dashboard/_json-testing/resolution-time-60-days.json',
      JSON.stringify({ result, timestamp: new Date().toISOString() }, null, 2)
    );

    return {
      success: true,
      message: 'Resolution time analysis (60 days) saved to _json-testing/resolution-time-60-days.json',
      result,
      timestamp: new Date().toISOString()
    };

  } catch (error) {
    console.error('❌ 60-day resolution time test error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    };
  }
});
