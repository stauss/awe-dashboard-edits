import { missingTokenMessage, saveBlobSnapshot } from "../utils/saveBlob";

// Types for Asana API responses
interface AsanaProject {
  gid: string;
  name: string;
  archived: boolean;
}

interface AsanaCustomField {
  gid: string;
  name: string;
  enum_value?: {
    name: string;
  };
}

interface AsanaProjectDetails {
  gid: string;
  name: string;
  custom_fields: AsanaCustomField[];
}

interface OrganizationStats {
  organizationProjectCount: Record<string, number>;
  totalProjects: number;
  totalOrganizations: number;
  projectsWithOrganizations: number;
}

interface RawRequestLog {
  label: string;
  requestedAt: string;
  request: Record<string, unknown>;
  response: unknown;
}

class AsanaApiClient {
  private baseUrl: string;
  private headers: Record<string, string>;
  private workspaceId: string;
  private targetOrgValues: string[];
  private rawRequests: RawRequestLog[] = [];

  constructor() {
    // Get credentials from environment variables
    const asanaApiToken = process.env.ASANA_API_TOKEN;
    const asanaWorkspaceId = process.env.ASANA_WORKSPACE_ID;

    if (!asanaApiToken || !asanaWorkspaceId) {
      throw new Error('Missing required Asana environment variables: ASANA_API_TOKEN, ASANA_WORKSPACE_ID');
    }

    this.baseUrl = 'https://app.asana.com/api/1.0';
    this.workspaceId = asanaWorkspaceId;
    this.headers = {
      'Authorization': `Bearer ${asanaApiToken}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    
    // Target organization values we're looking for
    this.targetOrgValues = ['CB', 'AWE', 'HWHI', 'ALWF', 'AWSOM', 'MO', 'ABF'];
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
      workspaceId: this.workspaceId,
      totalRequests: this.rawRequests.length,
      requests: this.rawRequests,
    };
  }

  private async delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Fetch all non-archived projects with pagination
   */
  async fetchAllProjects(): Promise<AsanaProject[]> {
    let allProjects: AsanaProject[] = [];
    let nextPageToken: string | null = null;
    let pageCount = 0;

    do {
      pageCount++;
      let url = `${this.baseUrl}/projects?workspace=${this.workspaceId}&opt_fields=gid,name,archived&limit=100`;
      if (nextPageToken) {
        url += `&offset=${nextPageToken}`;
      }

      const response = await fetch(url, { headers: this.headers });
      
      if (!response.ok) {
        throw new Error(`Asana API error: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      this.recordRaw("fetchAllProjects", { url, pageCount }, data);
      const pageProjects = data.data || [];
      allProjects.push(...pageProjects);
      
      nextPageToken = data.next_page?.offset || null;
      
      if (nextPageToken) {
        await this.delay(100); // Short delay between pages
      }
      
    } while (nextPageToken && pageCount < 50); // Safety limit

    return allProjects.filter((p) => !p.archived);
  }

  /**
   * Fetch all projects with custom fields in bulk (optimized)
   */
  async fetchAllProjectsWithCustomFields(): Promise<{
    organizationProjects: Array<{
      projectGid: string;
      projectName: string;
      organizationValue: string;
      fieldName: string;
    }>;
    totalProjectCount: number;
  }> {
    const organizationProjects: Array<{
      projectGid: string;
      projectName: string;
      organizationValue: string;
      fieldName: string;
    }> = [];

    let offset = '';
    let hasMore = true;
    let totalProjectCount = 0;

    while (hasMore) {
      const url = `${this.baseUrl}/projects?workspace=${this.workspaceId}&opt_fields=name,custom_fields.name,custom_fields.enum_value.name&archived=false&limit=100${offset ? `&offset=${offset}` : ''}`;
      
      const response = await fetch(url, {
        method: 'GET',
        headers: this.headers,
      });

      if (!response.ok) {
        throw new Error(`Asana API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      this.recordRaw("fetchAllProjectsWithCustomFields", { url, offset }, data);
      const projects = data.data || [];
      
      // Count all projects in this batch
      totalProjectCount += projects.length;

      // Process each project's custom fields
      projects.forEach((project: any) => {
        if (!project.custom_fields) return;

        // Look for organization-related custom fields
        for (const field of project.custom_fields) {
          if (field.name && field.enum_value?.name) {
            const fieldName = field.name.toLowerCase();
            const enumValue = field.enum_value.name;

            // Check if this is an organization field
            if (fieldName.includes('organization') || fieldName.includes('org') || 
                fieldName.includes('client') || fieldName.includes('department')) {
              
              organizationProjects.push({
                projectGid: project.gid,
                projectName: project.name,
                organizationValue: enumValue,
                fieldName: field.name
              });
              break; // Only take the first matching organization field
            }
          }
        }
      });

      // Check for pagination
      hasMore = !!data.next_page;
      if (hasMore && data.next_page?.offset) {
        offset = data.next_page.offset;
      } else {
        hasMore = false;
      }
    }

    return {
      organizationProjects,
      totalProjectCount
    };
  }

  /**
   * Get project organization from custom fields
   */
  async getProjectOrganization(projectGid: string, projectName: string): Promise<{
    projectGid: string;
    projectName: string;
    organizationValue: string;
    fieldName: string;
  } | null> {
    try {
      const response = await fetch(
        `${this.baseUrl}/projects/${projectGid}?opt_fields=gid,name,custom_fields.gid,custom_fields.name,custom_fields.enum_value.name`,
        { headers: this.headers }
      );

      if (!response.ok) {
        return null;
      }

      const data = await response.json();
      this.recordRaw("getProjectOrganization", { projectGid }, data);
      const customFields = data.data?.custom_fields || [];

      // Look for organization field with our target values
      for (const field of customFields) {
        if (field.enum_value && this.targetOrgValues.includes(field.enum_value.name)) {
          return {
            projectGid,
            projectName,
            organizationValue: field.enum_value.name,
            fieldName: field.name
          };
        }
      }

      return null; // No matching organization field found
    } catch (error) {
      return null;
    }
  }

  /**
   * Get organization statistics from all projects using bulk API
   */
  async getOrganizationStats(): Promise<OrganizationStats> {
    try {
      const startTime = Date.now();

      // Fetch all projects with custom fields in bulk
      const { organizationProjects, totalProjectCount } = await this.fetchAllProjectsWithCustomFields();

      // Step 3: Create organization summary
      const organizationSummary: Record<string, {
        name: string;
        projectCount: number;
        projects: Array<{ gid: string; name: string; fieldName: string; }>;
      }> = {};
      
      organizationProjects.forEach(project => {
        const orgName = project.organizationValue;
        if (!organizationSummary[orgName]) {
          organizationSummary[orgName] = {
            name: orgName,
            projectCount: 0,
            projects: []
          };
        }
        organizationSummary[orgName].projectCount++;
        organizationSummary[orgName].projects.push({
          gid: project.projectGid,
          name: project.projectName,
          fieldName: project.fieldName
        });
      });

      const endTime = Date.now();
      const duration = (endTime - startTime) / 1000;


      // Log organization summary
      if (Object.keys(organizationSummary).length > 0) {
      }

      // Return the organization count object
      const organizationProjectCount = Object.values(organizationSummary).reduce((acc, org) => {
        acc[org.name] = org.projectCount;
        return acc;
      }, {} as Record<string, number>);

      return {
        organizationProjectCount,
        totalProjects: totalProjectCount, // Use the count from bulk API
        totalOrganizations: Object.keys(organizationSummary).length,
        projectsWithOrganizations: organizationProjects.length,
      };

    } catch (error) {
      console.error("❌ Asana fetch error:", error);
      throw error;
    }
  }
}

// Export default handler for Nuxt API route
export default defineEventHandler(async (event) => {
  try {
    const asanaClient = new AsanaApiClient();
    const stats = await asanaClient.getOrganizationStats();

    try {
      await saveBlobSnapshot("asanaData.json", asanaClient.getRawPayload(), {
        metadata: { source: "asana" },
      });
      console.log("Blob saved: asanaData.json");
    } catch (error) {
      console.error("Blob save failed: asanaData.json", error);
      if (error instanceof Error && error.message.includes("BLOB_READ_WRITE_TOKEN")) {
        console.error(missingTokenMessage);
      }
    }

    return {
      success: true,
      data: stats,
      timestamp: new Date().toISOString(),
    };

  } catch (error) {
    console.error('❌ Asana API error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      data: {
        organizationProjectCount: {},
        totalProjects: 0,
        totalOrganizations: 0,
        projectsWithOrganizations: 0,
      },
      timestamp: new Date().toISOString(),
    };
  }
});
