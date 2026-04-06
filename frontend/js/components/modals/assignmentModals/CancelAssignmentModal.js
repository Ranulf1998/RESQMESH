// frontend/js/components/modals/assignmentModals/CancelAssignmentModal.js

import { ConfirmationModal } from '../ConfirmationModal.js';

export class CancelAssignmentModal {
    constructor() {
        this.modal = null;
        this.callback = null;
        this.assignment = null;
        this.confirmationModal = new ConfirmationModal();
    }

    render() {
        // Remove existing modal if it exists
        const existingModal = document.getElementById('cancelAssignmentModal');
        if (existingModal) {
            existingModal.remove();
        }

        const modalHtml = `
            <div id="cancelAssignmentModal" class="modal">
                <div class="modal-content" style="max-width: 500px;">
                    <div class="modal-header">
                        <h2><i class="fas fa-ban"></i> Cancel Assignment</h2>
                        <span class="close-btn">&times;</span>
                    </div>
                    <div class="modal-body">
                        <div class="emergency-info">
                            <p><strong>Mission ID:</strong> <span id="cancelMissionId">—</span></p>
                            <p><strong>Emergency Type:</strong> <span id="cancelEmergencyType">—</span></p>
                            <p><strong>Assigned Team:</strong> <span id="cancelTeamName">—</span></p>
                            <p><strong>Assigned Rescuer:</strong> <span id="cancelRescuerName">—</span></p>
                        </div>
                        
                        <div class="alert alert-warning" style="background: rgba(255,193,7,0.1); padding: 12px; border-radius: 6px; margin-bottom: 16px;">
                            <i class="fas fa-exclamation-triangle"></i>
                            <strong>Warning:</strong> This will cancel the assignment and set the emergency back to pending.
                        </div>
                        
                        <div id="cancelMessage" style="display: none; padding: 10px; border-radius: 6px; margin-top: 15px;"></div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" id="closeCancelModalBtn">Back</button>
                        <button class="btn btn-danger" id="confirmCancelBtn">
                            <i class="fas fa-ban"></i> Confirm Cancellation
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        this.modal = document.getElementById('cancelAssignmentModal');

        this.bindEvents();
    }

    bindEvents() {
        if (!this.modal) return;

        // Render confirmation modal
        this.confirmationModal.render();

        const closeBtn = this.modal.querySelector('.close-btn');
        const closeModalBtn = document.getElementById('closeCancelModalBtn');

        if (closeBtn) closeBtn.onclick = () => this.hide();
        if (closeModalBtn) closeModalBtn.onclick = () => this.hide();

        this.modal.onclick = (e) => {
            if (e.target === this.modal) this.hide();
        };

        const confirmBtn = document.getElementById('confirmCancelBtn');
        if (confirmBtn) {
            confirmBtn.onclick = () => this.showConfirmation();
        }
    }

    showConfirmation() {
        this.confirmationModal.show({
            title: 'Confirm Action',
            message: 'Are you sure you want to perform this action?',
            confirmText: 'Confirm',
            confirmClass: 'btn-danger',
            onConfirm: () => this.executeCancel()
        });
    }

    async executeCancel() {
        const confirmBtn = document.getElementById('confirmCancelBtn');
        const originalText = confirmBtn.innerHTML;
        confirmBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Cancelling...';
        confirmBtn.disabled = true;
        
        try {
            if (this.callback && this.assignment) {
                await this.callback(this.assignment.id);
                if (window.showToast) {
                    window.showToast('Assignment cancelled successfully!', 'success');
                }
                this.hide();
                if (this.confirmationModal) {
                    this.confirmationModal.hide();
                }
            }
        } catch (error) {
            console.error('Error cancelling assignment:', error);
            if (window.showToast) {
                window.showToast(error.message || 'Failed to cancel assignment', 'error');
            }
        } finally {
            confirmBtn.innerHTML = originalText;
            confirmBtn.disabled = false;
        }
    }

    show(assignment, callback) {
        this.assignment = assignment;
        this.callback = callback;
        
        if (!this.modal) {
            this.render();
        }
        
        this.modal = document.getElementById('cancelAssignmentModal');
        if (!this.modal) return;

        this.bindEvents();
        
        // Clear previous message
        const messageDiv = document.getElementById('cancelMessage');
        if (messageDiv) {
            messageDiv.style.display = 'none';
            messageDiv.innerHTML = '';
        }
        
        const isAssignmentModel = assignment instanceof window.Assignment;
        
        const getProp = (snakeCase, camelCase) => {
            if (isAssignmentModel) {
                return assignment[camelCase] !== undefined ? assignment[camelCase] : assignment[snakeCase];
            }
            return assignment[snakeCase] !== undefined ? assignment[snakeCase] : assignment[camelCase];
        };
        
        // Get rescuer name
        let rescuerName = getProp('rescuer_name', 'rescuerName');
        if (!rescuerName || rescuerName.trim() === '') {
            rescuerName = 'Not assigned';
        }
        
        // Populate modal fields
        document.getElementById('cancelMissionId').textContent = `#${assignment.id}`;
        document.getElementById('cancelEmergencyType').textContent = getProp('emergency_type', 'emergencyType') || 'Emergency';
        document.getElementById('cancelTeamName').textContent = getProp('team_name', 'teamName') || 'Unassigned';
        document.getElementById('cancelRescuerName').textContent = rescuerName;
        
        this.modal.classList.add('show');
    }

    hide() {
        if (this.modal) {
            this.modal.classList.remove('show');
            this.assignment = null;
            this.callback = null;
            
            const messageDiv = document.getElementById('cancelMessage');
            if (messageDiv) {
                messageDiv.style.display = 'none';
                messageDiv.innerHTML = '';
            }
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