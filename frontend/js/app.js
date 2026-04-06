import { Sidebar } from './components/sidebar.js';
import { Header } from './components/header.js';
import { NotificationBell } from './components/notificationBell.js';

class App {
    constructor() {
        this.currentPage = 'dashboard';
        this.currentController = null;
        this.isInitialized = false;
        this.servicesReady = false;
        this.checkLogin();
    }

    async checkLogin() {
        const token = localStorage.getItem('resqmesh_token');
        const user = localStorage.getItem('resqmesh_user');
        
        if (token && user) {
            try {
                if (window.api) {
                    const isValid = await window.api.verifyToken();
                    if (isValid) {
                        await this.init();
                        return;
                    }
                }
            } catch (error) {
                console.log('Token verification failed');
                localStorage.removeItem('resqmesh_token');
                localStorage.removeItem('resqmesh_user');
            }
        }
        
        this.showLoginPage();
    }

    showLoginPage() {
        const appElement = document.querySelector('.app');
        if (appElement) {
            appElement.style.display = 'none';
        }
        
        if (document.querySelector('.login-container')) {
            return;
        }
        
        const loginContainer = document.createElement('div');
        loginContainer.className = 'login-container';
        loginContainer.innerHTML = `
            <div class="login-box">
                <div class="login-header">
                    <i class="fas fa-broadcast-tower"></i>
                    <h1>ResQMesh</h1>
                    <p class="subtitle">CDRRMO Command Center</p>
                </div>
                
                <form class="login-form" id="login-form">
                    <div class="form-group">
                        <label for="username">Username</label>
                        <div class="input-group">
                            <i class="fas fa-user"></i>
                            <input type="text" id="username" placeholder="Enter username" autocomplete="username">
                        </div>
                    </div>
                    
                    <div class="form-group">
                        <label for="password">Password</label>
                        <div class="input-group">
                            <i class="fas fa-lock"></i>
                            <input type="password" id="password" placeholder="Enter password" autocomplete="current-password">
                        </div>
                    </div>
                    
                    <div class="form-options">
                        <label class="remember-me">
                            <input type="checkbox" id="remember-me"> Remember me
                        </label>
                        <a href="#" class="forgot-password">Forgot password?</a>
                    </div>
                    
                    <button type="submit" class="btn-login" id="login-btn">
                        <i class="fas fa-sign-in-alt"></i> Login
                    </button>
                </form>
                
                <div class="login-footer">
                    <p>ResQMesh v2.0.0 | Cloud Sync Enabled</p>
                    <p>© 2024 CDRRMO Valencia City</p>
                </div>
            </div>
        `;
        
        document.body.prepend(loginContainer);
        
        document.getElementById('login-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.handleLogin();
        });
    }

    async handleLogin() {
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;
        const rememberMe = document.getElementById('remember-me')?.checked || false;
        
        if (!username || !password) {
            this.showToast('Please enter username and password', 'warning');
            return;
        }
        
        const loginBtn = document.getElementById('login-btn');
        const originalText = loginBtn.innerHTML;
        loginBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Logging in...';
        loginBtn.disabled = true;
        
        try {
            if (!window.api) {
                throw new Error('API service not available. Make sure backend is running.');
            }
            
            const response = await window.api.login(username, password);
            
            if (response.token) {
                if (response.user.role !== 'admin') {
                    this.showToast('Access denied. Only administrators can access the web dashboard.', 'error');
                    loginBtn.innerHTML = originalText;
                    loginBtn.disabled = false;
                    return;
                }
                
                localStorage.setItem('resqmesh_token', response.token);
                localStorage.setItem('resqmesh_user', JSON.stringify(response.user));
                
                if (rememberMe) {
                    localStorage.setItem('remember_me', 'true');
                }
                
                sessionStorage.setItem('isLoggedIn', 'true');
                const displayName = response.user.username || response.user.first_name || username;
                sessionStorage.setItem('username', displayName);
                
                this.showToast('Login successful!', 'success');
                
                const loginContainer = document.querySelector('.login-container');
                if (loginContainer) {
                    loginContainer.remove();
                }
                
                const appElement = document.querySelector('.app');
                if (appElement) {
                    appElement.style.display = 'flex';
                }
                
                await this.init();
            } else {
                this.showToast('Invalid username or password', 'error');
                loginBtn.innerHTML = originalText;
                loginBtn.disabled = false;
            }
            
        } catch (error) {
            console.error('Login error:', error);
            this.showToast('Login failed: ' + error.message, 'error');
            loginBtn.innerHTML = originalText;
            loginBtn.disabled = false;
        }
    }

    async init() {
        if (this.isInitialized) return;
        
        console.log('App initializing with cloud services...');
        
        this.showLoading(true);
        
        try {
            await this.initServices();
            await new Promise(resolve => setTimeout(resolve, 500));
            await this.loadUIComponents();
            
            // Setup auto refresh after mutations
            this.setupAutoRefresh();
            
            const initialPage = window.location.hash.slice(1) || 'dashboard';
            await this.loadPage(initialPage);
            
            this.setupNavigation();
            
            this.isInitialized = true;
            console.log('✅ App initialized successfully');
            
        } catch (error) {
            console.error('App initialization error:', error);
            this.showToast('Failed to initialize application', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    setupAutoRefresh() {
        // Intercept fetch requests to auto-refresh after mutations
        const originalFetch = window.fetch;
        const self = this;
        
        window.fetch = async (...args) => {
            const response = await originalFetch(...args);
            
            // Check if this is a mutation request (POST, PUT, DELETE, PATCH)
            const method = args[1]?.method || 'GET';
            const url = args[0];
            
            if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(method) && response.ok) {
                console.log(`🔄 Mutation detected: ${method} ${url}`);
                
                // Wait a bit for server to process
                setTimeout(() => {
                    self.refreshAllControllers();
                }, 300);
            }
            
            return response;
        };
    }

    refreshAllControllers() {
        console.log('🔄 Auto-refreshing all controllers...');
        
        // Refresh emergencies
        if (window.emergenciesController && window.emergenciesController.loadDistressSignals) {
            window.emergenciesController.loadDistressSignals(true);
        }
        
        // Refresh assignments
        if (window.assignmentsController && window.assignmentsController.loadAssignments) {
            window.assignmentsController.loadAssignments(true);
        }
        
        // Refresh rescue teams
        if (window.rescueTeamController && window.rescueTeamController.loadTeamsAndMembers) {
            window.rescueTeamController.loadTeamsAndMembers(true);
        }
        
        // Refresh nodes
        if (window.nodesController && window.nodesController.loadNodes) {
            window.nodesController.loadNodes(true);
        }
        
        // Refresh dashboard
        if (window.dashboardController && window.dashboardController.loadDashboardData) {
            window.dashboardController.loadDashboardData(true);
        }
    }

    async initServices() {
        console.log('Initializing services...');
        
        if (window.api) {
            if (typeof window.api.init === 'function') {
                window.api.init();
            }
            console.log('✅ API Service initialized');
        } else {
            console.warn('⚠️ API Service not found');
        }
        
        if (window.webSocketService) {
            if (typeof window.webSocketService.init === 'function') {
                window.webSocketService.init();
            }
            console.log('✅ WebSocket Service initialized');
        } else {
            console.warn('⚠️ WebSocket Service not found');
        }
        
        if (window.authGuard) {
            if (typeof window.authGuard.init === 'function') {
                window.authGuard.init();
            }
            console.log('✅ Auth Guard initialized');
        }
        
        this.servicesReady = true;
    }

    async loadUIComponents() {
        console.log('Loading UI components...');
        
        const sidebar = new Sidebar();
        sidebar.render();
        
        const header = new Header();
        header.render();
        
        await new Promise(resolve => setTimeout(resolve, 100));
        
        try {
            const notificationBell = new NotificationBell();
            console.log('✅ Notification Bell created');
        } catch (error) {
            console.warn('Notification Bell error:', error);
        }
    }

    setupNavigation() {
        const isModalOpen = () => {
            const modals = document.querySelectorAll('.modal.show, .modal[style*="display: flex"]');
            return modals.length > 0;
        };
        
        window.addEventListener('hashchange', () => {
            if (isModalOpen()) {
                console.log('Modal open, ignoring hash change');
                return;
            }
            const page = window.location.hash.slice(1) || 'dashboard';
            this.loadPage(page);
        });
        
        window.addEventListener('cloudSyncComplete', () => {
            if (isModalOpen()) {
                console.log('Modal open, skipping refresh');
                return;
            }
            
            console.log('Cloud sync completed, silent refresh');
            if (this.currentController && this.currentController.silentRefresh) {
                this.currentController.silentRefresh();
            } else if (this.currentController && this.currentController.refresh) {
                this.currentController.refresh(true);
            }
        });
        
        window.addEventListener('websocketMessage', (event) => {
            if (isModalOpen()) {
                console.log('Modal open, skipping refresh');
                return;
            }
            
            const data = event.detail;
            console.log('WebSocket message received:', data.type);
            
            if (this.currentController && this.currentController.silentRefresh) {
                this.currentController.silentRefresh();
            } else if (this.currentController && this.currentController.refresh) {
                this.currentController.refresh(true);
            }
        });
    }

    async loadPage(page) {
        console.log('Loading page:', page);
        
        if (page !== 'login' && !localStorage.getItem('resqmesh_token')) {
            this.showLoginPage();
            return;
        }
        
        if (window.authGuard) {
            if (page === 'settings' && !window.authGuard.hasRole('admin')) {
                this.showToast('Access denied. Admin privileges required.', 'error');
                page = 'dashboard';
                window.location.hash = 'dashboard';
            }
        }
        
        try {
            window.location.hash = page;
            
            const res = await fetch(`pages/${page}.html`);
            if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
            
            const html = await res.text();
            const contentElement = document.getElementById('content');
            if (contentElement) {
                contentElement.innerHTML = html;
            }
            
            await new Promise(resolve => setTimeout(resolve, 100));
            
            if (this.currentController) {
                if (this.currentController.destroy) {
                    this.currentController.destroy();
                }
                this.currentController = null;
            }
            
            const pageTitles = {
                'dashboard': 'Command Dashboard',
                'emergencies': 'Emergency Incidents',
                'assignments': 'Rescue Assignments',
                'rescue-team': 'Rescue Teams',
                'nodes': 'Mesh Network Nodes',
                'settings': 'System Settings'
            };
            
            const headerTitle = document.querySelector('.header-title');
            if (headerTitle) {
                headerTitle.textContent = pageTitles[page] || page.charAt(0).toUpperCase() + page.slice(1).replace('-', ' ');
            }
            document.title = `ResQMesh | ${pageTitles[page] || page}`;
            
            this.updateSidebarActive(page);
            
            if (page === 'nodes') {
                try {
                    await new Promise(resolve => setTimeout(resolve, 50));
                    const nodesTable = document.getElementById('nodes-table-body');
                    if (!nodesTable) {
                        console.warn('Nodes table not found, skipping controller initialization');
                        return;
                    }
                    
                    const module = await import(`./controllers/nodes.js`);
                    if (module.default) {
                        this.currentController = new module.default();
                        window.app.currentController = this.currentController;
                        window.nodesController = this.currentController;
                        console.log(`✅ Controller loaded for nodes`);
                    }
                } catch (controllerError) {
                    console.log(`No controller for nodes:`, controllerError.message);
                }
            } else if (['dashboard', 'emergencies', 'assignments', 'rescue-team', 'settings'].includes(page)) {
                try {
                    const module = await import(`./controllers/${page}.js`);
                    if (module.default) {
                        this.currentController = new module.default();
                        window.app.currentController = this.currentController;
                        const controllerName = page.replace(/-/g, '');
                        window[`${controllerName}Controller`] = this.currentController;
                        console.log(`✅ Controller loaded for ${page} (window.${controllerName}Controller)`);
                    }
                } catch (controllerError) {
                    console.log(`No controller for ${page}:`, controllerError.message);
                }
            }
            
        } catch (error) {
            console.error('Page load error:', error);
            const contentElement = document.getElementById('content');
            if (contentElement) {
                contentElement.innerHTML = `
                    <div class="error-container" style="text-align: center; padding: 50px;">
                        <i class="fas fa-exclamation-triangle" style="font-size: 48px; color: var(--danger);"></i>
                        <h2>Error Loading Page</h2>
                        <p>${error.message}</p>
                        <button class="btn btn-primary" onclick="window.location.reload()">
                            <i class="fas fa-sync-alt"></i> Refresh
                        </button>
                    </div>
                `;
            }
        }
    }

    updateSidebarActive(page) {
        document.querySelectorAll('.sidebar-nav a').forEach(link => {
            link.classList.remove('active');
        });
        
        const activeLink = document.querySelector(`.sidebar-nav a[data-page="${page}"]`);
        if (activeLink) {
            activeLink.classList.add('active');
        }
    }

    logout() {
        console.log('Logging out...');
        
        localStorage.removeItem('resqmesh_token');
        localStorage.removeItem('resqmesh_user');
        localStorage.removeItem('remember_me');
        
        sessionStorage.removeItem('isLoggedIn');
        sessionStorage.removeItem('username');
        
        if (window.webSocketService && window.webSocketService.disconnect) {
            window.webSocketService.disconnect();
        }
        
        this.isInitialized = false;
        this.servicesReady = false;
        
        const appElement = document.querySelector('.app');
        if (appElement) {
            appElement.style.display = 'none';
        }
        
        const existingLogin = document.querySelector('.login-container');
        if (existingLogin) {
            existingLogin.remove();
        }
        
        this.showLoginPage();
        this.showToast('Logged out successfully', 'info');
    }

    showToast(message, type = 'info') {
        if (window.showToast) {
            window.showToast(message, type);
        } else {
            const toast = document.createElement('div');
            toast.className = `toast toast-${type}`;
            toast.textContent = message;
            toast.style.cssText = `
                position: fixed;
                bottom: 20px;
                right: 20px;
                padding: 12px 20px;
                background: white;
                border-left: 4px solid ${type === 'error' ? '#dc3545' : type === 'success' ? '#28a745' : '#ffc107'};
                border-radius: 4px;
                box-shadow: 0 2px 10px rgba(0,0,0,0.1);
                z-index: 10000;
            `;
            document.body.appendChild(toast);
            setTimeout(() => toast.remove(), 3000);
        }
    }

    showLoading(show) {
        let loader = document.getElementById('app-loader');
        if (show && !loader) {
            loader = document.createElement('div');
            loader.id = 'app-loader';
            loader.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0,0,0,0.7);
                display: flex;
                justify-content: center;
                align-items: center;
                z-index: 9999;
            `;
            loader.innerHTML = `
                <div class="spinner" style="width: 50px; height: 50px; border: 3px solid #fff; border-top-color: var(--primary); border-radius: 50%; animation: spin 1s linear infinite;"></div>
            `;
            document.body.appendChild(loader);
        } else if (!show && loader) {
            loader.remove();
        }
    }

    navigateTo(page) {
        this.loadPage(page);
    }

    refreshCurrentPage() {
        if (this.currentController && this.currentController.refresh) {
            this.currentController.refresh();
        }
    }
}

const app = new App();
window.app = app;

export default app;