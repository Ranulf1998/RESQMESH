import { AdminProfile } from './adminProfile.js';

export class Header {
    constructor() {
        this.adminProfile = new AdminProfile();
    }

    render() {
        this.adminProfile.render();
        
        const username = sessionStorage.getItem('username') || 'Admin';
        
        const html = `
            <div class="header">
                <div class="header-title">Dashboard</div>
                <div class="header-actions">
                    <div class="profile-menu">
                        <div class="profile-icon" id="profileToggle">
                            <i class="fas fa-user-circle"></i>
                            <span class="username">${username}</span>
                            <i class="fas fa-chevron-down"></i>
                        </div>
                        <div class="profile-dropdown" id="profileDropdown">
                            <div class="profile-header">
                                <i class="fas fa-user-circle"></i>
                                <div class="profile-info">
                                    <div class="profile-name">${username}</div>
                                    <div class="profile-role">Administrator</div>
                                </div>
                            </div>
                            <div class="dropdown-divider"></div>
                            <a href="#" class="dropdown-item" id="profileMenuItem">
                                <i class="fas fa-id-card"></i> My Profile
                            </a>
                            <a href="#settings" class="dropdown-item" onclick="window.app.loadPage('settings')">
                                <i class="fas fa-cog"></i> Settings
                            </a>
                            <div class="dropdown-divider"></div>
                            <a href="#" class="dropdown-item logout" onclick="window.app.logout()">
                                <i class="fas fa-sign-out-alt"></i> Logout
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.getElementById('header').innerHTML = html;
        this.attachProfileMenuListeners();
    }

    attachProfileMenuListeners() {
        const profileToggle = document.getElementById('profileToggle');
        const profileDropdown = document.getElementById('profileDropdown');
        const profileMenuItem = document.getElementById('profileMenuItem');

        if (profileToggle && profileDropdown) {
            profileToggle.addEventListener('click', (e) => {
                e.stopPropagation();
                profileDropdown.classList.toggle('show');
            });

            document.addEventListener('click', (e) => {
                if (!profileToggle.contains(e.target) && !profileDropdown.contains(e.target)) {
                    profileDropdown.classList.remove('show');
                }
            });

            profileDropdown.addEventListener('click', (e) => {
                e.stopPropagation();
            });
        }
        
        // Add profile menu click handler
        if (profileMenuItem) {
            profileMenuItem.addEventListener('click', (e) => {
                e.preventDefault();
                profileDropdown.classList.remove('show');
                this.adminProfile.show();
            });
        }
    }
}