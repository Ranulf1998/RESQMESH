    export class TeamDetailsModal {
        constructor() {
            this.modal = null;
        }

        render() {
            if (document.getElementById('teamDetailsModal')) {
                this.modal = document.getElementById('teamDetailsModal');
                return;
            }

            const modalHtml = `
                <div id="teamDetailsModal" class="modal">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h2><i class="fas fa-users"></i> Team Details</h2>
                            <span class="close-btn">&times;</span>
                        </div>
                        <div class="modal-body">
                            <div class="emergency-info">
                                <p><strong>Team Name:</strong> <span id="teamName">—</span></p>
                                <p><strong>Status:</strong> <span id="teamStatus">—</span></p>
                            </div>
                            <div class="emergency-info">
                                <p><strong>Member Status:</strong></p>
                                <p>├─ Available: <span id="availableMembers">0</span></p>
                                <p>├─ On Mission: <span id="deployedMembers">0</span></p>
                                <p>└─ Offline: <span id="offlineMembers">0</span></p>
                            </div>
                            <div class="emergency-info">
                                <p><strong>Total Members:</strong> <span id="totalMembers">0</span></p>
                                <p><strong>Created:</strong> <span id="teamCreated">—</span></p>
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button class="btn btn-secondary" id="closeTeamModalBtn">Close</button>
                        </div>
                    </div>
                </div>
            `;
            
            document.body.insertAdjacentHTML('beforeend', modalHtml);
            this.modal = document.getElementById('teamDetailsModal');
            
            const closeBtn = this.modal.querySelector('.close-btn');
            const closeModalBtn = document.getElementById('closeTeamModalBtn');
            
            if (closeBtn) closeBtn.onclick = () => this.hide();
            if (closeModalBtn) closeModalBtn.onclick = () => this.hide();
            
            this.modal.onclick = (e) => {
                if (e.target === this.modal) this.hide();
            };
        }

        show(data) {
        if (!this.modal) this.render();
        
        this.modal = document.getElementById('teamDetailsModal');
        if (!this.modal) return;
        
        // Update ALL elements with id="teamName"
        const teamNameElements = document.querySelectorAll('#teamName');
        teamNameElements.forEach(el => {
            if (el.tagName === 'INPUT') {
                el.value = data.name || '—';
            } else {
                el.textContent = data.name || '—';
            }
        });
        
        // Update status badge
        const teamStatusElements = document.querySelectorAll('#teamStatus');
        const statusClass = data.status === 'available' ? 'available' : 
                        data.status === 'deployed' ? 'deployed' : 'standby';
        const statusText = data.status === 'available' ? 'Available' : 
                        data.status === 'deployed' ? 'Deployed' : 'Standby';
        teamStatusElements.forEach(el => {
            if (el.tagName === 'SELECT') {
                // If it's a select dropdown
                const option = Array.from(el.options).find(opt => opt.value === data.status);
                if (option) option.selected = true;
            } else {
                el.innerHTML = `<span class="badge ${statusClass}">${statusText}</span>`;
            }
        });
        
        // Update other elements (they seem to have unique IDs)
        document.getElementById('availableMembers').textContent = data.availableMembers || 0;
        document.getElementById('deployedMembers').textContent = data.deployedMembers || 0;
        document.getElementById('offlineMembers').textContent = data.offlineMembers || 0;
        document.getElementById('totalMembers').textContent = data.totalMembers || 0;
        document.getElementById('teamCreated').textContent = data.created || '—';
        
        // Show modal
        this.modal.style.display = 'flex';
        this.modal.style.position = 'fixed';
        this.modal.style.top = '0';
        this.modal.style.left = '0';
        this.modal.style.width = '100%';
        this.modal.style.height = '100%';
        this.modal.style.backgroundColor = 'rgba(0, 0, 0, 0.8)';
        this.modal.style.zIndex = '999999';
        this.modal.style.alignItems = 'center';
        this.modal.style.justifyContent = 'center';
    }
        hide() {
            if (this.modal) {
                this.modal.style.display = 'none';
            }   
        }
    }