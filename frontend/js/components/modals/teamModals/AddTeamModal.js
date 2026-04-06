import { ConfirmationModal } from '../ConfirmationModal.js';

export class AddTeamModal {
    constructor() {
        this.modal = null;
        this.callback = null;
        this.confirmationModal = new ConfirmationModal();
    }

    render() {
        if (document.getElementById('addTeamModal')) {
            this.modal = document.getElementById('addTeamModal');
            return;
        }

        const modalHtml = `
            <div id="addTeamModal" class="modal">
                <div class="modal-content">
                    <div class="modal-header">
                        <h2><i class="fas fa-plus-circle"></i> Add Rescue Team</h2>
                        <span class="close-btn">&times;</span>
                    </div>
                    <div class="modal-body">
                        <form id="addTeamForm">
                            <div class="form-group">
                                <label for="teamName">Team Name *</label>
                                <input type="text" id="teamName" class="form-control" required placeholder="e.g., Alpha Team">
                            </div>
                            <div class="form-group">
                                <label for="teamStatus">Status</label>
                                <select id="teamStatus" class="form-control">
                                    <option value="available">Available</option>
                                    <option value="deployed">Deployed</option>
                                    <option value="standby">Standby</option>
                                </select>
                            </div>
                        </form>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" id="closeAddModalBtn">Cancel</button>
                        <button class="btn btn-primary" id="saveTeamBtn">Create Team</button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        this.modal = document.getElementById('addTeamModal');
        
        // Render confirmation modal
        this.confirmationModal.render();
        
        const closeBtn = this.modal.querySelector('.close-btn');
        const closeModalBtn = document.getElementById('closeAddModalBtn');
        
        if (closeBtn) closeBtn.onclick = () => this.hide();
        if (closeModalBtn) closeModalBtn.onclick = () => this.hide();
        
        this.modal.onclick = (e) => {
            if (e.target === this.modal) this.hide();
        };
        
        document.getElementById('saveTeamBtn').onclick = () => this.showConfirmation();
    }

    showConfirmation() {
        const teamName = document.getElementById('teamName').value.trim();
        
        if (!teamName) {
            if (window.showToast) window.showToast('Team name is required', 'warning');
            return;
        }
        
        this.confirmationModal.show({
            title: 'Confirm Action',
            message: `Are you sure you want to create team "${teamName}"?`,
            confirmText: 'Confirm',
            confirmClass: 'btn-primary',
            onConfirm: () => this.executeSave()
        });
    }

    async executeSave() {
        const teamData = {
            name: document.getElementById('teamName').value.trim(),
            status: document.getElementById('teamStatus').value
        };
        
        if (!teamData.name) {
            if (window.showToast) window.showToast('Team name is required', 'warning');
            return;
        }
        
        const saveBtn = document.getElementById('saveTeamBtn');
        const original = saveBtn.innerHTML;
        saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating...';
        saveBtn.disabled = true;
        
        try {
            if (this.callback) {
                await this.callback(teamData);
                if (window.showToast) {
                    window.showToast(`✅ Team "${teamData.name}" created successfully`, 'success');
                }
                this.hide();
                if (this.confirmationModal) {
                    this.confirmationModal.hide();
                }
            }
        } catch (error) {
            console.error('Error creating team:', error);
            if (window.showToast) {
                window.showToast(error.message || 'Failed to create team', 'error');
            }
        } finally {
            saveBtn.innerHTML = original;
            saveBtn.disabled = false;
        }
    }

    show(callback) {
        this.callback = callback;
        if (!this.modal) this.render();
        
        this.modal = document.getElementById('addTeamModal');
        if (!this.modal) return;
        
        document.getElementById('teamName').value = '';
        document.getElementById('teamStatus').value = 'available';
        
        this.modal.classList.add('show');
    }

    hide() {
        if (this.modal) {
            this.modal.classList.remove('show');
            this.callback = null;
        }
    }

    escapeHtml(str) {
        if (!str) return '';
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
}