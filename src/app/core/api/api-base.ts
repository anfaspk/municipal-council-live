// Local mock API. Use the hostname serving this app so LAN clients (for example an iPad)
// call the mock on the same machine rather than their own localhost.
export const API_BASE = `http://${location.hostname}:4300/api`;
