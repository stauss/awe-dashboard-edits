// Removed axios dependency - using fetch instead

import { missingTokenMessage, saveBlobSnapshot } from "../utils/saveBlob";

// Types for Jira API responses
interface JiraIssue {
  id: string;
  key: string;
  fields: {
    status: {
      name: string;
      statusCategory: {
        key: string;
      };
    };
    project: {
      key: string;
      name: string;
    };
    created: string;
    resolutiondate?: string;
    assignee?: {
      displayName: string;
    };
    summary: string;
    // Organizations custom field - could be different field name
    customfield_10037?: any;
    [key: string]: any; // Allow for dynamic custom fields
  };
}

interface JiraSearchResponse {
  issues: JiraIssue[];
  total: number;
  maxResults: number;
  startAt: number;
}

interface TicketStats {
  totalActiveTickets: number;
  ticketsByOrganization: Record<string, number>;
  averageResolutionTimeHours: number; // raw hours
  averageResolutionTimeDays: number; // calculated days (1 decimal)
  averageSatisfactionRating?: number; // 1-5 scale
}

interface RawRequestLog {
  label: string;
  requestedAt: string;
  request: Record<string, unknown>;
  response: unknown;
}


class JiraApiClient {
  private baseUrl: string;
  private rawRequests: RawRequestLog[] = [];

  constructor() {
    // Get credentials from environment variables
    const jiraUrl = process.env.JIRA_URL;
    const jiraEmail = process.env.JIRA_EMAIL;
    const jiraApiToken = process.env.JIRA_API_TOKEN;

    if (!jiraUrl || !jiraEmail || !jiraApiToken) {
      throw new Error('Missing required Jira environment variables: JIRA_URL, JIRA_EMAIL, JIRA_API_TOKEN');
    }

    this.baseUrl = jiraUrl.endsWith('/') ? jiraUrl.slice(0, -1) : jiraUrl;
  }

  private recordRaw(
    label: string,
    request: Record<string, unknown>,
    response: unknown
  ) {
    this.rawRequests.push({
      label,
      requestedAt: new Date().toISOString(),
      request,
      response,
    });
  }

  getRawPayload() {
    return {
      collectedAt: new Date().toISOString(),
      baseUrl: this.baseUrl,
      totalRequests: this.rawRequests.length,
      requests: this.rawRequests,
    };
  }

  /**
   * Get headers for fetch requests
   */
  private getHeaders() {
    const jiraEmail = process.env.JIRA_EMAIL;
    const jiraApiToken = process.env.JIRA_API_TOKEN;
    const auth = Buffer.from(`${jiraEmail}:${jiraApiToken}`).toString('base64');
    
    return {
      'Authorization': `Basic ${auth}`,
      'Accept': 'application/json',
    };
  }

  /**
   * Search for issues using JQL - Using POST method to avoid deprecated API
   */
  private async searchIssues(jql: string, fields: string[] = ['key'], maxResults: number = 50): Promise<any> {
    try {
      const response = await fetch(`${this.baseUrl}/rest/api/3/search/jql`, {
        method: 'POST',
        headers: {
          ...this.getHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jql,
          maxResults,
          fields,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`HTTP ${response.status}: ${errorText}`);
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      this.recordRaw("searchIssues", { jql, fields, maxResults }, result);
      // New Jira API doesn't return total count, so we need to count issues or use pagination
      const issueCount = result.issues ? result.issues.length : 0;
      
      // For count queries with the new API, we'll use a larger sample to estimate
      if (maxResults === 1 && result.issues && result.issues.length > 0) {
        // Get a larger sample to get a better count estimate
        const sampleResponse = await fetch(`${this.baseUrl}/rest/api/3/search/jql`, {
          method: 'POST',
          headers: {
            ...this.getHeaders(),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            jql,
            maxResults: 1000, // Get up to 1000 results for counting
            fields: ['key'],
          }),
        });
        
        if (sampleResponse.ok) {
          const sampleData = await sampleResponse.json();
          this.recordRaw("searchIssuesSample", { jql, fields: ['key'], maxResults: 1000 }, sampleData);
          const count = sampleData.issues ? sampleData.issues.length : 0;
          return { total: count, issues: sampleData.issues || [] };
        }
      }
      
      return result;
    } catch (error) {
      console.error('Error in searchIssues:', error);
      throw error;
    }
  }

  /**
   * Get total count by paginating through all results (for new Jira API)
   */
  private async getTotalCount(jql: string): Promise<{ total: number, issues: any[] }> {
    let totalCount = 0;
    let nextPageToken: string | undefined;
    const maxResults = 50; // Smaller page size to avoid issues
    let pageCount = 0;
    
    try {
      do {
        pageCount++;
        if (pageCount > 100) { // Safety limit on pages
          console.warn('⚠️ Hit safety limit of 100 pages, stopping pagination');
          break;
        }
        
        const body: any = {
          jql,
          maxResults,
          fields: ['key']
        };
        
        if (nextPageToken) {
          body.nextPageToken = nextPageToken;
        }
        
        const response = await fetch(`${this.baseUrl}/rest/api/3/search/jql`, {
          method: 'POST',
          headers: {
            ...this.getHeaders(),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        });

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`HTTP ${response.status}: ${errorText}`);
        }

        const result = await response.json();
        this.recordRaw("getTotalCount", { jql, nextPageToken, maxResults }, result);
        const issuesInPage = result.issues ? result.issues.length : 0;
        totalCount += issuesInPage;
        
        
        nextPageToken = result.nextPageToken;
        
        // If we got fewer results than requested, we're at the end
        if (issuesInPage < maxResults) {
          break;
        }
        
      } while (nextPageToken);
      
      return { total: totalCount, issues: [] };
      
    } catch (error) {
      console.error('❌ Error in getTotalCount:', error);
      // Return what we have so far instead of crashing
      return { total: totalCount, issues: [] };
    }
  }

  /**
   * Get all issues with pagination using POST method
   */
  private async getAllIssues(jql: string, fields: string[] = []): Promise<JiraIssue[]> {
    const allIssues: JiraIssue[] = [];
    let startAt = 0;
    const maxResults = 100;

    while (true) {
      try {
        const response = await fetch(`${this.baseUrl}/rest/api/3/search/jql`, {
          method: 'POST',
          headers: {
            ...this.getHeaders(),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            jql,
            maxResults,
            fields,
            startAt,
          }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.error(`HTTP ${response.status}: ${errorText}`);
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const data: JiraSearchResponse = await response.json();
        this.recordRaw("getAllIssues", { jql, fields, startAt }, data);
        allIssues.push(...data.issues);

        if (data.issues.length < maxResults) {
          break;
        }

        startAt += maxResults;
      } catch (error) {
        console.error('Error fetching paginated issues:', error);
        throw new Error(`Failed to fetch issues: ${error}`);
      }
    }

    return allIssues;
  }

  /**
   * Test basic connectivity with a simple query
   */
  async testConnection(): Promise<boolean> {
    try {
      // Calculate date 1 year ago
      const oneYearAgo = new Date();
      oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
      const dateString = oneYearAgo.toISOString().split('T')[0];
      
      // Use simple project query with date filter
      const response = await this.searchIssues(`project = TECH AND created >= "${dateString}"`, ['key'], 1);
      return true;
    } catch (error) {
      console.error('❌ Basic connection test failed:', error);
      throw error;
    }
  }

  /**
   * Get total count of all ACTIVE (non-resolved) tickets from AWE Technology Team project
   */
  async getTotalActiveTickets(): Promise<number> {
    try {
      // Calculate date 1 year ago
      const oneYearAgo = new Date();
      oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
      const dateString = oneYearAgo.toISOString().split('T')[0];
      
      // All tickets are in the "TECH" project, created within last year
      const jql = `project = TECH AND statusCategory != Done AND created >= "${dateString}"`;
      
      const response = await this.searchIssues(jql, ['key'], 1);
      
      return response.total || 0;
    } catch (error) {
      console.error('Error getting total active tickets:', error);
      throw error;
    }
  }

  /**
   * Get ACTIVE (non-resolved) tickets count per organization/team using Organizations field
   */
  async getActiveTicketsByOrganization(): Promise<Record<string, number>> {
    try {
      // All tickets are in "TECH" project, use customfield_10002 (Organizations) to filter
      const organizations = ['AWE', 'ABF', 'CB', 'ALWF', 'AWSOM', 'MO', 'HWHI'];
      const ticketsByOrg: Record<string, number> = {};

      // Calculate date 1 year ago
      const oneYearAgo = new Date();
      oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
      const dateString = oneYearAgo.toISOString().split('T')[0];
      
      // Execute count queries in parallel for speed
      const countPromises = organizations.map(async (org) => {
        const jql = `project = TECH AND Organizations in ("${org}") AND statusCategory != Done AND created >= "${dateString}"`;
        const response = await this.searchIssues(jql, ['key'], 1);
        return { org, count: response.total || 0 };
      });

      const results = await Promise.all(countPromises);
      
      // Build the result object
      results.forEach(({ org, count }) => {
        ticketsByOrg[org] = count;
      });

      return ticketsByOrg;
    } catch (error) {
      console.error('Error getting active tickets by organization:', error);
      throw error;
    }
  }

  /**
   * Calculate average satisfaction rating from custom field (V2 API approach)
   */
  async getAverageSatisfactionRating(): Promise<number> {
    try {
      // Get resolved tickets from this year with satisfaction rating field
      const currentYear = new Date().getFullYear();
      const jql = `created >= "${currentYear}-01-01" AND statusCategory = Done AND project = TECH ORDER BY created ASC`;
      const fields = ['customfield_10028']; // Satisfaction rating custom field
      
      const response = await this.searchIssues(jql, fields, 1000); // Get up to 1000 tickets
      
      const issues = response.issues || [];

      // Extract ratings from customfield_10028?.rating
      const ratings = issues
        .map((ticket: any) => ticket.fields?.customfield_10028?.rating ?? null)
        .filter((rating): rating is number => rating !== null);

      if (ratings.length === 0) {
        return 0;
      }

      const averageRating = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
      
      return Math.round(averageRating * 100) / 100; // Round to 2 decimal places
    } catch (error) {
      console.error('Error calculating average satisfaction rating:', error);
      return 0;
    }
  }

  /**
   * Calculate average resolution time for RESOLVED tickets only - returns average hours
   */
  async getAverageResolutionTime(): Promise<number> {
    try {
      // Calculate date 60 days ago for recent resolution data
      const sixtyDaysAgo = new Date();
      sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);
      const dateString = sixtyDaysAgo.toISOString().split('T')[0];

      // Sample resolved tickets from TECH project (statusCategory = Done = resolved/closed)
      const sampleSize = 200; // Get more samples since it's one project
      const allResolutionTimes: number[] = [];

      // Get samples from TECH project only
      const jql = `project = TECH AND statusCategory = Done AND resolutiondate >= "${dateString}" ORDER BY resolutiondate DESC`;
      const fields = ['created', 'resolutiondate'];
      const response = await this.searchIssues(jql, fields, sampleSize);
      
      const issues = response.issues || [];
      
      // Calculate resolution times in hours
      issues.forEach((issue: any) => {
        if (issue.fields.resolutiondate && issue.fields.created) {
          const createdDate = new Date(issue.fields.created);
          const resolvedDate = new Date(issue.fields.resolutiondate);
          const resolutionTimeMs = resolvedDate.getTime() - createdDate.getTime();
          const resolutionTimeHours = resolutionTimeMs / (1000 * 60 * 60);
          allResolutionTimes.push(resolutionTimeHours);
        }
      });

      // Return average resolution time in hours
      if (allResolutionTimes.length === 0) {
        return 0;
      }
      
      const totalResolutionTime = allResolutionTimes.reduce((sum, time) => sum + time, 0);
      return Math.round((totalResolutionTime / allResolutionTimes.length) * 100) / 100; // Round to 2 decimal places
    } catch (error) {
      console.error('Error calculating average resolution time:', error);
      return 0; // Return 0 instead of throwing to prevent API failures
    }
  }

  /**
   * Get comprehensive ticket statistics
   */
  async getTicketStatistics(): Promise<TicketStats> {
    try {
      const [totalActiveTickets, ticketsByOrganization, averageResolutionTimeHours, averageSatisfactionRating] = await Promise.all([
        this.getTotalActiveTickets(),
        this.getActiveTicketsByOrganization(),
        this.getAverageResolutionTime(),
        this.getAverageSatisfactionRating(),
      ]);

      // Calculate days from hours (1 decimal place)
      const averageResolutionTimeDays = Math.round((averageResolutionTimeHours / 24) * 10) / 10;

      return {
        totalActiveTickets,
        ticketsByOrganization,
        averageResolutionTimeHours: Math.round(averageResolutionTimeHours * 100) / 100, // Raw hours (2 decimals)
        averageResolutionTimeDays, // Days (1 decimal)
        averageSatisfactionRating: averageSatisfactionRating > 0 ? averageSatisfactionRating : undefined,
      };
    } catch (error) {
      console.error('Error getting ticket statistics:', error);
      throw error;
    }
  }
}

// Export default handler for Nuxt API route
export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const testMode = query.test === 'true';
  
  try {
    
    const jiraClient = new JiraApiClient();
    
    // If test mode, run individual tests with minimal logging
    if (testMode) {
      const connectionTest = await jiraClient.testConnection();
      const totalActiveTickets = await jiraClient.getTotalActiveTickets();
      const ticketsByOrganization =
        await jiraClient.getActiveTicketsByOrganization();
      const averageResolutionTimeHours =
        await jiraClient.getAverageResolutionTime();
      const averageResolutionTimeDays =
        Math.round((averageResolutionTimeHours / 24) * 10) / 10;
      const averageSatisfactionRating =
        await jiraClient.getAverageSatisfactionRating();

      return {
        success: true,
        testMode: true,
        data: {
          connectionTest,
          totalActiveTickets,
          ticketsByOrganization,
          averageResolutionTimeHours: Math.round(
            averageResolutionTimeHours * 100
          ) / 100,
          averageResolutionTimeDays,
          averageSatisfactionRating:
            averageSatisfactionRating > 0 ? averageSatisfactionRating : undefined,
        },
        rawPayload: jiraClient.getRawPayload(), // Raw API request/response data
        timestamp: new Date().toISOString(),
      };
    }
    
    // Normal mode - get comprehensive stats
    const stats = await jiraClient.getTicketStatistics();

    try {
      await saveBlobSnapshot("jiraData.json", {
        data: stats,
        rawPayload: jiraClient.getRawPayload(),
      }, {
        metadata: { source: "jira" },
      });
      console.log("Blob saved: jiraData.json");
    } catch (error) {
      console.error("Blob save failed: jiraData.json", error);
      if (error instanceof Error && error.message.includes("AWE_READ_WRITE_TOKEN")) {
        console.error(missingTokenMessage);
      }
    }
    
    return {
      success: true,
      data: stats,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error('❌ Jira API Error:', error);
    
    // More detailed error logging
    if (error && typeof error === 'object' && 'response' in error) {
      const axiosError = error as any;
      console.error('HTTP Status:', axiosError.response?.status);
      console.error('Response Headers:', axiosError.response?.headers);
      console.error('Response Data:', axiosError.response?.data);
    }
    
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
      details: error && typeof error === 'object' && 'response' in error ? {
        status: (error as any).response?.status,
        statusText: (error as any).response?.statusText,
        data: (error as any).response?.data
      } : null,
      timestamp: new Date().toISOString(),
    };
  }
});

// Export the client class for use in other parts of the application
export { JiraApiClient };
export type { TicketStats, JiraIssue };