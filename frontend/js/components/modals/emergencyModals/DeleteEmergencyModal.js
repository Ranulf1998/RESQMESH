import { ConfirmationModal } from '../ConfirmationModal.js';

export class DeleteEmergencyModal {
    constructor() {
        this.modalId = 'deleteEmergencyModal';
        this.modal = null;
        this.currentEmergency = null;
        this.onConfirm = null;
        this.confirmationModal = new ConfirmationModal();
    }

    render() {
        // Check if modal already exists
        if (document.getElementById(this.modalId)) {
            this.modal = document.getElementById(this.modalId);
            this.bindEvents();
            return;
        }

        const modalHtml = `
            <div id="${this.modalId}" class="modal">
                <div class="modal-content">
                    <div class="modal-header">
                        <h2><i class="fas fa-trash-alt"></i> Delete Emergency</h2>
                        <span class="close-btn">&times;</span>
                    </div>
                    <div class="modal-body">
                        <p style="margin-bottom: 16px; color: var(--gray-dark);">Are you sure you want to delete this emergency?</p>
                        <p style="color: var(--danger); font-size: 0.875rem; margin-bottom: 20px; padding: 8px 12px; background: rgba(220, 53, 69, 0.1); border-radius: 6px;">
                            ⚠️ This action will permanently delete this emergency.
                        </p>
                        <div class="emergency-info" id="delete-emergency-info"></div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" id="deleteEmergencyCancelBtn">Cancel</button>
                        <button class="btn btn-danger" id="deleteEmergencyConfirmBtn">Delete</button>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHtml);
        this.modal = document.getElementById(this.modalId);

        this.bindEvents();
    }

    bindEvents() {
        if (!this.modal) return;

        // Render confirmation modal
        this.confirmationModal.render();

        const closeBtn = this.modal.querySelector('.close-btn');
        const cancelBtn = document.getElementById('deleteEmergencyCancelBtn');
        const confirmBtn = document.getElementById('deleteEmergencyConfirmBtn');

        if (closeBtn) closeBtn.onclick = () => this.hide();
        if (cancelBtn) cancelBtn.onclick = () => this.hide();
        if (confirmBtn) confirmBtn.onclick = () => this.showConfirmation();

        this.modal.onclick = (e) => { if (e.target === this.modal) this.hide(); };
    }

    showConfirmation() {
        this.confirmationModal.show({
            title: 'Confirm Action',
            message: 'Are you sure you want to perform this action?',
            confirmText: 'Confirm',
            confirmClass: 'btn-danger',
            onConfirm: () => this.executeDelete()
        });
    }

    async executeDelete() {
        const btn = document.getElementById('deleteEmergencyConfirmBtn');
        const original = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Deleting...';
        btn.disabled = true;
        
        try {
            const emergencyId = this.currentEmergency?.id;
            
            if (this.onConfirm && emergencyId) {
                await this.onConfirm(emergencyId);
                if (window.showToast) {
                    window.showToast(`✅ Emergency #${emergencyId} deleted successfully`, 'success');
                }
            } else {
                console.error('No onConfirm or no emergency ID');
            }
        } catch (error) {
            console.error('Error deleting emergency:', error);
            if (window.showToast) {
                window.showToast(error.message || 'Failed to delete emergency', 'error');
            }
        } finally {
            btn.innerHTML = original;
            btn.disabled = false;
            this.hide();
            if (this.confirmationModal) {
                this.confirmationModal.hide();
            }
        }
    }

    show(emergency, onConfirm) {
        if (!this.modal) this.render();
        
        // Store the callback and emergency
        this.onConfirm = onConfirm;
        this.currentEmergency = emergency;

        this.bindEvents();
        
        console.log('DeleteModal.show - emergency:', emergency);
        console.log('DeleteModal.show - onConfirm:', onConfirm);
        
        // Update emergency info
        const infoDiv = document.getElementById('delete-emergency-info');
        if (infoDiv && emergency) {
            const reporterName = emergency.name || emergency.first_name || 'Anonymous';
            const reason = (emergency.reason || 'Emergency').replace(/_/g, ' ');
            const status = emergency.display_status || emergency.status || 'Active';
            
            infoDiv.innerHTML = `
                <p><strong>Emergency ID:</strong> #${emergency.id}</p>
                <p><strong>Reporter:</strong> ${this.escapeHtml(reporterName)}</p>
                <p><strong>Reason:</strong> ${this.escapeHtml(reason)}</p>
                <p><strong>Status:</strong> ${this.escapeHtml(status)}</p>
                ${emergency.assigned_team ? `<p><strong>Assigned Team:</strong> ${this.escapeHtml(emergency.assigned_team)}</p>` : ''}
            `;
        }
        
        // Show modal by adding 'show' class
        if (this.modal) {
            this.modal.classList.add('show');
            this.modal.style.display = 'flex';
        }
    }

    hide() {
        if (this.modal) {
            this.modal.classList.remove('show');
            this.modal.style.display = 'none';
            this.currentEmergency = null;
            this.onConfirm = null;
        }
    }

    escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }
}