import { defineEventHandler } from "h3";

// Logic:
// 1. Fetch uxiData.json from blob storage
// 2. Calculate "Network Time" (max timestamp across all sensors)
// 3. Iterate sensors:
//    - If lastUpdateTimestamp is > 30 mins behind current time -> Offline (Error)
//    - Else -> Online (Good)
// 4. Map to Organizations

const BLOB_BASE_URL =
  process.env.BLOB_BASE_URL || "https://1x4wgd9waxmezhut.public.blob.vercel-storage.com";
const UXI_DATA_URL = `${BLOB_BASE_URL}/uxiData.json`;

// Helper to map sensor name to Organization Key
// Static map for specific sensors - exact assignments per organization
const STATIC_SENSOR_MAP: Record<string, string> = {
  // AWSOM - 5 Sensors
  "AWSOM-2410-SE": "AWSOM",
  "CNR5LPL0GQ": "AWSOM",
  "CNR5LPL00D": "AWSOM",
  "AWSOM-4th_CNR5LPL0GH": "AWSOM",
  "AWSOM-2410-NE": "AWSOM",

  // CB - 4 Sensors
  "CNR5LPL0GK": "CB",
  "CNR5LPL0GY": "CB",
  "CB-MDF-817-UXI": "CB",
  "CNR5LPL0H4": "CB",

  // AWE - 3 Sensors
  "CNR5LPL037": "AWE",
  "CNR5LPL0HD": "AWE",
  "CNR5LPL0H3": "AWE",

  // ABF - 2 Sensors
  "CNR5LPL02K": "ABF",
  "CNR5LPL033": "ABF",

  // ALWF - 2 Sensors
  "CNR5LPL01B": "ALWF",
  "CNR5LPL04R": "ALWF",

  // MO - 2 Sensors
  "CNR5LPL04B": "MO",
  "CNR5LPL0GT": "MO",

  // HWHI - 2 Sensors
  "CNR5LPL003": "HWHI",
  "CNR5LPL01Y": "HWHI",
};

function mapSensorToOrg(sensorName: string): string | null {
  if (!sensorName) return null;
  
  // Only use exact matches from the static map to prevent random assignments
  // Check exact name match first
  if (STATIC_SENSOR_MAP[sensorName]) {
    return STATIC_SENSOR_MAP[sensorName];
  }
  
  // Check if the sensor name contains any of the mapped keys
  for (const [key, org] of Object.entries(STATIC_SENSOR_MAP)) {
    if (sensorName.includes(key)) {
      return org;
    }
  }
  
  // No match found - sensor will be listed as unassigned
  return null;
}

export default defineEventHandler(async (event) => {
  try {
    const snapshotEnvelope: any = await $fetch(UXI_DATA_URL);
    
    // Unwrap the snapshot envelope - data is stored in .data property
    const latestData = snapshotEnvelope?.data || snapshotEnvelope;
    
    if (!latestData || !latestData.sensors) {
      return {
        networkTime: null,
        lastUpdateTimestamp: null,
        organizations: {},
        unassigned: []
      };
    }

    const sensors = latestData.sensors;
    let maxTimestamp = 0;
    const sensorList: any[] = [];

    // Prefer strict Metadata timestamp if available
    let networkTime = latestData._meta?.lastUpdateTimestamp;

    // 1. Find Network Time (Max Timestamp) and Build Sensor List
    // Count ALL sensors including empty ones
    for (const serial in sensors) {
      const sensor = sensors[serial];
      
      // Get sensor name from context or use serial
      const sensorName = sensor?.context?.sensor_name || sensor?.sensor_name || serial;
      
      // Check if sensor has timestamp data
      const tsStr = sensor.timestamp;
      if (tsStr) {
        const ts = new Date(tsStr).getTime();
        if (!isNaN(ts)) {
          // Still calculate maxTimestamp as fallback
          if (ts > maxTimestamp) maxTimestamp = ts;
          
          sensorList.push({
            serial,
            timestamp: ts,
            lastUpdateTimestamp: sensor.lastUpdateTimestamp,
            lastUpdateHuman: sensor.lastUpdateHuman,
            name: sensorName,
            timestampStr: tsStr
          });
        }
      } else {
        // Empty sensor - still add it to the list with no timestamp
        sensorList.push({
          serial,
          timestamp: 0,
          lastUpdateTimestamp: null,
          lastUpdateHuman: null,
          name: sensorName,
          timestampStr: null
        });
      }
    }

    // Use calculated max timestamp if metadata is missing
    if (!networkTime) {
      networkTime = new Date(maxTimestamp).toISOString();
    }

    // 2. Analyze Status
    // Threshold: 30 minutes
    const THRESHOLD_MS = 30 * 60 * 1000;
    
    // Initialize all 7 organizations at the start so they always show up
    const ALL_ORGS = ['AWSOM', 'CB', 'AWE', 'ABF', 'ALWF', 'MO', 'HWHI'];
    const orgStatus: Record<string, { 
        status: string, 
        offlineCount: number, 
        lag: number, 
        sensor: string,
        details: Array<{
            name: string;
            serial: string;
            timestamp: number;
            formattedTime: string;
            status: string;
        }>
    }> = {};
    
    // Initialize all organizations with empty details arrays
    ALL_ORGS.forEach(org => {
      orgStatus[org] = {
        status: "good",
        offlineCount: 0,
        lag: 0,
        sensor: "",
        details: []
      };
    });
    // List for sensors that don't map to an organization
    const unassignedSensors: Array<{
        name: string;
        serial: string;
        timestamp: number;
        formattedTime: string;
        status: string;
    }> = [];

    const networkTimeMs = new Date(networkTime).getTime();

    // Logging header
    console.log("\n--- UXI Status Check ---");
    console.log("Network Time:", networkTime);
    
    // Use Real Time for status check instead of relative file time
    const now = Date.now();

    for (const sensor of sensorList) {
      // Handle sensors without timestamps
      if (!sensor.timestamp || sensor.timestamp === 0) {
        const orgKey = mapSensorToOrg(sensor.name);
        const sensorDetail = {
          name: sensor.name,
          serial: sensor.serial,
          timestamp: 0,
          formattedTime: "No Data",
          status: "OFFLINE"
        };
        
        if (orgKey && orgStatus[orgKey]) {
          orgStatus[orgKey].details.push(sensorDetail);
          orgStatus[orgKey].offlineCount++;
          orgStatus[orgKey].status = "error";
        } else {
          unassignedSensors.push(sensorDetail);
        }
        continue;
      }
      
      // Use lastUpdateTimestamp if available (when we received data), fallback to original timestamp
      const checkTimestamp = sensor.lastUpdateTimestamp 
        ? new Date(sensor.lastUpdateTimestamp).getTime()
        : sensor.timestamp;
      
      // Calculate diff against REAL TIME (now)
      const diff = now - checkTimestamp;
      
      const isOffline = diff > THRESHOLD_MS;
      const lagMins = Math.round(diff / 60000);
      const statusStr = isOffline ? 'OFFLINE' : 'ONLINE';
      
      // Use lastUpdateHuman if available, otherwise format the timestamp
      let displayTime: string;
      if (sensor.lastUpdateHuman) {
        displayTime = sensor.lastUpdateHuman;
      } else {
        const cstDate = new Date(sensor.timestamp);
        displayTime = cstDate.toLocaleString("en-US", {
          timeZone: "America/Chicago",
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
          month: "numeric",
          day: "numeric",
          year: "2-digit"
        });
      }

      console.log(
        `[${sensor.serial}] Name: ${sensor.name.padEnd(20)} | Last Updated: ${displayTime} | Lag: ${lagMins} mins | Status: ${statusStr}`
      );

      const orgKey = mapSensorToOrg(sensor.name);
      const sensorDetail = {
          name: sensor.name,
          serial: sensor.serial,
          timestamp: sensor.timestamp,
          formattedTime: displayTime,
          status: statusStr,
          lagMinutes: lagMins // Add lag minutes for display
      };

      if (orgKey && orgStatus[orgKey]) {
        // Add sensor details to the pre-initialized organization
        orgStatus[orgKey].details.push(sensorDetail);

        // Increment offline count if sensor is offline
        if (isOffline) {
            orgStatus[orgKey].offlineCount++;
            orgStatus[orgKey].status = "error"; // Escalates to error if ANY are offline
            
            // Keep track of the 'worst' lag for debugging/reporting
            if (diff > orgStatus[orgKey].lag) {
                orgStatus[orgKey].lag = diff;
                orgStatus[orgKey].sensor = sensor.name;
            }
        }
      } else {
          // Add to unassigned list
          unassignedSensors.push(sensorDetail);
      }
    }

    // Mark organizations with no sensors as "unknown" instead of "good"
    for (const org of ALL_ORGS) {
      if (orgStatus[org].details.length === 0) {
        orgStatus[org].status = "unknown";
      }
    }

    return {
      networkTime: networkTime,
      lastUpdateTimestamp: latestData._meta?.lastUpdateTimestamp,
      organizations: orgStatus,
      unassigned: unassignedSensors,
      rawSensors: sensorList // Return all sensors for client logging
    };

  } catch (error) {
    console.error("Error fetching UXI status:", error);
    return {
      error: "Failed to fetch status",
      details: error
    };
  }
});

