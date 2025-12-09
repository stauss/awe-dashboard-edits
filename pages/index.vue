<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from "vue";
import { useFetch } from "#app";
import OrganizationRow from "~/components/OrganizationRow.vue";
import SensorSidebar from "~/components/SensorSidebar.vue";
import { organizationConfig } from "~/organizationConfig";

interface UxiSensorDetail {
  name: string;
  serial: string;
  timestamp: number;
  formattedTime: string;
  status: string;
  lagMinutes?: number;
}

interface UxiOrganizationStatus {
  status: string;
  offlineCount: number;
  lag: number;
  sensor: string;
  details: UxiSensorDetail[];
}

interface UxiStatusResponse {
  networkTime?: string | null;
  lastUpdateTimestamp?: string | null;
  organizations?: Record<string, UxiOrganizationStatus>;
  unassigned?: UxiSensorDetail[];
  rawSensors?: any[];
  error?: string;
  details?: unknown;
}

// Sidebar State
const isSidebarOpen = ref(false);

// Keyboard shortcut: SHIFT + Z to toggle sidebar
function handleKeydown(event: KeyboardEvent) {
  if (event.shiftKey && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    isSidebarOpen.value = !isSidebarOpen.value;
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
});

// Fetch Jira ticket data from our new API
const { data: jiraData } = await useFetch("/api/jira-fetch");

// Fetch Asana project data from our new API
const { data: asanaData } = await useFetch("/api/asana-fetch");

// Fetch UXI status data
const { data: uxiData } = await useFetch<UxiStatusResponse>("/api/uxi-status");

const lastUpdated = computed(() => {
  if (asanaData.value && 'timestamp' in asanaData.value && asanaData.value.timestamp) {
    return new Date(asanaData.value.timestamp).toLocaleString("en-US", {
      timeZone: "America/Chicago",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      timeZoneName: "short",
    });
  } else if (uxiData.value?.networkTime) {
    return new Date(uxiData.value.networkTime).toLocaleString("en-US", {
      timeZone: "America/Chicago",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      timeZoneName: "short",
    });
  }
  return "";
});

// Log UXI sensor data to console for debugging
watchEffect(() => {
  if (uxiData.value?.organizations) {
    console.log('\n%c————————————————————————', 'font-weight: bold;');
    
    Object.entries(uxiData.value.organizations).forEach(([orgName, data]: [string, any]) => {
      const sensorCount = data.details?.length || 0;
      console.log(`%c${orgName}: ${sensorCount} Sensors`, 'font-weight: bold; font-size: 1.1em;');
      console.log('---');
      
      if (data.details && Array.isArray(data.details)) {
        data.details.forEach((sensor: any) => {
          console.log(`  ↳ ${sensor.name} → ${sensor.formattedTime}`);
        });
      }
      console.log('\n%c————————————————————————', 'font-weight: bold;');
    });

    if (uxiData.value.rawSensors) {
        console.log('%cFull Sensor Object:', 'font-weight: bold; color: #666;', uxiData.value.rawSensors);
    }
  }
});

// Get today's formatted date
const today = new Date().toLocaleDateString("en-US", {
  year: "numeric",
  month: "long",
  day: "numeric",
});

function msToHM(ms: number) {
  ms = Math.floor(ms);
  const hours = Math.floor(ms / 3600000);
  ms = ms % 3600000;
  const minutes = Math.floor(ms / 60000);
  return { hours, minutes };
}

// Debug logging for new API data
watchEffect(() => {
  console.log("jiraData", JSON.stringify(jiraData.value, null, 2));
  console.log("asanaData", JSON.stringify(asanaData.value, null, 2));
});


const projectsWithOrganizations = computed(() => {
  if (asanaData.value && 'data' in asanaData.value) {
    return asanaData.value.data.projectsWithOrganizations || 0;
  }
  return 0;
});

// total tickets from new Jira API
const totalTickets = computed(() => {
  if (jiraData.value && 'data' in jiraData.value) {
    return jiraData.value.data.totalActiveTickets || 0;
  }
  return 0;
});

// average satisfaction from new Jira Service Desk API
const averageSatisfaction = computed(() => {
  if (jiraData.value && 'data' in jiraData.value) {
    return jiraData.value.data.averageSatisfactionRating || null;
  }
  return null;
});

// average resolution time from new Jira API (in days)
const averageResolutionTime = computed(() => {
  if (jiraData.value && 'data' in jiraData.value) {
    return jiraData.value.data.averageResolutionTimeDays || null;
  }
  return null;
});

const organizations = computed(() => {
  // Get ticket counts from new Jira API
  const jiraTicketsByOrg: Record<string, number> = jiraData.value && 'data' in jiraData.value 
    ? jiraData.value.data.ticketsByOrganization || {}
    : {};
  
  // Get project counts from new Asana API
  const asanaProjectCounts: Record<string, number> = asanaData.value && 'data' in asanaData.value
    ? asanaData.value.data.organizationProjectCount || {}
    : {};

  const uxiStatusMap = uxiData.value?.organizations || {};

  return Object.entries(organizationConfig)
    .filter(([_, config]) => config.active)
    .map(([orgKey, config]) => {
      // Get tickets from new Jira API data
      const tickets = config.tickets ? jiraTicketsByOrg[orgKey] ?? 0 : null;
      const projects = config.projects ? asanaProjectCounts[orgKey] ?? 0 : null;

      // Use global resolution time in days (single number)
      const resolutionTime = config.resolution && jiraData.value && 'data' in jiraData.value
        ? jiraData.value.data.averageResolutionTimeDays
        : null;

      // Use global satisfaction rating (single number for all organizations)
      const satisfaction = config.satisfaction && averageSatisfaction.value
        ? averageSatisfaction.value.toString()
        : null;

      // Get status from UXI data
      const status = uxiStatusMap[orgKey]?.status || "good";
      const offlineCount = uxiStatusMap[orgKey]?.offlineCount || 0;

      return {
        name: orgKey,
        logoUrl: config.logo,
        projects,
        tickets,
        resolutionTime,
        satisfaction,
        status,
        offlineCount,
      };
    });
});

const sidebarOrganizations = computed(() => {
  const uxiStatusMap = uxiData.value?.organizations || {};
  const activeOrgOrder = Object.entries(organizationConfig)
    .filter(([_, config]) => config.active)
    .map(([orgKey]) => orgKey);

  const orderedActive = activeOrgOrder
    .filter((orgKey) => uxiStatusMap[orgKey])
    .map((orgKey) => ({
      name: orgKey,
      data: uxiStatusMap[orgKey],
    }));

  const remaining = Object.keys(uxiStatusMap)
    .filter((orgKey) => !activeOrgOrder.includes(orgKey))
    .map((orgKey) => ({
      name: orgKey,
      data: uxiStatusMap[orgKey],
    }));

  return [...orderedActive, ...remaining];
});
</script>
<template>
  <main class="pulse">
    <div class="dashboard">
      <div class="panel_structure">
        <div class="panel_organizations">
          <div class="organizations-panel_row">
            <div class="network-status_title">{{ today }}</div>
            <div class="network-status_date">
              <!-- <select id="filterNetworkStatus">
              <option>30 Days</option>
              <option>14 Days</option>
              <option>7 Days</option>
            </select> -->
            </div>
          </div>
          <div class="organizations-panel_list">
            <OrganizationRow
              v-for="org in organizations"
              :key="org.name"
              :resolutionTime="org.resolutionTime"
              :organization="org"
            />
          </div>
        </div>
        <div class="panel_featured">
          <div class="panel_featured-wrapper">
            <div class="large-number_grid">
              <div class="large-number_grid-col">
                <div class="large-number_row top">
                  <div class="large-number_row-2">
                    <div class="large-number">
                      {{ projectsWithOrganizations }}
                    </div>
                  </div>
                  <div class="large-number_name">Active Projects</div>
                </div>

                <div class="large-number_row">
                  <div class="large-number_row-2">
                    <div class="large-number">
                      <template v-if="averageSatisfaction">{{
                        averageSatisfaction
                      }}</template>
                      <template v-else>Ø</template>
                    </div>
                    <div class="large-number_label is-large-label">/ 5</div>
                  </div>
                  <div class="large-number_name">Satisfaction</div>
                </div>
              </div>

              <div class="large-number_grid-col">
                <div class="large-number_row mgn-left top large-number-right">
                  <div class="large-number_row-2 large-number-right">
                    <div class="large-number">
                      {{ totalTickets }}
                    </div>
                  </div>
                  <div class="large-number_name">Tickets</div>
                </div>
                <div class="large-number_row mgn-left large-number-right">
                  <div class="large-number_row-2 large-number-right">
                    <div class="large-number large-number-with-lables">
                      <template v-if="averageResolutionTime">
                        {{ averageResolutionTime }}
                        <div class="large-number_label is-large-label">days</div>
                      </template>
                      <template v-else>—</template>
                    </div>
                  </div>
                  <div class="large-number_name">Resolution Time</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div v-if="lastUpdated" class="last-updated">Last Updated: {{ lastUpdated }}</div>

    <!-- Sensor Status Sidebar -->
    <SensorSidebar
      :is-open="isSidebarOpen"
      :organizations="sidebarOrganizations"
      :unassigned="uxiData?.unassigned || []"
      :lastUpdateTimestamp="uxiData?.lastUpdateTimestamp || undefined"
      @close="isSidebarOpen = false"
    />
  </main>
</template>

<style scoped>
@import "../public/css/style.css";

.last-updated {
  position: fixed;
  bottom: 0px;
  right: 0px;
  font-size: 9px;
  color: #999;
  padding: 4px 8px;
  border-radius: 4px;
  z-index: 9990;
  pointer-events: none;
}
</style>
