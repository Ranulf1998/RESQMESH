export class AssignmentDetailsModal {
    constructor() {
        this.modal = null;
        this.currentAssignmentId = null;
    }

    render() {
        // Always remove existing modal and create fresh
        const existingModal = document.getElementById('assignmentDetailsModal');
        if (existingModal) {
            existingModal.remove();
        }

        const modalHtml = `
            <div id="assignmentDetailsModal" class="modal">
                <div class="modal-content" style="max-width: 550px;">
                    <div class="modal-header">
                        <h2><i class="fas fa-tasks"></i> Mission Details</h2>
                        <span class="close-btn">&times;</span>
                    </div>
                    <div class="modal-body">
                        <div class="emergency-info">
                            <p><strong>Mission ID:</strong> <span id="modalMissionId">—</span></p>
                            <p><strong>Status:</strong> <span id="modalMissionStatus">—</span></p>
                            <p><strong>Emergency Type:</strong> <span id="modalEmergencyType">—</span></p>
                            <p><strong>Assigned Team:</strong> <span id="modalTeamName">—</span></p>
                        </div>

                        <div class="emergency-info">
                            <p><strong>Assigned Rescuer:</strong> <span id="modalRescuerName">—</span></p>
                            <p><strong>Assigned By:</strong> <span id="modalAssignedBy">—</span></p>
                        </div>

                        <div class="emergency-info">
                            <p><strong>Emergency Location:</strong> <span id="modalLocation">—</span></p>
                        </div>

                        <div class="emergency-info">
                            <p><strong>Assigned At:</strong> <span id="modalAssignedAt">—</span></p>
                            <p><strong>ETA:</strong> <span id="modalEta">—</span></p>
                            <p><strong>Completed At:</strong> <span id="modalCompletedAt">—</span></p>
                        </div>

                        <div class="emergency-info">
                            <p><strong>Distress Signal ID:</strong> <span id="modalDistressId">—</span></p>
                            <p><strong>Signal Code:</strong> <span id="modalSignalCode">—</span></p>
                        </div>

                        <div class="emergency-info" id="routeInfoSection" style="display: none;">
                            <p><strong>Route Data:</strong> <span id="modalRouteData">—</span></p>
                            <p><strong>Origin Node:</strong> <span id="modalOriginNode">—</span></p>
                            <p><strong>Target Node:</strong> <span id="modalTargetNode">—</span></p>
                        </div>

                        <div class="progress-section" id="progressSection" style="display: none; margin-top: 16px;">
                            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                                <strong>Mission Progress</strong>
                                <span id="modalProgressPercent">0%</span>
                            </div>
                            <div class="progress-bar-container" style="background: #e9ecef; border-radius: 10px; overflow: hidden;">
                                <div id="modalProgressFill" style="width: 0%; height: 24px; background: linear-gradient(90deg, #17a2b8, #28a745); transition: width 0.3s; display: flex; align-items: center; justify-content: center; color: white; font-size: 12px; font-weight: bold;"></div>
                            </div>
                            <p id="modalProgressNotes" style="margin-top: 8px; font-size: 12px; color: var(--gray);"></p>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" id="closeModalBtn">Close</button>
                        <button class="btn btn-primary" id="trackOnMapBtn">
                            <i class="fas fa-map-marker-alt"></i> Track on Map
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        this.modal = document.getElementById('assignmentDetailsModal');
        
        // Setup close buttons
        const closeBtn = this.modal.querySelector('.close-btn');
        const closeModalBtn = document.getElementById('closeModalBtn');
        
        if (closeBtn) {
            closeBtn.onclick = () => this.hide();
        }
        if (closeModalBtn) {
            closeModalBtn.onclick = () => this.hide();
        }
        
        // Setup track button
        const trackBtn = document.getElementById('trackOnMapBtn');
        if (trackBtn) {
            trackBtn.onclick = () => {
                const id = this.currentAssignmentId;
                console.log('Track button clicked, ID:', id);
                if (id) {
                    this.hide();
                    if (window.assignmentsController && window.assignmentsController.showTrackModal) {
                        window.assignmentsController.showTrackModal(id);
                    }
                } else {
                    console.error('No assignment ID');
                }
            };
        }
        
        this.modal.onclick = (e) => {
            if (e.target === this.modal) this.hide();
        };
    }

    show(data) {
        console.log('AssignmentDetailsModal.show called with data:', data);
        
        // Store the ID
        this.currentAssignmentId = data && data.id ? parseInt(data.id) : null;
        console.log('Stored assignment ID:', this.currentAssignmentId);
        
        // Always re-render to ensure fresh DOM
        this.render();
        
        this.modal = document.getElementById('assignmentDetailsModal');
        if (!this.modal) {
            console.error('Modal not found');
            return;
        }
        
        // Now populate the modal with data
        const isAssignmentModel = data instanceof window.Assignment;
        
        const getProp = (snakeCase, camelCase) => {
            if (isAssignmentModel) {
                return data[camelCase] !== undefined ? data[camelCase] : data[snakeCase];
            }
            return data[snakeCase] !== undefined ? data[snakeCase] : data[camelCase];
        };
        
        // Get location
        let location = '—';
        let emergencyLat = getProp('emergency_lat', 'emergencyLat');
        let emergencyLng = getProp('emergency_lng', 'emergencyLng');
        
        if (emergencyLat && emergencyLng) {
            location = `${parseFloat(emergencyLat).toFixed(6)}, ${parseFloat(emergencyLng).toFixed(6)}`;
        } else if (data.location) {
            location = data.location;
        } else if (isAssignmentModel && data.getLocation) {
            location = data.getLocation();
        }
        
        // Get ETA
        let etaDisplay = '—';
        if (isAssignmentModel && data.getFormattedEta) {
            etaDisplay = data.getFormattedEta();
        } else {
            const eta = getProp('eta_minutes', 'etaMinutes') || data.eta;
            etaDisplay = eta ? `${eta} minutes` : '—';
        }
        
        // Get status
        let statusText = 'assigned';
        let statusClass = 'in-progress';
        
        if (isAssignmentModel) {
            statusText = data.getStatusText();
            statusClass = data.getStatusClass();
        } else {
            statusText = data.status || 'assigned';
            if (statusText === 'assigned') {
                statusText = 'In Progress';
                statusClass = 'in-progress';
            } else if (statusText === 'in_progress') {
                statusText = 'In Progress';
                statusClass = 'in-progress';
            } else if (statusText === 'completed') {
                statusText = 'Completed';
                statusClass = 'completed';
            } else if (statusText === 'canceled') {
                statusText = 'Canceled';
                statusClass = 'canceled';
            }
        }
        
        const assignedByName = getProp('assigned_by_name', 'assignedByName') || 'System';
        const signalCode = getProp('signal_code', 'signalCode') || data.code || '—';
        
        let rescuerName = getProp('rescuer_name', 'rescuerName');
        if (!rescuerName || rescuerName.trim() === '') {
            rescuerName = 'Not assigned';
        }
        
        const teamName = getProp('team_name', 'teamName') || 'Unassigned';
        const emergencyType = getProp('emergency_type', 'emergencyType') || 'Emergency';
        
        // Populate modal fields
        const missionIdEl = document.getElementById('modalMissionId');
        const missionStatusEl = document.getElementById('modalMissionStatus');
        const emergencyTypeEl = document.getElementById('modalEmergencyType');
        const teamNameEl = document.getElementById('modalTeamName');
        const rescuerNameEl = document.getElementById('modalRescuerName');
        const assignedByEl = document.getElementById('modalAssignedBy');
        const locationEl = document.getElementById('modalLocation');
        const assignedAtEl = document.getElementById('modalAssignedAt');
        const etaEl = document.getElementById('modalEta');
        const completedAtEl = document.getElementById('modalCompletedAt');
        const distressIdEl = document.getElementById('modalDistressId');
        const signalCodeEl = document.getElementById('modalSignalCode');
        
        if (missionIdEl) missionIdEl.textContent = `#${data.id}`;
        if (missionStatusEl) missionStatusEl.innerHTML = `<span class="badge ${statusClass}">${statusText}</span>`;
        if (emergencyTypeEl) emergencyTypeEl.textContent = emergencyType;
        if (teamNameEl) teamNameEl.textContent = teamName;
        if (rescuerNameEl) rescuerNameEl.textContent = rescuerName;
        if (assignedByEl) assignedByEl.textContent = assignedByName;
        if (locationEl) locationEl.textContent = location;
        
        const assignedAt = getProp('assigned_at', 'assignedAt');
        if (assignedAtEl) assignedAtEl.textContent = assignedAt ? new Date(assignedAt).toLocaleString() : '—';
        
        if (etaEl) etaEl.textContent = etaDisplay;
        
        const completedAt = getProp('completed_at', 'completedAt');
        if (completedAtEl) completedAtEl.textContent = completedAt ? new Date(completedAt).toLocaleString() : '—';
        
        const distressId = getProp('distress_id', 'distressId');
        if (distressIdEl) distressIdEl.textContent = distressId || '—';
        if (signalCodeEl) signalCodeEl.textContent = signalCode;
        
        // Show/hide track button
        const trackBtn = document.getElementById('trackOnMapBtn');
        if (trackBtn) {
            trackBtn.style.display = (emergencyLat && emergencyLng) ? 'inline-flex' : 'none';
        }
        
        // Show modal
        this.modal.classList.add('show');
        
        console.log('Modal displayed with data');
    }

    hide() {
        if (this.modal) {
            this.modal.classList.remove('show');
            this.currentAssignmentId = null;
        }
    }
}