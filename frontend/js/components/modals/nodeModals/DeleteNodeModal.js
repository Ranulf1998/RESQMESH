import { ConfirmationModal } from '../ConfirmationModal.js';

export class DeleteNodeModal {
    constructor() {
        this.modalId = 'deleteNodeModal';
        this.modal = null;
        this.currentNode = null;
        this.onConfirm = null;
        this.confirmationModal = new ConfirmationModal();
    }

    render() {
        if (document.getElementById(this.modalId)) {
            this.modal = document.getElementById(this.modalId);
            return;
        }

        const modalHtml = `
            <div id="${this.modalId}" class="modal">
                <div class="modal-content">
                    <div class="modal-header">
                        <h2><i class="fas fa-trash-alt"></i> Delete Node</h2>
                        <span class="close-btn">&times;</span>
                    </div>
                    <div class="modal-body">
                        <p style="margin-bottom: 16px; color: var(--gray-dark);">Are you sure you want to delete this node?</p>
                        <p style="color: var(--danger); font-size: 0.875rem; margin-bottom: 20px; padding: 8px 12px; background: rgba(220, 53, 69, 0.1); border-radius: 6px;">
                            ⚠️ This action will soft delete the node. It can be restored by an admin.
                        </p>
                        <div class="emergency-info" id="delete-node-info"></div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" id="deleteNodeCancelBtn">Cancel</button>
                        <button class="btn btn-danger" id="deleteNodeConfirmBtn">Delete</button>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHtml);
        this.modal = document.getElementById(this.modalId);
        
        // Render confirmation modal
        this.confirmationModal.render();
        
        // Bind events
        this.modal.querySelector('.close-btn').onclick = () => this.hide();
        document.getElementById('deleteNodeCancelBtn').onclick = () => this.hide();
        document.getElementById('deleteNodeConfirmBtn').onclick = () => this.showConfirmation();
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
        const btn = document.getElementById('deleteNodeConfirmBtn');
        const original = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Deleting...';
        btn.disabled = true;
        
        try {
            if (this.onConfirm && this.currentNode) {
                await this.onConfirm(this.currentNode.id);
                if (window.showToast) {
                    window.showToast(`✅ Node ${this.currentNode.id} deleted successfully`, 'success');
                }
                this.hide();
                if (this.confirmationModal) {
                    this.confirmationModal.hide();
                }
            }
        } catch (error) {
            console.error('Error deleting node:', error);
            if (window.showToast) {
                window.showToast(error.message || 'Failed to delete node', 'error');
            }
        } finally {
            btn.innerHTML = original;
            btn.disabled = false;
        }
    }

    show(node, onConfirm) {
        if (!this.modal) this.render();
        
        this.onConfirm = onConfirm;
        this.currentNode = node;
        
        const infoDiv = document.getElementById('delete-node-info');
        if (infoDiv && node) {
            infoDiv.innerHTML = `
                <p><strong>Node ID:</strong> ${this.escapeHtml(node.id)}</p>
                <p><strong>Name:</strong> ${this.escapeHtml(node.name || '—')}</p>
                <p><strong>Status:</strong> ${this.escapeHtml(node.status || 'Unknown')}</p>
                <p><strong>Location:</strong> ${this.escapeHtml(node.currentCoordinates || '—')}</p>
            `;
        }
        
        if (this.modal) {
            this.modal.classList.add('show');
            this.modal.style.display = 'flex';
        }
    }

    hide() {
        if (this.modal) {
            this.modal.classList.remove('show');
            this.modal.style.display = 'none';
            this.currentNode = null;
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