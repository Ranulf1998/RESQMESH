// Formatting Utilities
const Formatters = {
    // Format date
    formatDate(date, format = 'datetime') {
        if (!date) return 'N/A';
        
        const d = new Date(date);
        if (isNaN(d.getTime())) return 'Invalid date';
        
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const hours = String(d.getHours()).padStart(2, '0');
        const minutes = String(d.getMinutes()).padStart(2, '0');
        const seconds = String(d.getSeconds()).padStart(2, '0');
        
        switch (format) {
            case 'date':
                return `${year}-${month}-${day}`;
            case 'time':
                return `${hours}:${minutes}`;
            case 'time_seconds':
                return `${hours}:${minutes}:${seconds}`;
            case 'datetime':
                return `${year}-${month}-${day} ${hours}:${minutes}`;
            case 'datetime_seconds':
                return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
            default:
                return d.toLocaleString();
        }
    },

    // Format relative time (e.g., "5 min ago")
    formatRelativeTime(date) {
        if (!date) return 'Never';
        
        const d = new Date(date);
        if (isNaN(d.getTime())) return 'Invalid date';
        
        const now = new Date();
        const diffMs = now - d;
        const diffSecs = Math.floor(diffMs / 1000);
        const diffMins = Math.floor(diffSecs / 60);
        const diffHours = Math.floor(diffMins / 60);
        const diffDays = Math.floor(diffHours / 24);
        const diffWeeks = Math.floor(diffDays / 7);
        const diffMonths = Math.floor(diffDays / 30);
        const diffYears = Math.floor(diffDays / 365);
        
        if (diffSecs < 60) return 'Just now';
        if (diffMins < 60) return `${diffMins} min${diffMins !== 1 ? 's' : ''} ago`;
        if (diffHours < 24) return `${diffHours} hour${diffHours !== 1 ? 's' : ''} ago`;
        if (diffDays < 7) return `${diffDays} day${diffDays !== 1 ? 's' : ''} ago`;
        if (diffWeeks < 4) return `${diffWeeks} week${diffWeeks !== 1 ? 's' : ''} ago`;
        if (diffMonths < 12) return `${diffMonths} month${diffMonths !== 1 ? 's' : ''} ago`;
        return `${diffYears} year${diffYears !== 1 ? 's' : ''} ago`;
    },

    // Format phone number
    formatPhone(phone) {
        if (!phone) return 'N/A';
        const cleaned = phone.replace(/\D/g, '');
        if (cleaned.length === 10) {
            return cleaned.replace(/(\d{4})(\d{3})(\d{3})/, '$1-$2-$3');
        }
        if (cleaned.length === 11) {
            return cleaned.replace(/(\d{4})(\d{3})(\d{4})/, '$1-$2-$3');
        }
        return phone;
    },

    // Format file size
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    },

    // Format percentage
    formatPercentage(value, total = 100) {
        const percent = (value / total) * 100;
        return `${Math.round(percent)}%`;
    },

    // Format currency
    formatCurrency(amount, currency = 'PHP') {
        return new Intl.NumberFormat('en-PH', {
            style: 'currency',
            currency: currency,
            minimumFractionDigits: 2
        }).format(amount);
    },

    // Truncate text
    truncate(text, maxLength = 50, suffix = '...') {
        if (!text) return '';
        if (text.length <= maxLength) return text;
        return text.substring(0, maxLength - suffix.length) + suffix;
    },

    // Capitalize first letter
    capitalize(str) {
        if (!str) return '';
        return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
    },

    // Title case
    titleCase(str) {
        if (!str) return '';
        return str.toLowerCase().split(' ').map(word => 
            word.charAt(0).toUpperCase() + word.slice(1)
        ).join(' ');
    },

    // Format coordinates
    formatCoordinates(lat, lng) {
        if (!lat || !lng) return 'N/A';
        return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    },

    // Get status class
    getStatusClass(status) {
        const classes = {
            'active': 'status-active',
            'pending': 'status-pending',
            'resolved': 'status-resolved',
            'in-progress': 'status-in-progress',
            'completed': 'status-completed',
            'cancelled': 'status-cancelled',
            'online': 'status-online',
            'offline': 'status-offline',
            'warning': 'status-warning',
            'available': 'status-available',
            'assigned': 'status-assigned',
            'deployed': 'status-deployed'
        };
        return classes[status] || 'status-default';
    },

    // Get priority class
    getPriorityClass(priority) {
        const classes = {
            'critical': 'priority-critical',
            'high': 'priority-high',
            'medium': 'priority-medium',
            'low': 'priority-low'
        };
        return classes[priority] || 'priority-medium';
    },

    // Format duration
    formatDuration(seconds) {
        if (!seconds || seconds < 0) return '0s';
        
        const days = Math.floor(seconds / 86400);
        const hours = Math.floor((seconds % 86400) / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;
        
        const parts = [];
        if (days > 0) parts.push(`${days}d`);
        if (hours > 0) parts.push(`${hours}h`);
        if (minutes > 0) parts.push(`${minutes}m`);
        if (secs > 0 || parts.length === 0) parts.push(`${secs}s`);
        
        return parts.join(' ');
    },

    // Format battery level
    formatBattery(level) {
        if (level === undefined || level === null) return 'N/A';
        const value = Math.min(100, Math.max(0, level));
        return `${value}%`;
    },

    // Get battery class
    getBatteryClass(level) {
        if (level >= 70) return 'battery-good';
        if (level >= 30) return 'battery-warning';
        return 'battery-critical';
    },

    // Get battery color
    getBatteryColor(level) {
        if (level >= 70) return '#28a745';
        if (level >= 30) return '#ffc107';
        return '#dc3545';
    },

    // Format signal strength
    formatSignal(dbm) {
        if (!dbm || dbm === 'N/A') return 'N/A';
        const value = parseInt(dbm);
        if (value >= -60) return 'Excellent';
        if (value >= -70) return 'Good';
        if (value >= -80) return 'Fair';
        return 'Poor';
    },

    // Get signal class
    getSignalClass(dbm) {
        if (!dbm || dbm === 'N/A') return '';
        const value = parseInt(dbm);
        if (value >= -60) return 'signal-excellent';
        if (value >= -70) return 'signal-good';
        if (value >= -80) return 'signal-fair';
        return 'signal-poor';
    },

    // Format JSON for display
    formatJSON(obj) {
        try {
            return JSON.stringify(obj, null, 2);
        } catch (e) {
            return String(obj);
        }
    },

    // Parse JSON safely
    parseJSON(str, defaultValue = null) {
        try {
            return JSON.parse(str);
        } catch (e) {
            return defaultValue;
        }
    },

    // Format error message
    formatError(error) {
        if (typeof error === 'string') return error;
        if (error.message) return error.message;
        return 'An unexpected error occurred';
    },

    // Escape HTML
    escapeHtml(str) {
        if (!str) return '';
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    // Generate random ID
    generateId(prefix = '') {
        const timestamp = Date.now().toString(36);
        const random = Math.random().toString(36).substr(2, 8);
        const id = `${timestamp}${random}`;
        return prefix ? `${prefix}_${id}` : id;
    },

    // Debounce function
    debounce(func, wait = 300) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    },

    // Throttle function
    throttle(func, limit = 300) {
        let inThrottle;
        return function(...args) {
            if (!inThrottle) {
                func.apply(this, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        };
    }
};

// Make available globally
window.Formatters = Formatters;