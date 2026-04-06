import { NodeDetailsModal } from '../components/modals/nodeModals/NodeDetailsModal.js';
import { DeleteNodeModal } from '../components/modals/nodeModals/DeleteNodeModal.js';

export default class NodesController {
    constructor() {
        console.log('Nodes controller loading...');
        
        // Check if we're on the nodes page
        if (!this.isNodesPage()) {
            console.log('Not on nodes page, skipping NodesController initialization');
            window.nodesController = this;
            return;
        }
        
        this.nodes = [];
        this.nodeModal = new NodeDetailsModal();
        this.deleteModal = new DeleteNodeModal();
        this.pendingDeleteId = null;
        this.init();
    }

    // Helper method to check if on nodes page
    isNodesPage() {
        return document.getElementById('nodes-table-body') !== null;
    }

    init() {
        if (!this.isNodesPage()) {
            console.log('Nodes table not found, skipping init');
            return;
        }
        
        this.nodeModal.render();
        this.deleteModal.render();
        this.loadNodes();
        this.setupEventListeners();
        this.setupCloudSync();
        this.setupWebSocketListener();
        this.updateStats();
        
        window.nodesController = this;
    }

    silentRefresh() {
        this.loadNodes(true);
    }

    showLoadingState() {
        if (!this.isNodesPage()) return;
        
        const tbody = document.getElementById('nodes-table-body');
        if (tbody) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="10" class="loading-row">
                        <div class="spinner"></div>
                        <p>Loading nodes...</p>
                    <\/td>
                </tr>
            `;
        }
    }

    showErrorState(errorMessage) {
        if (!this.isNodesPage()) return;
        
        const tbody = document.getElementById('nodes-table-body');
        if (tbody) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="10" class="error-row">
                        <i class="fas fa-exclamation-circle"></i>
                        <p>Failed to load nodes: ${errorMessage}</p>
                        <button class="btn btn-primary btn-sm" onclick="window.nodesController.loadNodes()">Retry</button>
                    <\/td>
                </tr>
            `;
        }
    }

    showEmptyState() {
        if (!this.isNodesPage()) return;
        
        const tbody = document.getElementById('nodes-table-body');
        if (tbody) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="10" class="empty-row">
                        <p>No nodes detected</p>
                    <\/td>
                </tr>
            `;
        }
    }

    async loadNodes(silent = false) {
        // Skip if not on nodes page
        if (!this.isNodesPage()) {
            console.log('Not on nodes page, skipping loadNodes');
            return;
        }
        
        console.log('Loading nodes...');
        
        if (!silent) {
            this.showLoadingState();
        }
        
        try {
            let cloudNodes;
            if (window.api && window.api.getNodes) {
                cloudNodes = await window.api.getNodes();
            } else {
                const response = await fetch('http://localhost:5000/api/nodes');
                cloudNodes = await response.json();
            }
            
            let metricsData = [];
            try {
                const metricsResponse = await fetch('http://localhost:5000/api/node-metrics/latest');
                metricsData = await metricsResponse.json();
            } catch (e) {
                console.log('Metrics not available:', e.message);
            }
            
            const metricsMap = new Map();
            metricsData.forEach(m => metricsMap.set(String(m.node_id).trim(), m));
            
            this.nodes = cloudNodes.map(node => {
                const nodeId = String(node.id).trim();
                const metrics = metricsMap.get(nodeId);
                
                let temperature = 'N/A';
                if (metrics?.cpu_temp !== undefined && metrics?.cpu_temp !== null) {
                    temperature = parseFloat(metrics.cpu_temp).toFixed(1);
                }
                
                let ramUsage = 'N/A';
                if (metrics?.ram_usage !== undefined && metrics?.ram_usage !== null) {
                    ramUsage = parseFloat(metrics.ram_usage).toFixed(0);
                }
                
                let storageDisplay = 'N/A';
                if (metrics?.storage_usage) {
                    const storageMB = metrics.storage_usage;
                    storageDisplay = storageMB > 1024 ? `${(storageMB / 1024).toFixed(1)} GB` : `${storageMB.toFixed(0)} MB`;
                }
                
                let battery = 0;
                if (metrics?.battery_level !== undefined && metrics?.battery_level !== null) {
                    battery = metrics.battery_level;
                }
                
                return {
                    id: node.id,
                    name: node.name,
                    lat: node.lat,
                    lng: node.lng,
                    currentCoordinates: node.lat && node.lng ? `${node.lat.toFixed(6)}, ${node.lng.toFixed(6)}` : '—',
                    status: node.status,
                    formatted_last_seen: node.formatted_last_seen || 'Never',
                    last_seen: node.last_seen,
                    temperature: temperature,
                    ram_usage: ramUsage,
                    storage: storageDisplay,
                    battery: battery,
                    users_connected: node.users_connected || 0
                };
            });
            
            this.nodes.sort((a, b) => {
                const idA = a.id;
                const idB = b.id;
                return idA.localeCompare(idB);
            });
            
            this.updateStats();
            this.renderNodes();
            
        } catch (error) {
            console.error('Error loading nodes:', error);
            if (!silent) {
                this.showErrorState(error.message);
            }
            if (!silent && window.showToast) {
                window.showToast('Failed to load nodes', 'error');
            }
        }
    }

    formatLastSeen(timestamp) {
        if (window.api && window.api.formatRelativeTime) {
            return window.api.formatRelativeTime(timestamp);
        }
        if (window.Formatters && window.Formatters.formatRelativeTime) {
            return window.Formatters.formatRelativeTime(timestamp);
        }
        
        if (!timestamp) return 'Never';
        const str = String(timestamp).trim();
        const hasZ = str.endsWith('Z');
        const hasOffset = /[+\-]\d{2}:?\d{2}$/.test(str);
        const dateStr = (hasZ || hasOffset) ? str : (str + 'Z');
        const date = new Date(dateStr);
        
        if (isNaN(date.getTime())) return 'Never';
        
        const now = new Date();
        const diffMins = Math.floor((now.getTime() - date.getTime()) / 60000);
        
        if (diffMins < 1) return 'Now';
        if (diffMins < 60) return `${diffMins}m`;
        if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h`;
        return `${Math.floor(diffMins / 1440)}d`;
    }

    getHealthClass(value, type) {
        if (value === 'N/A' || !value) return 'na';
        const num = parseFloat(value);
        if (type === 'temp') {
            if (num > 70) return 'critical';
            if (num > 50) return 'warning';
            return 'good';
        }
        if (type === 'ram') {
            if (num > 90) return 'critical';
            if (num > 70) return 'warning';
            return 'good';
        }
        if (type === 'storage') {
            if (num > 95) return 'critical';
            if (num > 80) return 'warning';
            return 'good';
        }
        if (type === 'battery') {
            if (num <= 15) return 'critical';
            if (num <= 30) return 'warning';
            return 'good';
        }
        return 'good';
    }

    getTemperatureStatus(temp) {
        if (temp === 'N/A' || !temp) return '—';
        const num = parseFloat(temp);
        if (num > 70) return 'Hot';
        if (num > 50) return 'Warm';
        return 'Normal';
    }

    renderNodes() {
        if (!this.isNodesPage()) return;
        
        const tbody = document.getElementById('nodes-table-body');
        if (!tbody) {
            console.error('nodes-table-body not found');
            return;
        }

        if (this.nodes.length === 0) {
            this.showEmptyState();
            return;
        }

        let filteredNodes = this.applyFiltersToNodes();
        
        if (filteredNodes.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="10" class="no-results">
                        <p>No nodes match</p>
                        <button onclick="window.nodesController.clearFilters()" class="btn btn-sm btn-outline">Clear</button>
                    <\/td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = '';
        
        const template = document.getElementById('node-row-template');
        if (!template) {
            console.error('node-row-template not found');
            this.renderNodesFallback(filteredNodes);
            return;
        }
        
        for (const node of filteredNodes) {
            try {
                const row = template.content.cloneNode(true);
                
                const nodeIdEl = row.querySelector('.node-id');
                const nameCell = row.querySelector('.name-cell');
                const locationCell = row.querySelector('.location-cell');
                const statusBadge = row.querySelector('.badge');
                const tempBadge = row.querySelectorAll('.health-cell')[0]?.querySelector('.health-badge');
                const tempStatusDiv = row.querySelectorAll('.health-cell')[0]?.querySelector('.health-status');
                const ramBadge = row.querySelectorAll('.health-cell')[1]?.querySelector('.health-badge');
                const storageBadge = row.querySelectorAll('.health-cell')[2]?.querySelector('.health-badge');
                const batteryBadge = row.querySelectorAll('.health-cell')[3]?.querySelector('.health-badge');
                const lastSeenEl = row.querySelector('.last-seen');
                const viewBtn = row.querySelector('.view-btn');
                
                let statusText, statusClass, coordinates, lastSeen, temperature, ramUsage, storage, battery, batteryClass;
                
                if (window.MeshNode && node.getStatusClass) {
                    statusClass = node.getStatusClass();
                    statusText = node.getStatusText();
                    coordinates = node.getCoordinates();
                    lastSeen = node.formattedLastSeen || this.formatLastSeen(node.last_seen);
                    temperature = node.getFormattedTemperature();
                    ramUsage = node.getFormattedRam();
                    storage = node.getFormattedStorage();
                    battery = node.getFormattedBattery();
                    batteryClass = node.getBatteryClass();
                } else {
                    if (node.status === 'active') {
                        statusClass = 'active';
                        statusText = 'Active';
                    } else if (node.status === 'warning') {
                        statusClass = 'warning';
                        statusText = 'Warning';
                    } else {
                        statusClass = 'inactive';
                        statusText = 'Inactive';
                    }
                    coordinates = node.currentCoordinates;
                    lastSeen = node.formatted_last_seen;
                    temperature = node.temperature !== 'N/A' ? `${node.temperature}°C` : '—';
                    ramUsage = node.ram_usage !== 'N/A' ? `${node.ram_usage}%` : '—';
                    storage = node.storage || 'N/A';
                    battery = node.battery ? `${Math.round(node.battery)}%` : '—';
                    batteryClass = this.getHealthClass(node.battery, 'battery');
                }
                
                const tempClass = this.getHealthClass(temperature.replace('°C', ''), 'temp');
                const ramClass = this.getHealthClass(ramUsage.replace('%', ''), 'ram');
                const storageClass = this.getHealthClass(storage.replace(' GB', '').replace(' MB', ''), 'storage');
                const temperatureStatus = this.getTemperatureStatus(temperature);
                
                if (nodeIdEl) nodeIdEl.textContent = this.escapeHtml(node.id);
                if (nameCell) nameCell.textContent = this.escapeHtml(node.name);
                if (locationCell) locationCell.textContent = this.escapeHtml(coordinates);
                
                if (statusBadge) {
                    statusBadge.textContent = statusText;
                    statusBadge.className = `badge ${statusClass}`;
                }
                
                if (tempBadge) {
                    if (temperature !== '—') {
                        tempBadge.textContent = temperature;
                        tempBadge.className = `health-badge ${tempClass}`;
                    } else {
                        tempBadge.textContent = '—';
                        tempBadge.className = 'health-badge na';
                    }
                }
                if (tempStatusDiv) {
                    tempStatusDiv.textContent = temperature !== '—' ? temperatureStatus : '';
                }
                
                if (ramBadge) {
                    if (ramUsage !== '—') {
                        ramBadge.textContent = ramUsage;
                        ramBadge.className = `health-badge ${ramClass}`;
                    } else {
                        ramBadge.textContent = '—';
                        ramBadge.className = 'health-badge na';
                    }
                }
                
                if (storageBadge) {
                    if (storage !== 'N/A') {
                        storageBadge.textContent = storage;
                        storageBadge.className = `health-badge ${storageClass}`;
                    } else {
                        storageBadge.textContent = '—';
                        storageBadge.className = 'health-badge na';
                    }
                }
                
                if (batteryBadge) {
                    if (battery !== '—') {
                        batteryBadge.textContent = battery;
                        batteryBadge.className = `health-badge ${batteryClass}`;
                    } else {
                        batteryBadge.textContent = '—';
                        batteryBadge.className = 'health-badge na';
                    }
                }
                
                if (lastSeenEl) lastSeenEl.textContent = lastSeen;
                
                if (viewBtn) viewBtn.onclick = () => this.viewNode(node.id);
                
                tbody.appendChild(row);
                
            } catch (error) {
                console.error('Error rendering node row:', error, node);
            }
        }
    }

    renderNodesFallback(filteredNodes) {
        if (!this.isNodesPage()) return;
        
        const tbody = document.getElementById('nodes-table-body');
        if (!tbody) return;
        
        tbody.innerHTML = filteredNodes.map(node => {
            let statusBadge, statusText, statusClass, coordinates, lastSeen, temperature, ramUsage, storage, battery, batteryClass;
            
            if (window.MeshNode && node.getStatusClass) {
                statusClass = node.getStatusClass();
                statusText = node.getStatusText();
                coordinates = node.getCoordinates();
                lastSeen = node.formattedLastSeen || this.formatLastSeen(node.last_seen);
                temperature = node.getFormattedTemperature();
                ramUsage = node.getFormattedRam();
                storage = node.getFormattedStorage();
                battery = node.getFormattedBattery();
                batteryClass = node.getBatteryClass();
                statusBadge = `<span class="badge ${statusClass}">${statusText}</span>`;
            } else {
                if (node.status === 'active') {
                    statusClass = 'active';
                    statusText = 'Active';
                } else if (node.status === 'warning') {
                    statusClass = 'warning';
                    statusText = 'Warning';
                } else {
                    statusClass = 'inactive';
                    statusText = 'Inactive';
                }
                coordinates = node.currentCoordinates;
                lastSeen = node.formatted_last_seen;
                temperature = node.temperature !== 'N/A' ? `${node.temperature}°C` : '—';
                ramUsage = node.ram_usage !== 'N/A' ? `${node.ram_usage}%` : '—';
                storage = node.storage || 'N/A';
                battery = node.battery ? `${Math.round(node.battery)}%` : '—';
                batteryClass = this.getHealthClass(node.battery, 'battery');
                statusBadge = `<span class="badge ${statusClass}">${statusText}</span>`;
            }
            
            const tempClass = this.getHealthClass(temperature.replace('°C', ''), 'temp');
            const ramClass = this.getHealthClass(ramUsage.replace('%', ''), 'ram');
            const storageClass = this.getHealthClass(storage.replace(' GB', '').replace(' MB', ''), 'storage');
            const temperatureStatus = this.getTemperatureStatus(temperature);
            
            return `
                <tr>
                    <td class="id-cell"><strong>${this.escapeHtml(node.id)}</strong><\/td>
                    <td class="name-cell">${this.escapeHtml(node.name)}<\/td>
                    <td class="location-cell">${this.escapeHtml(coordinates)}<\/td>
                    <td class="status-cell">${statusBadge}<\/td>
                    <td class="health-cell">
                        ${temperature !== '—' ? `
                            <span class="health-badge ${tempClass}">${temperature}</span>
                            <div class="health-status">${temperatureStatus}</div>
                        ` : '<span class="health-badge na">—</span>'}
                    <\/td>
                    <td class="health-cell">
                        ${ramUsage !== '—' ? 
                            `<span class="health-badge ${ramClass}">${ramUsage}</span>` : 
                            '<span class="health-badge na">—</span>'}
                    <\/td>
                    <td class="health-cell">
                        ${storage !== 'N/A' ? 
                            `<span class="health-badge ${storageClass}">${storage}</span>` : 
                            '<span class="health-badge na">—</span>'}
                    <\/td>
                    <td class="health-cell">
                        ${battery !== '—' ? 
                            `<span class="health-badge ${batteryClass}">${battery}</span>` : 
                            '<span class="health-badge na">—</span>'}
                    <\/td>
                    <td class="last-seen">${lastSeen}<\/td>
                    <td class="actions">
                        <button class="btn-icon" onclick="window.nodesController.viewNode('${this.escapeHtml(node.id)}')" title="View Details">
                            <i class="fas fa-eye"></i>
                        </button>
                    <\/td>
                </tr>
            `;
        }).join('');
    }

    applyFiltersToNodes() {
        if (!this.isNodesPage()) return [];
        
        const statusFilter = document.getElementById('node-status-filter')?.value;
        const searchTerm = document.getElementById('node-search')?.value?.toLowerCase();
        
        let filtered = [...this.nodes];
        
        if (statusFilter) {
            if (window.MeshNode && this.nodes[0] instanceof window.MeshNode) {
                filtered = filtered.filter(n => n.getStatusText().toLowerCase() === statusFilter.toLowerCase());
            } else {
                filtered = filtered.filter(n => n.status === statusFilter);
            }
        }
        
        if (searchTerm) {
            filtered = filtered.filter(n => {
                const id = typeof n.id === 'string' ? n.id : String(n.id);
                const name = n.name || '';
                const coords = n.getCoordinates ? n.getCoordinates() : n.currentCoordinates;
                return id.toLowerCase().includes(searchTerm) ||
                    name.toLowerCase().includes(searchTerm) ||
                    (coords && coords.toLowerCase().includes(searchTerm));
            });
        }
        
        return filtered;
    }

    applyFilters() {
        if (!this.isNodesPage()) return;
        this.renderNodes();
    }

    searchNodes() {
        if (!this.isNodesPage()) return;
        this.renderNodes();
    }

    clearFilters() {
        if (!this.isNodesPage()) return;
        
        const statusFilter = document.getElementById('node-status-filter');
        const searchInput = document.getElementById('node-search');
        if (statusFilter) statusFilter.value = '';
        if (searchInput) searchInput.value = '';
        this.renderNodes();
        if (window.showToast) window.showToast('Filters cleared', 'info');
    }

    async viewNode(id) {
        if (!this.isNodesPage()) return;
        
        console.log('viewNode called with ID:', id);
        
        if (this.nodes.length === 0) {
            console.log('Nodes array empty, loading nodes first...');
            await this.loadNodes();
            console.log('Nodes loaded, count:', this.nodes.length);
        }
        
        if (this.nodes.length === 0) {
            console.error('No nodes available after reload');
            if (window.showToast) window.showToast('No nodes available', 'error');
            return;
        }
        
        const searchId = String(id);
        const node = this.nodes.find(n => String(n.id) === searchId);
        
        if (node) {
            console.log('Node found:', node);
            let nodeData;
            if (window.MeshNode && node.toJSON) {
                nodeData = node.toJSON();
            } else {
                nodeData = node;
            }
            this.nodeModal.show(nodeData);
        } else {
            console.error('Node not found for ID:', id);
            if (window.showToast) {
                window.showToast('Node not found', 'error');
            }
        }
    }

    showDeleteModal(id) {
        if (!this.isNodesPage()) return;
        
        const node = this.nodes.find(n => String(n.id) === id);
        if (!node) {
            if (window.showToast) window.showToast('Node not found', 'error');
            return;
        }
        
        console.log('showDeleteModal called for node:', node);
        this.pendingDeleteId = id;
        
        // 🔥 FIX: Pass a callback function instead of null
        this.deleteModal.show(node, async (nodeId) => {
            await this.confirmDeleteNode(nodeId);
        });
    }

    closeDeleteModal() {
        this.deleteModal.hide();
        const deletedId = this.pendingDeleteId;
        this.pendingDeleteId = null;
        
        // Force refresh after modal closes
        setTimeout(async () => {
            console.log('🔄 Refreshing nodes after delete modal closed');
            await this.loadNodes();
        }, 200);
    }

    async confirmDeleteNode(id) {
        const nodeId = id || this.pendingDeleteId;
        
        if (!nodeId) return;
        
        try {
            const response = await fetch(`http://localhost:5000/api/nodes/${nodeId}`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' }
            });
            
            if (response.ok) {
                if (window.showToast) {
                    window.showToast(`✅ Node ${nodeId} deleted successfully`, 'success');
                }
                
                // Close modal (this will trigger refresh)
                this.closeDeleteModal();
                
            } else {
                const error = await response.json();
                throw new Error(error.error || 'Failed to delete node');
            }
        } catch (error) {
            console.error('Error deleting node:', error);
            if (window.showToast) {
                window.showToast(error.message || 'Failed to delete node', 'error');
            }
        }
    }

    updateStats() {
        if (!this.isNodesPage()) return;
        
        let total, active, warning, inactive, avgTemp, avgBattery, totalStorage;
        
        if (window.MeshNode && this.nodes[0] instanceof window.MeshNode) {
            total = this.nodes.length;
            active = this.nodes.filter(n => n.isActive()).length;
            warning = this.nodes.filter(n => n.getStatusText?.() === 'Warning').length;
            inactive = total - active - warning;
            
            const nodesWithTemp = this.nodes.filter(n => n.temperature !== null && n.temperature !== 'N/A');
            avgTemp = nodesWithTemp.length > 0 
                ? nodesWithTemp.reduce((sum, n) => sum + parseFloat(n.temperature), 0) / nodesWithTemp.length 
                : 0;
                
            const nodesWithBattery = this.nodes.filter(n => n.battery && n.battery > 0);
            avgBattery = nodesWithBattery.length > 0 
                ? nodesWithBattery.reduce((sum, n) => sum + n.battery, 0) / nodesWithBattery.length 
                : 0;
                
            const nodesWithStorage = this.nodes.filter(n => n.storage && n.storage !== 'N/A');
            totalStorage = nodesWithStorage.reduce((sum, n) => {
                const storageValue = parseFloat(n.storage);
                return sum + (isNaN(storageValue) ? 0 : storageValue);
            }, 0);
        } else {
            total = this.nodes.length;
            active = this.nodes.filter(n => n.status === 'active').length;
            warning = this.nodes.filter(n => n.status === 'warning').length;
            inactive = this.nodes.filter(n => n.status === 'inactive').length;
            
            const nodesWithTemp = this.nodes.filter(n => n.temperature !== 'N/A');
            avgTemp = nodesWithTemp.length > 0 
                ? nodesWithTemp.reduce((sum, n) => sum + parseFloat(n.temperature), 0) / nodesWithTemp.length 
                : 0;
                
            const nodesWithBattery = this.nodes.filter(n => n.battery && n.battery > 0);
            avgBattery = nodesWithBattery.length > 0 
                ? nodesWithBattery.reduce((sum, n) => sum + n.battery, 0) / nodesWithBattery.length 
                : 0;
                
            const nodesWithStorage = this.nodes.filter(n => n.storage && n.storage !== 'N/A');
            totalStorage = nodesWithStorage.reduce((sum, n) => {
                const storageValue = parseFloat(n.storage);
                return sum + (isNaN(storageValue) ? 0 : storageValue);
            }, 0);
        }

        const totalEl = document.getElementById('stat-total');
        const activeEl = document.getElementById('stat-active');
        const warningEl = document.getElementById('stat-warning');
        const inactiveEl = document.getElementById('stat-inactive');
        const avgTempEl = document.getElementById('stat-avg-temp');
        const avgBatteryEl = document.getElementById('stat-avg-battery');
        
        if (totalEl) totalEl.textContent = total;
        if (activeEl) activeEl.textContent = active;
        if (warningEl) warningEl.textContent = warning;
        if (inactiveEl) inactiveEl.textContent = inactive;
        if (avgTempEl) avgTempEl.textContent = avgTemp > 0 ? avgTemp.toFixed(1) + '°C' : '—';
        if (avgBatteryEl) avgBatteryEl.textContent = avgBattery > 0 ? avgBattery.toFixed(0) + '%' : '—';
    }

    setupEventListeners() {
        if (!this.isNodesPage()) return;
        
        const statusFilter = document.getElementById('node-status-filter');
        const searchInput = document.getElementById('node-search');
        
        if (statusFilter) statusFilter.addEventListener('change', () => this.applyFilters());
        if (searchInput) searchInput.addEventListener('input', () => this.searchNodes());
    }

    setupCloudSync() {
        window.addEventListener('cloudSyncComplete', () => {
            if (!this.isNodesPage()) return;
            
            const openModals = document.querySelectorAll('.modal.show, .modal[style*="display: flex"]');
            if (openModals.length > 0) {
                console.log('Modal open, skipping refresh');
                return;
            }
            this.loadNodes(true);
        });
    }

    setupWebSocketListener() {
        window.addEventListener('websocketMessage', (event) => {
            if (!this.isNodesPage()) return;
            
            const data = event.detail;
            if (data.type === 'NODE_STATUS' || data.type === 'NODE_HEARTBEAT' || data.type === 'NODE_DELETED') {
                this.loadNodes(true);
            }
        });
    }

    escapeHtml(str) {
        if (!str) return '';
        if (window.Formatters && window.Formatters.escapeHtml) {
            return window.Formatters.escapeHtml(str);
        }
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }
}