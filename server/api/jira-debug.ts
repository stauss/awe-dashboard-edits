export default defineEventHandler(async (event) => {
  try {
    const jiraUrl = process.env.JIRA_URL;
    const jiraEmail = process.env.JIRA_EMAIL;
    const jiraToken = process.env.JIRA_API_TOKEN;

    console.log('🔍 Credentials check:');
    console.log('- JIRA_URL:', jiraUrl ? 'SET' : 'MISSING');
    console.log('- JIRA_EMAIL:', jiraEmail ? 'SET' : 'MISSING');
    console.log('- JIRA_TOKEN:', jiraToken ? 'SET' : 'MISSING');

    if (!jiraUrl || !jiraEmail || !jiraToken) {
      return {
        success: false,
        error: 'Missing Jira credentials',
      };
    }

    const auth = Buffer.from(`${jiraEmail}:${jiraToken}`).toString('base64');
    
    // Test authentication first
    console.log('🔍 Testing authentication...');
    const authResponse = await fetch(`${jiraUrl}/rest/api/3/myself`, {
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
      },
    });
    
    console.log('📊 Auth response status:', authResponse.status);
    const authData = await authResponse.json();
    console.log('📊 Auth data:', JSON.stringify(authData, null, 2));
    
    // Test 1: Simple query to get any issues
    console.log('🔍 Testing: Simple query for any issues');
    const simpleResponse = await fetch(`${jiraUrl}/rest/api/3/search?maxResults=5`, {
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
      },
    });
    
    console.log('📊 Simple response status:', simpleResponse.status);
    const simpleData = await simpleResponse.json();
    console.log('📊 Simple response total:', simpleData.total);
    
    // Test 2: Try with ORDER BY to get recent issues
    console.log('🔍 Testing: Recent issues with ORDER BY');
    const recentResponse = await fetch(`${jiraUrl}/rest/api/3/search?jql=ORDER BY created DESC&maxResults=5`, {
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
      },
    });
    
    const recentData = await recentResponse.json();
    console.log('📊 Recent issues total:', recentData.total);

    // Test 2: Get issues from TECH project specifically
    console.log('🔍 Testing: TECH project only');
    const techResponse = await fetch(`${jiraUrl}/rest/api/3/search?jql=project=TECH&maxResults=10&fields=key,status,resolution`, {
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
    });
    
    const techData = await techResponse.json();
    console.log('📊 TECH project total:', techData.total);
    console.log('📊 TECH issues:', JSON.stringify(techData.issues?.map((i: any) => ({
      key: i.key,
      status: i.fields?.status?.name,
      resolution: i.fields?.resolution?.name || 'Unresolved'
    })), null, 2));

    return {
      success: true,
      data: {
        authStatus: authResponse.status,
        authData: authData,
        simpleTotal: simpleData?.total || 0,
        recentTotal: recentData?.total || 0,
        techProjectTotal: techData?.total || 0,
        simpleResponse: simpleData,
        recentResponse: recentData,
        techResponse: techData,
        credentials: {
          hasUrl: !!jiraUrl,
          hasEmail: !!jiraEmail,
          hasToken: !!jiraToken
        }
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error('❌ Jira Debug Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
      timestamp: new Date().toISOString(),
    };
  }
});
