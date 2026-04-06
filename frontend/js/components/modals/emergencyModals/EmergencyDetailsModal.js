// Emergency Details Modal - For viewing emergency details
export class EmergencyDetailsModal {
    constructor() {
        this.modal = null;
        this.emergency = null;
        this.nodesMap = new Map();
        this.nodesLoaded = false;
    }

    render() {
        const container = document.getElementById('modals');
        if (!container) return;

        if (document.getElementById('emergency-details-modal')) {
            this.modal = document.getElementById('emergency-details-modal');
            return;
        }

        const modalDiv = document.createElement('div');
        modalDiv.id = 'emergency-details-modal';
        modalDiv.className = 'modal';
        modalDiv.style.display = 'none';

        modalDiv.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2><i class="fas fa-exclamation-triangle"></i> Distress Signal Details</h2>
                    <span class="close-btn">&times;</span>
                </div>
                <div class="modal-body" id="emergency-details-body">
                    <div class="loading-state">
                        <div class="spinner"></div>
                        <p>Loading...</p>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-secondary close-btn-footer">Close</button>
                    <button class="btn btn-primary assign-btn" id="emergency-details-assign">
                        <i class="fas fa-user-plus"></i> Assign Rescue Team
                    </button>
                </div>
            </div>
        `;

        container.appendChild(modalDiv);
        this.modal = modalDiv;
        this.attachEventListeners();
        this.loadNodes(); // Pre-load nodes when modal is created
    }

    attachEventListeners() {
        const closeBtn = this.modal.querySelector('.close-btn');
        const closeFooterBtn = this.modal.querySelector('.close-btn-footer');
        const assignBtn = this.modal.querySelector('#emergency-details-assign');

        closeBtn.onclick = () => this.hide();
        closeFooterBtn.onclick = () => this.hide();
        assignBtn.onclick = () => {
            this.hide();
            if (window.emergenciesController && this.emergency) {
                window.emergenciesController.assignTeam(this.emergency.id);
            }
        };

        this.modal.onclick = (e) => {
            if (e.target === this.modal) this.hide();
        };
    }

    async loadNodes() {
        try {
            const response = await fetch('http://localhost:5000/api/nodes');
            const nodes = await response.json();
            nodes.forEach(node => {
                // Store by both id and node_id for flexibility
                this.nodesMap.set(node.id, node.name);
                if (node.node_id) {
                    this.nodesMap.set(node.node_id, node.name);
                }
            });
            this.nodesLoaded = true;
            console.log('Nodes loaded:', Array.from(this.nodesMap.entries()));
        } catch (error) {
            console.error('Error loading nodes:', error);
        }
    }

    getNodeName(nodeId) {
        if (!nodeId) {
            return 'Unknown Source';
        }
        
        // Try exact match first
        let nodeName = this.nodesMap.get(nodeId);
        if (nodeName) {
            return nodeName;
        }
        
        // Try case-insensitive match
        for (let [id, name] of this.nodesMap.entries()) {
            if (String(id).toLowerCase() === String(nodeId).toLowerCase()) {
                return name;
            }
        }
        
        console.log(`Node ID "${nodeId}" not found in nodesMap`);
        return nodeId; // Return the ID if name not found
    }

    async show(emergency) {
        this.emergency = emergency;
        
        // Ensure nodes are loaded before displaying
        if (!this.nodesLoaded && this.nodesMap.size === 0) {
            await this.loadNodes();
        }
        
        const body = document.getElementById('emergency-details-body');
        if (body && emergency) {
            const escapeHtml = (str) => {
                if (!str) return '';
                return String(str)
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;')
                    .replace(/"/g, '&quot;')
                    .replace(/'/g, '&#39;');
            };
            
            const reporterName = emergency.reporter?.name || emergency.name || emergency.first_name || 'Anonymous';
            const reporterPhone = emergency.reporter?.phone || emergency.phone || '—';
            const reporterAge = emergency.reporter?.age || emergency.age || null;
            const reporterBloodType = emergency.reporter?.blood_type || emergency.blood_type || null;
            
            let coordinates = '—';
            let lat = emergency.lat || emergency.latitude;
            let lng = emergency.lng || emergency.longitude;
            if (lat && lng) {
                coordinates = `${parseFloat(lat).toFixed(6)}, ${parseFloat(lng).toFixed(6)}`;
            } else if (emergency.location) {
                coordinates = emergency.location;
            }
            
            let statusDisplay = emergency.status || 'pending';
            if (statusDisplay === 'pending') statusDisplay = 'Pending Dispatch';
            if (statusDisplay === 'active') statusDisplay = 'Active';
            if (statusDisplay === 'resolved') statusDisplay = 'Resolved';
            if (statusDisplay === 'canceled') statusDisplay = 'Canceled';
            
            // Get node name - this should now work
            const originNodeId = emergency.source || emergency.origin_node_id;
            const sourceNodeName = this.getNodeName(originNodeId);
            console.log(`Source Node ID: ${originNodeId}, Resolved Name: ${sourceNodeName}`);
            
            const code = emergency.code || `DS-${emergency.id}`;
            
            body.innerHTML = `
                <div class="emergency-info-grid" style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; margin-bottom: 20px;">
                    <div class="info-row">
                        <div class="info-label"><i class="fas fa-hashtag"></i> Emergency ID</div>
                        <div class="info-value"><strong>#${escapeHtml(emergency.id)}</strong></div>
                    </div>
                    <div class="info-row">
                        <div class="info-label"><i class="fas fa-qrcode"></i> Signal Code</div>
                        <div class="info-value"><code>${escapeHtml(code)}</code></div>
                    </div>
                    <div class="info-row">
                        <div class="info-label"><i class="fas fa-fire"></i> Type / Reason</div>
                        <div class="info-value">${escapeHtml(emergency.type || emergency.reason || 'Emergency')}</div>
                    </div>
                    <div class="info-row">
                        <div class="info-label"><i class="fas fa-map-marker-alt"></i> Location</div>
                        <div class="info-value">${escapeHtml(coordinates)}</div>
                    </div>
                    <div class="info-row">
                        <div class="info-label"><i class="fas fa-circle"></i> Status</div>
                        <div class="info-value"><span class="badge ${emergency.status || 'pending'}">${statusDisplay}</span></div>
                    </div>
                    <div class="info-row">
                        <div class="info-label"><i class="fas fa-clock"></i> Reported</div>
                        <div class="info-value">${escapeHtml(emergency.reported || this.formatTime(emergency.created_at || emergency.timestamp))}</div>
                    </div>
                    <div class="info-row">
                        <div class="info-label"><i class="fas fa-broadcast-tower"></i> Source Node</div>
                        <div class="info-value">${escapeHtml(sourceNodeName)}</div>
                    </div>
                </div>
                
                <div class="reporter-section" style="margin-top: 20px; padding: 16px; background: var(--bg); border-radius: 8px;">
                    <h4 style="margin: 0 0 12px 0; font-size: 14px; color: var(--primary);">
                        <i class="fas fa-user-circle"></i> Reporter Information
                    </h4>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px;">
                        <div>
                            <div class="info-label" style="font-size: 11px;">Name</div>
                            <div class="info-value"><strong>${escapeHtml(reporterName)}</strong></div>
                        </div>
                        <div>
                            <div class="info-label" style="font-size: 11px;">Phone</div>
                            <div class="info-value">${escapeHtml(reporterPhone)}</div>
                        </div>
                        ${reporterAge ? `
                            <div>
                                <div class="info-label" style="font-size: 11px;">Age</div>
                                <div class="info-value">${escapeHtml(reporterAge)}</div>
                            </div>
                        ` : ''}
                        ${reporterBloodType ? `
                            <div>
                                <div class="info-label" style="font-size: 11px;">Blood Type</div>
                                <div class="info-value">${escapeHtml(reporterBloodType)}</div>
                            </div>
                        ` : ''}
                    </div>
                </div>
                
                ${emergency.description ? `
                    <div class="description-section" style="margin-top: 20px; padding-top: 20px; border-top: 1px solid var(--gray-light);">
                        <div class="info-label"><i class="fas fa-align-left"></i> Description</div>
                        <div class="info-value" style="line-height: 1.5;">${escapeHtml(emergency.description)}</div>
                    </div>
                ` : ''}
                
                ${lat && lng ? `
                    <div class="location-map" style="margin-top: 20px; padding: 12px; background: var(--bg); border-radius: 8px;">
                        <div class="info-label"><i class="fas fa-map-marker-alt"></i> Coordinates</div>
                        <div class="info-value" style="font-family: monospace;">
                             ${parseFloat(lat).toFixed(6)}, ${parseFloat(lng).toFixed(6)}
                        </div>
                        <div class="map-link" style="margin-top: 8px;">
                            <a href="https://www.google.com/maps?q=${lat},${lng}" target="_blank" class="btn btn-sm btn-outline">
                                <i class="fas fa-external-link-alt"></i> View on Google Maps
                            </a>
                            <a href="https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}" target="_blank" class="btn btn-sm btn-outline" style="margin-left: 8px;">
                                <i class="fas fa-map"></i> OpenStreetMap
                            </a>
                        </div>
                    </div>
                ` : ''}
                
                <div class="info-note" style="margin-top: 16px; padding: 8px; background: rgba(23,162,184,0.1); border-radius: 6px; font-size: 12px;">
                    <i class="fas fa-info-circle"></i> This distress signal was received via the LoRa mesh network
                    ${emergency.ack_received ? `<br><i class="fas fa-check-circle"></i> Acknowledgment received` : ''}
                </div>
            `;
        }
        
        // Direct show to avoid class issues
        this.modal.style.display = 'flex';
        this.modal.style.position = 'fixed';
        this.modal.style.top = '0';
        this.modal.style.left = '0';
        this.modal.style.width = '100%';
        this.modal.style.height = '100%';
        this.modal.style.backgroundColor = 'rgba(0, 0, 0, 0.8)';
        this.modal.style.zIndex = '999999';
        this.modal.style.alignItems = 'center';
        this.modal.style.justifyContent = 'center';
    }

    formatTime(timestamp) {
        if (!timestamp) return 'Just now';
        const date = new Date(timestamp);
        const now = new Date();
        const diffMins = Math.floor((now - date) / 60000);
        
        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins} minutes ago`;
        if (diffMins < 1440) return `${Math.floor(diffMins / 60)} hours ago`;
        return `${Math.floor(diffMins / 1440)} days ago`;
    }

    hide() {
        this.modal.style.display = 'none';
    }
}