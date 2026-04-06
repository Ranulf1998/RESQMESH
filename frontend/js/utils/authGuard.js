// Authentication Guard - Protects routes and checks permissions
class AuthGuard {
    constructor() {
        this.publicRoutes = ['/pages/login.html', '/pages/forgot-password.html'];
    }

    // Check if user is authenticated
    isAuthenticated() {
        const token = localStorage.getItem('resqmesh_token');
        return !!token;
    }

    // Get current user
    getCurrentUser() {
        const user = localStorage.getItem('resqmesh_user');
        return user ? JSON.parse(user) : null;
    }

    // Check if user has specific role
    hasRole(role) {
        const user = this.getCurrentUser();
        return user && user.role === role;
    }

    // Check if user has any of the specified roles
    hasAnyRole(roles) {
        const user = this.getCurrentUser();
        return user && roles.includes(user.role);
    }

    // Check if user has permission
    hasPermission(permission) {
        const user = this.getCurrentUser();
        if (!user) return false;
        
        const permissions = {
            admin: ['view_all', 'edit_all', 'delete_all', 'manage_users', 'manage_settings'],
            operator: ['view_all', 'edit_emergencies', 'assign_teams', 'view_reports'],
            viewer: ['view_all']
        };
        
        const userPermissions = permissions[user.role] || [];
        return userPermissions.includes(permission);
    }

    // Protect route
    protectRoute() {
        const currentPath = window.location.pathname;
        
        // Skip protection for public routes
        if (this.publicRoutes.includes(currentPath)) {
            return true;
        }
        
        // Check authentication
        if (!this.isAuthenticated()) {
            window.location.href = '/pages/login.html';
            return false;
        }
        
        return true;
    }

    // Redirect to login if not authenticated
    redirectToLogin() {
        if (!this.isAuthenticated()) {
            window.location.href = '/pages/login.html';
            return false;
        }
        return true;
    }

    // Redirect based on role
    redirectBasedOnRole() {
        const user = this.getCurrentUser();
        if (!user) {
            window.location.href = '/pages/login.html';
            return;
        }
        
        // Admin goes to dashboard
        if (user.role === 'admin') {
            window.location.hash = 'dashboard';
        }
        // Operator goes to emergencies
        else if (user.role === 'operator') {
            window.location.hash = 'emergencies';
        }
        // Viewer goes to dashboard (read-only)
        else {
            window.location.hash = 'dashboard';
        }
    }

    // Logout
    logout() {
        localStorage.removeItem('resqmesh_token');
        localStorage.removeItem('resqmesh_user');
        window.location.href = '/pages/login.html';
    }

    // Check if route requires admin
    requireAdmin() {
        if (!this.isAuthenticated()) {
            window.location.href = '/pages/login.html';
            return false;
        }
        
        if (!this.hasRole('admin')) {
            window.location.hash = 'dashboard';
            if (window.showToast) {
                window.showToast('Access denied. Admin privileges required.', 'error');
            }
            return false;
        }
        
        return true;
    }

    // Check if route requires operator or admin
    requireOperator() {
        if (!this.isAuthenticated()) {
            window.location.href = '/pages/login.html';
            return false;
        }
        
        if (!this.hasAnyRole(['admin', 'operator'])) {
            window.location.hash = 'dashboard';
            if (window.showToast) {
                window.showToast('Access denied. Operator privileges required.', 'error');
            }
            return false;
        }
        
        return true;
    }

    // Initialize auth guard
    init() {
        // Protect all routes except public ones
        this.protectRoute();
        
        // Set up route change listener
        window.addEventListener('hashchange', () => {
            this.checkRoutePermission();
        });
    }

    checkRoutePermission() {
        const hash = window.location.hash.slice(1);
        
        // Check route permissions
        const adminRoutes = ['settings', 'users'];
        const operatorRoutes = ['emergencies', 'assignments'];
        
        if (adminRoutes.includes(hash) && !this.hasRole('admin')) {
            window.location.hash = 'dashboard';
            if (window.showToast) {
                window.showToast('Access denied. Admin privileges required.', 'error');
            }
        } else if (operatorRoutes.includes(hash) && !this.hasAnyRole(['admin', 'operator'])) {
            window.location.hash = 'dashboard';
            if (window.showToast) {
                window.showToast('Access denied. Operator privileges required.', 'error');
            }
        }
    }
}

// Create global instance
window.authGuard = new AuthGuard();