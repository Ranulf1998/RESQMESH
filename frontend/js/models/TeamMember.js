// TeamMember Model - Updated with all user fields
class TeamMember {
    constructor(data = {}) {
        this.id = data.id || null;
        this.code = data.code || '';
        this.firstName = data.first_name || data.firstName || '';
        this.middleName = data.middle_name || data.middleName || '';
        this.lastName = data.last_name || data.lastName || '';
        this.name = data.name || `${this.firstName} ${this.lastName}`.trim();
        this.fullName = data.fullName || `${this.firstName} ${this.middleName ? this.middleName + ' ' : ''}${this.lastName}`.trim();
        this.age = data.age || null;
        this.occupation = data.occupation || '';
        this.bloodType = data.blood_type || data.bloodType || '';
        this.address = data.address_encrypted || data.address || '';
        this.role = data.role || 'rescuer';
        this.status = data.status || 'available';
        this.phone = data.phone_encrypted || data.phone || '';
        this.email = data.email || '';
        this.teamId = data.team_id || data.teamId || null;
        this.teamName = data.team_name || data.teamName || '';
        this.createdAt = data.created_at || data.createdAt || new Date().toISOString();
        this.updatedAt = data.updated_at || data.updatedAt || new Date().toISOString();
        this.lastSeen = data.last_seen || data.lastSeen || null;
    }

    getFullName() {
        if (this.fullName && this.fullName !== ' ') return this.fullName;
        return `${this.firstName} ${this.middleName ? this.middleName + ' ' : ''}${this.lastName}`.trim() || 'Unknown';
    }

    getFirstName() {
        return this.firstName || this.name?.split(' ')[0] || '';
    }

    getLastName() {
        return this.lastName || this.name?.split(' ').slice(1).join(' ') || '';
    }

    getMiddleName() {
        return this.middleName || '';
    }

    getAge() {
        return this.age || '—';
    }

    getOccupation() {
        return this.occupation || '—';
    }

    getBloodType() {
        return this.bloodType || '—';
    }

    getAddress() {
        return this.address || '—';
    }

    getStatusClass() {
        const classes = {
            'available': 'available',
            'deployed': 'deployed',
            'offline': 'offline',
            'active': 'available',
            'on_mission': 'deployed'
        };
        return classes[this.status] || 'offline';
    }

    getStatusText() {
        const texts = {
            'available': 'Available',
            'deployed': 'On Mission',
            'offline': 'Offline',
            'active': 'Available',
            'on_mission': 'On Mission'
        };
        return texts[this.status] || this.status;
    }

    getFormattedPhone() {
        if (!this.phone) return '—';
        // Mask phone number for privacy - show only last 4 digits
        const cleaned = this.phone.replace(/\D/g, '');
        if (cleaned.length >= 4) {
            return '••••••••' + cleaned.slice(-4);
        }
        return '••••••••';
    }

    getRoleIcon() {
        const icons = {
            'rescuer': 'fa-user-shield',
            'team_leader': 'fa-user-tie',
            'medical': 'fa-ambulance',
            'driver': 'fa-truck',
            'k9_handler': 'fa-dog',
            'communications': 'fa-radio'
        };
        return icons[this.role] || 'fa-user';
    }

    getDisplayRole() {
        const roleNames = {
            'rescuer': 'Rescuer',
            'team_leader': 'Team Leader',
            'medical': 'Medical',
            'driver': 'Driver',
            'k9_handler': 'K9 Handler',
            'communications': 'Communications'
        };
        return roleNames[this.role] || this.role;
    }

    isAvailable() {
        return this.status === 'available';
    }

    isOnMission() {
        return this.status === 'deployed' || this.status === 'on_mission';
    }

    isActive() {
        const lastSeenTime = this.lastSeen ? new Date(this.lastSeen) : null;
        const fiveMinutesAgo = new Date(Date.now() - 5 * 60000);
        return lastSeenTime && lastSeenTime > fiveMinutesAgo;
    }

    toJSON() {
        return {
            id: this.id,
            code: this.code,
            name: this.getFullName(),
            firstName: this.firstName,
            middleName: this.middleName,
            lastName: this.lastName,
            age: this.getAge(),
            occupation: this.getOccupation(),
            bloodType: this.getBloodType(),
            address: this.getAddress(),
            role: this.role,
            displayRole: this.getDisplayRole(),
            roleIcon: this.getRoleIcon(),
            status: this.status,
            statusClass: this.getStatusClass(),
            statusText: this.getStatusText(),
            phone: this.getFormattedPhone(),
            phoneRaw: this.phone,
            email: this.email,
            teamId: this.teamId,
            teamName: this.teamName,
            createdAt: this.createdAt,
            lastSeen: this.lastSeen,
            isActive: this.isActive()
        };
    }

    static fromAPI(data) {
        return new TeamMember({
            id: data.id,
            code: data.code,
            first_name: data.first_name,
            middle_name: data.middle_name,
            last_name: data.last_name,
            name: data.name,
            age: data.age,
            occupation: data.occupation,
            blood_type: data.blood_type,
            address_encrypted: data.address_encrypted,
            role: data.role,
            status: data.status,
            phone_encrypted: data.phone_encrypted,
            email: data.email,
            team_id: data.team_id,
            team_name: data.team_name,
            created_at: data.created_at,
            last_seen: data.last_seen
        });
    }
}

window.TeamMember = TeamMember;