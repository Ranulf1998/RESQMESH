export class AdminProfile {
    constructor() {
        this.modal = null;
    }

    render() {
        if (document.getElementById('adminProfileModal')) {
            this.modal = document.getElementById('adminProfileModal');
            return;
        }

        const modalHtml = `
            <div id="adminProfileModal" class="modal">
                <div class="modal-content" style="max-width: 450px;">
                    <div class="modal-header">
                        <h2><i class="fas fa-user-cog"></i> Admin Profile</h2>
                        <span class="close-btn">&times;</span>
                    </div>
                    <div class="modal-body">
                        <div style="text-align: center; margin-bottom: 20px;">
                            <i class="fas fa-user-circle" style="font-size: 80px; color: var(--primary);"></i>
                        </div>
                        
                        <form id="adminProfileForm">
                            <div class="form-group">
                                <label for="adminUsername">Username</label>
                                <input type="text" id="adminUsername" class="form-control" placeholder="Enter username">
                            </div>
                            
                            <div class="form-group">
                                <label for="adminCurrentPassword">Current Password</label>
                                <input type="password" id="adminCurrentPassword" class="form-control" placeholder="Enter current password">
                            </div>
                            
                            <div class="form-group">
                                <label for="adminNewPassword">New Password</label>
                                <input type="password" id="adminNewPassword" class="form-control" placeholder="Enter new password">
                                <small style="color: var(--gray);">Leave blank to keep current password</small>
                            </div>
                            
                            <div class="form-group">
                                <label for="adminConfirmPassword">Confirm New Password</label>
                                <input type="password" id="adminConfirmPassword" class="form-control" placeholder="Confirm new password">
                            </div>
                            
                            <div id="passwordStrength" style="margin-top: 5px; font-size: 12px;"></div>
                        </form>
                        
                        <div id="adminProfileMessage" style="display: none; padding: 10px; border-radius: 6px; margin-top: 15px;"></div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" id="closeAdminModalBtn">Cancel</button>
                        <button class="btn btn-primary" id="saveAdminProfileBtn">
                            <i class="fas fa-save"></i> Save Changes
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        this.modal = document.getElementById('adminProfileModal');
        
        const closeBtn = this.modal.querySelector('.close-btn');
        const closeModalBtn = document.getElementById('closeAdminModalBtn');
        
        if (closeBtn) closeBtn.onclick = () => this.hide();
        if (closeModalBtn) closeModalBtn.onclick = () => this.hide();
        
        this.modal.onclick = (e) => {
            if (e.target === this.modal) this.hide();
        };
        
        const saveBtn = document.getElementById('saveAdminProfileBtn');
        if (saveBtn) {
            saveBtn.onclick = () => this.save();
        }
        
        const newPasswordInput = document.getElementById('adminNewPassword');
        if (newPasswordInput) {
            newPasswordInput.addEventListener('input', () => this.checkPasswordStrength());
        }
    }

    checkPasswordStrength() {
        const password = document.getElementById('adminNewPassword').value;
        const strengthDiv = document.getElementById('passwordStrength');
        
        if (!password) {
            strengthDiv.innerHTML = '';
            return;
        }
        
        let strength = 0;
        let message = '';
        let color = '';
        
        if (password.length >= 8) strength++;
        if (password.match(/[a-z]/)) strength++;
        if (password.match(/[A-Z]/)) strength++;
        if (password.match(/[0-9]/)) strength++;
        if (password.match(/[^a-zA-Z0-9]/)) strength++;
        
        if (strength <= 2) {
            message = 'Weak';
            color = '#dc3545';
        } else if (strength <= 4) {
            message = 'Medium';
            color = '#ffc107';
        } else {
            message = 'Strong';
            color = '#28a745';
        }
        
        strengthDiv.innerHTML = `<span style="color: ${color};">Password Strength: ${message}</span>`;
    }

    show() {
        if (!this.modal) {
            this.render();
        }
        
        this.modal = document.getElementById('adminProfileModal');
        if (!this.modal) return;
        
        const currentUsername = sessionStorage.getItem('username') || 'Admin';
        
        document.getElementById('adminUsername').value = currentUsername;
        document.getElementById('adminCurrentPassword').value = '';
        document.getElementById('adminNewPassword').value = '';
        document.getElementById('adminConfirmPassword').value = '';
        
        const messageDiv = document.getElementById('adminProfileMessage');
        if (messageDiv) {
            messageDiv.style.display = 'none';
            messageDiv.innerHTML = '';
        }
        
        const strengthDiv = document.getElementById('passwordStrength');
        if (strengthDiv) strengthDiv.innerHTML = '';
        
        this.modal.classList.add('show');
    }

    async save() {
        const username = document.getElementById('adminUsername').value.trim();
        const currentPassword = document.getElementById('adminCurrentPassword').value;
        const newPassword = document.getElementById('adminNewPassword').value;
        const confirmPassword = document.getElementById('adminConfirmPassword').value;
        
        if (!username) {
            this.showMessage('Username is required', 'error');
            return;
        }
        
        if (newPassword) {
            if (!currentPassword) {
                this.showMessage('Current password is required to change password', 'error');
                return;
            }
            
            if (newPassword !== confirmPassword) {
                this.showMessage('New passwords do not match', 'error');
                return;
            }
            
            if (newPassword.length < 6) {
                this.showMessage('New password must be at least 6 characters', 'error');
                return;
            }
        }
        
        try {
            const token = localStorage.getItem('resqmesh_token');
            
            if (!token) {
                this.showMessage('Not authenticated. Please login again.', 'error');
                return;
            }
            
            const updateData = {
                username: username
            };
            
            if (newPassword) {
                updateData.currentPassword = currentPassword;
                updateData.newPassword = newPassword;
            }
            
            const response = await fetch('http://localhost:5000/api/auth/update-profile', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(updateData)
            });
            
            if (response.ok) {
                const data = await response.json();
                
                // Update session storage
                sessionStorage.setItem('username', username);
                
                // Update stored user data
                const userData = JSON.parse(localStorage.getItem('resqmesh_user') || '{}');
                userData.username = username;
                localStorage.setItem('resqmesh_user', JSON.stringify(userData));
                
                this.showMessage(' Profile updated successfully!', 'success');
                
                // Update header username
                const usernameSpan = document.querySelector('.profile-icon .username');
                if (usernameSpan) {
                    usernameSpan.textContent = username;
                }
                
                setTimeout(() => {
                    this.hide();
                    if (window.showToast) {
                        window.showToast('Profile updated!', 'success');
                    }
                }, 1500);
            } else {
                const error = await response.json();
                this.showMessage(error.error || 'Failed to update profile', 'error');
            }
        } catch (error) {
            console.error('Error updating profile:', error);
            this.showMessage('Network error. Please try again.', 'error');
        }
    }

    showMessage(message, type) {
        const messageDiv = document.getElementById('adminProfileMessage');
        if (messageDiv) {
            messageDiv.style.display = 'block';
            messageDiv.style.backgroundColor = type === 'error' ? 'rgba(220, 53, 69, 0.1)' : 'rgba(40, 167, 69, 0.1)';
            messageDiv.style.color = type === 'error' ? '#dc3545' : '#28a745';
            messageDiv.style.border = `1px solid ${type === 'error' ? '#dc3545' : '#28a745'}`;
            messageDiv.innerHTML = message;
            
            setTimeout(() => {
                messageDiv.style.display = 'none';
            }, 3000);
        }
    }

    hide() {
        if (this.modal) {
            this.modal.classList.remove('show');
        }
    }
}