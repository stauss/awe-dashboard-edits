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

    // Test different organization field syntaxes
    const orgQueries = [
      'project = TECH AND "Organizations[Organization]" = "CB"',
      'project = TECH AND Organizations = "CB"', 
      'project = TECH AND customfield_10002 = "CB"',
      'project = TECH AND "customfield_10002[Organization]" = "CB"',
      'project = TECH AND Organizations in ("CB")',
      'project = TECH AND "Organizations[Organization]" in ("CB")'
    ];

    for (const jql of orgQueries) {
      console.log(`🔍 Testing JQL: ${jql}`);
      
      try {
        const response = await fetch(`${baseUrl}/rest/api/3/search/jql`, {
          method: 'POST',
          headers: {
            'Authorization': `Basic ${auth}`,
            'Accept': 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            jql,
            maxResults: 5,
            fields: ['key', 'summary', 'customfield_10002']
          })
        });

        if (response.ok) {
          const data = await response.json();
          tests.push({
            jql,
            success: true,
            count: data.issues ? data.issues.length : 0,
            issues: data.issues?.map((issue: any) => ({
              key: issue.key,
              summary: issue.fields.summary,
              organizations: issue.fields.customfield_10002
            })) || []
          });
        } else {
          const errorText = await response.text();
          tests.push({
            jql,
            success: false,
            error: `HTTP ${response.status}: ${errorText}`
          });
        }
      } catch (error) {
        tests.push({
          jql,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    // Also test getting all organizations that exist
    console.log('🔍 Getting all unique organizations...');
    try {
      const allOrgsResponse = await fetch(`${baseUrl}/rest/api/3/search/jql`, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jql: 'project = TECH AND customfield_10002 is not EMPTY',
          maxResults: 50,
          fields: ['key', 'summary', 'customfield_10002']
        })
      });

      if (allOrgsResponse.ok) {
        const allOrgsData = await allOrgsResponse.json();
        const uniqueOrgs = new Set();
        
        allOrgsData.issues?.forEach((issue: any) => {
          const orgs = issue.fields.customfield_10002;
          if (Array.isArray(orgs)) {
            orgs.forEach(org => uniqueOrgs.add(org.name));
          }
        });

        tests.push({
          name: 'All Organizations Found',
          success: true,
          uniqueOrganizations: Array.from(uniqueOrgs),
          sampleTickets: allOrgsData.issues?.slice(0, 5).map((issue: any) => ({
            key: issue.key,
            summary: issue.fields.summary,
            organizations: issue.fields.customfield_10002
          })) || []
        });
      }
    } catch (error) {
      tests.push({
        name: 'All Organizations Found',
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    return {
      success: true,
      tests,
      timestamp: new Date().toISOString()
    };

  } catch (error) {
    console.error('❌ Organization field test error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    };
  }
});
