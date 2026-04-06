import { ConfirmationModal } from '../ConfirmationModal.js';

export class AddMemberModal {
    constructor() {
        this.modal = null;
        this.callback = null;
        this.teams = [];
        this.confirmationModal = new ConfirmationModal();
    }

    render() {
        // Remove existing modal if it exists to prevent duplicates
        const existingModal = document.getElementById('addMemberModal');
        if (existingModal) {
            existingModal.remove();
            this.modal = null;
        }

        const modalHtml = `
            <div id="addMemberModal" class="modal">
                <div class="modal-content" style="max-width: 600px;">
                    <div class="modal-header">
                        <h2><i class="fas fa-user-plus"></i> Add Rescuer</h2>
                        <span class="close-btn">&times;</span>
                    </div>
                    <div class="modal-body">
                        <form id="addMemberForm">
                            <div class="form-group">
                                <label for="addMemberFirstName">First Name *</label>
                                <input type="text" id="addMemberFirstName" class="form-control" required placeholder="e.g., John">
                            </div>
                            <div class="form-group">
                                <label for="addMemberMiddleName">Middle Name</label>
                                <input type="text" id="addMemberMiddleName" class="form-control" placeholder="e.g., M">
                            </div>
                            <div class="form-group">
                                <label for="addMemberLastName">Last Name *</label>
                                <input type="text" id="addMemberLastName" class="form-control" required placeholder="e.g., Doe">
                            </div>
                            <div class="form-row" style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                                <div class="form-group">
                                    <label for="addMemberAge">Age</label>
                                    <input type="number" id="addMemberAge" class="form-control" placeholder="e.g., 30">
                                </div>
                                <div class="form-group">
                                    <label for="addMemberBloodType">Blood Type</label>
                                    <select id="addMemberBloodType" class="form-control">
                                        <option value="">Select Blood Type</option>
                                        <option value="A+">A+</option>
                                        <option value="A-">A-</option>
                                        <option value="B+">B+</option>
                                        <option value="B-">B-</option>
                                        <option value="AB+">AB+</option>
                                        <option value="AB-">AB-</option>
                                        <option value="O+">O+</option>
                                        <option value="O-">O-</option>
                                    </select>
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="addMemberOccupation">Occupation</label>
                                <input type="text" id="addMemberOccupation" class="form-control" placeholder="e.g., Firefighter, Medic, etc.">
                            </div>
                            <div class="form-group">
                                <label for="addMemberPhone">Phone Number *</label>
                                <input type="tel" id="addMemberPhone" class="form-control" placeholder="09123456789" required>
                            </div>
                            <div class="form-group">
                                <label for="addMemberPassword">Password *</label>
                                <input type="password" id="addMemberPassword" class="form-control" placeholder="Enter password for the rescuer" required>
                                <small class="help-text">Password is required for the rescuer to login.</small>
                            </div>
                            <div class="form-group">
                                <label for="addMemberAddress">Address</label>
                                <textarea id="addMemberAddress" class="form-control" rows="2" placeholder="e.g., Valencia City, Bukidnon"></textarea>
                            </div>
                            <div class="form-group">
                                <label for="addMemberTeamSelect">Team *</label>
                                <select id="addMemberTeamSelect" class="form-control" required>
                                    <option value="">Select Team</option>
                                </select>
                            </div>
                        </form>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" id="closeAddMemberModalBtn">Cancel</button>
                        <button class="btn btn-primary" id="saveAddMemberBtn">Add Rescuer</button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        this.modal = document.getElementById('addMemberModal');
        
        // Render confirmation modal
        this.confirmationModal.render();
        
        // Setup event listeners
        const closeBtn = this.modal.querySelector('.close-btn');
        const closeModalBtn = document.getElementById('closeAddMemberModalBtn');
        const saveBtn = document.getElementById('saveAddMemberBtn');
        
        if (closeBtn) {
            closeBtn.onclick = () => this.hide();
        }
        if (closeModalBtn) {
            closeModalBtn.onclick = () => this.hide();
        }
        if (saveBtn) {
            saveBtn.onclick = () => this.showConfirmation();
        }
        
        this.modal.onclick = (e) => {
            if (e.target === this.modal) this.hide();
        };
    }

    showConfirmation() {
        this.confirmationModal.show({
            title: 'Confirm Action',
            message: 'Are you sure you want to perform this action?',
            confirmText: 'Confirm',
            confirmClass: 'btn-primary',
            onConfirm: () => this.executeSave()
        });
    }

    async executeSave() {
        const password = document.getElementById('addMemberPassword')?.value.trim();
        
        // Validation - password is required
        if (!password) {
            if (window.showToast) window.showToast('Password is required', 'warning');
            return;
        }
        
        const memberData = {
            firstName: document.getElementById('addMemberFirstName').value.trim(),
            middleName: document.getElementById('addMemberMiddleName').value.trim(),
            lastName: document.getElementById('addMemberLastName').value.trim(),
            age: document.getElementById('addMemberAge').value ? parseInt(document.getElementById('addMemberAge').value) : null,
            bloodType: document.getElementById('addMemberBloodType').value,
            occupation: document.getElementById('addMemberOccupation').value.trim(),
            phone: document.getElementById('addMemberPhone').value.trim(),
            password: password,
            address: document.getElementById('addMemberAddress').value.trim(),
            teamId: parseInt(document.getElementById('addMemberTeamSelect').value)
        };
        
        // Validation
        if (!memberData.firstName) {
            if (window.showToast) window.showToast('First name is required', 'warning');
            return;
        }
        if (!memberData.lastName) {
            if (window.showToast) window.showToast('Last name is required', 'warning');
            return;
        }
        if (!memberData.phone) {
            if (window.showToast) window.showToast('Phone number is required', 'warning');
            return;
        }
        if (!memberData.teamId) {
            if (window.showToast) window.showToast('Please select a team', 'warning');
            return;
        }
        
        console.log('Sending member data:', memberData);
        
        const saveBtn = document.getElementById('saveAddMemberBtn');
        const original = saveBtn.innerHTML;
        saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Adding...';
        saveBtn.disabled = true;
        
        try {
            if (this.callback) {
                await this.callback(memberData);
                if (window.showToast) {
                    window.showToast(`✅ ${memberData.firstName} ${memberData.lastName} added successfully`, 'success');
                }
                this.hide();
                if (this.confirmationModal) {
                    this.confirmationModal.hide();
                }
            }
        } catch (error) {
            console.error('Error adding member:', error);
            if (window.showToast) {
                window.showToast(error.message || 'Failed to add member', 'error');
            }
        } finally {
            saveBtn.innerHTML = original;
            saveBtn.disabled = false;
        }
    }

    show(callback, teams) {
        this.callback = callback;
        this.teams = teams || [];
        
        // Always re-render to ensure fresh state
        this.render();
        
        this.modal = document.getElementById('addMemberModal');
        if (!this.modal) return;
        
        // Use the new unique ID
        const teamSelect = document.getElementById('addMemberTeamSelect');
        if (teamSelect) {
            teamSelect.innerHTML = '<option value="">Select Team</option>';
            
            if (this.teams.length === 0) {
                teamSelect.innerHTML += '<option value="" disabled> ⚠️ No teams available - Create a team first</option>';
            } else {
                this.teams.forEach(team => {
                    teamSelect.innerHTML += `<option value="${team.id}">${this.escapeHtml(team.name)}</option>`;
                });
            }
        }
        
        // Clear form - update with new IDs
        const fields = ['addMemberFirstName', 'addMemberMiddleName', 'addMemberLastName', 'addMemberAge', 
                        'addMemberBloodType', 'addMemberOccupation', 'addMemberPhone', 'addMemberPassword', 'addMemberAddress'];
        fields.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        
        // Show modal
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