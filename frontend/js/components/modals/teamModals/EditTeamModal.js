import { ConfirmationModal } from '../ConfirmationModal.js';

export class EditTeamModal {
    constructor() {
        this.modal = null;
        this.callback = null;
        this.team = null;
        this.confirmationModal = new ConfirmationModal();
    }

    render() {
        if (document.getElementById('editTeamModal')) {
            this.modal = document.getElementById('editTeamModal');
            return;
        }

        const modalHtml = `
            <div id="editTeamModal" class="modal">
                <div class="modal-content">
                    <div class="modal-header">
                        <h2><i class="fas fa-edit"></i> Edit Team</h2>
                        <span class="close-btn">&times;</span>
                    </div>
                    <div class="modal-body">
                        <form id="editTeamForm">
                            <div class="form-group">
                                <label for="editTeamName">Team Name *</label>
                                <input type="text" id="editTeamName" class="form-control" required>
                            </div>
                            <div class="form-group">
                                <label for="editTeamStatus">Status</label>
                                <select id="editTeamStatus" class="form-control">
                                    <option value="available">Available</option>
                                    <option value="deployed">Deployed</option>
                                    <option value="standby">Standby</option>
                                </select>
                            </div>
                        </form>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" id="closeEditModalBtn">Cancel</button>
                        <button class="btn btn-primary" id="saveEditTeamBtn">Save Changes</button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        this.modal = document.getElementById('editTeamModal');
        
        // Render confirmation modal
        this.confirmationModal.render();
        
        const closeBtn = this.modal.querySelector('.close-btn');
        const closeModalBtn = document.getElementById('closeEditModalBtn');
        
        if (closeBtn) closeBtn.onclick = () => this.hide();
        if (closeModalBtn) closeModalBtn.onclick = () => this.hide();
        
        this.modal.onclick = (e) => {
            if (e.target === this.modal) this.hide();
        };
        
        document.getElementById('saveEditTeamBtn').onclick = () => this.showConfirmation();
    }

    showConfirmation() {
        const teamName = document.getElementById('editTeamName').value.trim();
        
        if (!teamName) {
            if (window.showToast) window.showToast('Team name is required', 'warning');
            return;
        }
        
        this.confirmationModal.show({
            title: 'Confirm Action',
            message: `Are you sure you want to save changes to team "${teamName}"?`,
            confirmText: 'Confirm',
            confirmClass: 'btn-primary',
            onConfirm: () => this.executeSave()
        });
    }

    async executeSave() {
        const teamData = {
            id: this.team.id,
            name: document.getElementById('editTeamName').value.trim(),
            status: document.getElementById('editTeamStatus').value
        };
        
        if (!teamData.name) {
            if (window.showToast) window.showToast('Team name is required', 'warning');
            return;
        }
        
        const saveBtn = document.getElementById('saveEditTeamBtn');
        const original = saveBtn.innerHTML;
        saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
        saveBtn.disabled = true;
        
        try {
            if (this.callback) {
                await this.callback(teamData);
                if (window.showToast) {
                    window.showToast(`✅ Team "${teamData.name}" updated successfully`, 'success');
                }
                this.hide();
                if (this.confirmationModal) {
                    this.confirmationModal.hide();
                }
            }
        } catch (error) {
            console.error('Error updating team:', error);
            if (window.showToast) {
                window.showToast(error.message || 'Failed to update team', 'error');
            }
        } finally {
            saveBtn.innerHTML = original;
            saveBtn.disabled = false;
        }
    }

    show(team, callback) {
        this.team = team;
        this.callback = callback;
        if (!this.modal) this.render();
        
        this.modal = document.getElementById('editTeamModal');
        if (!this.modal) return;
        
        document.getElementById('editTeamName').value = team.name || '';
        document.getElementById('editTeamStatus').value = team.status || 'available';
        
        this.modal.classList.add('show');
    }

    hide() {
        if (this.modal) {
            this.modal.classList.remove('show');
            this.team = null;
            this.callback = null;
        }
    }

    escapeHtml(str) {
        if (!str) return '';
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
}