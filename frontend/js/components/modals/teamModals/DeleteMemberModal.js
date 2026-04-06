// components/modals/teamModals/DeleteMemberModal.js

import { ConfirmationModal } from '../ConfirmationModal.js';

export class DeleteMemberModal {
    constructor() {
        this.modalId = 'deleteMemberModal';
        this.modal = null;
        this.currentMember = null;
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
                        <h2><i class="fas fa-user-minus"></i> Delete Team Member</h2>
                        <span class="close-btn">&times;</span>
                    </div>
                    <div class="modal-body">
                        <p style="margin-bottom: 16px; color: var(--gray-dark);">Are you sure you want to delete this team member?</p>
                        <p style="color: var(--danger); font-size: 0.875rem; margin-bottom: 20px; padding: 8px 12px; background: rgba(220, 53, 69, 0.1); border-radius: 6px;">
                            ⚠️ This action will soft delete the member. It can be restored by an admin.
                        </p>
                        <div class="emergency-info" id="delete-member-info"></div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" id="deleteMemberCancelBtn">Cancel</button>
                        <button class="btn btn-danger" id="deleteMemberConfirmBtn">Delete Member</button>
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
        document.getElementById('deleteMemberCancelBtn').onclick = () => this.hide();
        document.getElementById('deleteMemberConfirmBtn').onclick = () => this.showConfirmation();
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
        const btn = document.getElementById('deleteMemberConfirmBtn');
        const original = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Deleting...';
        btn.disabled = true;
        
        try {
            if (this.onConfirm && this.currentMember) {
                await this.onConfirm(this.currentMember.id);
                if (window.showToast) {
                    window.showToast(`✅ Member ${this.currentMember.name} deleted successfully`, 'success');
                }
                this.hide();
                if (this.confirmationModal) {
                    this.confirmationModal.hide();
                }
            }
        } catch (error) {
            console.error('Error deleting member:', error);
            if (window.showToast) {
                window.showToast(error.message || 'Failed to delete member', 'error');
            }
        } finally {
            btn.innerHTML = original;
            btn.disabled = false;
        }
    }

    show(member, onConfirm) {
        if (!this.modal) this.render();
        
        this.onConfirm = onConfirm;
        this.currentMember = member;
        
        const infoDiv = document.getElementById('delete-member-info');
        if (infoDiv && member) {
            infoDiv.innerHTML = `
                <p><strong>Member ID:</strong> #${this.escapeHtml(member.id)}</p>
                <p><strong>Name:</strong> ${this.escapeHtml(member.name)}</p>
                <p><strong>Team:</strong> ${this.escapeHtml(member.teamName)}</p>
                <p><strong>Status:</strong> ${this.escapeHtml(member.status || 'Available')}</p>
                ${member.status === 'deployed' ? '<p style="color: var(--warning); margin-top: 8px;">⚠️ Warning: This member is currently deployed on a mission!</p>' : ''}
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
            this.currentMember = null;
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