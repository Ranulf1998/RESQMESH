export class MemberDetailsModal {
    constructor() {
        this.modal = null;
    }

    render() {
        // Remove existing modal if it exists to prevent duplicates
        const existingModal = document.getElementById('memberDetailsModal');
        if (existingModal) {
            existingModal.remove();
        }

        const modalHtml = `
            <div id="memberDetailsModal" class="modal">
                <div class="modal-content" style="max-width: 550px;">
                    <div class="modal-header">
                        <h2><i class="fas fa-user"></i> Member Details</h2>
                        <span class="close-btn">&times;</span>
                    </div>
                    <div class="modal-body">
                        <div class="emergency-info">
                            <h3 style="margin-bottom: 12px; font-size: 14px; color: var(--gray);">
                                <i class="fas fa-info-circle"></i> Personal Information
                            </h3>
                            <p><strong>Name:</strong> <span id="memberName">—</span></p>
                            <p><strong>Status:</strong> <span id="memberStatus">—</span></p>
                            <p><strong>Team:</strong> <span id="memberTeam">—</span></p>
                            <p><strong>Age:</strong> <span id="memberAge">—</span></p>
                            <p><strong>Blood Type:</strong> <span id="memberBloodType">—</span></p>
                            <p><strong>Occupation:</strong> <span id="memberOccupation">—</span></p>
                        </div>
                        <div class="emergency-info">
                            <h3 style="margin-bottom: 12px; font-size: 14px; color: var(--gray);">
                                <i class="fas fa-phone"></i> Contact Information
                            </h3>
                            <p><strong>Phone:</strong> <span id="memberPhone">—</span></p>
                            <p><strong>Address:</strong> <span id="memberAddress">—</span></p>
                        </div>
                        <div id="missionInfo" class="emergency-info" style="display: none;">
                            <h3 style="margin-bottom: 12px; font-size: 14px; color: var(--gray);">
                                <i class="fas fa-tasks"></i> Current Mission
                            </h3>
                            <p><strong>Mission Type:</strong> <span id="missionType">—</span></p>
                            <p><strong>ETA:</strong> <span id="missionEta">—</span></p>
                            <p><strong>Location:</strong> <span id="missionLocation">—</span></p>
                        </div>
                        <div id="additionalInfo" class="emergency-info" style="display: none;">
                            <h3 style="margin-bottom: 12px; font-size: 14px; color: var(--gray);">
                                <i class="fas fa-id-card"></i> Additional Information
                            </h3>
                            <p><strong>Member ID:</strong> <span id="memberId">—</span></p>
                            <p><strong>Code:</strong> <span id="memberCode">—</span></p>
                            <p><strong>Joined:</strong> <span id="memberJoined">—</span></p>
                            <p><strong>Last Seen:</strong> <span id="memberLastSeen">—</span></p>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" id="closeMemberModalBtn">Close</button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        this.modal = document.getElementById('memberDetailsModal');
        
        const closeBtn = this.modal.querySelector('.close-btn');
        const closeModalBtn = document.getElementById('closeMemberModalBtn');
        
        if (closeBtn) closeBtn.onclick = () => this.hide();
        if (closeModalBtn) closeModalBtn.onclick = () => this.hide();
        
        this.modal.onclick = (e) => {
            if (e.target === this.modal) this.hide();
        };
    }

    show(data) {
    if (!this.modal) this.render();
    
    this.modal = document.getElementById('memberDetailsModal');
    if (!this.modal) return;
    
    // Use the modal as context to find elements
    const nameEl = this.modal.querySelector('#memberName');
    const statusEl = this.modal.querySelector('#memberStatus');
    const teamEl = this.modal.querySelector('#memberTeam');
    const ageEl = this.modal.querySelector('#memberAge');
    const bloodTypeEl = this.modal.querySelector('#memberBloodType');
    const occupationEl = this.modal.querySelector('#memberOccupation');
    const phoneEl = this.modal.querySelector('#memberPhone');
    const addressEl = this.modal.querySelector('#memberAddress');
    
    // Personal Information
    const displayName = data.fullName || data.name || `${data.firstName || ''} ${data.middleName ? data.middleName + ' ' : ''}${data.lastName || ''}`.trim() || '—';
    if (nameEl) nameEl.textContent = displayName;
    
    // Status
    const statusClass = data.status === 'available' ? 'available' : 
                       data.status === 'deployed' ? 'deployed' : 'offline';
    const statusText = data.status === 'available' ? 'Available' : 
                      data.status === 'deployed' ? 'On Mission' : 'Offline';
    if (statusEl) statusEl.innerHTML = `<span class="badge ${statusClass}">${statusText}</span>`;
    
    // Update fields
    if (teamEl) teamEl.textContent = data.teamName || '—';
    if (ageEl) ageEl.textContent = data.age || '—';
    if (bloodTypeEl) bloodTypeEl.textContent = data.bloodType || '—';
    if (occupationEl) occupationEl.textContent = data.occupation || '—';
    if (phoneEl) phoneEl.textContent = data.phone || '—';
    if (addressEl) addressEl.textContent = data.address || '—';
    
    // Mission Info
    const missionInfo = this.modal.querySelector('#missionInfo');
    if (missionInfo) {
        if (data.missionDetails) {
            missionInfo.style.display = 'block';
            const missionTypeEl = this.modal.querySelector('#missionType');
            const missionEtaEl = this.modal.querySelector('#missionEta');
            const missionLocationEl = this.modal.querySelector('#missionLocation');
            if (missionTypeEl) missionTypeEl.textContent = data.missionDetails.type || '—';
            if (missionEtaEl) missionEtaEl.textContent = data.missionDetails.eta || '—';
            if (missionLocationEl) missionLocationEl.textContent = data.missionDetails.location || '—';
        } else {
            missionInfo.style.display = 'none';
        }
    }
    
    // Additional Info
    const additionalInfo = this.modal.querySelector('#additionalInfo');
    if (additionalInfo) {
        if (data.id || data.code || data.createdAt) {
            additionalInfo.style.display = 'block';
            const memberIdEl = this.modal.querySelector('#memberId');
            const memberCodeEl = this.modal.querySelector('#memberCode');
            const memberJoinedEl = this.modal.querySelector('#memberJoined');
            const memberLastSeenEl = this.modal.querySelector('#memberLastSeen');
            
            if (memberIdEl) memberIdEl.textContent = data.id || '—';
            if (memberCodeEl) memberCodeEl.textContent = data.code || '—';
            
            if (data.createdAt) {
                const joinedDate = new Date(data.createdAt).toLocaleDateString('en-PH', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric'
                });
                if (memberJoinedEl) memberJoinedEl.textContent = joinedDate;
            }
            
            if (data.lastSeen) {
                const str = String(data.lastSeen).trim();
                const hasZ = str.endsWith('Z');
                const hasOffset = /[+\-]\d{2}:?\d{2}$/.test(str);
                const dateStr = (hasZ || hasOffset) ? str : (str + 'Z');
                const lastSeenDate = new Date(dateStr);
                let lastSeenText = 'Never';
                if (!isNaN(lastSeenDate.getTime())) {
                    const now = new Date();
                    const diffMins = Math.floor((now.getTime() - lastSeenDate.getTime()) / 60000);
                    if (diffMins < 1) lastSeenText = 'Just now';
                    else if (diffMins < 60) lastSeenText = `${diffMins} minutes ago`;
                    else if (diffMins < 1440) lastSeenText = `${Math.floor(diffMins / 60)} hours ago`;
                    else lastSeenText = `${Math.floor(diffMins / 1440)} days ago`;
                }
                if (memberLastSeenEl) memberLastSeenEl.textContent = lastSeenText;
            }
        } else {
            additionalInfo.style.display = 'none';
        }
    }
    
    // Show modal
    this.modal.classList.add('show');
}

    hide() {
        if (this.modal) {
            this.modal.classList.remove('show');
        }
    }
}