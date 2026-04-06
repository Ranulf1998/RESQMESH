// Application Constants
const Constants = {
    // API Endpoints
    API: {
        BASE_URL: 'http://localhost:5000/api',
        WS_URL: 'ws://localhost:5000',
        ENDPOINTS: {
            // Auth
            LOGIN: '/auth/admin/login',
            VERIFY: '/auth/verify',
            LOGOUT: '/auth/logout',
            
            // Emergencies
            EMERGENCIES: '/emergencies',
            EMERGENCY_DETAIL: (id) => `/emergencies/${id}`,
            
            // Assignments
            ASSIGNMENTS: '/assignments',
            ASSIGNMENT_DETAIL: (id) => `/assignments/${id}`,
            
            // Teams
            TEAMS: '/teams',
            TEAM_DETAIL: (id) => `/teams/${id}`,
            TEAM_STATUS: (id) => `/teams/${id}/status`,
            TEAM_MEMBERS: (teamId) => `/teams/${teamId}/members`,
            TEAM_MEMBER: (teamId, memberId) => `/teams/${teamId}/members/${memberId}`,
            
            // Nodes
            NODES: '/nodes',
            NODE_DETAIL: (id) => `/nodes/${id}`,
            NODE_STATUS: (id) => `/nodes/${id}/status`,
            NODE_SYNC: (id) => `/nodes/${id}/sync`,
            
            // Dashboard
            DASHBOARD_STATS: '/dashboard/stats',
            DASHBOARD_CHARTS: '/dashboard/charts',
            DASHBOARD_ACTIVITY: '/dashboard/activity',
            
            // Settings
            SETTINGS: '/settings',
            API_KEY: '/settings/api-key',
            REGENERATE_API_KEY: '/settings/api-key/regenerate',
            
            // Users
            USERS: '/users',
            USER_DETAIL: (id) => `/users/${id}`,
            RESET_PASSWORD: (id) => `/users/${id}/reset-password`,
            
            // Reports
            REPORTS: '/reports',
            REPORT_DOWNLOAD: (id, format) => `/reports/${id}/download?format=${format}`,
            
            // Sync
            SYNC_UPDATES: (lastSync) => `/sync/updates?lastSync=${lastSync}`,
            
            // Notifications
            NOTIFICATIONS: '/notifications',
            NOTIFICATION_READ: (id) => `/notifications/${id}/read`,
            NOTIFICATIONS_READ_ALL: '/notifications/read-all',
            
            // Health
            HEALTH: '/health',
            BATCH: '/batch'
        }
    },

    // Emergency Status
    EMERGENCY_STATUS: {
        PENDING: 'pending',
        ACTIVE: 'active',
        RESOLVED: 'resolved'
    },

    // Emergency Priority
    EMERGENCY_PRIORITY: {
        CRITICAL: { value: 'critical', label: 'Critical', color: '#dc3545', order: 4 },
        HIGH: { value: 'high', label: 'High', color: '#fd7e14', order: 3 },
        MEDIUM: { value: 'medium', label: 'Medium', color: '#ffc107', order: 2 },
        LOW: { value: 'low', label: 'Low', color: '#28a745', order: 1 }
    },

    // Assignment Status
    ASSIGNMENT_STATUS: {
        PENDING: 'pending',
        IN_PROGRESS: 'in-progress',
        COMPLETED: 'completed',
        CANCELLED: 'cancelled'
    },

    // Team Member Status
    TEAM_STATUS: {
        AVAILABLE: 'available',
        ASSIGNED: 'assigned',
        DEPLOYED: 'deployed',
        OFFLINE: 'offline'
    },

    // Team Member Roles
    TEAM_ROLES: {
        TEAM_LEADER: 'Team Leader',
        MEDICAL: 'Medical',
        RESCUER: 'Rescuer',
        K9_HANDLER: 'K9 Handler',
        DRIVER: 'Driver',
        COMMUNICATIONS: 'Communications'
    },

    // Node Status
    NODE_STATUS: {
        ONLINE: 'online',
        OFFLINE: 'offline',
        WARNING: 'warning',
        SYNCING: 'syncing'
    },

    // Node Types
    NODE_TYPES: {
        GATEWAY: 'Gateway',
        SENSOR: 'Sensor',
        REPEATER: 'Repeater',
        ROUTER: 'Router',
        END_DEVICE: 'End Device'
    },

    // User Roles
    USER_ROLES: {
        ADMIN: 'admin',
        OPERATOR: 'operator',
        VIEWER: 'viewer'
    },

    // Notification Types
    NOTIFICATION_TYPES: {
        EMERGENCY: 'emergency',
        WARNING: 'warning',
        SUCCESS: 'success',
        ERROR: 'error',
        INFO: 'info',
        UPDATE: 'update',
        ASSIGNMENT: 'assignment',
        NODE: 'node',
        TEAM: 'team'
    },

    // Cache Settings
    CACHE: {
        TTL: 300000, // 5 minutes
        MAX_ITEMS: 100,
        STORAGE_PREFIX: 'cache_'
    },

    // Sync Settings
    SYNC: {
        INTERVAL: 30000, // 30 seconds
        MAX_RETRY: 3,
        RETRY_DELAY: 5000 // 5 seconds
    },

    // Map Settings
    MAP: {
        DEFAULT_CENTER: [7.9064, 125.0943], // Valencia City, Bukidnon
        DEFAULT_ZOOM: 13,
        MAX_ZOOM: 19,
        TILE_LAYER: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        ATTRIBUTION: '© OpenStreetMap contributors'
    },

    // Time Formats
    TIME_FORMATS: {
        DATE: 'YYYY-MM-DD',
        TIME: 'HH:mm:ss',
        DATETIME: 'YYYY-MM-DD HH:mm:ss',
        RELATIVE: 'relative'
    },

    // Pagination
    PAGINATION: {
        DEFAULT_PAGE: 1,
        DEFAULT_LIMIT: 20,
        MAX_LIMIT: 100
    },

    // File Upload
    UPLOAD: {
        MAX_SIZE: 5 * 1024 * 1024, // 5MB
        ALLOWED_TYPES: ['image/jpeg', 'image/png', 'image/gif', 'application/pdf'],
        MAX_FILES: 10
    },

    // WebSocket Events
    WS_EVENTS: {
        NEW_EMERGENCY: 'NEW_EMERGENCY',
        EMERGENCY_UPDATE: 'EMERGENCY_UPDATE',
        ASSIGNMENT_UPDATE: 'ASSIGNMENT_UPDATE',
        NODE_STATUS: 'NODE_STATUS',
        LOW_BATTERY: 'LOW_BATTERY',
        TEAM_STATUS: 'TEAM_STATUS',
        MISSION_COMPLETE: 'MISSION_COMPLETE'
    }
};

// Make available globally
window.Constants = Constants;