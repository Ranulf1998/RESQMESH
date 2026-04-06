// Team Model - Updated for rescue_teams table
class Team {
    constructor(data = {}) {
        this.id = data.id || null;
        this.name = data.name || '';
        this.status = data.status || 'available';
        this.createdAt = data.created_at || data.createdAt || new Date().toISOString();
        this.updatedAt = data.updated_at || data.updatedAt || new Date().toISOString();
        this.deleted = data.deleted || false;
        
        // Members are users with role='rescuer' and this team_id
        this.members = (data.members || []).map(m => {
            if (window.TeamMember) {
                return new window.TeamMember(m);
            }
            return m;
        });
    }

    getStatusClass() {
        const classes = {
            'available': 'available',
            'deployed': 'deployed',
            'standby': 'standby',
            'active': 'available'
        };
        return classes[this.status] || 'standby';
    }

    getStatusText() {
        const texts = {
            'available': 'Available',
            'deployed': 'Deployed',
            'standby': 'Standby',
            'active': 'Available'
        };
        return texts[this.status] || this.status;
    }

    getMemberCount() {
        return this.members.length;
    }

    getAvailableMembers() {
        return this.members.filter(m => m.status === 'available' || m.isAvailable?.()).length;
    }

    getDeployedMembers() {
        return this.members.filter(m => m.status === 'deployed' || m.isOnMission?.()).length;
    }

    getOfflineMembers() {
        return this.members.filter(m => m.status === 'offline').length;
    }

    isAvailable() {
        return this.status === 'available';
    }

    isDeployed() {
        return this.status === 'deployed';
    }

    isStandby() {
        return this.status === 'standby';
    }

    getMemberList() {
        return this.members.map(m => ({
            id: m.id,
            name: m.getFullName ? m.getFullName() : m.name,
            role: m.role,
            status: m.status
        }));
    }

    toJSON() {
        return {
            id: this.id,
            name: this.name,
            status: this.status,
            statusText: this.getStatusText(),
            statusClass: this.getStatusClass(),
            members: this.members.map(m => m.toJSON ? m.toJSON() : m),
            memberCount: this.getMemberCount(),
            availableMembers: this.getAvailableMembers(),
            deployedMembers: this.getDeployedMembers(),
            offlineMembers: this.getOfflineMembers(),
            createdAt: this.createdAt,
            updatedAt: this.updatedAt,
            deleted: this.deleted
        };
    }

    static fromAPI(data) {
        return new Team({
            id: data.id,
            name: data.name,
            status: data.status,
            members: data.members || [],
            created_at: data.created_at,
            updated_at: data.updated_at,
            deleted: data.deleted
        });
    }
}

window.Team = Team;