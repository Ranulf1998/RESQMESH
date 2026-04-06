// Assignment Model - Updated for new assignments table with rescuer locations
class Assignment {
    constructor(data = {}) {
        this.id = data.id || null;
        this.distressId = data.distress_id || data.distressId || null;
        this.teamId = data.team_id || data.teamId || null;
        this.teamName = data.team_name || data.teamName || '';
        this.rescuerId = data.rescuer_id || data.rescuerId || null;
        this.rescuerName = data.rescuer_name || data.rescuerName || '';
        
        // ADD RESCUER LOCATION FIELDS
        this.rescuerLat = data.rescuer_lat || data.rescuerLat || null;
        this.rescuerLng = data.rescuer_lng || data.rescuerLng || null;
        this.rescuerLastUpdate = data.rescuer_last_update || data.rescuerLastUpdate || null;
        
        // ADD TEAM LOCATION FIELDS (from rescuer)
        this.teamLat = data.team_lat || data.teamLat || null;
        this.teamLng = data.team_lng || data.teamLng || null;
        
        this.assignedBy = data.assigned_by || data.assignedBy || null;
        this.assignedByName = data.assigned_by_name || data.assignedByName || '';
        this.assignedAt = data.assigned_at || data.assignedAt || null;
        this.etaMinutes = data.eta_minutes || data.eta || data.etaMinutes || null;
        this.status = data.status || 'assigned';
        this.originNodeId = data.origin_node_id || data.originNodeId || '';
        this.targetNodeId = data.target_node_id || data.targetNodeId || '';
        this.routeData = data.route_data || data.routeData || null;
        this.etaUpdatedAt = data.eta_updated_at || data.etaUpdatedAt || null;
        this.completedAt = data.completed_at || data.completedAt || null;
        this.createdAt = data.created_at || data.createdAt || new Date().toISOString();
        this.updatedAt = data.updated_at || data.updatedAt || new Date().toISOString();
        
        // Emergency details
        this.emergencyType = data.emergency_type || data.emergencyType || '';
        this.emergencyLat = data.emergency_lat || data.emergencyLat || null;
        this.emergencyLng = data.emergency_lng || data.emergencyLng || null;
        this.emergencyStatus = data.emergency_status || data.emergencyStatus || '';
        
        // Signal code from distress signal
        this.signalCode = data.signal_code || data.signalCode || data.code || null;
        
        // Progress tracking
        this.progress = data.progress || 0;
        this.progressNotes = data.progress_notes || data.progressNotes || '';
        this.locationLat = data.location_lat || data.locationLat || null;
        this.locationLng = data.location_lng || data.locationLng || null;
    }

    getStatusText() {
        const statusMap = {
            'assigned': 'In Progress',
            'in_progress': 'In Progress',
            'in-progress': 'In Progress',
            'completed': 'Completed',
            'pending': 'Pending',
            'cancelled': 'Cancelled',
            'canceled': 'Cancelled'
        };
        return statusMap[this.status] || this.status;
    }

    getStatusClass() {
        const classMap = {
            'assigned': 'in-progress',
            'in_progress': 'in-progress',
            'in-progress': 'in-progress',
            'completed': 'completed',
            'pending': 'pending',
            'cancelled': 'cancelled',
            'canceled': 'cancelled'
        };
        return classMap[this.status] || 'pending';
    }

    getLocation() {
        if (this.emergencyLat && this.emergencyLng) {
            return `${parseFloat(this.emergencyLat).toFixed(6)}, ${parseFloat(this.emergencyLng).toFixed(6)}`;
        }
        return '—';
    }

    // ADD METHOD FOR RESCUER LOCATION
    getRescuerLocation() {
        if (this.rescuerLat && this.rescuerLng) {
            return `${parseFloat(this.rescuerLat).toFixed(6)}, ${parseFloat(this.rescuerLng).toFixed(6)}`;
        }
        return '—';
    }

    // ADD METHOD TO CHECK IF RESCUER HAS LOCATION
    hasRescuerLocation() {
        return this.rescuerLat !== null && this.rescuerLng !== null;
    }

    getFormattedEta() {
        if (!this.etaMinutes) return '—';
        if (this.etaMinutes < 60) return `${this.etaMinutes} min`;
        const hours = Math.floor(this.etaMinutes / 60);
        const mins = this.etaMinutes % 60;
        return `${hours}h ${mins}m`;
    }

    getFormattedAssignedAt() {
        if (!this.assignedAt) return '—';
        return new Date(this.assignedAt).toLocaleString();
    }

    getFormattedCompletedAt() {
        if (!this.completedAt) return '—';
        return new Date(this.completedAt).toLocaleString();
    }

    getProgressColor() {
        if (this.progress >= 100) return '#28a745';
        if (this.progress >= 70) return '#ffc107';
        if (this.progress >= 30) return '#17a2b8';
        return '#dc3545';
    }

    getProgressText() {
        if (this.progress === 100) return 'Complete';
        if (this.progress >= 70) return 'Almost There';
        if (this.progress >= 30) return 'In Progress';
        if (this.progress > 0) return 'Started';
        return 'Not Started';
    }

    getSignalCode() {
        if (this.signalCode) {
            return this.signalCode;
        }
        if (this.distressId) {
            return `DS-${this.distressId}`;
        }
        return '—';
    }

    isAssigned() {
        return this.status === 'assigned' || this.status === 'in_progress' || this.status === 'in-progress';
    }

    isInProgress() {
        return this.status === 'in_progress' || this.status === 'in-progress';
    }

    isCompleted() {
        return this.status === 'completed';
    }

    isPending() {
        return this.status === 'pending';
    }

    isCancelled() {
        return this.status === 'cancelled' || this.status === 'canceled';
    }

    calculateETA() {
        if (this.isCompleted()) return 'Completed';
        if (this.etaMinutes) return this.getFormattedEta();
        
        if (this.progress >= 70) return '2 mins';
        if (this.progress >= 40) return '5 mins';
        if (this.progress >= 20) return '10 mins';
        if (this.progress > 0) return '15 mins';
        return '25 mins';
    }

    updateProgress(progress, notes, location) {
        this.progress = Math.min(100, Math.max(0, progress));
        if (notes) this.progressNotes = notes;
        if (location) {
            this.locationLat = location.lat;
            this.locationLng = location.lng;
        }
        
        if (this.progress === 100) {
            this.status = 'completed';
            this.completedAt = new Date().toISOString();
        } else if (this.progress > 0 && this.status === 'assigned') {
            this.status = 'in_progress';
        }
        
        this.updatedAt = new Date().toISOString();
        return this;
    }

    getRouteData() {
        if (this.routeData) {
            try {
                return typeof this.routeData === 'string' ? JSON.parse(this.routeData) : this.routeData;
            } catch (e) {
                return null;
            }
        }
        return null;
    }

    toJSON() {
        return {
            id: this.id,
            distressId: this.distressId,
            teamId: this.teamId,
            teamName: this.teamName,
            rescuerId: this.rescuerId,
            rescuerName: this.rescuerName,
            rescuerLat: this.rescuerLat,
            rescuerLng: this.rescuerLng,
            rescuerLocation: this.getRescuerLocation(),
            hasRescuerLocation: this.hasRescuerLocation(),
            assignedBy: this.assignedBy,
            assignedByName: this.assignedByName,
            assignedAt: this.assignedAt,
            formattedAssignedAt: this.getFormattedAssignedAt(),
            etaMinutes: this.etaMinutes,
            formattedEta: this.getFormattedEta(),
            status: this.status,
            statusText: this.getStatusText(),
            statusClass: this.getStatusClass(),
            originNodeId: this.originNodeId,
            targetNodeId: this.targetNodeId,
            emergencyType: this.emergencyType,
            emergencyLocation: this.getLocation(),
            emergencyLat: this.emergencyLat,
            emergencyLng: this.emergencyLng,
            signalCode: this.getSignalCode(),
            progress: this.progress,
            progressText: this.getProgressText(),
            progressColor: this.getProgressColor(),
            progressNotes: this.progressNotes,
            completedAt: this.completedAt,
            formattedCompletedAt: this.getFormattedCompletedAt(),
            createdAt: this.createdAt,
            updatedAt: this.updatedAt
        };
    }

    static fromAPI(data) {
        return new Assignment({
            id: data.id,
            distress_id: data.distress_id,
            team_id: data.team_id,
            team_name: data.team_name,
            rescuer_id: data.rescuer_id,
            rescuer_name: data.rescuer_name,
            rescuer_lat: data.rescuer_lat,
            rescuer_lng: data.rescuer_lng,
            rescuer_last_update: data.rescuer_last_update,
            assigned_by: data.assigned_by,
            assigned_by_name: data.assigned_by_name,
            assigned_at: data.assigned_at,
            eta_minutes: data.eta_minutes || data.eta,
            status: data.status,
            origin_node_id: data.origin_node_id,
            target_node_id: data.target_node_id,
            route_data: data.route_data,
            eta_updated_at: data.eta_updated_at,
            completed_at: data.completed_at,
            created_at: data.created_at,
            updated_at: data.updated_at,
            emergency_type: data.emergency_type,
            emergency_lat: data.emergency_lat,
            emergency_lng: data.emergency_lng,
            emergency_status: data.emergency_status,
            signal_code: data.signal_code,
            progress: data.progress,
            progress_notes: data.progress_notes,
            location_lat: data.location_lat,
            location_lng: data.location_lng
        });
    }
}

window.Assignment = Assignment;