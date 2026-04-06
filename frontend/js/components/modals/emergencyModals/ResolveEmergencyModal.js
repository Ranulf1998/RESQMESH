import { ConfirmationModal } from '../ConfirmationModal.js';

export class ResolveEmergencyModal {
    constructor() {
        this.modalId = 'resolveEmergencyModal';
        this.modal = null;
        this.currentEmergency = null;
        this.onConfirm = null;
        this.confirmationModal = new ConfirmationModal();
    }

    render() {
        if (document.getElementById(this.modalId)) {
            this.modal = document.getElementById(this.modalId);
            this.bindEvents();
            return;
        }

        const modalHtml = `
            <div id="${this.modalId}" class="modal">
                <div class="modal-content">
                    <div class="modal-header">
                        <h2><i class="fas fa-check-circle"></i> Mark as Resolved</h2>
                        <span class="close-btn">&times;</span>
                    </div>
                    <div class="modal-body">
                        <div class="emergency-info">
                            <p><strong>Emergency ID:</strong> <span id="resolveEmergencyId">—</span></p>
                            <p><strong>Code:</strong> <span id="resolveEmergencyCode">—</span></p>
                            <p><strong>Type:</strong> <span id="resolveEmergencyType">—</span></p>
                            <p><strong>Assigned Team:</strong> <span id="resolveEmergencyTeam">—</span></p>
                        </div>
                        <div class="alert alert-info" style="background: rgba(23,162,184,0.1); padding: 12px; border-radius: 6px;">
                            <i class="fas fa-info-circle"></i> This will mark the emergency as resolved and complete any active assignments.
                        </div>
                        <div id="resolveEmergencyMessage" style="display: none; padding: 10px; border-radius: 6px; margin-top: 15px;"></div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" id="resolveEmergencyCloseBtn">Close</button>
                        <button class="btn btn-success" id="resolveEmergencyConfirmBtn">Mark Resolved</button>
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

        this.confirmationModal.render();

        const closeBtn = this.modal.querySelector('.close-btn');
        const closeModalBtn = document.getElementById('resolveEmergencyCloseBtn');
        const confirmBtn = document.getElementById('resolveEmergencyConfirmBtn');

        if (closeBtn) closeBtn.onclick = () => this.hide();
        if (closeModalBtn) closeModalBtn.onclick = () => this.hide();
        if (confirmBtn) confirmBtn.onclick = () => this.showConfirmation();

        this.modal.onclick = (e) => { if (e.target === this.modal) this.hide(); };
    }

    showConfirmation() {
        this.confirmationModal.show({
            title: 'Confirm Resolve',
            message: `Are you sure you want to mark emergency #${this.currentEmergency?.id} as resolved?`,
            details: `<strong>Emergency Type:</strong> ${this.currentEmergency?.reason || this.currentEmergency?.type || 'Emergency'}<br>
                      <strong>Assigned Team:</strong> ${this.currentEmergency?.assigned_team || this.currentEmergency?.assignedTeam || 'Unknown'}<br>
                      <span style="color: #28a745;">⚠️ This will complete any active assignments!</span>`,
            confirmText: 'Confirm',
            confirmClass: 'btn-success',
            onConfirm: () => this.executeResolve()
        });
    }

    async executeResolve() {
        const btn = document.getElementById('resolveEmergencyConfirmBtn');
        const original = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processing...';
        btn.disabled = true;
        
        try {
            const emergencyId = this.currentEmergency?.id;
            
            if (this.onConfirm && emergencyId) {
                await this.onConfirm(emergencyId);
                if (window.showToast) {
                    window.showToast(`✅ Emergency #${emergencyId} resolved`, 'success');
                }
                this.hide();
                if (this.confirmationModal) {
                    this.confirmationModal.hide();
                }
            }
        } catch (error) {
            console.error('Error resolving emergency:', error);
            if (window.showToast) {
                window.showToast(error.message || 'Failed to resolve emergency', 'error');
            }
        } finally {
            btn.innerHTML = original;
            btn.disabled = false;
        }
    }

    show(emergency, onConfirm) {
        if (!this.modal) this.render();
        
        this.onConfirm = onConfirm;
        this.currentEmergency = emergency;

        this.bindEvents();
        
        document.getElementById('resolveEmergencyId').textContent = `#${emergency.id}`;
        document.getElementById('resolveEmergencyCode').textContent = emergency.code || '—';
        document.getElementById('resolveEmergencyType').textContent = emergency.reason || emergency.type || 'Emergency';
        document.getElementById('resolveEmergencyTeam').textContent = emergency.assigned_team || emergency.assignedTeam || '—';
        
        const msgDiv = document.getElementById('resolveEmergencyMessage');
        if (msgDiv) msgDiv.style.display = 'none';
        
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
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
}