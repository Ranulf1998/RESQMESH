// Unified API Service - Handles all API communication with offline support
class ApiService {
    constructor() {
        this.baseUrl = 'http://localhost:5000/api';
        this.timeout = 30000;
        this.isOnline = navigator.onLine;
        this.pendingSync = [];
        this.locationCache = new Map(); // Cache for geocoded locations
        this.setupNetworkListeners();
    }

    setupNetworkListeners() {
        window.addEventListener('online', () => {
            this.isOnline = true;
            console.log('Network online, syncing pending data...');
            this.processPendingSync();
            if (window.showToast) {
                window.showToast('Connection restored. Syncing data...', 'success');
            }
        });
        
        window.addEventListener('offline', () => {
            this.isOnline = false;
            console.log('Network offline, using cached data');
            if (window.showToast) {
                window.showToast('Offline mode - using cached data', 'warning');
            }
        });
    }

    getToken() {
        return localStorage.getItem('resqmesh_token');
    }

    getHeaders() {
        const headers = {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        };
        
        const token = this.getToken();
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }
        
        return headers;
    }

    async request(endpoint, options = {}) {
        const url = this.baseUrl + endpoint;
        const config = {
            ...options,
            headers: {
                ...this.getHeaders(),
                ...options.headers
            }
        };

        if (!config.method || config.method === 'GET') {
            config.cache = 'no-store';
        }

        if (!this.isOnline && options.method !== 'GET') {
            return this.storeForSync(endpoint, options);
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeout);
        config.signal = controller.signal;

        try {
            const response = await fetch(url, config);
            clearTimeout(timeoutId);

            if (!response.ok) {
                const error = await response.json().catch(() => ({ message: response.statusText }));
                throw new Error(error.message || `HTTP ${response.status}: Request failed`);
            }

            const data = await response.json();
            
            if (options.method === 'GET' || !options.method) {
                this.cacheData(endpoint, data);
            }
            
            return data;

        } catch (error) {
            if (error.name === 'AbortError') {
                throw new Error('Request timeout');
            }
            
            console.error('API Error:', error);
            
            if (options.method === 'GET' || !options.method) {
                const cached = this.getCachedData(endpoint);
                if (cached) {
                    console.log('Returning cached data for:', endpoint);
                    return cached;
                }
            }
            
            throw error;
        }
    }

    // ============= CACHE MANAGEMENT =============
    cacheData(endpoint, data) {
        const key = 'cache_' + endpoint.replace(/\//g, '_');
        localStorage.setItem(key, JSON.stringify({
            data: data,
            timestamp: Date.now()
        }));
    }

    getCachedData(endpoint) {
        const key = 'cache_' + endpoint.replace(/\//g, '_');
        const cached = localStorage.getItem(key);
        
        if (cached) {
            try {
                const { data, timestamp } = JSON.parse(cached);
                if (Date.now() - timestamp < 300000) {
                    return data;
                }
            } catch (e) {
                console.error('Error parsing cached data:', e);
            }
        }
        return null;
    }

    // ============= OFFLINE SYNC QUEUE =============
    storeForSync(endpoint, options) {
        const syncItem = {
            id: Date.now() + '_' + Math.random().toString(36).substr(2, 9),
            endpoint,
            options: {
                method: options.method,
                body: options.body,
                headers: options.headers
            },
            timestamp: Date.now(),
            attempts: 0
        };
        
        const pending = this.getPendingSync();
        pending.push(syncItem);
        localStorage.setItem('pending_sync', JSON.stringify(pending));
        
        console.log('Stored for sync:', syncItem);
        
        if (window.showToast) {
            window.showToast('Saved for sync when online', 'warning');
        }
        
        return { offline: true, message: 'Saved for sync', id: syncItem.id };
    }

    getPendingSync() {
        const pending = localStorage.getItem('pending_sync');
        return pending ? JSON.parse(pending) : [];
    }

    async processPendingSync() {
        if (!this.isOnline) return;
        
        const pending = this.getPendingSync();
        if (pending.length === 0) return;
        
        console.log(`Processing ${pending.length} pending sync items...`);
        
        if (window.showToast) {
            window.showToast(`Syncing ${pending.length} pending items...`, 'info');
        }
        
        const remaining = [];
        
        for (const item of pending) {
            try {
                const options = {
                    method: item.options.method,
                    headers: item.options.headers,
                    body: item.options.body
                };
                
                await this.request(item.endpoint, options);
                console.log('Sync successful:', item.id);
                
            } catch (error) {
                console.error('Sync failed:', item.id, error);
                item.attempts++;
                if (item.attempts < 3) {
                    remaining.push(item);
                }
            }
        }
        
        localStorage.setItem('pending_sync', JSON.stringify(remaining));
        
        if (remaining.length === 0 && window.showToast) {
            window.showToast('Sync complete!', 'success');
        } else if (remaining.length > 0 && window.showToast) {
            window.showToast(`${remaining.length} items pending sync`, 'warning');
        }
        
        this.syncAll();
    }

    async syncAll() {
    try {
        // Always sync these
        const promises = [
            this.getDistressSignals(),
            this.getAssignments(),
            this.getTeams(),
            this.getDashboardStats(),
            this.getUsers()
        ];
        
        // Only sync nodes if on nodes page
        if (document.getElementById('nodes-table-body')) {
            promises.push(this.getNodes());
        }
        
        await Promise.all(promises);
        
        window.dispatchEvent(new CustomEvent('cloudSyncComplete'));
        
    } catch (error) {
        console.error('Sync failed:', error);
    }
}   

    // ============= NODE STATUS NORMALIZATION =============
    normalizeNodeStatus(node) {
        const activeStatuses = ['active', 'online', 'connected', 'operational', 'running'];
        const inactiveStatuses = ['offline', 'disconnected', 'error', 'failed', 'down'];
        
        const currentStatus = node.status?.toLowerCase() || '';
        
        if (activeStatuses.includes(currentStatus)) {
            return 'active';
        }
        
        if (inactiveStatuses.includes(currentStatus)) {
            return 'inactive';
        }
        
        // Handle warning based on last seen
        if (currentStatus === 'warning') {
            const lastSeenTime = node.last_seen ? new Date(node.last_seen) : null;
            const fiveMinutesAgo = new Date(Date.now() - 5 * 60000);
            
            if (lastSeenTime && lastSeenTime > fiveMinutesAgo) {
                return 'active';
            }
            return 'inactive';
        }
        
        // Default: check last seen time
        const lastSeenTime = node.last_seen ? new Date(node.last_seen) : null;
        const fiveMinutesAgo = new Date(Date.now() - 5 * 60000);
        
        if (lastSeenTime && lastSeenTime > fiveMinutesAgo) {
            return 'active';
        }
        
        return 'inactive';
    }

    // ============= LOCATION FROM COORDINATES (with caching) =============
    async getLocationFromCoords(lat, lng) {
        const cacheKey = `${lat},${lng}`;
        
        // Check memory cache
        if (this.locationCache.has(cacheKey)) {
            return this.locationCache.get(cacheKey);
        }
        
        // Check localStorage cache
        const cached = localStorage.getItem(`geocode_${cacheKey}`);
        if (cached) {
            const location = JSON.parse(cached);
            this.locationCache.set(cacheKey, location);
            return location;
        }
        
        // Fetch from API if online
        if (this.isOnline) {
            try {
                const response = await fetch(
                    `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&zoom=18&addressdetails=1`,
                    {
                        headers: {
                            'User-Agent': 'ResQMesh-Dashboard/1.0'
                        }
                    }
                );
                
                if (response.ok) {
                    const data = await response.json();
                    let location = this.parseLocationFromGeocode(data);
                    
                    if (location) {
                        localStorage.setItem(`geocode_${cacheKey}`, JSON.stringify(location));
                        this.locationCache.set(cacheKey, location);
                        return location;
                    }
                }
            } catch (error) {
                console.error('Geocoding error:', error);
            }
        }
        
        const fallback = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
        return fallback;
    }

    parseLocationFromGeocode(data) {
        if (!data.address) return null;
        
        const parts = [];
        
        if (data.address.road) parts.push(data.address.road);
        if (data.address.suburb) parts.push(data.address.suburb);
        if (data.address.village) parts.push(data.address.village);
        if (data.address.city) parts.push(data.address.city);
        if (data.address.town) parts.push(data.address.town);
        if (data.address.municipality) parts.push(data.address.municipality);
        
        if (parts.length > 0) {
            return parts.join(', ');
        }
        
        if (data.display_name) {
            return data.display_name.split(',')[0];
        }
        
        return null;
    }

    // ============= DISTRESS SIGNALS (Updated) =============
    async getDistressSignals(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        const endpoint = `/distress-signals${queryString ? '?' + queryString : ''}`;
        const response = await this.request(endpoint, { method: 'GET' });
        const signals = response.data || response;
        
        // Enhance signals with location names and formatted times
        const enhancedSignals = [];
        for (const signal of signals) {
            let locationName = 'Unknown location';
            if (signal.latitude && signal.longitude) {
                locationName = await this.getLocationFromCoords(signal.latitude, signal.longitude);
                await new Promise(resolve => setTimeout(resolve, 200));
            }
            
            enhancedSignals.push({
                ...signal,
                location_name: locationName,
                reporter_name: signal.name || signal.first_name || 'Anonymous',
                time_ago: this.formatRelativeTime(signal.timestamp || signal.created_at)
            });
        }
        
        localStorage.setItem('cloud_distress_signals', JSON.stringify(enhancedSignals));
        return enhancedSignals;
    }

    async getDistressSignal(id) {
        const signal = await this.request(`/distress-signals/${id}`, { method: 'GET' });
        
        let locationName = 'Unknown location';
        if (signal.latitude && signal.longitude) {
            locationName = await this.getLocationFromCoords(signal.latitude, signal.longitude);
        }
        
        return {
            ...signal,
            location_name: locationName,
            reporter_name: signal.name || signal.first_name || 'Anonymous',
            time_ago: this.formatRelativeTime(signal.timestamp || signal.created_at)
        };
    }

    // ============= ENHANCED NODES WITH REAL DATA =============
    async getNodes(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        const endpoint = `/nodes${queryString ? '?' + queryString : ''}`;
        const response = await this.request(endpoint, { method: 'GET' });
        let nodes = response.data || response;
        
        const enhancedNodes = [];
        for (const node of nodes) {
            let locationName = 'Unknown location';
            if (node.lat && node.lng) {
                locationName = await this.getLocationFromCoords(node.lat, node.lng);
                await new Promise(resolve => setTimeout(resolve, 200));
            }
            
            enhancedNodes.push({
                ...node,
                normalized_status: this.normalizeNodeStatus(node),
                location: locationName,
                last_seen_formatted: this.formatRelativeTime(node.last_seen),
                storage_formatted: this.formatStorage(node.storage_usage),
                battery: node.battery || 0
            });
        }
        
        localStorage.setItem('cloud_nodes', JSON.stringify(enhancedNodes));
        return enhancedNodes;
    }

    async getNode(id) {
        const node = await this.request(`/nodes/${id}`, { method: 'GET' });
        
        let locationName = 'Unknown location';
        if (node.lat && node.lng) {
            locationName = await this.getLocationFromCoords(node.lat, node.lng);
        }
        
        return {
            ...node,
            normalized_status: this.normalizeNodeStatus(node),
            location: locationName,
            last_seen_formatted: this.formatRelativeTime(node.last_seen),
            storage_formatted: this.formatStorage(node.storage_usage)
        };
    }

    // ============= ENHANCED DASHBOARD STATS =============
    async getDashboardStats() {
        const response = await this.request('/dashboard/stats', { method: 'GET' });
        
        const nodes = await this.getNodes();
        
        const activeNodes = nodes.filter(n => n.normalized_status === 'active').length;
        const inactiveNodes = nodes.filter(n => n.normalized_status === 'inactive').length;
        
        const enhancedStats = {
            ...response,
            totalNodes: nodes.length,
            activeNodes: activeNodes,
            inactiveNodes: inactiveNodes,
            nodesOnline: activeNodes,
            nodesOffline: inactiveNodes,
            lastUpdated: new Date().toISOString()
        };
        
        localStorage.setItem('cloud_stats', JSON.stringify(enhancedStats));
        return enhancedStats;
    }

    // ============= ENHANCED TEAMS =============
    async getTeams(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        const endpoint = `/teams${queryString ? '?' + queryString : ''}`;
        const response = await this.request(endpoint, { method: 'GET' });
        const teams = response.data || response;
        
        const enhancedTeams = teams.map(team => ({
            ...team,
            member_count: team.members?.length || 0,
            status_normalized: team.status === 'available' ? 'available' : 
                              team.status === 'deployed' ? 'deployed' : 'standby'
        }));
        
        localStorage.setItem('cloud_teams', JSON.stringify(enhancedTeams));
        return enhancedTeams;
    }

    // ============= ENHANCED ASSIGNMENTS =============
    async getAssignments(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        const endpoint = `/assignments${queryString ? '?' + queryString : ''}`;
        const response = await this.request(endpoint, { method: 'GET' });
        const assignments = response.data || response;
        
        const enhancedAssignments = assignments.map(assignment => ({
            ...assignment,
            progress: assignment.progress || 0,
            time_ago: this.formatRelativeTime(assignment.assigned_at),
            eta_formatted: assignment.eta_minutes ? `${assignment.eta_minutes} minutes` : 'Unknown',
            status_display: assignment.status === 'assigned' ? 'In Progress' :
                            assignment.status === 'completed' ? 'Completed' : assignment.status
        }));
        
        localStorage.setItem('cloud_assignments', JSON.stringify(enhancedAssignments));
        return enhancedAssignments;
    }

    // ============= UTILITY FUNCTIONS =============
    parseUTCDate(timestamp) {
        if (!timestamp) return null;
        if (timestamp instanceof Date) return timestamp;
        
        const str = String(timestamp).trim();
        const hasZ = str.endsWith('Z');
        const hasOffset = /[+\-]\d{2}:?\d{2}$/.test(str);
        
        if (hasZ || hasOffset) {
            return new Date(str);
        }
        
        return new Date(str + 'Z');
    }

    formatRelativeTime(timestamp) {
        if (!timestamp) return 'Never';
        
        const date = this.parseUTCDate(timestamp);
        if (!date || isNaN(date.getTime())) return 'Never';
        
        const now = new Date();
        const diffSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
        
        if (diffSeconds < 60) return 'Just now';
        if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)} min ago`;
        if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)} hr ago`;
        return `${Math.floor(diffSeconds / 86400)} days ago`;
    }

    formatStorage(mb) {
        if (!mb && mb !== 0) return 'N/A';
        if (mb > 1024) {
            return `${(mb / 1024).toFixed(1)} GB`;
        }
        return `${Math.round(mb)} MB`;
    }

    // ============= AUTHENTICATION =============
    async login(username, password) {
        const response = await this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });
        
        if (response.token) {
            localStorage.setItem('resqmesh_token', response.token);
            localStorage.setItem('resqmesh_user', JSON.stringify(response.user));
        }
        
        return response;
    }

    async verifyToken() {
        return this.request('/auth/verify', { method: 'GET' });
    }

    async logout() {
        localStorage.removeItem('resqmesh_token');
        localStorage.removeItem('resqmesh_user');
        window.location.href = '/pages/login.html';
    }

    // ============= CRUD OPERATIONS (Updated) =============
    async createDistressSignal(data) {
        const response = await this.request('/distress-signals', {
            method: 'POST',
            body: JSON.stringify(data)
        });
        await this.getDistressSignals();
        return response;
    }

    async updateDistressSignal(id, data) {
        const response = await this.request(`/distress-signals/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(data)
        });
        await this.getDistressSignals();
        return response;
    }

    async createAssignment(data) {
        const response = await this.request('/assignments', {
            method: 'POST',
            body: JSON.stringify(data)
        });
        await this.getAssignments();
        return response;
    }

    async updateAssignment(id, data) {
        const response = await this.request(`/assignments/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
        await this.getAssignments();
        return response;
    }

    async createTeam(data) {
        const response = await this.request('/teams', {
            method: 'POST',
            body: JSON.stringify(data)
        });
        await this.getTeams();
        return response;
    }

    async updateTeam(id, data) {
        const response = await this.request(`/teams/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
        await this.getTeams();
        return response;
    }

    async addTeamMember(teamId, memberData) {
        const response = await this.request(`/teams/${teamId}/members`, {
            method: 'POST',
            body: JSON.stringify(memberData)
        });
        await this.getTeams();
        return response;
    }

    async updateTeamMember(id, memberData) {
        const response = await this.request(`/team-members/${id}`, {
            method: 'PUT',
            body: JSON.stringify(memberData)
        });
        await this.getTeams();
        return response;
    }

    async removeTeamMember(id) {
        const response = await this.request(`/team-members/${id}`, {
            method: 'DELETE'
        });
        await this.getTeams();
        return response;
    }

    async createNode(data) {
        const response = await this.request('/nodes', {
            method: 'POST',
            body: JSON.stringify(data)
        });
        await this.getNodes();
        return response;
    }

    async updateNodeStatus(id, status) {
        const response = await this.request(`/nodes/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status })
        });
        await this.getNodes();
        return response;
    }

    async getUsers() {
        const response = await this.request('/users', { method: 'GET' });
        return response;
    }

    async updateUser(id, data) {
        const response = await this.request(`/users/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
        return response;
    }

    async healthCheck() {
        try {
            const response = await this.request('/health', { method: 'GET' });
            return response.status === 'ok';
        } catch (error) {
            return false;
        }
    }

    // ============= INITIALIZATION =============
    init() {
    console.log('Initializing API Service with enhanced features...');
    
    // Don't sync nodes immediately if not on nodes page
    if (document.getElementById('nodes-table-body')) {
        this.syncAll();
    } else {
        // Sync everything except nodes
        Promise.all([
            this.getDistressSignals(),
            this.getAssignments(),
            this.getTeams(),
            this.getDashboardStats(),
            this.getUsers()
        ]).then(() => {
            window.dispatchEvent(new CustomEvent('cloudSyncComplete'));
        }).catch(error => {
            console.error('Sync failed:', error);
        });
    }
    
    this.processPendingSync();
    
    setInterval(() => {
        if (this.isOnline) {
            if (document.getElementById('nodes-table-body')) {
                this.syncAll();
            } else {
                // Sync everything except nodes
                Promise.all([
                    this.getDistressSignals(),
                    this.getAssignments(),
                    this.getTeams(),
                    this.getDashboardStats(),
                    this.getUsers()
                ]).catch(error => console.error('Sync failed:', error));
            }
        }
    }, 30000);
    
    console.log('API Service initialized');
}
}

// Create global instance
window.api = new ApiService();