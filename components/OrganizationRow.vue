<template>
  <div class="organization-status_row">
    <!-- <span class="temp-name">{{organization.name}}</span> -->

    <div class="organization-logo_parent">
      <img
        :src="organization.logoUrl"
        alt="logo"
        class="organization-logo"
        width="56"
        height="56"
      />
      <div class="organization-name">{{ organization.name }}</div>
    </div>

    <div class="status-number-row">
      <!-- Inside your template -->
      <div class="organization-number_parent">
        <div class="organization-number_col">
          <div
            class="organization-number_row"
            :class="{
              disabled: !(
                typeof organization.projects === 'number' &&
                organization.projects > 0
              ),
            }"
          >
            <div class="small-number data-number">
              <span
                v-if="
                  typeof organization.projects === 'number' &&
                  organization.projects > 0
                "
              >
                {{ organization.projects }}
              </span>
              <span v-else>Ø</span>
            </div>
          </div>
          <div
            class="organization_number-name"
            :class="{
              disabled: !(
                typeof organization.projects === 'number' &&
                organization.projects > 0
              ),
            }"
          >
            Projects
          </div>
        </div>
      </div>

      <div class="organization-number_parent">
        <div class="organization-number_col">
          <div
            class="organization-number_row"
            :class="{
              disabled: !(
                typeof organization.tickets === 'number' &&
                organization.tickets > 0
              ),
            }"
          >
            <div class="small-number data-number">
              <span
                v-if="
                  typeof organization.tickets === 'number' &&
                  organization.tickets > 0
                "
              >
                {{ organization.tickets }}
              </span>
              <span v-else>Ø</span>
            </div>
          </div>
          <div
            class="organization_number-name"
            :class="{
              disabled: !(
                typeof organization.tickets === 'number' &&
                organization.tickets > 0
              ),
            }"
          >
            Tickets
          </div>
        </div>
      </div>

      <div class="organization-number_parent">
        <div class="organization-number_col">
          <div
            class="organization-number_row"
            :class="{
              disabled: !(
                organization.satisfaction &&
                !isNaN(Number(organization.satisfaction)) &&
                Number(organization.satisfaction) > 0
              ),
            }"
          >
            <div class="small-number data-number network-status">
              <span class="network-status_cicle">
                <!-- Error State SVG (also used for unknown/no sensors) -->
                <svg
                  v-if="organization.status === 'error' || organization.status === 'unknown'"
                  width="31"
                  height="31"
                  viewBox="0 0 31 31"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <g clip-path="url(#clip0_2070_3169)">
                    <path
                      fill-rule="evenodd"
                      clip-rule="evenodd"
                      d="M15.5 0.5625C23.7843 0.5625 30.5 7.27823 30.5 15.5625C30.5 23.8468 23.7843 30.5625 15.5 30.5625C7.21573 30.5625 0.5 23.8468 0.5 15.5625C0.5 7.27823 7.21573 0.5625 15.5 0.5625ZM16.3125 19.0137C15.6875 18.6621 15.0625 18.6621 14.4375 19.0137C13.832 19.3848 13.5195 19.9219 13.5 20.625C13.5195 21.3281 13.832 21.8652 14.4375 22.2363C15.0625 22.5879 15.6875 22.5879 16.3125 22.2363C16.918 21.8652 17.2305 21.3281 17.25 20.625C17.2305 19.9219 16.918 19.3848 16.3125 19.0137ZM15.375 14.0625C13.3238 14.0625 11.3395 14.802 9.80859 16.1719L11.0391 17.5781C12.2305 16.5234 13.6758 15.9766 15.375 15.9375C17.0742 15.9766 18.5195 16.5234 19.7109 17.5781L20.9707 16.1719C19.4161 14.8164 17.4389 14.0625 15.375 14.0625ZM15.375 9.375C11.9825 9.41228 8.7402 10.6702 6.29297 13.0371L7.58203 14.3848C9.66235 12.3844 12.4914 11.25 15.375 11.25C18.2587 11.25 21.0876 12.3845 23.168 14.3848L24.457 13.0371C22.0098 10.6702 18.7674 9.41228 15.375 9.375Z"
                      fill="#D92D20"
                    />
                  </g>
                  <defs>
                    <clipPath id="clip0_2070_3169">
                      <rect width="31" height="31" fill="white" />
                    </clipPath>
                  </defs>
                </svg>
                <!-- Normal State SVG -->
                <svg
                  v-else
                  height="100%"
                  viewBox="0 0 31 31"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M29 15.5625C29 8.10666 22.9558 2.0625 15.5 2.0625C8.04416 2.0625 2 8.10666 2 15.5625C2 23.0183 8.04416 29.0625 15.5 29.0625V30.5625C7.21573 30.5625 0.5 23.8468 0.5 15.5625C0.5 7.27823 7.21573 0.5625 15.5 0.5625C23.7843 0.5625 30.5 7.27823 30.5 15.5625C30.5 23.8468 23.7843 30.5625 15.5 30.5625V29.0625C22.9558 29.0625 29 23.0183 29 15.5625Z"
                    :fill="networkStatusColor"
                  />
                  <path
                    d="M7.58203 14.3848L6.29297 13.0371C7.48438 11.8848 8.85156 10.9863 10.3945 10.3418C11.9375 9.7168 13.5977 9.39453 15.375 9.375C17.1523 9.39453 18.8125 9.7168 20.3555 10.3418C21.8984 10.9863 23.2656 11.8848 24.457 13.0371L23.168 14.3848C22.1523 13.4082 20.9805 12.6465 19.6523 12.0996C18.3242 11.5332 16.8984 11.25 15.375 11.25C13.8516 11.25 12.4258 11.5332 11.0977 12.0996C9.76953 12.6465 8.59766 13.4082 7.58203 14.3848ZM15.375 15.9375C13.6758 15.9766 12.2305 16.5234 11.0391 17.5781L9.80859 16.1719C10.5508 15.5078 11.3906 14.9902 12.3281 14.6191C13.2852 14.248 14.3008 14.0625 15.375 14.0625C16.4492 14.0625 17.4648 14.248 18.4219 14.6191C19.3594 14.9902 20.209 15.5078 20.9707 16.1719L19.7109 17.5781C18.5195 16.5234 17.0742 15.9766 15.375 15.9375ZM17.25 20.625C17.2305 21.3281 16.918 21.8652 16.3125 22.2363C15.6875 22.5879 15.0625 22.5879 14.4375 22.2363C13.832 21.8652 13.5195 21.3281 13.5 20.625C13.5195 19.9219 13.832 19.3848 14.4375 19.0137C15.0625 18.6621 15.6875 18.6621 16.3125 19.0137C16.918 19.3848 17.2305 19.9219 17.25 20.625Z"
                    :fill="networkStatusColor"
                  />
                </svg>
              </span>
            </div>
          </div>
          <div class="organization_number-name">
            <span v-if="organization.status === 'unknown'" style="color: #D92D20;">
              Missing
            </span>
            <span v-else-if="organization.status === 'error' && organization.offlineCount" style="color: #D92D20;">
              {{ organization.offlineCount }} Offline
            </span>
            <span v-else>Network</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  organization: {
    name: string;
    logoUrl: string;
    projects: number | null;
    tickets: number | null;
    resolutionTime: number | null;
    satisfaction: string | null;
    status: string;
    offlineCount?: number;
  };
}>();

const networkStatusColor = computed(() => {
  switch (props.organization.status) {
    case 'error':
    case 'unknown':
      return '#D92D20'; // Red
    case 'warning':
      return '#DC6803'; // Orange
    case 'good':
    default:
      return '#17AD28'; // Green
  }
});
</script>

<style scoped>
/* row */
.organization-status_row {
  grid-column-gap: 2vw;
  border-top: 1px solid #e1e3e6;
  align-items: center;
  width: 100%;
  padding-top: 0.75rem;
  padding-bottom: 0.75rem;
  text-decoration: none;
  display: flex;
  position: relative;
  max-width: 100%;
  display: flex;

  justify-content: space-between;
  padding-right: 1.25rem;
}

.organization-status_row:first-of-type {
  border-top: none;
}

.organization-number_parent {
  align-items: center;
}

.organization-logo_parent {
  width: 5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: -0.75rem;
}

.organization-logo_image {
  display: block;
  max-width: 100%;
  width: 560px;
}

.organization-number_parent {
  display: flex;
  white-space: nowrap;
}

.organization-number_col {
  flex-direction: column;
  justify-content: flex-start;
  align-items: stretch;
  height: 52px;
  text-decoration: none;
  display: flex;
  white-space: nowrap;
}

.organization-number_row {
  grid-column-gap: 0.5rem;
  justify-content: center;
  align-items: center;
  width: 100%;
  height: 36.48px;
  display: flex;
  white-space: nowrap;
}

.small-number {
  color: #2f3e4a;
  letter-spacing: -0.05rem;
  font-weight: 400;
  font-size: 2rem;
  font-weight: 500;
  line-height: 100%;
  text-decoration: none;
  white-space: nowrap;
  width: 100%;
  text-align: center;
  line-height: 1.15;
}

.organization-number_label.label-hour,
.organization-number_label.label-min,
.organization-number_label.small-slash {
  position: relative;
  top: -0.25rem;
  margin-left: 0.25rem;
}

.organization-number_label.label-hour {
  margin-right: -0.15rem;
}

.disabled {
  color: #d2d9e0 !important;
}
.disabled .small-number {
  font-size: 2.5rem;
  color: #d2d9e0 !important;
}

.disabled .organization-number_label {
  display: none;
}

.small-number-inner-content {
  display: inline-flex;
  justify-content: center;
  vertical-align: center;
  align-items: center;
  grid-column-gap: 0.5rem;
}

.organization-number_label {
  font-weight: 300 !important;
}

.small-number-inner-content .organization-number_label {
  margin-left: 0;
}

.organizations-panel_list {
  flex-direction: column;
  justify-content: flex-start;
  align-items: flex-start;
  width: 100%;
  text-decoration: none;
  display: flex;
  position: relative;
}

.organization-number_label {
  color: #19222a;
  margin-top: 0;
  margin-bottom: 0;
  font-size: 1.1rem;
  line-height: 100%;
  text-decoration: none;
  white-space: nowrap;
  color: #000;
}

.organization-number_label {
  font-weight: 500;
  letter-spacing: 0;
  margin-left: -0.25rem;
}

.organization_number-name {
  color: #545965;
  letter-spacing: 0.0025rem;
  white-space: nowrap;
  padding-top: 0.075rem;
  font-size: 0.825rem;
  font-weight: 400;
  line-height: 100%;
  text-decoration: none;
  white-space: nowrap;
  font-weight: 400;
  letter-spacing: 0rem;
  width: 100%;
  text-align: center;
  margin-top: -0.05rem;
}

.organization-status_row {
  transition: background 0.2s ease;
}

/* .organization-status_row:hover {
  background-color: #f0f4ff; /* soft light blue highlight
  border-color: #f0f4ff;
  cursor: pointer;
} */

.network-status {
  display: flex;
  align-items: center;
  justify-content: center;
}

.network-status_cicle {
  height: 1.75rem;
  width: 1.75rem;
  display: block;
  border-radius: 100rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.network-status_cicle svg {
  max-width: 100%;
}

.network-status.large.good:hover,
.network-status.large.warning:hover,
.network-status.large.error:hover {
  transform: scale(1.1);
  transition: transform 0.2s ease;
}

.organization-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.5rem;
  background-color: #ffffff;
  border-radius: 12px;
  transition: background-color 0.2s ease;
  border: 1px solid #e3e8f0;
  margin-bottom: 0.75rem;
}

.organization-row:hover {
  background-color: #f0f4ff;
}

.organization-row.hidden {
  display: none;
}

.small-number .organization-number_label {
  font-weight: 400 !important;
}

.small-number.data-number {
  font-size: 2.275rem;
  font-weight: 550;
}

.organization-status_row:hover .temp-name {
  opacity: 1;
  transition: all 0.35s ease;
}

.temp-name {
  position: absolute;
  font-size: 10px;
  top: 0;
  position: absolute;
  right: 0;
  padding: 0.15rem 0.35rem;
  background-color: color(srgb 0.5793 0.0238 0.8187);
  color: #fff;
  opacity: 0;
}

.status-number-row {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
}

.organization-number_label.small-slash {
  position: relative;
  top: -0.25rem !important;
  margin-left: 0.15rem;
}

.status-number-row {
  max-width: 300px;
}

.organization-name {
  color: #545965;
  letter-spacing: 0.0025rem;
  white-space: nowrap;
  padding-top: 0.075rem;
  font-size: 0.725rem;
  font-weight: 400;
  line-height: 100%;
  text-decoration: none;
  white-space: nowrap;
  font-weight: 400;
  letter-spacing: 0rem;
  width: 100%;
  text-align: center;
  margin-top: -0.25rem;
}

@media (max-width: 768px) {
  .organization-status_row {
    padding: 0.75rem 0rem 0.75rem;
  }
  .status-number-row {
    max-width: 225px;
  }

  .organization_number-name {
    padding-top: 0.175rem;
  }
}
</style>
