// Node Model - Updated for nodes table with deleted flag
class MeshNode {
    constructor(data = {}) {
        this.id = data.id || data.node_id || null;
        this.name = data.name || '';
        this.lat = data.lat || data.latitude || null;
        this.lng = data.lng || data.longitude || null;
        this.status = data.status || 'inactive';
        this.lastSeen = data.lastSeen || data.last_seen || null;
        this.usersConnected = data.usersConnected || data.users_connected || 0;
        this.temperature = data.temperature || data.cpu_temp || null;
        this.ramUsage = data.ramUsage || data.ram_usage || null;
        this.storage = data.storage || data.storage_usage || null;
        this.battery = data.battery || data.battery_level || 0;
        // REMOVED: this.createdAt = data.created_at || data.createdAt || null;
        this.updatedAt = data.updated_at || data.updatedAt || null;
        this.deleted = data.deleted || false;
        this.metricsTimestamp = data.metricsTimestamp || data.recorded_at || null;
        
        // Derived properties
        this.currentCoordinates = this.getCoordinates();
        this.formattedLastSeen = this.formatLastSeen(this.getLastActivityTime());
        this.temperatureStatus = this.getTemperatureStatus();
        this.healthStatus = this.getHealthStatus();
    }

    // Get the most recent activity time (metrics timestamp or last_seen)
    getLastActivityTime() {
        let mostRecent = this.lastSeen;
        
        if (this.metricsTimestamp) {
            if (!mostRecent || new Date(this.metricsTimestamp) > new Date(mostRecent)) {
                mostRecent = this.metricsTimestamp;
            }
        }
        
        return mostRecent;
    }

    getCoordinates() {
        if (this.lat && this.lng) {
            return `${parseFloat(this.lat).toFixed(6)}, ${parseFloat(this.lng).toFixed(6)}`;
        }
        return '—';
    }

    formatLastSeen(timestamp) {
        if (!timestamp) return 'Never';
        // Use Formatters if available
        if (window.Formatters && window.Formatters.formatRelativeTime) {
            return window.Formatters.formatRelativeTime(timestamp);
        }
        
        const date = new Date(timestamp);
        const now = new Date();
        const diffMins = Math.floor((now - date) / 60000);
        
        if (diffMins < 1) return 'Now';
        if (diffMins < 60) return `${diffMins}m`;
        if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h`;
        return `${Math.floor(diffMins / 1440)}d`;
    }

    // Recalculate status based on activity time
    recalculateStatus() {
        const lastActivity = this.getLastActivityTime();
        
        if (!lastActivity) return 'inactive';
        
        const diffSeconds = Math.floor((new Date() - new Date(lastActivity)) / 1000);
        
        if (diffSeconds <= 300) { // Within 5 minutes
            return 'active';
        } else {
            return 'inactive';
        }
    }

    getStatusClass() {
        // Recalculate status based on actual activity
        const currentStatus = this.recalculateStatus();
        
        const classes = {
            'active': 'active',
            'online': 'active',
            'connected': 'active',
            'inactive': 'inactive',
            'offline': 'inactive',
            'disconnected': 'inactive',
            'error': 'inactive',
            'warning': 'warning'
        };
        return classes[currentStatus] || 'inactive';
    }

    getStatusText() {
        // Recalculate status based on actual activity
        const currentStatus = this.recalculateStatus();
        
        const texts = {
            'active': 'Active',
            'online': 'Active',
            'connected': 'Active',
            'inactive': 'Inactive',
            'offline': 'Inactive',
            'disconnected': 'Inactive',
            'error': 'Error',
            'warning': 'Warning'
        };
        return texts[currentStatus] || currentStatus;
    }

    getHealthClass(type) {
        if (type === 'temp') {
            if (this.temperature === null || this.temperature === 'N/A') return 'na';
            const num = parseFloat(this.temperature);
            if (num > 70) return 'critical';
            if (num > 50) return 'warning';
            return 'good';
        }
        if (type === 'ram') {
            if (this.ramUsage === null || this.ramUsage === 'N/A') return 'na';
            const num = parseFloat(this.ramUsage);
            if (num > 90) return 'critical';
            if (num > 70) return 'warning';
            return 'good';
        }
        if (type === 'storage') {
            if (this.storage === null || this.storage === 'N/A') return 'na';
            const num = parseFloat(this.storage);
            if (num > 95) return 'critical';
            if (num > 80) return 'warning';
            return 'good';
        }
        if (type === 'battery') {
            if (this.battery === null || this.battery === 0) return 'na';
            if (this.battery <= 15) return 'critical';
            if (this.battery <= 30) return 'warning';
            return 'good';
        }
        return 'good';
    }

    getTemperatureStatus() {
        if (this.temperature === null || this.temperature === 'N/A') return '—';
        const num = parseFloat(this.temperature);
        if (num > 70) return 'Hot';
        if (num > 50) return 'Warm';
        return 'Normal';
    }

    getFormattedTemperature() {
        if (this.temperature === null || this.temperature === 'N/A') return '—';
        return `${parseFloat(this.temperature).toFixed(1)}°C`;
    }

    getFormattedRam() {
        if (this.ramUsage === null || this.ramUsage === 'N/A') return '—';
        return `${parseFloat(this.ramUsage).toFixed(0)}%`;
    }

    getFormattedStorage() {
        if (this.storage === null || this.storage === 'N/A') return 'N/A';
        const storageMB = parseFloat(this.storage);
        if (storageMB > 1024) {
            return `${(storageMB / 1024).toFixed(1)} GB`;
        }
        return `${storageMB.toFixed(0)} MB`;
    }

    getFormattedBattery() {
        if (this.battery === null || this.battery === 0) return '—';
        return `${Math.round(this.battery)}%`;
    }

    getBatteryClass() {
        if (this.battery <= 15) return 'critical';
        if (this.battery <= 30) return 'warning';
        return 'good';
    }

    getHealthStatus() {
        let issues = [];
        const currentStatus = this.recalculateStatus();
        
        if (currentStatus === 'inactive') issues.push('Offline');
        if (currentStatus === 'warning') issues.push('Inactive for >5min');
        if (this.temperature && parseFloat(this.temperature) > 70) issues.push('Overheating');
        if (this.ramUsage && parseFloat(this.ramUsage) > 90) issues.push('High RAM Usage');
        if (this.storage && parseFloat(this.storage) > 95) issues.push('Storage Full');
        if (this.battery && this.battery <= 15) issues.push('Low Battery');
        
        return {
            hasIssues: issues.length > 0,
            issues: issues,
            severity: issues.length >= 2 ? 'critical' : (issues.length === 1 ? 'warning' : 'good')
        };
    }

    isActive() {
        return this.recalculateStatus() === 'active';
    }

    isOnline() {
        return this.isActive();
    }

    isOffline() {
        return !this.isActive();
    }

    needsAttention() {
        return this.isOffline() || (this.battery && this.battery <= 30);
    }

    getUptime() {
        const lastActivity = this.getLastActivityTime();
        if (!lastActivity) return 'Unknown';
        
        const lastSeenTime = new Date(lastActivity);
        const now = new Date();
        const diffSeconds = Math.floor((now - lastSeenTime) / 1000);
        
        if (diffSeconds < 60) return 'Just now';
        if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)} minutes ago`;
        if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)} hours ago`;
        return `${Math.floor(diffSeconds / 86400)} days ago`;
    }

    toJSON() {
        return {
            id: this.id,
            name: this.name,
            lat: this.lat,
            lng: this.lng,
            coordinates: this.currentCoordinates,
            status: this.recalculateStatus(),
            statusClass: this.getStatusClass(),
            statusText: this.getStatusText(),
            lastSeen: this.getLastActivityTime(),
            formattedLastSeen: this.formatLastSeen(this.getLastActivityTime()),
            uptime: this.getUptime(),
            usersConnected: this.usersConnected,
            temperature: this.getFormattedTemperature(),
            temperatureRaw: this.temperature,
            temperatureStatus: this.temperatureStatus,
            temperatureClass: this.getHealthClass('temp'),
            ramUsage: this.getFormattedRam(),
            ramRaw: this.ramUsage,
            ramClass: this.getHealthClass('ram'),
            storage: this.getFormattedStorage(),
            storageRaw: this.storage,
            storageClass: this.getHealthClass('storage'),
            battery: this.getFormattedBattery(),
            batteryRaw: this.battery,
            batteryClass: this.getBatteryClass(),
            health: this.healthStatus,
            updatedAt: this.updatedAt,
            deleted: this.deleted
        };
    }

    static fromAPI(data, metrics = null) {
        // Determine the most recent timestamp
        let metricsTimestamp = null;
        let lastSeen = data.last_seen || data.lastSeen || null;
        
        if (metrics && metrics.recorded_at) {
            metricsTimestamp = metrics.recorded_at;
        }
        
        // Calculate status based on metrics timestamp first
        let calculatedStatus = 'inactive';
        let activityTime = lastSeen;
        
        // Use metrics timestamp if available and more recent
        if (metricsTimestamp) {
            const metricsTime = new Date(metricsTimestamp);
            const now = new Date();
            const diffSeconds = Math.floor((now - metricsTime) / 1000);
            
            if (diffSeconds <= 300) {
                calculatedStatus = 'active';
            }
            
            // Use metrics timestamp as activity time if it's more recent
            if (!lastSeen || metricsTime > new Date(lastSeen)) {
                activityTime = metricsTimestamp;
            }
        } else if (lastSeen) {
            // Fallback to last_seen from node table
            const lastSeenTime = new Date(lastSeen);
            const now = new Date();
            const diffSeconds = Math.floor((now - lastSeenTime) / 1000);
            
            if (diffSeconds <= 300) {
                calculatedStatus = 'active';
            }
        }
        
        return new MeshNode({
            id: data.id || data.node_id,
            name: data.name,
            lat: data.lat || data.latitude,
            lng: data.lng || data.longitude,
            status: calculatedStatus,
            lastSeen: activityTime,
            metricsTimestamp: metricsTimestamp,
            usersConnected: data.users_connected || data.usersConnected || 0,
            temperature: metrics?.cpu_temp || data.temperature,
            ramUsage: metrics?.ram_usage || data.ram_usage,
            storage: metrics?.storage_usage || data.storage_usage,
            battery: metrics?.battery_level || data.battery,
            updatedAt: data.updated_at || data.updatedAt,
            deleted: data.deleted || false
        });
    }
}

window.MeshNode = MeshNode;