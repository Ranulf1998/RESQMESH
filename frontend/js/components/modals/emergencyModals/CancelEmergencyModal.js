import { ConfirmationModal } from '../ConfirmationModal.js';

export class CancelEmergencyModal {
    constructor() {
        this.modal = null;
        this.callback = null;
        this.emergency = null;
        this.confirmationModal = new ConfirmationModal();
    }

    render() {
        if (document.getElementById('cancelEmergencyModal')) {
            this.modal = document.getElementById('cancelEmergencyModal');
            this.bindEvents();
            return;
        }

        const modalHtml = `
            <div id="cancelEmergencyModal" class="modal">
                <div class="modal-content">
                    <div class="modal-header">
                        <h2><i class="fas fa-ban"></i> Cancel Emergency</h2>
                        <span class="close-btn">&times;</span>
                    </div>
                    <div class="modal-body">
                        <div class="emergency-info">
                            <p><strong>Emergency ID:</strong> <span id="cancelEmergencyId">—</span></p>
                            <p><strong>Code:</strong> <span id="cancelEmergencyCode">—</span></p>
                            <p><strong>Type:</strong> <span id="cancelEmergencyType">—</span></p>
                            <p><strong>Reporter:</strong> <span id="cancelEmergencyReporter">—</span></p>
                        </div>
                        
                        <div class="alert alert-warning" style="background: rgba(255,193,7,0.1); padding: 12px; border-radius: 6px;">
                            <i class="fas fa-exclamation-triangle"></i> This action will cancel the emergency and any active assignments.
                        </div>
                        <div id="cancelEmergencyMessage" style="display: none; padding: 10px; border-radius: 6px; margin-top: 15px;"></div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" id="cancelEmergencyCloseBtn">Close</button>
                        <button class="btn btn-danger" id="cancelEmergencyConfirmBtn">Cancel Emergency</button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        this.modal = document.getElementById('cancelEmergencyModal');

        this.bindEvents();
    }

    bindEvents() {
        if (!this.modal) return;

        // Render confirmation modal
        this.confirmationModal.render();

        const closeBtn = this.modal.querySelector('.close-btn');
        const closeModalBtn = document.getElementById('cancelEmergencyCloseBtn');
        const confirmBtn = document.getElementById('cancelEmergencyConfirmBtn');

        if (closeBtn) closeBtn.onclick = () => this.hide();
        if (closeModalBtn) closeModalBtn.onclick = () => this.hide();
        if (confirmBtn) confirmBtn.onclick = () => this.showConfirmation();

        this.modal.onclick = (e) => { if (e.target === this.modal) this.hide(); };
    }

    showConfirmation() {
        this.confirmationModal.show({
            title: 'Cancel Emergency',
            message: `Are you sure you want to cancel emergency #${this.emergency?.id}?`,
            details: `<strong>Emergency Type:</strong> ${this.emergency?.reason || this.emergency?.type || 'Emergency'}<br>
                      <strong>Reporter:</strong> ${this.emergency?.name || this.emergency?.first_name || 'Anonymous'}<br>
                      <span style="color: #dc3545;">⚠️ This will cancel any active assignments!</span>`,
            confirmText: 'Yes, Cancel Emergency',
            confirmClass: 'btn-danger',
            onConfirm: () => this.confirm()
        });
    }

    show(emergency, callback) {
        this.emergency = emergency;
        this.callback = callback;
        
        const lat = emergency.latitude || emergency.lat;
        const lng = emergency.longitude || emergency.lng;
        const coordinates = lat && lng ? `${parseFloat(lat).toFixed(6)}, ${parseFloat(lng).toFixed(6)}` : '—';
        
        document.getElementById('cancelEmergencyId').textContent = `#${emergency.id}`;
        document.getElementById('cancelEmergencyCode').textContent = emergency.code || '—';
        document.getElementById('cancelEmergencyType').textContent = emergency.reason || emergency.type || 'Emergency';
        document.getElementById('cancelEmergencyReporter').textContent = emergency.name || emergency.first_name || 'Anonymous';
        
        const msgDiv = document.getElementById('cancelEmergencyMessage');
        msgDiv.style.display = 'none';
        
        this.modal.classList.add('show');
    }

    async confirm() {
        const btn = document.getElementById('cancelEmergencyConfirmBtn');
        const original = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Canceling...';
        btn.disabled = true;
        
        try {
            if (this.callback) {
                await this.callback(this.emergency.id);
                this.showMessage('Emergency canceled successfully', 'success');
                setTimeout(() => this.hide(), 1500);
            }
        } catch (error) {
            this.showMessage(error.message || 'Failed to cancel emergency', 'error');
        } finally {
            btn.innerHTML = original;
            btn.disabled = false;
        }
    }

    showMessage(message, type) {
        const div = document.getElementById('cancelEmergencyMessage');
        const colors = {
            success: { bg: 'rgba(40,167,69,0.1)', border: '#28a745', color: '#28a745', icon: 'fa-check-circle' },
            error: { bg: 'rgba(220,53,69,0.1)', border: '#dc3545', color: '#dc3545', icon: 'fa-exclamation-circle' }
        };
        const style = colors[type];
        div.style.display = 'block';
        div.style.backgroundColor = style.bg;
        div.style.border = `1px solid ${style.border}`;
        div.style.color = style.color;
        div.style.padding = '10px';
        div.style.borderRadius = '6px';
        div.innerHTML = `<i class="fas ${style.icon}"></i> ${this.escapeHtml(message)}`;
        setTimeout(() => div.style.display = 'none', 3000);
    }

    hide() {
        if (this.modal) {
            this.modal.classList.remove('show');
            this.emergency = null;
            this.callback = null;
        }
    }

    escapeHtml(str) {
        if (!str) return '';
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
}