// Emergency Model - Updated for distress_signals table
class Emergency {
    constructor(data = {}) {
        this.id = data.id || null;
        this.code = data.code || '';
        this.originNodeId = data.origin_node_id || data.originNodeId || '';
        this.userCode = data.user_code || data.userCode || '';
        this.firstName = data.first_name || data.firstName || '';
        this.lastName = data.last_name || data.lastName || '';
        this.name = data.name || `${this.firstName} ${this.lastName}`.trim();
        this.phone = data.phone || '';
        this.reason = data.reason || '';
        this.latitude = data.latitude || data.lat || null;
        this.longitude = data.longitude || data.lng || null;
        this.status = data.status || 'pending';
        this.priority = data.priority || 'medium';
        this.bloodType = data.blood_type || data.bloodType || '';
        this.age = data.age || null;
        this.ackReceived = data.ack_received || data.ackReceived || false;
        this.timestamp = data.timestamp || data.created_at || data.createdAt || new Date().toISOString();
        this.createdAt = data.created_at || data.createdAt || this.timestamp;
        this.updatedAt = data.updated_at || data.updatedAt || new Date().toISOString();
        
        // Display status derived from status + assignments
        this.displayStatus = data.display_status || this.getDisplayStatus();
        this.assignedTeam = data.assigned_team || data.assignedTeam || null;
        this.assignedAt = data.assigned_at || data.assignedAt || null;
        this.assignmentId = data.assignment_id || data.assignmentId || null;
        this.rescuerId = data.rescuer_id || data.rescuerId || null;
        this.rescuerName = data.rescuer_name || data.rescuerName || null;
    }

    getDisplayStatus() {
        if (this.status === 'resolved') return 'Resolved';
        if (this.status === 'canceled') return 'Canceled';
        if (this.assignedTeam) return 'Distress';
        if (this.status === 'active') return 'Distress';
        return 'Pending';
    }

    getStatusClass() {
        const classes = {
            'Distress': 'distress',
            'Resolved': 'resolved',
            'Canceled': 'canceled',
            'Pending': 'pending',
            'pending': 'pending',
            'active': 'distress',
            'distress': 'distress',
            'resolved': 'resolved',
            'canceled': 'canceled'
        };
        return classes[this.displayStatus] || classes[this.status] || 'pending';
    }

    getStatusText() {
        const texts = {
            'Distress': 'Distress',
            'Resolved': 'Resolved',
            'Canceled': 'Canceled',
            'Pending': 'Pending',
            'pending': 'Pending',
            'active': 'Distress',
            'distress': 'Distress',
            'resolved': 'Resolved',
            'canceled': 'Canceled'
        };
        return texts[this.displayStatus] || texts[this.status] || 'Pending';
    }

    getPriorityClass() {
        const classes = {
            'critical': 'critical',
            'high': 'high',
            'medium': 'medium',
            'low': 'low'
        };
        return classes[this.priority] || 'medium';
    }

    getPriorityText() {
        const texts = {
            'critical': 'Critical',
            'high': 'High',
            'medium': 'Medium',
            'low': 'Low'
        };
        return texts[this.priority] || this.priority;
    }

    getCoordinates() {
        if (this.latitude && this.longitude) {
            return `${parseFloat(this.latitude).toFixed(6)}, ${parseFloat(this.longitude).toFixed(6)}`;
        }
        return '—';
    }

    getReporterName() {
        return this.name || `${this.firstName} ${this.lastName}`.trim() || 'Anonymous';
    }

    getFullName() {
        return `${this.firstName} ${this.lastName}`.trim() || this.name || 'Anonymous';
    }

    getFormattedTime() {
        if (!this.timestamp && !this.createdAt) return '—';
        const date = new Date(this.timestamp || this.createdAt);
        const now = new Date();
        const diffMins = Math.floor((now - date) / 60000);
        
        if (diffMins < 1) return 'Now';
        if (diffMins < 60) return `${diffMins}m`;
        if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h`;
        return `${Math.floor(diffMins / 1440)}d`;
    }

    getAgeDisplay() {
        if (!this.age) return '—';
        return `${this.age} years`;
    }

    isActive() {
        return this.displayStatus === 'Distress' || this.status === 'active';
    }

    isResolved() {
        return this.displayStatus === 'Resolved' || this.status === 'resolved';
    }

    isCanceled() {
        return this.displayStatus === 'Canceled' || this.status === 'canceled';
    }

    isPending() {
        return this.status === 'pending';
    }

    isHighPriority() {
        return this.priority === 'critical' || this.priority === 'high';
    }

    getBloodTypeDisplay() {
        if (!this.bloodType) return '—';
        return this.bloodType.toUpperCase();
    }

    toJSON() {
        return {
            id: this.id,
            code: this.code,
            originNodeId: this.originNodeId,
            userCode: this.userCode,
            name: this.getReporterName(),
            fullName: this.getFullName(),
            firstName: this.firstName,
            lastName: this.lastName,
            phone: this.phone,
            reason: this.reason,
            latitude: this.latitude,
            longitude: this.longitude,
            coordinates: this.getCoordinates(),
            status: this.status,
            displayStatus: this.getStatusText(),
            statusClass: this.getStatusClass(),
            priority: this.priority,
            priorityClass: this.getPriorityClass(),
            priorityText: this.getPriorityText(),
            bloodType: this.getBloodTypeDisplay(),
            age: this.age,
            ageDisplay: this.getAgeDisplay(),
            ackReceived: this.ackReceived,
            timestamp: this.timestamp,
            createdAt: this.createdAt,
            formattedTime: this.getFormattedTime(),
            assignedTeam: this.assignedTeam,
            assignedAt: this.assignedAt,
            assignmentId: this.assignmentId,
            rescuerId: this.rescuerId,
            rescuerName: this.rescuerName
        };
    }

    static fromAPI(data) {
        return new Emergency({
            id: data.id,
            code: data.code,
            origin_node_id: data.origin_node_id,
            user_code: data.user_code,
            first_name: data.first_name,
            last_name: data.last_name,
            name: data.name,
            phone: data.phone,
            reason: data.reason,
            latitude: data.latitude,
            longitude: data.longitude,
            status: data.status,
            priority: data.priority,
            blood_type: data.blood_type,
            age: data.age,
            ack_received: data.ack_received,
            created_at: data.created_at || data.timestamp,
            timestamp: data.timestamp,
            updated_at: data.updated_at,
            assigned_team: data.assigned_team,
            assigned_at: data.assigned_at,
            assignment_id: data.assignment_id,
            rescuer_id: data.rescuer_id,
            rescuer_name: data.rescuer_name
        });
    }

    static fromDistressSignal(data) {
        return this.fromAPI(data);
    }
}

window.Emergency = Emergency;