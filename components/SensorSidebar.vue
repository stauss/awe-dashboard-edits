<script setup lang="ts">
import { computed } from "vue";

interface SensorDetail {
  name: string;
  serial: string;
  timestamp: number;
  formattedTime: string;
  status: string;
  lagMinutes?: number;
}

interface OrgData {
  status: string;
  offlineCount: number;
  lag: number;
  sensor: string;
  details: SensorDetail[];
}

interface SidebarOrgEntry {
  name: string;
  data: OrgData;
}

const props = defineProps<{
  isOpen: boolean;
  organizations: SidebarOrgEntry[];
  unassigned: SensorDetail[];
  lastUpdateTimestamp?: string;
}>();

const emit = defineEmits<{
  (e: "close"): void;
}>();

const totalSensors = computed(() => {
  let count = 0;
  if (props.organizations?.length) {
    props.organizations.forEach((orgEntry) => {
      count += orgEntry.data.details?.length || 0;
    });
  }
  if (props.unassigned) {
    count += props.unassigned.length;
  }
  return count;
});

const assignedSensors = computed(() => {
  let count = 0;
  if (props.organizations?.length) {
    props.organizations.forEach((orgEntry) => {
      count += orgEntry.data.details?.length || 0;
    });
  }
  return count;
});

const formattedLastUpdate = computed(() => {
  if (!props.lastUpdateTimestamp) return '';
  
  const date = new Date(props.lastUpdateTimestamp);
  const formatted = date.toLocaleString("en-US", {
    timeZone: "America/Chicago",
    year: "2-digit",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  });
  
  // Format as: "11-30-25 at 4:23 AM"
  const parts = formatted.split(', ');
  const datePart = parts[0].split('/');
  const timePart = parts[1];
  
  return `${datePart[0]}-${datePart[1]}-${datePart[2]} at ${timePart}`;
});
</script>

<template>
  <div class="sidebar-overlay" :class="{ open: isOpen }" @click="emit('close')"></div>
  <aside class="sensor-sidebar" :class="{ open: isOpen }">
    <div class="sidebar-header">
      <div class="header-content">
        <div class="header-stats">
          <div class="stat-item">
            <span class="stat-value">{{ totalSensors }}</span>
            <span class="stat-label">Total Sensors</span>
          </div>
          <div class="stat-divider"></div>
          <div class="stat-item">
            <span class="stat-value">{{ assignedSensors }}</span>
            <span class="stat-label">Assigned</span>
          </div>
        </div>
        <div v-if="formattedLastUpdate" class="last-updated">
          Last Updated on {{ formattedLastUpdate }}
        </div>
      </div>
      <button class="close-btn" @click="emit('close')">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>
    </div>

    <div class="sidebar-content">
      <!-- Assigned Organizations -->
      <div
        v-for="orgEntry in organizations"
        :key="orgEntry.name"
        class="org-group"
      >
        <div class="org-header">
          <h3 class="org-name">{{ orgEntry.name }}</h3>
          <div class="org-meta">
            <span class="sensor-count">{{ orgEntry.data.details?.length || 0 }} Sensors</span>
            <span v-if="orgEntry.data.offlineCount > 0" class="offline-badge">{{ orgEntry.data.offlineCount }} Offline</span>
          </div>
        </div>
        
        <div class="sensor-list">
          <div 
            v-for="sensor in orgEntry.data.details || []" 
            :key="sensor.serial" 
            class="sensor-item"
            :class="{ offline: sensor.status.toLowerCase() === 'offline' }"
          >
            <div class="sensor-status-indicator" :class="sensor.status.toLowerCase()"></div>
            <div class="sensor-info">
              <div class="sensor-name">{{ sensor.name }}</div>
              <div class="sensor-time">
                <template v-if="sensor.status.toLowerCase() === 'offline' && sensor.lagMinutes">
                  Last Responded Over {{ sensor.lagMinutes }} Minutes Ago
                </template>
                <template v-else>
                  {{ sensor.formattedTime }}
                </template>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Unassigned Sensors -->
      <div v-if="unassigned && unassigned.length > 0" class="org-group unassigned">
        <div class="org-header">
          <h3 class="org-name">Unassigned</h3>
          <div class="org-meta">
            <span class="sensor-count">{{ unassigned.length }} Sensors</span>
          </div>
        </div>
        
        <div class="sensor-list">
          <div 
            v-for="sensor in unassigned" 
            :key="sensor.serial" 
            class="sensor-item"
            :class="{ offline: sensor.status.toLowerCase() === 'offline' }"
          >
            <div class="sensor-status-indicator" :class="sensor.status.toLowerCase()"></div>
            <div class="sensor-info">
              <div class="sensor-name">{{ sensor.name }}</div>
              <div class="sensor-time">
                <template v-if="sensor.status.toLowerCase() === 'offline' && sensor.lagMinutes">
                  Last Responded Over {{ sensor.lagMinutes }} Minutes Ago
                </template>
                <template v-else>
                  {{ sensor.formattedTime }}
                </template>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.sidebar-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.3);
  z-index: 9998;
  opacity: 0;
  visibility: hidden;
  transition: all 0.3s ease;
}

.sidebar-overlay.open {
  opacity: 1;
  visibility: visible;
}

.sensor-sidebar {
  position: fixed;
  top: 0;
  right: -400px;
  width: 400px;
  max-width: 100%;
  height: 100%;
  background: #fff;
  z-index: 9999;
  box-shadow: -4px 0 20px rgba(0, 0, 0, 0.1);
  transition: right 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  display: flex;
  flex-direction: column;
}

.sensor-sidebar.open {
  right: 0;
}

.sidebar-header {
  padding: 1.5rem;
  border-bottom: 1px solid #e3e8f0;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  background: #f8fafc;
}

.header-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.header-stats {
  display: flex;
  align-items: center;
  gap: 1.5rem;
}

.last-updated {
  font-size: 0.6875rem;
  color: #64748b;
  font-weight: 400;
  letter-spacing: -0.11px;
}

.stat-item {
  display: flex;
  flex-direction: column;
}

.stat-value {
  font-size: 1.25rem;
  font-weight: 700;
  color: #1e293b;
  line-height: 1.2;
}

.stat-label {
  font-size: 0.75rem;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  font-weight: 400;
}

.stat-divider {
  width: 1px;
  height: 24px;
  background: #cbd5e1;
}

.close-btn {
  background: none;
  border: none;
  cursor: pointer;
  color: #64748b;
  padding: 0.5rem;
  border-radius: 0.5rem;
  transition: all 0.2s;
}

.close-btn:hover {
  background: #e2e8f0;
  color: #1e293b;
}

.sidebar-content {
  flex: 1;
  overflow-y: auto;
  padding: 1.5rem;
}

.org-group {
  margin-bottom: 2.75rem;
}

.org-group.unassigned .org-name {
  color: #64748b;
}

.org-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
  padding-bottom: 0.5rem;
  border-bottom: 2px solid #f1f5f9;
}

.org-name {
  font-size: 1rem;
  font-weight: 700;
  color: #334155;
  margin: 0;
}

.org-meta {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.sensor-count {
  font-size: 0.8125rem;
  color: #8392a6;
  font-weight: 400;
}

.offline-badge {
  font-size: 0.75rem;
  background: #fee2e2;
  color: #ef4444;
  padding: 0.125rem 0.5rem;
  border-radius: 1rem;
  font-weight: 500;
}

.sensor-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.sensor-item {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 1.125rem 0.75rem 1rem 0.75rem;
  background: #ffffff;
  border-radius: 0.75rem;
  border: 1px solid #e2e8f0;
  transition: all 0.2s ease;
}

.sensor-item.offline {
  background: #fff1f1;
  border-color: #fabdbd;
}

.sensor-status-indicator {
  width: 8px;
  height: 8px;
  border-radius: 4px;
  margin-top: 0.4rem;
  flex-shrink: 0;
}

.sensor-status-indicator.online {
  background-color: #22c55e;
  box-shadow: 0 0 0 2px rgba(34, 197, 94, 0.2);
}

.sensor-status-indicator.offline {
  background-color: #ef4444;
  box-shadow: 0 0 0 2px rgba(239, 68, 68, 0.2);
}

.sensor-info {
  flex: 1;
  min-width: 0;
}

.sensor-name {
  font-size: 1rem;
  font-weight: 500;
  color: #334155;
  margin-bottom: 0.625rem;
  line-height: 1.3125;
}

.sensor-item.offline .sensor-name {
  font-weight: 700;
}

.sensor-time {
  font-size: 0.71875rem;
  color: #8392a6;
  line-height: 1.125rem;
}

.sensor-item.offline .sensor-time {
  color: #5f6d81;
}
</style>
