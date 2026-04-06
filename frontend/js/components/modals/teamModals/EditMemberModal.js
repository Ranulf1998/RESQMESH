import { ConfirmationModal } from '../ConfirmationModal.js';

export class EditMemberModal {
    constructor() {
        this.modal = null;
        this.callback = null;
        this.member = null;
        this.teams = [];
        this.confirmationModal = new ConfirmationModal();
    }

    render() {
        if (document.getElementById('editMemberModal')) {
            this.modal = document.getElementById('editMemberModal');
            return;
        }

        const modalHtml = `
            <div id="editMemberModal" class="modal">
                <div class="modal-content" style="max-width: 600px;">
                    <div class="modal-header">
                        <h2><i class="fas fa-user-edit"></i> Edit Rescuer</h2>
                        <span class="close-btn">&times;</span>
                    </div>
                    <div class="modal-body">
                        <form id="editMemberForm">
                            <div class="form-group">
                                <label for="editMemberFirstName">First Name *</label>
                                <input type="text" id="editMemberFirstName" class="form-control" required>
                            </div>
                            <div class="form-group">
                                <label for="editMemberMiddleName">Middle Name</label>
                                <input type="text" id="editMemberMiddleName" class="form-control">
                            </div>
                            <div class="form-group">
                                <label for="editMemberLastName">Last Name *</label>
                                <input type="text" id="editMemberLastName" class="form-control" required>
                            </div>
                            <div class="form-row" style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                                <div class="form-group">
                                    <label for="editMemberAge">Age</label>
                                    <input type="number" id="editMemberAge" class="form-control">
                                </div>
                                <div class="form-group">
                                    <label for="editMemberBloodType">Blood Type</label>
                                    <select id="editMemberBloodType" class="form-control">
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
                                <label for="editMemberOccupation">Occupation</label>
                                <input type="text" id="editMemberOccupation" class="form-control">
                            </div>
                            <div class="form-group">
                                <label for="editMemberStatus">Status</label>
                                <select id="editMemberStatus" class="form-control">
                                    <option value="available">Available</option>
                                    <option value="deployed">On Mission</option>
                                    <option value="offline">Offline</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="editMemberPhone">Phone Number *</label>
                                <input type="tel" id="editMemberPhone" class="form-control" required>
                            </div>
                            <div class="form-group">
                                <label for="editMemberPassword">New Password</label>
                                <input type="password" id="editMemberPassword" class="form-control" placeholder="Leave blank to keep current password">
                                <small class="help-text">Only enter if you want to change the password.</small>
                            </div>
                            <div class="form-group">
                                <label for="editMemberAddress">Address</label>
                                <textarea id="editMemberAddress" class="form-control" rows="2"></textarea>
                            </div>
                            <div class="form-group">
                                <label for="editMemberTeam">Team *</label>
                                <select id="editMemberTeam" class="form-control" required></select>
                            </div>
                        </form>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" id="closeEditMemberModalBtn">Cancel</button>
                        <button class="btn btn-primary" id="saveEditMemberBtn">Save Changes</button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        this.modal = document.getElementById('editMemberModal');
        
        // Render confirmation modal
        this.confirmationModal.render();
        
        const closeBtn = this.modal.querySelector('.close-btn');
        const closeModalBtn = document.getElementById('closeEditMemberModalBtn');
        
        if (closeBtn) closeBtn.onclick = () => this.hide();
        if (closeModalBtn) closeModalBtn.onclick = () => this.hide();
        
        this.modal.onclick = (e) => {
            if (e.target === this.modal) this.hide();
        };
        
        document.getElementById('saveEditMemberBtn').onclick = () => this.showConfirmation();
    }

    showConfirmation() {
        this.confirmationModal.show({
            title: 'Confirm Action',
            message: 'Are you sure you want to save these changes?',
            confirmText: 'Confirm',
            confirmClass: 'btn-primary',
            onConfirm: () => this.executeSave()
        });
    }

    async executeSave() {
        const newPassword = document.getElementById('editMemberPassword').value.trim();
        
        const memberData = {
            id: this.member.id,
            firstName: document.getElementById('editMemberFirstName').value.trim(),
            middleName: document.getElementById('editMemberMiddleName').value.trim(),
            lastName: document.getElementById('editMemberLastName').value.trim(),
            age: document.getElementById('editMemberAge').value ? parseInt(document.getElementById('editMemberAge').value) : null,
            bloodType: document.getElementById('editMemberBloodType').value,
            occupation: document.getElementById('editMemberOccupation').value.trim(),
            status: document.getElementById('editMemberStatus').value,
            phone: document.getElementById('editMemberPhone').value.trim(),
            password: newPassword || null,
            address: document.getElementById('editMemberAddress').value.trim(),
            teamId: parseInt(document.getElementById('editMemberTeam').value)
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
        
        const saveBtn = document.getElementById('saveEditMemberBtn');
        const original = saveBtn.innerHTML;
        saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
        saveBtn.disabled = true;
        
        try {
            if (this.callback) {
                await this.callback(memberData);
                if (window.showToast) {
                    window.showToast(`✅ ${memberData.firstName} ${memberData.lastName} updated successfully`, 'success');
                }
                this.hide();
                if (this.confirmationModal) {
                    this.confirmationModal.hide();
                }
            }
        } catch (error) {
            console.error('Error updating member:', error);
            if (window.showToast) {
                window.showToast(error.message || 'Failed to update member', 'error');
            }
        } finally {
            saveBtn.innerHTML = original;
            saveBtn.disabled = false;
        }
    }

    async show(member, teams, callback) {
        this.member = member;
        this.teams = teams;
        this.callback = callback;
        
        if (!this.modal) this.render();
        
        this.modal = document.getElementById('editMemberModal');
        if (!this.modal) return;
        
        // Populate team select
        const teamSelect = document.getElementById('editMemberTeam');
        teamSelect.innerHTML = '<option value="">Select Team</option>';
        teams.forEach(team => {
            const selected = team.id === member.teamId ? 'selected' : '';
            teamSelect.innerHTML += `<option value="${team.id}" ${selected}>${this.escapeHtml(team.name)}</option>`;
        });
        
        // Populate all fields
        document.getElementById('editMemberFirstName').value = member.firstName || '';
        document.getElementById('editMemberMiddleName').value = member.middleName || '';
        document.getElementById('editMemberLastName').value = member.lastName || '';
        document.getElementById('editMemberAge').value = member.age || '';
        document.getElementById('editMemberBloodType').value = member.bloodType || '';
        document.getElementById('editMemberOccupation').value = member.occupation || '';
        document.getElementById('editMemberStatus').value = member.status || 'available';
        document.getElementById('editMemberPhone').value = member.phone || '';
        document.getElementById('editMemberPassword').value = '';
        document.getElementById('editMemberAddress').value = member.address || '';
        
        this.modal.classList.add('show');
    }

    hide() {
        if (this.modal) {
            this.modal.classList.remove('show');
            this.member = null;
            this.callback = null;
        }
    }

    escapeHtml(str) {
        if (!str) return '';
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
}