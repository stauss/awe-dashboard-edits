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

    // Get sample tickets with full field data
    console.log('🔍 Getting sample tickets with all fields...');
    const sampleResponse = await fetch(`${baseUrl}/rest/api/3/search/jql`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jql: 'project = TECH AND statusCategory != Done',
        maxResults: 10,
        fields: ['*all']
      })
    });

    if (!sampleResponse.ok) {
      const errorText = await sampleResponse.text();
      throw new Error(`HTTP ${sampleResponse.status}: ${errorText}`);
    }

    const sampleData = await sampleResponse.json();
    const tickets = sampleData.issues || [];

    // Save to file
    const fs = await import('fs/promises');
    const outputData = {
      totalSamples: tickets.length,
      timestamp: new Date().toISOString(),
      tickets: tickets.map((ticket: any) => ({
        key: ticket.key,
        summary: ticket.fields.summary,
        status: ticket.fields.status?.name,
        statusCategory: ticket.fields.status?.statusCategory?.name,
        assignee: ticket.fields.assignee?.displayName,
        created: ticket.fields.created,
        customFields: Object.keys(ticket.fields)
          .filter(key => key.startsWith('customfield_'))
          .reduce((acc: any, key) => {
            acc[key] = ticket.fields[key];
            return acc;
          }, {}),
        allFields: Object.keys(ticket.fields)
      }))
    };

    // Write to file
    await fs.writeFile(
      '/Users/caleb/Desktop/awe-dashboard/_json-testing/sample-tickets-analysis.json',
      JSON.stringify(outputData, null, 2)
    );

    // Also get available field definitions
    const fieldsResponse = await fetch(`${baseUrl}/rest/api/3/field`, {
      method: 'GET',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
      }
    });

    let fieldDefinitions = [];
    if (fieldsResponse.ok) {
      fieldDefinitions = await fieldsResponse.json();
    }

    // Save field definitions
    await fs.writeFile(
      '/Users/caleb/Desktop/awe-dashboard/_json-testing/jira-field-definitions.json',
      JSON.stringify(fieldDefinitions, null, 2)
    );

    return {
      success: true,
      message: 'Sample data saved to files',
      files: [
        '_json-testing/sample-tickets-analysis.json',
        '_json-testing/jira-field-definitions.json'
      ],
      summary: {
        sampleCount: tickets.length,
        customFieldsFound: Object.keys(tickets[0]?.fields || {})
          .filter(key => key.startsWith('customfield_')).length,
        totalFieldDefinitions: fieldDefinitions.length
      },
      timestamp: new Date().toISOString()
    };

  } catch (error) {
    console.error('❌ Sample data error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    };
  }
});
