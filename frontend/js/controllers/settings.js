export default class SettingsController {
    constructor() {
        console.log('Settings controller loading...');
        this.init();
    }

    init() {
        this.setupTabs();
        this.loadSettings();
        this.loadCurrentUser();
        this.setupEventListeners();
    }

    setupTabs() {
        const navLinks = document.querySelectorAll('.settings-nav-link');
        
        navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const tabName = link.dataset.tab;
                
                navLinks.forEach(l => l.classList.remove('active'));
                link.classList.add('active');
                
                document.querySelectorAll('.settings-section').forEach(section => {
                    section.classList.remove('active');
                });
                document.getElementById(tabName).classList.add('active');
            });
        });
    }

    loadSettings() {
        console.log('Loading settings from localStorage...');
        
        try {
            // Load from localStorage
            const savedSettings = localStorage.getItem('resqmesh_settings');
            
            if (savedSettings) {
                const settings = JSON.parse(savedSettings);
                this.populateSettingsForm(settings);
                console.log('Settings loaded');
            } else {
                console.log('No saved settings, using defaults');
                this.loadDefaultSettings();
            }
            
        } catch (error) {
            console.error('Error loading settings:', error);
            this.loadDefaultSettings();
        }
    }

    populateSettingsForm(settings) {
        // General Settings
        const centerName = document.getElementById('center-name');
        const centerLocation = document.getElementById('center-location');
        const timezone = document.getElementById('timezone');
        const autoRefresh = document.getElementById('auto-refresh');
        const compactView = document.getElementById('compact-view');
        
        if (centerName) centerName.value = settings.centerName || '';
        if (centerLocation) centerLocation.value = settings.centerLocation || '';
        if (timezone) timezone.value = settings.timezone || 'Asia/Manila';
        if (autoRefresh) autoRefresh.checked = settings.autoRefresh ?? true;
        if (compactView) compactView.checked = settings.compactView ?? false;
        
        // Network Settings
        const networkSsid = document.getElementById('network-ssid');
        const networkChannel = document.getElementById('network-channel');
        const updateInterval = document.getElementById('update-interval');
        
        if (networkSsid) networkSsid.value = settings.networkSsid || '';
        if (networkChannel) networkChannel.value = settings.networkChannel || '1';
        if (updateInterval) updateInterval.value = settings.updateInterval || '30';
        
        // Security Settings
        const sessionTimeout = document.getElementById('session-timeout');
        const passwordPolicy = document.getElementById('password-policy');
        const twoFactor = document.getElementById('two-factor');
        const ipRestriction = document.getElementById('ip-restriction');
        
        if (sessionTimeout) sessionTimeout.value = settings.sessionTimeout || '30';
        if (passwordPolicy) passwordPolicy.value = settings.passwordPolicy || 'medium';
        if (twoFactor) twoFactor.checked = settings.twoFactor ?? false;
        if (ipRestriction) ipRestriction.checked = settings.ipRestriction ?? false;
        
        // Access Level
        const accessLevel = settings.accessLevel || 'admin';
        const radioButton = document.querySelector(`input[name="access"][value="${accessLevel}"]`);
        if (radioButton) radioButton.checked = true;
        
        // Apply settings to the app
        this.applySettings(settings);
    }

    applySettings(settings) {
        // Apply auto-refresh setting
        if (settings.autoRefresh !== undefined) {
            if (settings.autoRefresh) {
                this.startAutoRefresh();
            } else {
                this.stopAutoRefresh();
            }
        }
        
        // Apply compact view
        if (settings.compactView) {
            document.body.classList.add('compact-view');
        } else {
            document.body.classList.remove('compact-view');
        }
        
        // Apply theme if exists
        if (settings.theme) {
            document.body.setAttribute('data-theme', settings.theme);
        }
    }

    startAutoRefresh() {
        if (this.refreshInterval) {
            clearInterval(this.refreshInterval);
        }
        
        const interval = parseInt(document.getElementById('update-interval')?.value) || 30;
        this.refreshInterval = setInterval(() => {
            console.log('Auto-refreshing data...');
            // Trigger refresh on controllers if they exist
            if (window.dashboardController && window.dashboardController.refresh) {
                window.dashboardController.refresh();
            }
            if (window.emergenciesController && window.emergenciesController.loadDistressSignals) {
                window.emergenciesController.loadDistressSignals();
            }
            if (window.assignmentsController && window.assignmentsController.loadAssignments) {
                window.assignmentsController.loadAssignments();
            }
            if (window.rescueTeamController && window.rescueTeamController.loadTeamsAndMembers) {
                window.rescueTeamController.loadTeamsAndMembers();
            }
            if (window.nodesController && window.nodesController.loadNodes) {
                window.nodesController.loadNodes();
            }
        }, interval * 1000);
    }

    stopAutoRefresh() {
        if (this.refreshInterval) {
            clearInterval(this.refreshInterval);
            this.refreshInterval = null;
        }
    }

    loadDefaultSettings() {
        const centerName = document.getElementById('center-name');
        const centerLocation = document.getElementById('center-location');
        
        if (centerName) centerName.value = 'CDRRMO Valencia City';
        if (centerLocation) centerLocation.value = 'Valencia City, Bukidnon';
        
        const timezone = document.getElementById('timezone');
        if (timezone) timezone.value = 'Asia/Manila';
        
        const autoRefresh = document.getElementById('auto-refresh');
        if (autoRefresh) autoRefresh.checked = true;
        
        const updateInterval = document.getElementById('update-interval');
        if (updateInterval) updateInterval.value = '30';
        
        const sessionTimeout = document.getElementById('session-timeout');
        if (sessionTimeout) sessionTimeout.value = '30';
        
        const passwordPolicy = document.getElementById('password-policy');
        if (passwordPolicy) passwordPolicy.value = 'medium';
        
        // Start auto-refresh with default settings
        this.startAutoRefresh();
    }

    loadCurrentUser() {
        // Get current user from sessionStorage
        const username = sessionStorage.getItem('username') || 'Admin';
        const userRole = 'Administrator'; // Since we don't have roles in localStorage
        
        // Display current user in the user list
        const tbody = document.getElementById('users-table-body');
        if (tbody) {
            tbody.innerHTML = `
                <tr>
                    <td>${this.escapeHtml(username)}</td>
                    <td>${userRole}</td>
                    <td><span class="badge active">Active</span></td>
                    <td>Current Session</td>
                    <td class="actions">
                        <button class="btn-icon" onclick="alert('Change password coming soon')" title="Change Password">
                            <i class="fas fa-key"></i>
                        </button>
                    </td>
                </tr>
            `;
        }
    }

    setupEventListeners() {
        const saveBtn = document.getElementById('save-settings');
        const cancelBtn = document.getElementById('cancel-settings');
        const copyBtn = document.querySelector('.copy-btn');
        const testConnectionBtn = document.getElementById('test-connection');
        const syncNowBtn = document.getElementById('sync-now');
        
        if (saveBtn) {
            saveBtn.addEventListener('click', () => this.saveSettings());
        }
        
        if (cancelBtn) {
            cancelBtn.addEventListener('click', () => this.cancelSettings());
        }
        
        if (copyBtn) {
            copyBtn.addEventListener('click', () => this.copyApiKey());
        }
        
        if (testConnectionBtn) {
            testConnectionBtn.addEventListener('click', () => this.testConnection());
        }
        
        if (syncNowBtn) {
            syncNowBtn.addEventListener('click', () => this.syncNow());
        }
    }

    saveSettings() {
        console.log('Saving settings to localStorage...');
        
        const settings = {
            centerName: document.getElementById('center-name')?.value,
            centerLocation: document.getElementById('center-location')?.value,
            timezone: document.getElementById('timezone')?.value,
            autoRefresh: document.getElementById('auto-refresh')?.checked,
            compactView: document.getElementById('compact-view')?.checked,
            networkSsid: document.getElementById('network-ssid')?.value,
            networkChannel: document.getElementById('network-channel')?.value,
            updateInterval: parseInt(document.getElementById('update-interval')?.value) || 30,
            sessionTimeout: parseInt(document.getElementById('session-timeout')?.value) || 30,
            passwordPolicy: document.getElementById('password-policy')?.value,
            twoFactor: document.getElementById('two-factor')?.checked,
            ipRestriction: document.getElementById('ip-restriction')?.checked,
            accessLevel: document.querySelector('input[name="access"]:checked')?.value,
            theme: document.querySelector('input[name="theme"]:checked')?.value || 'light'
        };
        
        // Save to localStorage
        localStorage.setItem('resqmesh_settings', JSON.stringify(settings));
        
        // Apply settings
        this.applySettings(settings);
        
        if (window.showToast) {
            window.showToast(' Settings saved successfully!', 'success');
        } else {
            alert(' Settings saved successfully!');
        }
    }

    cancelSettings() {
        if (confirm('Discard unsaved changes?')) {
            this.loadSettings();
        }
    }

    copyApiKey() {
        // Generate a simple API key for demo
        const apiKey = 'demo_' + Math.random().toString(36).substring(2, 15);
        
        navigator.clipboard.writeText(apiKey)
            .then(() => {
                if (window.showToast) {
                    window.showToast(' API key copied to clipboard!', 'success');
                }
            })
            .catch(() => {
                if (window.showToast) {
                    window.showToast(' Failed to copy API key', 'error');
                }
            });
    }

    testConnection() {
        // Just check if the server is reachable
        fetch('http://localhost:5000/api/health')
            .then(response => response.json())
            .then(data => {
                if (window.showToast) {
                    window.showToast(' Connection successful! Server is online.', 'success');
                }
            })
            .catch(error => {
                console.error('Connection test failed:', error);
                if (window.showToast) {
                    window.showToast(' Server offline. Running in local mode.', 'warning');
                }
            });
    }

    syncNow() {
        if (window.showToast) {
            window.showToast(' Syncing data...', 'info');
        }
        
        // Trigger refresh on all controllers
        if (window.dashboardController && window.dashboardController.refresh) {
            window.dashboardController.refresh();
        }
        if (window.emergenciesController && window.emergenciesController.loadDistressSignals) {
            window.emergenciesController.loadDistressSignals();
        }
        if (window.assignmentsController && window.assignmentsController.loadAssignments) {
            window.assignmentsController.loadAssignments();
        }
        if (window.rescueTeamController && window.rescueTeamController.loadTeamsAndMembers) {
            window.rescueTeamController.loadTeamsAndMembers();
        }
        if (window.nodesController && window.nodesController.loadNodes) {
            window.nodesController.loadNodes();
        }
        
        setTimeout(() => {
            if (window.showToast) {
                window.showToast(' Sync complete!', 'success');
            }
        }, 1000);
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