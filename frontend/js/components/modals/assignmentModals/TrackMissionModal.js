import { ResqMap } from '../../resqMap.js';

export class TrackMissionModal {
    constructor() {
        this.modal = null;
        this.resqMap = null;
        this.assignment = null;
        this.mapContainerId = null;
        this.currentInfoControl = null;
    }

    render() {
        // Remove existing modal if it exists
        const existingModal = document.getElementById('trackMissionModal');
        if (existingModal) {
            existingModal.remove();
        }

        const modalHtml = `
            <div id="trackMissionModal" class="modal">
                <div class="modal-content" style="max-width: 700px;">
                    <div class="modal-header">
                        <h2><i class="fas fa-map-marker-alt"></i> Track Mission</h2>
                        <span class="close-btn">&times;</span>
                    </div>
                    <div class="modal-body">
                        <div id="trackMissionMapContainer" style="height: 450px; width: 100%; border-radius: 8px; margin-bottom: 16px; background: #e9ecef;"></div>
                        
                        <div class="emergency-info" style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px;">
                            <div>
                                <p><strong>Mission ID:</strong> <span id="trackMissionId">—</span></p>
                                <p><strong>Signal Code:</strong> <span id="trackSignalCode">—</span></p>
                                <p><strong>Emergency Type:</strong> <span id="trackEmergencyType">—</span></p>
                                <p><strong>Assigned Team:</strong> <span id="trackTeamName">—</span></p>
                            </div>
                            <div>
                                <p><strong>Assigned Rescuer:</strong> <span id="trackRescuerName">—</span></p>
                                <p><strong>Status:</strong> <span id="trackStatus">—</span></p>
                                <p><strong>ETA:</strong> <span id="trackEta">—</span></p>
                                <p><strong>Progress:</strong> <span id="trackProgress">—</span></p>
                            </div>
                        </div>
                        
                        <div class="emergency-info">
                            <p><strong>Emergency Location:</strong> <span id="trackLocation">—</span></p>
                            <p><strong>Team Current Location:</strong> <span id="trackTeamLocation">—</span></p>
                            <p><strong>Distress Signal ID:</strong> <span id="trackDistressId">—</span></p>
                        </div>
                        
                        <div id="routeInfo" class="emergency-info" style="display: none; margin-top: 12px;">
                            <p><strong>Route Information:</strong> <span id="trackRouteInfo">—</span></p>
                            <p><strong>Origin Node:</strong> <span id="trackOriginNode">—</span></p>
                            <p><strong>Target Node:</strong> <span id="trackTargetNode">—</span></p>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" id="closeTrackModalBtn">Close</button>
                        <button class="btn btn-primary" id="centerOnMapBtn">
                            <i class="fas fa-crosshairs"></i> Center Map
                        </button>
                        <button class="btn btn-info" id="refreshLocationBtn">
                            <i class="fas fa-sync-alt"></i> Refresh Location
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        this.modal = document.getElementById('trackMissionModal');
        
        // Setup event listeners
        this.setupEventListeners();
    }

    setupEventListeners() {
        if (!this.modal) return;
        
        const closeBtn = this.modal.querySelector('.close-btn');
        const closeModalBtn = document.getElementById('closeTrackModalBtn');
        const centerBtn = document.getElementById('centerOnMapBtn');
        const refreshBtn = document.getElementById('refreshLocationBtn');
        
        if (closeBtn) {
            closeBtn.onclick = () => this.hide();
        }
        
        if (closeModalBtn) {
            closeModalBtn.onclick = () => this.hide();
        }
        
        if (this.modal) {
            this.modal.onclick = (e) => {
                if (e.target === this.modal) this.hide();
            };
        }
        
        if (centerBtn) {
            centerBtn.onclick = () => {
                if (this.resqMap && this.resqMap.map && this.assignment) {
                    const lat = this.assignment.emergencyLat || this.assignment.emergency_lat;
                    const lng = this.assignment.emergencyLng || this.assignment.emergency_lng;
                    if (lat && lng) {
                        this.resqMap.map.setView([parseFloat(lat), parseFloat(lng)], 15);
                        if (window.showToast) window.showToast('Map centered on emergency location', 'info');
                    }
                }
            };
        }
        
        if (refreshBtn) {
            refreshBtn.onclick = async () => {
                if (this.assignment && (this.assignment.teamId || this.assignment.team_id)) {
                    await this.refreshTeamLocation();
                } else {
                    if (window.showToast) window.showToast('No team assigned to this mission', 'warning');
                }
            };
        }
    }

    async show(assignment) {
        console.log('TrackMissionModal.show called');
        
        // Normalize property names
        if (!assignment.team_id && assignment.teamId) {
            assignment.team_id = assignment.teamId;
        }
        if (!assignment.teamId && assignment.team_id) {
            assignment.teamId = assignment.team_id;
        }
        
        this.assignment = assignment;
        
        // Fetch team location if not already present
        if (assignment.team_id && !assignment.team_lat && !assignment.team_lng) {
            console.log('Fetching team location for team:', assignment.team_id);
            try {
                const response = await fetch(`http://localhost:5000/api/teams/${assignment.team_id}/live-location`);
                if (response.ok) {
                    const location = await response.json();
                    if (location && location.latitude && location.longitude) {
                        assignment.team_lat = parseFloat(location.latitude);
                        assignment.team_lng = parseFloat(location.longitude);
                        console.log('Team location fetched:', assignment.team_lat, assignment.team_lng);
                    } else {
                        console.warn('No valid location data from API');
                    }
                } else {
                    console.error('Failed to fetch team location, status:', response.status);
                }
            } catch (error) {
                console.error('Error fetching team location:', error);
            }
        }
        
        // Render the modal
        this.render();
        
        // Wait for DOM to update
        await new Promise(resolve => setTimeout(resolve, 50));
        
        // Get modal reference
        this.modal = document.getElementById('trackMissionModal');
        if (!this.modal) {
            console.error('Modal not found after render!');
            return;
        }
        
        // Extract location data
        const isAssignmentModel = assignment instanceof window.Assignment;
        
        let emergencyLat = null, emergencyLng = null;
        let teamLat = null, teamLng = null;
        
        // Get emergency location
        if (isAssignmentModel) {
            emergencyLat = assignment.emergencyLat ? parseFloat(assignment.emergencyLat) : null;
            emergencyLng = assignment.emergencyLng ? parseFloat(assignment.emergencyLng) : null;
            teamLat = assignment.teamLat ? parseFloat(assignment.teamLat) : null;
            teamLng = assignment.teamLng ? parseFloat(assignment.teamLng) : null;
        } else {
            emergencyLat = assignment.emergency_lat || assignment.emergencyLat || null;
            emergencyLng = assignment.emergency_lng || assignment.emergencyLng || null;
            teamLat = assignment.team_lat || assignment.teamLat || null;
            teamLng = assignment.team_lng || assignment.teamLng || null;
        }
        
        // Convert to numbers if they're strings
        if (emergencyLat && typeof emergencyLat === 'string') emergencyLat = parseFloat(emergencyLat);
        if (emergencyLng && typeof emergencyLng === 'string') emergencyLng = parseFloat(emergencyLng);
        if (teamLat && typeof teamLat === 'string') teamLat = parseFloat(teamLat);
        if (teamLng && typeof teamLng === 'string') teamLng = parseFloat(teamLng);
        
        console.log('Location data:', { emergencyLat, emergencyLng, teamLat, teamLng });
        
        // Populate all text fields
        this.populateTextFields(assignment, isAssignmentModel, emergencyLat, emergencyLng, teamLat, teamLng);
        
        // Show modal
        this.modal.classList.add('show');
        this.modal.style.display = 'flex';
        
        // Initialize map
        setTimeout(() => {
            this.initMap(emergencyLat, emergencyLng, teamLat, teamLng);
        }, 200);
    }
    
    populateTextFields(assignment, isAssignmentModel, emergencyLat, emergencyLng, teamLat, teamLng) {
        // Mission ID
        const missionIdEl = document.getElementById('trackMissionId');
        if (missionIdEl) missionIdEl.textContent = `#${assignment.id}`;
        
        // Signal Code
        let signalCode = '—';
        if (isAssignmentModel && assignment.getSignalCode) {
            signalCode = assignment.getSignalCode();
        } else {
            signalCode = assignment.signal_code || assignment.signalCode || `DS-${assignment.distress_id || assignment.distressId || '?'}`;
        }
        const signalCodeEl = document.getElementById('trackSignalCode');
        if (signalCodeEl) signalCodeEl.textContent = signalCode;
        
        // Emergency Type
        const emergencyType = isAssignmentModel ? assignment.emergencyType : (assignment.emergencyType || 'Emergency');
        const emergencyTypeEl = document.getElementById('trackEmergencyType');
        if (emergencyTypeEl) emergencyTypeEl.textContent = emergencyType;
        
        // Team Name
        const teamName = isAssignmentModel ? assignment.teamName : (assignment.teamName || 'Unassigned');
        const teamNameEl = document.getElementById('trackTeamName');
        if (teamNameEl) teamNameEl.textContent = teamName;
        
        // Rescuer Name
        let rescuerName = isAssignmentModel ? (assignment.rescuerName?.trim() || 'Not assigned yet') : (assignment.rescuer_name || 'Not assigned yet');
        if (rescuerName === ' ') rescuerName = 'Not assigned yet';
        const rescuerNameEl = document.getElementById('trackRescuerName');
        if (rescuerNameEl) rescuerNameEl.textContent = rescuerName;
        
        // Status
        const statusText = isAssignmentModel ? assignment.getStatusText() : (assignment.status || 'assigned');
        const statusClass = isAssignmentModel ? assignment.getStatusClass() : 'in-progress';
        const statusEl = document.getElementById('trackStatus');
        if (statusEl) statusEl.innerHTML = `<span class="badge ${statusClass}">${statusText}</span>`;
        
        // ETA
        
        let etaDisplay = '—';
        if (isAssignmentModel) {
            etaDisplay = assignment.getFormattedEta();
        } else {
            // Try multiple possible field names
            const eta = assignment.eta || assignment.eta_minutes || assignment.etaMinutes;
            if (eta && eta !== '—') {
                const etaNum = typeof eta === 'number' ? eta : parseInt(eta);
                if (!isNaN(etaNum)) {
                    etaDisplay = etaNum < 60 ? `${etaNum} min` : `${Math.floor(etaNum / 60)}h ${etaNum % 60}m`;
                } else {
                    etaDisplay = eta;
                }
            }
        }
        const etaEl = document.getElementById('trackEta');
        if (etaEl) etaEl.textContent = etaDisplay;
        
        // Progress
        const progress = isAssignmentModel ? assignment.progress : (assignment.progress || 0);
        const progressText = progress === 100 ? 'Complete' : `${progress}%`;
        const progressEl = document.getElementById('trackProgress');
        if (progressEl) progressEl.textContent = progressText;
        
        // Emergency Location
        const locationDisplay = (emergencyLat && emergencyLng) ? `${emergencyLat.toFixed(6)}, ${emergencyLng.toFixed(6)}` : '—';
        const locationSpan = document.getElementById('trackLocation');
        if (locationSpan) {
            if (emergencyLat && emergencyLng) {
                locationSpan.innerHTML = `<a href="https://maps.google.com/?q=${emergencyLat},${emergencyLng}" target="_blank"> ${locationDisplay}</a>`;
            } else {
                locationSpan.textContent = locationDisplay;
            }
        }
        
        // Team Current Location
        const teamLocationDisplay = (teamLat && teamLng) ? `${teamLat.toFixed(6)}, ${teamLng.toFixed(6)}` : '—';
        const teamLocationEl = document.getElementById('trackTeamLocation');
        if (teamLocationEl) {
            teamLocationEl.textContent = teamLocationDisplay;
            console.log('Team location display set to:', teamLocationDisplay);
        }
        
        // Distress ID
        const distressId = isAssignmentModel ? assignment.distressId : (assignment.distressId || '—');
        const distressIdEl = document.getElementById('trackDistressId');
        if (distressIdEl) distressIdEl.textContent = distressId;
        
        // Route info
        const routeInfoDiv = document.getElementById('routeInfo');
        const originNode = isAssignmentModel ? assignment.originNodeId : (assignment.origin_node_id || assignment.originNodeId);
        const targetNode = isAssignmentModel ? assignment.targetNodeId : (assignment.target_node_id || assignment.targetNodeId);
        const routeData = isAssignmentModel ? assignment.getRouteData?.() : (assignment.route_data || assignment.routeData);
        
        if (routeInfoDiv && (originNode || targetNode || routeData)) {
            routeInfoDiv.style.display = 'block';
            const originNodeEl = document.getElementById('trackOriginNode');
            const targetNodeEl = document.getElementById('trackTargetNode');
            const routeInfoEl = document.getElementById('trackRouteInfo');
            
            if (originNodeEl) originNodeEl.textContent = originNode || '—';
            if (targetNodeEl) targetNodeEl.textContent = targetNode || '—';
            
            let routeInfoText = '—';
            if (routeData) {
                if (typeof routeData === 'object') {
                    routeInfoText = `Path: ${routeData.path?.length || 0} nodes, Distance: ${routeData.distance || '?'} km`;
                } else if (typeof routeData === 'string') {
                    routeInfoText = routeData.substring(0, 100);
                }
            }
            if (routeInfoEl) routeInfoEl.textContent = routeInfoText;
        } else if (routeInfoDiv) {
            routeInfoDiv.style.display = 'none';
        }
    }
    
    initMap(emergencyLat, emergencyLng, teamLat, teamLng) {
        console.log('initMap called with:', { emergencyLat, emergencyLng, teamLat, teamLng });
        
        const mapContainer = document.getElementById('trackMissionMapContainer');
        if (!mapContainer) {
            console.error('Map container not found!');
            return;
        }
        
        // Clear existing map container
        mapContainer.innerHTML = '';
        
        // Create unique ID for this map instance
        const uniqueId = `track-map-${Date.now()}`;
        mapContainer.id = uniqueId;
        
        // Make sure the container has height
        mapContainer.style.height = '450px';
        mapContainer.style.width = '100%';
        mapContainer.style.minHeight = '450px';
        
        // Check if Leaflet is loaded
        if (!window.L) {
            console.error('Leaflet not loaded!');
            if (window.showToast) window.showToast('Map library not loaded', 'error');
            return;
        }
        
        // Initialize ResqMap
        this.resqMap = new ResqMap();
        this.resqMap.render(uniqueId);
        
        // Wait for map to initialize with retry
        let retries = 0;
        const maxRetries = 20;
        
        const waitForMap = setInterval(() => {
            retries++;
            console.log(`Waiting for map... attempt ${retries}`);
            
            if (this.resqMap && this.resqMap.map) {
                clearInterval(waitForMap);
                console.log('Map initialized!');
                
                // Add emergency marker
                if (emergencyLat && emergencyLng) {
                    const distressSignal = {
                        id: this.assignment?.id || 'mission',
                        latitude: emergencyLat,
                        longitude: emergencyLng,
                        name: this.assignment?.rescuerName || 'Emergency',
                        reason: this.assignment?.emergencyType || this.assignment?.emergency_type || 'Emergency Mission',
                        status: 'active',
                        created_at: new Date().toISOString()
                    };
                    
                    this.resqMap.addDistressMarker(distressSignal);
                    
                    // Add TEAM marker (location comes from rescuer)
                    if (teamLat && teamLng) {
                        const team = {
                            id: this.assignment?.teamId || this.assignment?.team_id || 'team',
                            name: this.assignment?.teamName || this.assignment?.team_name || 'Rescue Team',
                            lat: teamLat,
                            lng: teamLng,
                            status: 'deployed',
                            members: []
                        };
                        
                        this.resqMap.addTeamMarker(team);
                        this.resqMap.drawRoute(teamLat, teamLng, emergencyLat, emergencyLng, '#ff6b6b');
                        this.addMissionInfoToMap(emergencyLat, emergencyLng, teamLat, teamLng);
                        
                        const bounds = L.latLngBounds([
                            [emergencyLat, emergencyLng],
                            [teamLat, teamLng]
                        ]);
                        this.resqMap.map.fitBounds(bounds, { padding: [50, 50] });
                    } else {
                        this.resqMap.map.setView([emergencyLat, emergencyLng], 15);
                    }
                } else {
                    console.warn('No emergency location to display on map');
                }
            } else if (retries >= maxRetries) {
                clearInterval(waitForMap);
                console.error('Map initialization timeout');
                if (window.showToast) window.showToast('Map failed to load', 'error');
            }
        }, 200);
    }
    
    addMissionInfoToMap(emergencyLat, emergencyLng, teamLat, teamLng) {
    if (!this.resqMap || !this.resqMap.map) return;
    
    const distance = this.calculateDistance(teamLat, teamLng, emergencyLat, emergencyLng);
    
    const isAssignmentModel = this.assignment instanceof window.Assignment;
    
    // FIXED: Get the already formatted ETA from the DOM
    let eta = '—';
    const etaElement = document.getElementById('trackEta');
    if (etaElement) {
        eta = etaElement.textContent;  // This already has "30 min"
    } else {
        // Fallback: format it manually
        const rawEta = this.assignment?.eta || this.assignment?.eta_minutes;
        if (rawEta && rawEta !== '—') {
            const etaNum = typeof rawEta === 'number' ? rawEta : parseInt(rawEta);
            if (!isNaN(etaNum)) {
                eta = etaNum < 60 ? `${etaNum} min` : `${Math.floor(etaNum / 60)}h ${etaNum % 60}m`;
            } else {
                eta = rawEta;
            }
        }
    }
    
    const teamName = isAssignmentModel ? (this.assignment.teamName || 'Rescue Team') : 
                    (this.assignment?.team_name || this.assignment?.teamName || 'Rescue Team');
    
    const InfoControl = L.Control.extend({
        onAdd: () => {
            const div = L.DomUtil.create('div', 'mission-info-panel');
            div.innerHTML = `
                <div style="background: white; padding: 12px 16px; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.2); min-width: 240px; border-left: 4px solid #ff6b6b;">
                    <div style="font-weight: bold; margin-bottom: 8px; color: #dc3545;">
                        <i class="fas fa-tasks"></i> MISSION #${this.assignment?.id}
                    </div>
                    <div style="margin-bottom: 6px;">
                        <span style="font-weight: 500;">Emergency:</span> ${isAssignmentModel ? this.assignment.emergencyType : (this.assignment?.emergency_type || this.assignment?.emergencyType || 'Emergency')}
                    </div>
                    <div style="margin-bottom: 6px;">
                        <span style="font-weight: 500;">Team:</span> ${teamName}
                    </div>
                    <div style="margin-bottom: 6px;">
                        <span style="font-weight: 500;">Distance:</span> ${distance.toFixed(1)} km
                    </div>
                    <div style="margin-bottom: 6px;">
                        <span style="font-weight: 500;">ETA:</span> ${eta}
                    </div>
                    <div>
                        <span style="font-weight: 500;">Status:</span> 
                        <span class="badge ${isAssignmentModel ? this.assignment.getStatusClass() : 'in-progress'}">
                            ${isAssignmentModel ? this.assignment.getStatusText() : (this.assignment?.status || 'Assigned')}
                        </span>
                    </div>
                    <div style="margin-top: 8px; font-size: 11px; color: #666; border-top: 1px solid #eee; padding-top: 6px;">
                        <i class="fas fa-info-circle"></i> Team location updates with rescuer GPS
                    </div>
                </div>
            `;
            return div;
        }
    });
    
    // Remove existing info control if it exists
    if (this.currentInfoControl) {
        this.resqMap.map.removeControl(this.currentInfoControl);
    }
    
    const infoControl = new InfoControl({ position: 'bottomleft' });
    infoControl.addTo(this.resqMap.map);
    this.currentInfoControl = infoControl;
}
    
    calculateDistance(lat1, lng1, lat2, lng2) {
        const R = 6371; // Earth's radius in km
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLng = (lng2 - lng1) * Math.PI / 180;
        const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                  Math.cos(lat1 * Math.PI/180) * Math.cos(lat2 * Math.PI/180) *
                  Math.sin(dLng/2) * Math.sin(dLng/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        return R * c;
    }
    
    async refreshTeamLocation() {
        const teamId = this.assignment?.teamId || this.assignment?.team_id;
        
        if (!teamId) {
            console.warn('No team ID found');
            if (window.showToast) window.showToast('No team assigned to this mission', 'warning');
            return;
        }
        
        const teamLocationEl = document.getElementById('trackTeamLocation');
        
        try {
            // Show loading state
            if (teamLocationEl) teamLocationEl.textContent = 'Loading...';
            
            const response = await fetch(`http://localhost:5000/api/teams/${teamId}/live-location`);
            
            if (response.ok) {
                const location = await response.json();
                console.log('Refresh - Team location response:', location);
                
                if (location && location.latitude && location.longitude) {
                    const newLat = parseFloat(location.latitude);
                    const newLng = parseFloat(location.longitude);
                    
                    // Update text display
                    if (teamLocationEl) {
                        teamLocationEl.textContent = `${newLat.toFixed(6)}, ${newLng.toFixed(6)}`;
                    }
                    
                    // Update assignment object
                    this.assignment.team_lat = newLat;
                    this.assignment.team_lng = newLng;
                    this.assignment.teamLat = newLat;
                    this.assignment.teamLng = newLng;
                    
                    // Update map if it exists
                    if (this.resqMap && this.resqMap.map) {
                        // Clear existing team markers
                        this.resqMap.clearTeamMarkers();
                        
                        const team = {
                            id: teamId,
                            name: this.assignment.teamName || this.assignment.teamName || 'Rescue Team',
                            lat: newLat,
                            lng: newLng,
                            status: 'deployed',
                            members: []
                        };
                        
                        this.resqMap.addTeamMarker(team);
                        
                        const emergencyLat = this.assignment.emergencyLat || this.assignment.emergency_lat;
                        const emergencyLng = this.assignment.emergencyLng || this.assignment.emergency_lng;
                        
                        if (emergencyLat && emergencyLng) {
                            // Redraw route with new team location
                            this.resqMap.drawRoute(newLat, newLng, 
                                parseFloat(emergencyLat), parseFloat(emergencyLng), 
                                '#ff6b6b');
                            
                            // Center map on team location
                            this.resqMap.map.setView([newLat, newLng], 14);
                            
                            // Update info panel
                            this.addMissionInfoToMap(
                                parseFloat(emergencyLat), 
                                parseFloat(emergencyLng), 
                                newLat, 
                                newLng
                            );
                        }
                        
                        if (window.showToast) window.showToast('Team location updated from rescuer GPS', 'success');
                    }
                } else {
                    if (teamLocationEl) teamLocationEl.textContent = 'No live location available';
                    if (window.showToast) window.showToast('No live location data for this team', 'warning');
                }
            } else {
                console.error('Failed to fetch location, status:', response.status);
                if (teamLocationEl) teamLocationEl.textContent = 'Failed to load';
                if (window.showToast) window.showToast('Failed to fetch team location', 'error');
            }
        } catch (error) {
            console.error('Error refreshing team location:', error);
            if (teamLocationEl) teamLocationEl.textContent = 'Error loading location';
            if (window.showToast) window.showToast('Failed to refresh location', 'error');
        }
    }
    
    hide() {
        if (this.modal) {
            this.modal.classList.remove('show');
            this.modal.style.display = 'none';
            
            // Clean up map
            if (this.resqMap) {
                if (this.resqMap.map) {
                    this.resqMap.map.remove();
                }
                this.resqMap = null;
            }
            
            // Remove modal from DOM after animation
            setTimeout(() => {
                if (this.modal && this.modal.parentNode) {
                    this.modal.remove();
                }
            }, 300);
            
            this.assignment = null;
            this.currentInfoControl = null;
        }
    }
}