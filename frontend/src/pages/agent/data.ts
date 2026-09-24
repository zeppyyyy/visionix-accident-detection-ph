export interface ChatHistoryItem {
  id:        string
  title:     string
  preview:   string
  timestamp: string
  group:     'today' | 'yesterday' | 'week'
}

export const CHAT_HISTORY: ChatHistoryItem[] = [
  { id: 'h1', title: 'Show all active incidents',      preview: 'What are the current active incidents?',          timestamp: '10:24 AM',            group: 'today'     },
  { id: 'h2', title: 'Camera status overview',         preview: 'Give me a summary of all camera statuses.',       timestamp: '09:15 AM',            group: 'today'     },
  { id: 'h3', title: 'Offline cameras in Purok 2',     preview: 'Which cameras are offline in Purok 2?',           timestamp: '08:47 AM',            group: 'today'     },
  { id: 'h4', title: 'System health report',           preview: 'Generate a complete system health report.',        timestamp: '08:30 AM',            group: 'today'     },
  { id: 'h5', title: 'Zone coverage analysis',         preview: 'Which zones have the best and worst coverage?',    timestamp: 'Yesterday, 04:32 PM', group: 'yesterday' },
  { id: 'h6', title: 'Degraded cameras report',        preview: 'Which cameras are showing degraded performance?',  timestamp: 'Yesterday, 03:18 PM', group: 'yesterday' },
  { id: 'h7', title: 'Incident timeline summary',      preview: 'Show me the incident timeline for 48 hours.',      timestamp: 'Yesterday, 10:07 AM', group: 'yesterday' },
  { id: 'h8', title: 'Response analytics overview',    preview: 'What is the average incident response time?',      timestamp: 'Yesterday, 09:11 AM', group: 'yesterday' },
]

export interface Message {
  id: string
  role: 'user' | 'agent'
  content: string
  timestamp: Date
}

export interface Prompt {
  id: string
  label: string
  description: string
  query: string
  category: 'incidents' | 'cameras' | 'zones' | 'health' | 'analytics'
}

export const SUGGESTED_PROMPTS: Prompt[] = [
  { id: '1', label: 'Active Incidents',    description: 'Show all currently active incidents',          query: 'What are the current active incidents?',                           category: 'incidents'  },
  { id: '2', label: 'Camera Status',       description: 'Overview of the full camera fleet',             query: 'Give me a summary of all camera statuses.',                        category: 'cameras'    },
  { id: '3', label: 'Offline Cameras',     description: 'Cameras with no signal or connection',          query: 'Which cameras are currently offline?',                             category: 'cameras'    },
  { id: '4', label: 'Zone Coverage',       description: 'Analyze surveillance per zone',                 query: 'Which zones have the best and worst camera coverage?',             category: 'zones'      },
  { id: '5', label: 'System Health',       description: 'Full diagnostic and health report',             query: 'Generate a complete system health report.',                        category: 'health'     },
  { id: '6', label: 'Degraded Cameras',    description: 'Cameras with poor signal quality',              query: 'Which cameras are showing degraded performance?',                  category: 'cameras'    },
  { id: '7', label: 'Incident Timeline',   description: 'Chronological view of recent events',           query: 'Show me the incident timeline for the past 48 hours.',             category: 'incidents'  },
  { id: '8', label: 'Response Analytics',  description: 'Response times and dispatch performance',       query: 'What is the average incident response time this week?',            category: 'analytics'  },
]

const RESPONSES: Record<string, string> = {
  incidents: `Here's the current incident overview for Visionix:\n\n**3 Active Incidents**\n\n🔴 **INC001 — Vehicle Collision** · Critical\nDetected by CCTV03 · Purok 1 · 2 hours ago\nEmergency responders have been dispatched to the scene.\n\n⚠️ **INC002 — Pedestrian Alert** · Warning\nDetected by CCTV09 · Purok 2 · 5 hours ago\nContinuous monitoring active.\n\n⚠️ **INC004 — Road Obstruction** · Warning\nDetected by CCTV06 · Purok 1 · 3 hours ago\nClearance crew has been dispatched.\n\n**2 incidents resolved** in the last 24 hours. No fatalities on record.`,

  cameraStatus: `**Camera Fleet Report** — 17 total units\n\n✅ Online: **12 cameras** (70.6%)\n⚠️ Degraded: **3 cameras** (17.6%) — CCTV05, CCTV10, CCTV15\n🔴 Offline: **2 cameras** (11.8%) — CCTV07, CCTV14\n\n**Zone Breakdown:**\n• Purok 1 — 5 of 7 online (71%)\n• Purok 2 — 3 of 4 online (75%)\n• Purok 3 — 2 of 2 online (100%) ✅\n• Purok 4 — 2 of 4 online (50%) ⚠️\n\n**Recommendation:** Purok 4 requires urgent attention — only 2 cameras are operational, leaving the western sector with reduced coverage.`,

  offline: `**2 cameras are currently offline:**\n\n🔴 **CCTV07** · Purok 1\nLast seen: 6 days ago. Possible hardware failure or power disruption. No stream detected.\n\n🔴 **CCTV14** · Purok 4\nLast seen: 2 days ago. Network connectivity issue suspected. IP 192.168.1.114 unreachable.\n\n**Impact Analysis:**\nWith CCTV07 offline, a 200m coverage gap exists on the eastern side of Purok 1. With CCTV14 offline, northwest Purok 4 is unmonitored.\n\n**Recommended Action:** Dispatch field technician for on-site inspection. Estimated repair time: 4–6 hours per unit.`,

  zones: `**Zone Coverage Analysis**\n\n🟢 **Purok 3 — Full Coverage**\n2 of 2 cameras operational. All areas monitored.\n\n🟡 **Purok 2 — Good Coverage**\n3 of 4 cameras operational (75%). CCTV10 is degraded.\n\n🟡 **Purok 1 — Moderate Coverage**\n5 of 7 cameras operational (71%). CCTV05 degraded, CCTV07 offline.\n\n🔴 **Purok 4 — Critical Coverage**\n2 of 4 cameras operational (50%). CCTV14 offline, CCTV15 degraded.\n\n**Priority:** Purok 4 requires immediate maintenance to restore full surveillance coverage.`,

  health: `**Visionix System Health Report**\n\n**Overall Status: ⚠️ Degraded**\n\n📹 Camera Fleet: 12/17 fully operational (70.6%)\n🚨 Active Incidents: 3 (1 critical, 2 warning)\n📡 Network: All active cameras streaming within normal parameters\n💾 Storage: System storage at 62% capacity\n🔄 AI Detection: Running — 98.4% accuracy over past 30 days\n\n**Issues Requiring Attention:**\n1. CCTV07 & CCTV14 are offline — schedule maintenance\n2. CCTV05, CCTV10, CCTV15 showing degraded signal\n3. INC001 is a critical incident with active responders\n\n**Recommendation:** Address offline cameras in Purok 4 first as it has the lowest overall coverage.`,

  degraded: `**3 cameras are reporting degraded performance:**\n\n⚠️ **CCTV05** · Purok 1\nSignal strength: 52% · Frame drops detected · Bitrate: 2 Mbps\nPossible cause: Physical obstruction or antenna interference.\n\n⚠️ **CCTV10** · Purok 2\nSignal strength: 48% · Packet loss: 14% · Latency: 38ms\nPossible cause: Network congestion on subnet.\n\n⚠️ **CCTV15** · Purok 4\nSignal strength: 41% · Frame drops detected · Bitrate: 1 Mbps\nPossible cause: Hardware degradation or power fluctuation.\n\n**Recommendation:** Inspect antenna alignment on CCTV05 and CCTV15. Check network switch for CCTV10.`,

  timeline: `**Incident Timeline — Last 48 Hours**\n\n🕐 **2h ago** — INC001: Vehicle Collision\nCCTV03 · Purok 1 · Critical · Responders active\n\n🕐 **3h ago** — INC004: Road Obstruction\nCCTV06 · Purok 1 · Warning · Clearance en route\n\n🕐 **5h ago** — INC002: Pedestrian Alert\nCCTV09 · Purok 2 · Warning · Monitoring\n\n🕐 **1d ago** — INC003: Road Accident (Resolved)\nCCTV12 · Purok 3 · Cleared by responders\n\n🕐 **2d ago** — INC005: Minor Collision (Resolved)\nCCTV16 · Purok 4 · Normal traffic resumed\n\n**Summary:** 3 active, 2 resolved in the past 48 hours. Purok 1 accounts for 2 of the active incidents.`,

  analytics: `**Response Analytics — This Week**\n\n⏱️ **Average Response Time: 8.4 minutes**\nTarget: ≤10 minutes · Status: ✅ Within target\n\n**Breakdown by Severity:**\n• Critical: avg 5.2 min (2 incidents)\n• Warning: avg 12.1 min (3 incidents)\n• Minor: avg 18.6 min (1 incident)\n\n**Top Responding Zones:**\n1. Purok 3 — 4.8 min avg (fastest)\n2. Purok 1 — 6.2 min avg\n3. Purok 2 — 9.1 min avg\n4. Purok 4 — 14.3 min avg (slowest)\n\n**Note:** Purok 4's slower response time correlates with its reduced camera coverage.`,

  greeting: `Hello! I'm **Visionix AI**, your intelligent monitoring assistant.\n\nI have real-time access to:\n• 17 CCTV cameras across 4 zones (Purok 1–4)\n• 3 active incidents currently requiring attention\n• System health and performance diagnostics\n• Historical incident data and response analytics\n\nHow can I help you today?`,

  default: `I've analyzed the Visionix system data based on your query.\n\nThe system is currently monitoring **17 cameras across 4 zones** with **3 active incidents** flagged. Overall system health is at **70.6% optimal capacity**, with 2 offline cameras requiring maintenance.\n\nCould you be more specific? I can provide detailed reports on incidents, camera statuses, zone coverage, system health, or response analytics.`,
}

export const getMockResponse = (text: string): string => {
  const q = text.toLowerCase()
  if (q.includes('hello') || q.includes('hi ') || q.includes('help') || q.includes('what can'))    return RESPONSES.greeting
  if (q.includes('incident') || q.includes('accident') || q.includes('active') || q.includes('alert')) return RESPONSES.incidents
  if (q.includes('offline') || q.includes('not working') || q.includes('down'))                    return RESPONSES.offline
  if (q.includes('degraded') || q.includes('signal') || q.includes('weak') || q.includes('poor')) return RESPONSES.degraded
  if (q.includes('zone') || q.includes('purok') || q.includes('coverage'))                         return RESPONSES.zones
  if (q.includes('health') || q.includes('report') || q.includes('diagnostic'))                    return RESPONSES.health
  if (q.includes('timeline') || q.includes('history') || q.includes('past') || q.includes('recent')) return RESPONSES.timeline
  if (q.includes('response') || q.includes('analytic') || q.includes('time') || q.includes('speed')) return RESPONSES.analytics
  if (q.includes('camera') || q.includes('cctv') || q.includes('status') || q.includes('summary')) return RESPONSES.cameraStatus
  return RESPONSES.default
}
