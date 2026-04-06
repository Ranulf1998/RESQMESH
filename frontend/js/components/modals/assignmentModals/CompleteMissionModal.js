// frontend/js/components/modals/assignmentModals/CompleteMissionModal.js

import { ConfirmationModal } from '../ConfirmationModal.js';

export class CompleteMissionModal {
    constructor() {
        this.modal = null;
        this.callback = null;
        this.assignment = null;
        this.confirmationModal = new ConfirmationModal();
    }

    render() {
        if (document.getElementById('completeMissionModal')) {
            this.modal = document.getElementById('completeMissionModal');
            this.bindEvents();
            return;
        }

        const modalHtml = `
            <div id="completeMissionModal" class="modal">
                <div class="modal-content" style="max-width: 550px;">
                    <div class="modal-header">
                        <h2><i class="fas fa-check-circle"></i> Complete Mission</h2>
                        <span class="close-btn">&times;</span>
                    </div>
                    <div class="modal-body">
                        <div class="emergency-info">
                            <p><strong>Mission ID:</strong> <span id="completeMissionId">—</span></p>
                            <p><strong>Emergency Type:</strong> <span id="completeEmergencyType">—</span></p>
                            <p><strong>Assigned Team:</strong> <span id="completeTeamName">—</span></p>
                            <p><strong>Assigned Rescuer:</strong> <span id="completeRescuerName">—</span></p>
                            <p><strong>Location:</strong> <span id="completeLocation">—</span></p>
                        </div>
                        
                        <div class="alert alert-info" style="background: rgba(23,162,184,0.1); padding: 12px; border-radius: 6px; margin-top: 12px;">
                            <i class="fas fa-info-circle"></i>
                            <strong>Note:</strong> Marking this mission as completed will:
                            <ul style="margin: 8px 0 0 20px;">
                                <li>Update the assignment status to "completed"</li>
                                <li>Update the emergency status to "resolved"</li>
                                <li>Make the team available for new missions</li>
                            </ul>
                        </div>
                        
                        <div id="completeMissionMessage" style="display: none; padding: 10px; border-radius: 6px; margin-top: 15px;"></div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" id="closeCompleteModalBtn">Cancel</button>
                        <button class="btn btn-success" id="confirmCompleteBtn">
                            <i class="fas fa-check"></i> Mark as Completed
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        this.modal = document.getElementById('completeMissionModal');

        this.bindEvents();
    }

    bindEvents() {
        if (!this.modal) return;

        // Render confirmation modal
        this.confirmationModal.render();

        const closeBtn = this.modal.querySelector('.close-btn');
        const closeModalBtn = document.getElementById('closeCompleteModalBtn');

        if (closeBtn) closeBtn.onclick = () => this.hide();
        if (closeModalBtn) closeModalBtn.onclick = () => this.hide();

        this.modal.onclick = (e) => {
            if (e.target === this.modal) this.hide();
        };

        const confirmBtn = document.getElementById('confirmCompleteBtn');
        if (confirmBtn) {
            confirmBtn.onclick = () => this.showConfirmation();
        }
    }

    showConfirmation() {
        this.confirmationModal.show({
            title: 'Confirm Action',
            message: 'Are you sure you want to perform this action?',
            confirmText: 'Confirm',
            confirmClass: 'btn-success',
            onConfirm: () => this.executeComplete()
        });
    }

    async executeComplete() {
        const confirmBtn = document.getElementById('confirmCompleteBtn');
        const originalText = confirmBtn.innerHTML;
        confirmBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Completing...';
        confirmBtn.disabled = true;
        
        try {
            if (this.callback && this.assignment) {
                await this.callback(this.assignment.id);
                if (window.showToast) {
                    window.showToast('Mission completed successfully!', 'success');
                }
                this.hide();
                if (this.confirmationModal) {
                    this.confirmationModal.hide();
                }
            }
        } catch (error) {
            console.error('Error completing mission:', error);
            if (window.showToast) {
                window.showToast(error.message || 'Failed to complete mission', 'error');
            }
        } finally {
            confirmBtn.innerHTML = originalText;
            confirmBtn.disabled = false;
        }
    }

    getLocation() {
        const assignment = this.assignment;
        const emergencyLat = assignment?.emergency_lat || assignment?.emergencyLat;
        const emergencyLng = assignment?.emergency_lng || assignment?.emergencyLng;
        if (emergencyLat && emergencyLng) {
            return `${parseFloat(emergencyLat).toFixed(6)}, ${parseFloat(emergencyLng).toFixed(6)}`;
        }
        return '—';
    }

    show(assignment, callback) {
        this.assignment = assignment;
        this.callback = callback;
        
        if (!this.modal) {
            this.render();
        }
        
        this.modal = document.getElementById('completeMissionModal');
        if (!this.modal) return;
        
        // Clear previous message
        const messageDiv = document.getElementById('completeMissionMessage');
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
        
        // Get location
        let location = '—';
        let emergencyLat = getProp('emergency_lat', 'emergencyLat');
        let emergencyLng = getProp('emergency_lng', 'emergencyLng');
        
        if (emergencyLat && emergencyLng) {
            location = `${parseFloat(emergencyLat).toFixed(6)}, ${parseFloat(emergencyLng).toFixed(6)}`;
        } else if (isAssignmentModel && assignment.getLocation) {
            location = assignment.getLocation();
        } else if (assignment.location) {
            location = assignment.location;
        }
        
        // Get rescuer name
        let rescuerName = getProp('rescuer_name', 'rescuerName');
        if (!rescuerName || rescuerName.trim() === '') {
            rescuerName = 'Not assigned';
        }
        
        // Populate mission info
        document.getElementById('completeMissionId').textContent = `#${assignment.id}`;
        document.getElementById('completeEmergencyType').textContent = getProp('emergency_type', 'emergencyType') || 'Emergency';
        document.getElementById('completeTeamName').textContent = getProp('team_name', 'teamName') || 'Unassigned';
        document.getElementById('completeRescuerName').textContent = rescuerName;
        document.getElementById('completeLocation').textContent = location;
        
        this.modal.classList.add('show');
    }

    hide() {
        if (this.modal) {
            this.modal.classList.remove('show');
            this.assignment = null;
            this.callback = null;
            
            const messageDiv = document.getElementById('completeMissionMessage');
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