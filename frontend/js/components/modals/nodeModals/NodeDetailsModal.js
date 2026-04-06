export class NodeDetailsModal {
    constructor() {
        this.modal = null;
        this.currentNode = null;
        this.metricsMap = new Map();
    }

    render() {
        if (document.getElementById('nodeDetailsModal')) {
            this.modal = document.getElementById('nodeDetailsModal');
            return;
        }

        const modalHtml = `
            <div id="nodeDetailsModal" class="modal">
                <div class="modal-content" style="max-width: 550px;">
                    <div class="modal-header">
                        <h2><i class="fas fa-microchip"></i> Node Details</h2>
                        <span class="close-btn">&times;</span>
                    </div>
                    <div class="modal-body">
                        <div class="emergency-info">
                            <h3 style="margin-bottom: 12px; font-size: 14px; color: var(--gray);">
                                <i class="fas fa-info-circle"></i> Basic Information
                            </h3>
                            <p><strong>Node ID:</strong> <span id="modalNodeId">—</span></p>
                            <p><strong>Name:</strong> <span id="modalNodeName">—</span></p>
                            <p><strong>Status:</strong> <span id="modalNodeStatus" class="badge"></span></p>
                            <p><strong>Last Seen:</strong> <span id="modalLastSeen">—</span></p>
                            <p><strong>Users Connected:</strong> <span id="modalUsersConnected">—</span></p>
                        </div>

                        <div class="emergency-info">
                            <h3 style="margin-bottom: 12px; font-size: 14px; color: var(--gray);">
                                <i class="fas fa-map-marker-alt"></i> Location
                            </h3>
                            <p><strong>Coordinates:</strong> <span id="modalCurrentCoords">—</span></p>
                        </div>

                        <div class="emergency-info">
                            <h3 style="margin-bottom: 12px; font-size: 14px; color: var(--gray);">
                                <i class="fas fa-chart-line"></i> System Metrics
                            </h3>
                            <p><strong>Temperature:</strong> <span id="modalTemp" class="health-badge"></span></p>
                            <p><strong>RAM Usage:</strong> <span id="modalRam" class="health-badge"></span></p>
                            <p><strong>Storage:</strong> <span id="modalStorage" class="health-badge"></span></p>
                            <p><strong>Battery:</strong> <span id="modalBattery" class="health-badge"></span></p>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" id="closeNodeModalBtn">Close</button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        
        this.modal = document.getElementById('nodeDetailsModal');
        
        const closeBtn = this.modal.querySelector('.close-btn');
        const closeModalBtn = document.getElementById('closeNodeModalBtn');
        
        if (closeBtn) closeBtn.addEventListener('click', () => this.hide());
        if (closeModalBtn) closeModalBtn.addEventListener('click', () => this.hide());
        
        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) this.hide();
        });
    }

    getHealthClass(value, type) {
        if (value === 'N/A' || !value || value === '—') return 'na';
        const num = parseFloat(value);
        if (isNaN(num)) return 'na';
        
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

    async loadMetrics() {
        try {
            const response = await fetch('http://localhost:5000/api/node-metrics/latest');
            const metrics = await response.json();
            this.metricsMap.clear();
            metrics.forEach(metric => {
                this.metricsMap.set(metric.node_id, metric);
            });
            return true;
        } catch (error) {
            console.error('Error loading metrics:', error);
            return false;
        }
    }

    async show(node) {
        this.currentNode = node;
        
        if (!this.modal) this.render();
        
        // Reload metrics every time the modal is shown
        await this.loadMetrics();
        
        const metrics = this.metricsMap.get(node.id);
        
        const getNumericValue = (value) => {
            if (value === undefined || value === null) return null;
            const num = parseFloat(value);
            return isNaN(num) ? null : num;
        };
        
        // Basic Info
        const nodeIdEl = document.getElementById('modalNodeId');
        const nodeNameEl = document.getElementById('modalNodeName');
        const usersConnectedEl = document.getElementById('modalUsersConnected');
        const lastSeenEl = document.getElementById('modalLastSeen');
        const statusElement = document.getElementById('modalNodeStatus');
        const coordinatesEl = document.getElementById('modalCurrentCoords');
        const tempEl = document.getElementById('modalTemp');
        const ramEl = document.getElementById('modalRam');
        const storageEl = document.getElementById('modalStorage');
        const batteryEl = document.getElementById('modalBattery');
        
        if (nodeIdEl) nodeIdEl.textContent = node.id || '—';
        if (nodeNameEl) nodeNameEl.textContent = node.name || '—';
        if (usersConnectedEl) usersConnectedEl.textContent = node.users_connected || '0';
        
        // Format last seen (UTC-safe)
        let lastSeenText = 'Never';
        if (node.formatted_last_seen) {
            lastSeenText = node.formatted_last_seen;
        } else if (node.last_seen) {
            const str = String(node.last_seen).trim();
            const hasZ = str.endsWith('Z');
            const hasOffset = /[+\-]\d{2}:?\d{2}$/.test(str);
            const dateStr = (hasZ || hasOffset) ? str : (str + 'Z');
            const lastSeenDate = new Date(dateStr);
            
            if (!isNaN(lastSeenDate.getTime())) {
                const now = new Date();
                const diffMins = Math.floor((now.getTime() - lastSeenDate.getTime()) / 60000);
                
                if (diffMins < 1) lastSeenText = 'Just now';
                else if (diffMins < 60) lastSeenText = `${diffMins} minutes ago`;
                else if (diffMins < 1440) lastSeenText = `${Math.floor(diffMins / 60)} hours ago`;
                else lastSeenText = `${Math.floor(diffMins / 1440)} days ago`;
            }
        }
        if (lastSeenEl) lastSeenEl.textContent = lastSeenText;
        
        // Status
        let statusText = 'Inactive';
        let statusClass = 'inactive';
        
        if (node.status === 'active' || node.status === 'online') {
            statusText = 'Active';
            statusClass = 'active';
        } else if (node.status === 'warning') {
            statusText = 'Warning';
            statusClass = 'warning';
        }
        
        if (statusElement) {
            statusElement.textContent = statusText;
            statusElement.className = `badge ${statusClass}`;
        }
        
        // Location
        let coordinates = '—';
        if (node.lat && node.lng) {
            coordinates = `${parseFloat(node.lat).toFixed(6)}, ${parseFloat(node.lng).toFixed(6)}`;
        } else if (node.currentCoordinates) {
            coordinates = node.currentCoordinates;
        }
        if (coordinatesEl) coordinatesEl.textContent = coordinates;
        
        // Temperature
        let tempValue = metrics ? getNumericValue(metrics.cpu_temp) : null;
        let tempDisplay = '—';
        let tempClass = 'na';
        
        if (tempValue !== null) {
            tempDisplay = `${tempValue.toFixed(1)}°C`;
            tempClass = this.getHealthClass(tempValue, 'temp');
        }
        if (tempEl) {
            tempEl.textContent = tempDisplay;
            tempEl.className = `health-badge ${tempClass}`;
        }
        
        // RAM Usage
        let ramValue = metrics ? getNumericValue(metrics.ram_usage) : null;
        let ramDisplay = '—';
        let ramClass = 'na';
        
        if (ramValue !== null) {
            ramDisplay = `${ramValue.toFixed(0)}%`;
            ramClass = this.getHealthClass(ramValue, 'ram');
        }
        if (ramEl) {
            ramEl.textContent = ramDisplay;
            ramEl.className = `health-badge ${ramClass}`;
        }
        
        // Storage
        let storageValue = metrics ? getNumericValue(metrics.storage_usage) : null;
        let storageDisplay = '—';
        let storageClass = 'na';
        
        if (storageValue !== null) {
            if (storageValue > 1024) {
                storageDisplay = `${(storageValue / 1024).toFixed(1)} GB`;
                storageClass = this.getHealthClass(storageValue / 1024, 'storage');
            } else {
                storageDisplay = `${storageValue.toFixed(0)} MB`;
                storageClass = this.getHealthClass(storageValue, 'storage');
            }
        } else if (node.storage && node.storage !== 'N/A') {
            storageDisplay = node.storage;
            const storageNum = parseFloat(node.storage);
            storageClass = !isNaN(storageNum) ? this.getHealthClass(storageNum, 'storage') : 'na';
        }
        if (storageEl) {
            storageEl.textContent = storageDisplay;
            storageEl.className = `health-badge ${storageClass}`;
        }
        
        // Battery
        let batteryValue = metrics ? getNumericValue(metrics.battery_level) : null;
        let batteryDisplay = '—';
        let batteryClass = 'na';
        
        if (batteryValue !== null && batteryValue > 0) {
            batteryDisplay = `${batteryValue.toFixed(0)}%`;
            batteryClass = this.getHealthClass(batteryValue, 'battery');
        } else if (node.battery && node.battery > 0) {
            batteryDisplay = `${Math.round(node.battery)}%`;
            batteryClass = this.getHealthClass(node.battery, 'battery');
        }
        if (batteryEl) {
            batteryEl.textContent = batteryDisplay;
            batteryEl.className = `health-badge ${batteryClass}`;
        }
        
        // Show modal
        this.modal.classList.add('show');
    }

    hide() {
        if (this.modal) {
            this.modal.classList.remove('show');
            this.currentNode = null;
        }
    }
}