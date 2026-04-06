// js/components/modals/ConfirmationModal.js
export class ConfirmationModal {
    constructor() {
        this.modal = null;
        this.onConfirm = null;
        this.onCancel = null;
    }

    render() {
        // Remove existing modal if it exists
        const existingModal = document.getElementById('confirmationModal');
        if (existingModal) {
            existingModal.remove();
        }

        const modalHtml = `
            <div id="confirmationModal" class="modal">
                <div class="modal-content" style="max-width: 400px;">
                    <div class="modal-header">
                        <h2 id="confirmationTitle"><i class="fas fa-question-circle"></i> Confirm Action</h2>
                        <span class="close-btn">&times;</span>
                    </div>
                    <div class="modal-body">
                        <p id="confirmationMessage" style="margin-bottom: 0;">Are you sure you want to perform this action?</p>
                        <div id="confirmationDetails" style="margin-top: 12px; padding: 10px; background: #f8f9fa; border-radius: 6px; display: none;"></div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" id="cancelConfirmBtn">Cancel</button>
                        <button class="btn btn-primary" id="confirmActionBtn">Confirm</button>
                    </div>
                </div>
            </div>
        `;

        // Always append to body, never inside another modal
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        this.modal = document.getElementById('confirmationModal');

        // Bind events
        this.modal.querySelector('.close-btn').onclick = () => this.hide();
        document.getElementById('cancelConfirmBtn').onclick = () => this.hide();
        document.getElementById('confirmActionBtn').onclick = () => this.confirm();
        this.modal.onclick = (e) => { 
            if (e.target === this.modal) this.hide(); 
        };
    }

    show(options) {
        // Ensure modal exists
        if (!this.modal) {
            this.render();
        }

        // CRITICAL: Move modal to body if it's inside another modal
        if (this.modal.parentElement !== document.body) {
            document.body.appendChild(this.modal);
        }

        const { title, message, details, confirmText = 'Confirm', cancelText = 'Cancel', confirmClass = 'btn-primary', onConfirm, onCancel } = options;

        const titleEl = document.getElementById('confirmationTitle');
        const messageEl = document.getElementById('confirmationMessage');
        const detailsEl = document.getElementById('confirmationDetails');
        const confirmBtn = document.getElementById('confirmActionBtn');
        const cancelBtn = document.getElementById('cancelConfirmBtn');

        if (titleEl) titleEl.innerHTML = `<i class="fas fa-question-circle"></i> ${title}`;
        if (messageEl) messageEl.textContent = message;
        
        if (details) {
            detailsEl.style.display = 'block';
            detailsEl.innerHTML = details;
        } else {
            detailsEl.style.display = 'none';
        }

        if (confirmBtn) {
            confirmBtn.textContent = confirmText;
            confirmBtn.className = `btn ${confirmClass}`;
        }
        if (cancelBtn) cancelBtn.textContent = cancelText;

        this.onConfirm = onConfirm;
        this.onCancel = onCancel;

        // Force modal to be on top of everything
        this.modal.style.zIndex = '10000000';
        this.modal.style.position = 'fixed';
        this.modal.style.top = '0';
        this.modal.style.left = '0';
        this.modal.style.width = '100%';
        this.modal.style.height = '100%';
        this.modal.style.backgroundColor = 'rgba(0, 0, 0, 0.85)';
        this.modal.classList.add('show');
        this.modal.style.display = 'flex';
    }

    async confirm() {
        if (this.onConfirm) {
            await this.onConfirm();
        }
        this.hide();
    }

    hide() {
        if (this.modal) {
            this.modal.classList.remove('show');
            this.modal.style.display = 'none';
            this.onConfirm = null;
            this.onCancel = null;
        }
    }
}