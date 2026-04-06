// Notification Bell Component - Distress Signals, Assignments & Resolutions
export class NotificationBell {
    constructor() {
        if (NotificationBell.instance) {
            return NotificationBell.instance;
        }
        NotificationBell.instance = this;
        
        this.notifications = [];
        this.unreadCount = 0;
        this.initialized = false;
        
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.init());
        } else {
            this.init();
        }
        
        return this;
    }

    render() {
        this.init();
        return this;
    }

    init() {
        if (this.initialized) return;
        
        const headerActions = document.querySelector('.header-actions');
        if (!headerActions) {
            setTimeout(() => this.init(), 200);
            return;
        }
        
        if (document.querySelector('.notification-bell')) {
            this.initialized = true;
            return;
        }
        
        this.initialized = true;
        this.loadNotifications();
        this.createBellHTML();
        this.attachEventListeners();
        this.setupWebSocketListener();
        this.updateBadge();
    }

    createBellHTML() {
        const headerActions = document.querySelector('.header-actions');
        if (!headerActions) return;
        
        const bellHTML = `
            <div class="notification-bell" id="notificationBell">
                <i class="fas fa-bell"></i>
                <span class="badge" id="notificationBadge">0</span>
                <div class="notification-dropdown" id="notificationDropdown">
                    <div class="notification-header">
                        <h3>Notifications</h3>
                        <span class="mark-read" id="clearAllNotifications">Clear all</span>
                    </div>
                    <div class="notification-list" id="notificationList">
                        <div class="notification-empty">
                            <i class="fas fa-bell-slash"></i>
                            <p>No notifications</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        headerActions.insertAdjacentHTML('afterbegin', bellHTML);
    }

    loadNotifications() {
        const saved = localStorage.getItem('resqmesh_notifications');
        if (saved) {
            try {
                this.notifications = JSON.parse(saved);
                this.unreadCount = this.notifications.filter(n => !n.read).length;
            } catch (e) {
                this.notifications = [];
                this.unreadCount = 0;
            }
        }
    }

    saveNotifications() {
        if (this.notifications.length > 50) {
            this.notifications = this.notifications.slice(0, 50);
        }
        localStorage.setItem('resqmesh_notifications', JSON.stringify(this.notifications));
    }

    renderNotifications() {
        if (this.notifications.length === 0) {
            return `
                <div class="notification-empty">
                    <i class="fas fa-bell-slash"></i>
                    <p>No notifications</p>
                </div>
            `;
        }
        
        return this.notifications.slice(0, 20).map(n => `
            <div class="notification-item ${n.read ? '' : 'unread'}" data-id="${n.id}">
                <div class="notification-content">
                    <div class="title">${this.escapeHtml(n.title)}</div>
                    <div class="message">${this.escapeHtml(n.message)}</div>
                    <div class="time">${this.formatTime(n.timestamp)}</div>
                </div>
                <button class="notification-delete" data-id="${n.id}">×</button>
            </div>
        `).join('');
    }

    formatTime(timestamp) {
        if (!timestamp) return 'Just now';
        const diff = Math.floor((Date.now() - new Date(timestamp)) / 60000);
        if (diff < 1) return 'Now';
        if (diff < 60) return `${diff}m`;
        if (diff < 1440) return `${Math.floor(diff / 60)}h`;
        return `${Math.floor(diff / 1440)}d`;
    }

    attachEventListeners() {
        const bell = document.getElementById('notificationBell');
        const dropdown = document.getElementById('notificationDropdown');
        const clearBtn = document.getElementById('clearAllNotifications');
        
        if (bell) {
            bell.addEventListener('click', (e) => {
                e.stopPropagation();
                dropdown.classList.toggle('show');
                if (dropdown.classList.contains('show') && this.unreadCount > 0) {
                    this.markAllAsRead();
                }
            });
        }
        
        document.addEventListener('click', () => {
            if (dropdown) dropdown.classList.remove('show');
        });
        
        if (clearBtn) {
            clearBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.clearAll();
            });
        }
        
        const list = document.getElementById('notificationList');
        if (list) {
            list.addEventListener('click', (e) => {
                const deleteBtn = e.target.closest('.notification-delete');
                if (deleteBtn) {
                    e.stopPropagation();
                    const id = parseInt(deleteBtn.dataset.id);
                    this.removeNotification(id);
                    return;
                }
                
                const item = e.target.closest('.notification-item');
                if (item) {
                    const id = parseInt(item.dataset.id);
                    this.handleClick(id);
                }
            });
        }
    }

    setupWebSocketListener() {
        window.addEventListener('websocketMessage', (event) => {
            const data = event.detail;
            this.handleMessage(data);
        });
    }

    handleMessage(data) {
        let title = '', message = '', type = 'info';
        
        switch (data.type) {
            case 'NEW_DISTRESS_SIGNAL':
                title = ' New Distress Signal';
                message = `${data.signal?.reason || 'Emergency'} reported by ${data.signal?.name || 'Anonymous'}`;
                type = 'emergency';
                break;
            case 'ASSIGNMENT_CREATED':
                title = ' Team Dispatched';
                message = `${data.assignment?.team_name || 'A rescue team'} has been dispatched to the emergency`;
                type = 'assignment';
                break;
            case 'MISSION_COMPLETE':
                title = ' Mission Resolved';
                message = `Mission #${data.assignment?.id} has been successfully completed and resolved`;
                type = 'success';
                break;
            default:
                return; // Ignore other message types
        }
        
        this.add({ title, message, type });
        
        // Show toast for emergencies only (or all if you prefer)
        if (type === 'emergency') {
            this.showToast(message, 'error');
        } else if (type === 'assignment') {
            this.showToast(message, 'info');
        } else if (type === 'success') {
            this.showToast(message, 'success');
        }
    }

    add(notification) {
        const newNotif = {
            id: Date.now(),
            title: notification.title,
            message: notification.message,
            type: notification.type,
            timestamp: new Date().toISOString(),
            read: false
        };
        
        this.notifications.unshift(newNotif);
        this.unreadCount++;
        this.saveNotifications();
        this.updateBadge();
        this.refreshDropdown();
        this.animateBell();
    }

    animateBell() {
        const bell = document.getElementById('notificationBell');
        if (bell) {
            bell.classList.add('ring');
            setTimeout(() => bell.classList.remove('ring'), 500);
        }
    }

    markAllAsRead() {
        this.notifications.forEach(n => n.read = true);
        this.unreadCount = 0;
        this.saveNotifications();
        this.updateBadge();
        this.refreshDropdown();
    }

    removeNotification(id) {
        const index = this.notifications.findIndex(n => n.id === id);
        if (index !== -1) {
            if (!this.notifications[index].read) this.unreadCount--;
            this.notifications.splice(index, 1);
            this.saveNotifications();
            this.updateBadge();
            this.refreshDropdown();
        }
    }

    clearAll() {
        this.notifications = [];
        this.unreadCount = 0;
        this.saveNotifications();
        this.updateBadge();
        this.refreshDropdown();
    }

    updateBadge() {
        const badge = document.getElementById('notificationBadge');
        if (badge) {
            const displayCount = this.unreadCount > 99 ? '99+' : this.unreadCount;
            badge.textContent = displayCount;
            badge.style.display = this.unreadCount > 0 ? 'inline-block' : 'none';
        }
    }

    refreshDropdown() {
        const list = document.getElementById('notificationList');
        if (list) {
            list.innerHTML = this.renderNotifications();
        }
    }

    handleClick(id) {
        const notif = this.notifications.find(n => n.id === id);
        if (notif && !notif.read) {
            notif.read = true;
            this.unreadCount--;
            this.saveNotifications();
            this.updateBadge();
            this.refreshDropdown();
        }
        
        // Navigate based on notification type
        if (notif?.type === 'emergency') {
            window.location.hash = 'emergencies';
        } else if (notif?.type === 'assignment') {
            window.location.hash = 'assignments';
        } else if (notif?.type === 'success') {
            window.location.hash = 'assignments';
        }
        
        const dropdown = document.getElementById('notificationDropdown');
        if (dropdown) dropdown.classList.remove('show');
    }

    showToast(message, type = 'info') {
        if (window.showToast) {
            window.showToast(message, type);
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

// Create instance
export const notificationBell = new NotificationBell();

// Global access
if (typeof window !== 'undefined') {
    window.notificationBell = notificationBell;
}

export default notificationBell;