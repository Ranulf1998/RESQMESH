import { AssignEmergencyModal } from '../components/modals/emergencyModals/AssignEmergencyModal.js';
import { EmergencyDetailsModal } from '../components/modals/emergencyModals/EmergencyDetailsModal.js';
import { CancelEmergencyModal } from '../components/modals/emergencyModals/CancelEmergencyModal.js';
import { ResolveEmergencyModal } from '../components/modals/emergencyModals/ResolveEmergencyModal.js';
import { DeleteEmergencyModal } from '../components/modals/emergencyModals/DeleteEmergencyModal.js';

export default class EmergenciesController {
    constructor() {
        console.log('✅ Emergencies controller started');
        this.distressSignals = [];
        this.assignModal = new AssignEmergencyModal();
        this.detailsModal = new EmergencyDetailsModal();
        this.cancelModal = new CancelEmergencyModal();
        this.resolveModal = new ResolveEmergencyModal();
        this.deleteModal = new DeleteEmergencyModal();
        this.currentPage = 1;
        this.itemsPerPage = 10;
        this.totalPages = 1;
        this.pendingDeleteId = null;
        this.init();
    }

    init() {
        this.assignModal.render();
        this.detailsModal.render();
        this.cancelModal.render();
        this.resolveModal.render();
        this.deleteModal.render();
        this.loadDistressSignals();
        this.setupEventListeners();
        this.setupCloudSync();
        this.setupWebSocketListener();
        
        window.emergenciesController = this;
    }

    silentRefresh() {
        this.loadDistressSignals(true);
    }

    showLoadingState() {
        const tbody = document.getElementById('distress-table-body');
        if (tbody) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" class="loading-row">
                        <div class="spinner"></div>
                        <p>Loading...</p>
                    </td>
                </tr>
            `;
        }
    }

    showErrorState() {
        const tbody = document.getElementById('distress-table-body');
        if (tbody) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" class="error-row">
                        <i class="fas fa-exclamation-circle"></i>
                        <p>Failed to load</p>
                        <button class="btn btn-primary btn-sm" onclick="window.emergenciesController.loadDistressSignals()">
                            Retry
                        </button>
                    </td>
                </tr>
            `;
        }
    }

    showEmptyState() {
        const tbody = document.getElementById('distress-table-body');
        if (tbody) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" class="empty-row">
                        <p>No distress signals found</p>
                    </td>
                </tr>
            `;
        }
    }

    async loadDistressSignals(silent = false) {
        console.log('Loading distress signals...');
        
        if (!silent) {
            this.showLoadingState();
        }
        
        try {
            let signalsData;
            if (window.api && window.api.getDistressSignals) {
                signalsData = await window.api.getDistressSignals();
            } else {
                const response = await fetch('http://localhost:5000/api/distress-signals');
                signalsData = await response.json();
            }
            
            let assignmentsData;
            if (window.api && window.api.getAssignments) {
                assignmentsData = await window.api.getAssignments();
            } else {
                const assignmentsResponse = await fetch('http://localhost:5000/api/assignments');
                assignmentsData = await assignmentsResponse.json();
            }
            
            if (window.Emergency) {
                this.distressSignals = signalsData.map(data => {
                    const signal = window.Emergency.fromAPI(data);
                    const activeAssignment = assignmentsData.find(a => a.distress_id === signal.id && a.status !== 'completed');
                    
                    if (signal.status === 'resolved') {
                        signal.displayStatus = 'Resolved';
                    } else if (signal.status === 'canceled') {
                        signal.displayStatus = 'Canceled';
                    } else if (activeAssignment) {
                        signal.displayStatus = 'Distress';
                        signal.assignedTeam = activeAssignment.team_name;
                        signal.assignedAt = activeAssignment.assigned_at;
                        signal.assignmentId = activeAssignment.id;
                        signal.rescuerId = activeAssignment.rescuer_id;
                        signal.rescuerName = activeAssignment.rescuer_name;
                    } else {
                        signal.displayStatus = 'Distress';
                    }
                    return signal;
                });
            } else {
                this.distressSignals = [...signalsData];
                this.distressSignals.forEach(signal => {
                    const activeAssignment = assignmentsData.find(a => a.distress_id === signal.id && a.status !== 'completed');
                    
                    if (signal.status === 'resolved') {
                        signal.display_status = 'Resolved';
                    } else if (signal.status === 'canceled') {
                        signal.display_status = 'Canceled';
                    } else if (activeAssignment) {
                        signal.display_status = 'Distress';
                        signal.assigned_team = activeAssignment.team_name;
                        signal.assigned_at = activeAssignment.assigned_at;
                        signal.assignment_id = activeAssignment.id;
                        signal.rescuer_id = activeAssignment.rescuer_id;
                        signal.rescuer_name = activeAssignment.rescuer_name;
                    } else {
                        signal.display_status = 'Distress';
                    }
                });
            }
            
            this.updateStats();
            this.renderDistressTable();
            
        } catch (error) {
            console.error('Error loading distress signals:', error);
            if (!silent) {
                this.showErrorState();
            }
            if (!silent && window.showToast) {
                window.showToast('Failed to load distress signals', 'error');
            }
        }
    }

    updateStats() {
        const total = this.distressSignals.length;
        let active = 0, canceled = 0, resolved = 0;
        
        if (window.Emergency && this.distressSignals[0] instanceof window.Emergency) {
            active = this.distressSignals.filter(s => s.isActive()).length;
            canceled = this.distressSignals.filter(s => s.isCanceled()).length;
            resolved = this.distressSignals.filter(s => s.isResolved()).length;
        } else {
            active = this.distressSignals.filter(s => s.display_status === 'Distress').length;
            canceled = this.distressSignals.filter(s => s.display_status === 'Canceled').length;
            resolved = this.distressSignals.filter(s => s.display_status === 'Resolved').length;
        }
        
        const totalEl = document.getElementById('stat-total');
        const activeEl = document.getElementById('stat-active');
        const canceledEl = document.getElementById('stat-canceled');
        const resolvedEl = document.getElementById('stat-resolved');
        
        if (totalEl) totalEl.textContent = total;
        if (activeEl) activeEl.textContent = active;
        if (canceledEl) canceledEl.textContent = canceled;
        if (resolvedEl) resolvedEl.textContent = resolved;
    }

    getPaginatedData(filteredSignals) {
        const startIndex = (this.currentPage - 1) * this.itemsPerPage;
        const endIndex = startIndex + this.itemsPerPage;
        return filteredSignals.slice(startIndex, endIndex);
    }

    renderPagination(filteredSignals) {
        this.totalPages = Math.ceil(filteredSignals.length / this.itemsPerPage);
        
        const paginationContainer = document.getElementById('pagination-container');
        if (!paginationContainer) return;
        
        if (this.totalPages <= 1) {
            paginationContainer.innerHTML = '';
            return;
        }
        
        let paginationHtml = '<div class="pagination">';
        
        paginationHtml += `
            <button class="pagination-btn" onclick="window.emergenciesController.goToPage(${this.currentPage - 1})" 
                ${this.currentPage === 1 ? 'disabled' : ''}>
                <i class="fas fa-chevron-left"></i> Previous
            </button>
        `;
        
        const startPage = Math.max(1, this.currentPage - 2);
        const endPage = Math.min(this.totalPages, this.currentPage + 2);
        
        if (startPage > 1) {
            paginationHtml += `<button class="pagination-btn" onclick="window.emergenciesController.goToPage(1)">1</button>`;
            if (startPage > 2) paginationHtml += `<span class="pagination-dots">...</span>`;
        }
        
        for (let i = startPage; i <= endPage; i++) {
            paginationHtml += `
                <button class="pagination-btn ${i === this.currentPage ? 'active' : ''}" 
                    onclick="window.emergenciesController.goToPage(${i})">
                    ${i}
                </button>
            `;
        }
        
        if (endPage < this.totalPages) {
            if (endPage < this.totalPages - 1) paginationHtml += `<span class="pagination-dots">...</span>`;
            paginationHtml += `<button class="pagination-btn" onclick="window.emergenciesController.goToPage(${this.totalPages})">${this.totalPages}</button>`;
        }
        
        paginationHtml += `
            <button class="pagination-btn" onclick="window.emergenciesController.goToPage(${this.currentPage + 1})" 
                ${this.currentPage === this.totalPages ? 'disabled' : ''}>
                Next <i class="fas fa-chevron-right"></i>
            </button>
        `;
        
        paginationHtml += `
            <div class="pagination-info">
                <select class="pagination-select" onchange="window.emergenciesController.changeItemsPerPage(this.value)">
                    <option value="10" ${this.itemsPerPage === 10 ? 'selected' : ''}>10 per page</option>
                    <option value="25" ${this.itemsPerPage === 25 ? 'selected' : ''}>25 per page</option>
                    <option value="50" ${this.itemsPerPage === 50 ? 'selected' : ''}>50 per page</option>
                    <option value="100" ${this.itemsPerPage === 100 ? 'selected' : ''}>100 per page</option>
                </select>
                <span class="pagination-count">
                    Showing ${Math.min((this.currentPage - 1) * this.itemsPerPage + 1, filteredSignals.length)} - 
                    ${Math.min(this.currentPage * this.itemsPerPage, filteredSignals.length)} of ${filteredSignals.length}
                </span>
            </div>
        `;
        
        paginationHtml += '</div>';
        paginationContainer.innerHTML = paginationHtml;
    }

    goToPage(page) {
        if (page < 1 || page > this.totalPages) return;
        this.currentPage = page;
        this.renderDistressTable();
    }

    changeItemsPerPage(itemsPerPage) {
        this.itemsPerPage = parseInt(itemsPerPage);
        this.currentPage = 1;
        this.renderDistressTable();
    }

    renderDistressTable() {
        const tbody = document.getElementById('distress-table-body');
        if (!tbody) return;
        
        let filteredSignals = this.applyFiltersToSignals();
        
        filteredSignals.sort((a, b) => {
            let getStatus = (signal) => {
                if (window.Emergency && signal.getStatusText) {
                    return signal.getStatusText();
                }
                return signal.display_status || signal.displayStatus || signal.status;
            };
            
            const statusA = getStatus(a);
            const statusB = getStatus(b);
            
            const statusOrder = {
                'Distress': 1,
                'distress': 1,
                'active': 1,
                'Canceled': 2,
                'canceled': 2,
                'Resolved': 3,
                'resolved': 3
            };
            
            const orderA = statusOrder[statusA] || 2;
            const orderB = statusOrder[statusB] || 2;
            
            if (orderA !== orderB) {
                return orderA - orderB;
            }
            
            if (orderA === 1 && orderB === 1) {
                let timeA = a.created_at || a.timestamp;
                let timeB = b.created_at || b.timestamp;
                
                if (window.Emergency && a.getTimestamp) {
                    timeA = a.getTimestamp();
                    timeB = b.getTimestamp();
                }
                
                return new Date(timeA) - new Date(timeB);
            }
            
            let timeA = a.created_at || a.timestamp;
            let timeB = b.created_at || b.timestamp;
            
            if (window.Emergency && a.getTimestamp) {
                timeA = a.getTimestamp();
                timeB = b.getTimestamp();
            }
            
            return new Date(timeB) - new Date(timeA);
        });
        
        const paginatedSignals = this.getPaginatedData(filteredSignals);
        
        if (paginatedSignals.length === 0) {
            this.showEmptyState();
            this.renderPagination(filteredSignals);
            return;
        }
        
        tbody.innerHTML = '';
        const template = document.getElementById('distress-row-template');
        
        for (const signal of paginatedSignals) {
            const row = template.content.cloneNode(true);
            
            let coordinates, displayStatus, statusClass, formattedTime, reporterName, phone, reason, assignedTeam, originNodeId, age;
            
            if (window.Emergency && signal.getCoordinates) {
                coordinates = signal.getCoordinates();
                displayStatus = signal.getStatusText();
                statusClass = signal.getStatusClass();
                formattedTime = signal.getFormattedTime();
                reporterName = signal.getReporterName();
                phone = signal.phone;
                reason = signal.reason;
                assignedTeam = signal.assignedTeam;
                originNodeId = signal.originNodeId;
                age = signal.age;
            } else {
                const lat = signal.latitude || signal.lat;
                const lng = signal.longitude || signal.lng;
                coordinates = lat && lng ? `${lat.toFixed(6)}, ${lng.toFixed(6)}` : '—';
                displayStatus = signal.display_status || signal.displayStatus;
                statusClass = displayStatus === 'Distress' ? 'distress' :
                             displayStatus === 'Canceled' ? 'canceled' : 'resolved';
                formattedTime = this.formatTime(signal.created_at || signal.timestamp);
                reporterName = signal.name || signal.first_name || 'Anonymous';
                phone = signal.phone;
                reason = signal.reason || 'Emergency';
                assignedTeam = signal.assigned_team || signal.assignedTeam;
                originNodeId = signal.origin_node_id || signal.originNodeId || 'Mesh';
                age = signal.age;
            }
            
            row.querySelector('.signal-id').innerHTML = `<strong>#${signal.id}</strong>`;
            row.querySelector('.node-id').textContent = originNodeId;
            row.querySelector('.reporter-name').textContent = reporterName;
            row.querySelector('.contact').textContent = phone || '';
            row.querySelector('.coordinates').textContent = coordinates;
            row.querySelector('.age').textContent = age ? `Age: ${age}` : '';
            row.querySelector('.reason-cell').textContent = this.formatReason(reason).toUpperCase();
            
            const badge = row.querySelector('.badge');
            badge.textContent = displayStatus;
            badge.className = `badge ${statusClass}`;
            
            const assignedTeamEl = row.querySelector('.assigned-team');
            assignedTeamEl.textContent = assignedTeam ? `Team: ${assignedTeam}` : '';
            
            row.querySelector('.time-cell').textContent = formattedTime;
            
            const dispatchBtn = row.querySelector('.dispatch-btn');
            const cancelBtn = row.querySelector('.cancel-btn');
            const viewBtn = row.querySelector('.view-btn');
            const resolveBtn = row.querySelector('.resolve-btn');
            const deleteBtn = row.querySelector('.delete-btn');
            const hasAssignedTeam = Boolean(
                signal.assignedTeam ||
                signal.assigned_team ||
                signal.assignmentId ||
                signal.assignment_id
            );
            
            if (displayStatus === 'Distress') {
                if (dispatchBtn) {
                    if (hasAssignedTeam) {
                        dispatchBtn.style.display = 'none';
                    } else {
                        dispatchBtn.onclick = () => this.assignTeam(signal.id);
                    }
                }
                if (cancelBtn) cancelBtn.onclick = () => this.showCancelModal(signal.id);
                if (resolveBtn) resolveBtn.onclick = () => this.showResolveModal(signal.id);
            } else {
                if (dispatchBtn) dispatchBtn.style.display = 'none';
                if (cancelBtn) cancelBtn.style.display = 'none';
                if (resolveBtn) resolveBtn.style.display = 'none';
            }
            
            if (viewBtn) viewBtn.onclick = () => this.viewDistressDetails(signal.id);
            if (deleteBtn) {
                if (hasAssignedTeam) {
                    deleteBtn.style.display = 'none';
                } else {
                    deleteBtn.onclick = () => this.showDeleteModal(signal.id);
                }
            }
            
            tbody.appendChild(row);
        }
        
        this.renderPagination(filteredSignals);
    }

    applyFiltersToSignals() {
        const statusFilter = document.getElementById('distress-status-filter')?.value;
        const searchTerm = document.getElementById('distress-search')?.value?.toLowerCase();
        
        let filtered = [...this.distressSignals];
        
        if (statusFilter) {
            if (window.Emergency && filtered[0] instanceof window.Emergency) {
                filtered = filtered.filter(s => s.getStatusText() === statusFilter);
            } else {
                filtered = filtered.filter(s => s.display_status === statusFilter);
            }
        }
        
        if (searchTerm) {
            const normalizedSearchTerm = searchTerm.replace(/_/g, ' ').trim();
            filtered = filtered.filter(s => {
                const normalizedReason = this.formatReason(s.reason).toLowerCase();
                return (
                    s.id.toString().includes(searchTerm) ||
                    (s.name?.toLowerCase().includes(searchTerm)) ||
                    (s.first_name?.toLowerCase().includes(searchTerm)) ||
                    (s.last_name?.toLowerCase().includes(searchTerm)) ||
                    normalizedReason.includes(normalizedSearchTerm) ||
                    (s.latitude?.toString().includes(searchTerm)) ||
                    (s.longitude?.toString().includes(searchTerm))
                );
            });
        }
        return filtered;
    }

    formatTime(timestamp) {
        if (window.Formatters && window.Formatters.formatRelativeTime) {
            return window.Formatters.formatRelativeTime(timestamp);
        }
        
        if (!timestamp) return '—';
        const date = new Date(timestamp);
        const now = new Date();
        const diffMins = Math.floor((now - date) / 60000);
        
        if (diffMins < 1) return 'Now';
        if (diffMins < 60) return `${diffMins}m`;
        if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h`;
        return `${Math.floor(diffMins / 1440)}d`;
    }

    formatReason(reason) {
        if (!reason) return 'Emergency';
        return String(reason).replace(/_/g, ' ').trim();
    }

    async assignTeam(id) {
        const signal = this.distressSignals.find(s => s.id == id);
        if (!signal) {
            if (window.showToast) window.showToast('Signal not found', 'error');
            return;
        }
        
        this.assignModal.show(signal, async (emergencyId, teamId, originNodeId, targetNodeId) => {
            await this.completeAssignment(emergencyId, teamId, originNodeId, targetNodeId);
        });
    }

    async completeAssignment(emergencyId, teamId, originNodeId, targetNodeId) {
        try {
            const response = await fetch('http://localhost:5000/api/assignments', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    emergency_id: emergencyId,
                    team_id: teamId,
                    origin_node_id: originNodeId,
                    target_node_id: targetNodeId
                })
            });
            
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.error || 'Failed to create assignment');
            }
            
            await fetch(`http://localhost:5000/api/teams/${teamId}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'deployed' })
            });
            
            if (window.showToast) {
                window.showToast(`✅ Team dispatched to #${emergencyId}`, 'success');
            }
            
            await this.loadDistressSignals();
            if (window.rescueTeamController) {
                window.rescueTeamController.loadTeamsAndMembers();
            }
            if (window.assignmentsController) {
                window.assignmentsController.loadAssignments();
            }
            
        } catch (error) {
            console.error('Error dispatching team:', error);
            if (window.showToast) {
                window.showToast('Failed to dispatch team', 'error');
            }
        }
    }

    showCancelModal(id) {
        const signal = this.distressSignals.find(s => s.id == id);
        if (!signal) return;
        
        this.cancelModal.show(signal, async (emergencyId) => {
            await this.cancelEmergency(emergencyId);
        });
    }

    async cancelEmergency(id) {
        try {
            let assignmentsData;
            if (window.api && window.api.getAssignments) {
                assignmentsData = await window.api.getAssignments();
            } else {
                const assignmentsResponse = await fetch('http://localhost:5000/api/assignments');
                assignmentsData = await assignmentsResponse.json();
            }
            const activeAssignment = assignmentsData.find(a => a.distress_id == id && a.status !== 'completed');
            
            if (activeAssignment) {
                await fetch(`http://localhost:5000/api/assignments/${activeAssignment.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: 'canceled', eta: activeAssignment.eta })
                });
            }
            
            const response = await fetch(`http://localhost:5000/api/distress-signals/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'canceled', ack_received: true })
            });
            
            if (response.ok) {
                if (window.showToast) {
                    window.showToast(`✅ Emergency #${id} canceled`, 'success');
                }
                await this.loadDistressSignals();
                
                if (window.assignmentsController) {
                    window.assignmentsController.loadAssignments();
                }
            } else {
                const error = await response.json();
                throw new Error(error.error || 'Failed to cancel');
            }
        } catch (error) {
            console.error('Error canceling emergency:', error);
            if (window.showToast) {
                window.showToast(error.message || 'Failed to cancel emergency', 'error');
            }
        }
    }

    showResolveModal(id) {
        const signal = this.distressSignals.find(s => s.id == id);
        if (!signal) return;
        
        this.resolveModal.show(signal, async (emergencyId) => {
            await this.resolveEmergency(emergencyId);
        });
    }

    async resolveEmergency(id) {
        try {
            const assignmentsResponse = await fetch('http://localhost:5000/api/assignments');
            const assignmentsData = await assignmentsResponse.json();
            const activeAssignment = assignmentsData.find(a => a.distress_id == id && a.status !== 'completed');
            
            if (activeAssignment) {
                await fetch(`http://localhost:5000/api/assignments/${activeAssignment.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: 'completed' })
                });
                
                if (activeAssignment.team_id) {
                    await fetch(`http://localhost:5000/api/teams/${activeAssignment.team_id}/status`, {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ status: 'available' })
                    });
                }
            }
            
            const response = await fetch(`http://localhost:5000/api/distress-signals/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'resolved' })
            });
            
            if (response.ok) {
                if (window.showToast) {
                    window.showToast(`✅ Emergency #${id} resolved`, 'success');
                }
                await this.loadDistressSignals();
                if (window.rescueTeamController) {
                    window.rescueTeamController.loadTeamsAndMembers();
                }
                if (window.assignmentsController) {
                    window.assignmentsController.loadAssignments();
                }
            } else {
                throw new Error('Failed to resolve emergency');
            }
            
        } catch (error) {
            console.error('Error resolving emergency:', error);
            if (window.showToast) {
                window.showToast('Failed to resolve emergency', 'error');
            }
        }
    }

    showDeleteModal(id) {
    const signal = this.distressSignals.find(s => s.id == id);
    if (!signal) {
        if (window.showToast) window.showToast('Emergency not found', 'error');
        return;
    }
    
    console.log('showDeleteModal called for emergency:', signal);
    this.pendingDeleteId = id;
    
    this.deleteModal.show(signal, async (emergencyId) => {
        console.log('Delete callback received id:', emergencyId);
        await this.confirmDeleteEmergency(emergencyId);
    });
}

closeDeleteModal() {
    this.deleteModal.hide();
    this.pendingDeleteId = null;
}

async confirmDeleteEmergency(id) {
    const emergencyId = id || this.pendingDeleteId;
    
    if (!emergencyId) return;
    
    try {
        console.log('Deleting emergency:', emergencyId);
        
        // Check for active assignment
        let assignmentsData;
        if (window.api && window.api.getAssignments) {
            assignmentsData = await window.api.getAssignments();
        } else {
            const assignmentsResponse = await fetch('http://localhost:5000/api/assignments');
            assignmentsData = await assignmentsResponse.json();
        }
        const activeAssignment = assignmentsData.find(a => a.distress_id == emergencyId && a.status !== 'completed');
        
        if (activeAssignment) {
            await fetch(`http://localhost:5000/api/assignments/${activeAssignment.id}`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' }
            });
        }
        
        const response = await fetch(`http://localhost:5000/api/distress-signals/${emergencyId}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' }
        });
        
        if (response.ok) {
            if (window.showToast) {
                window.showToast(`✅ Emergency #${emergencyId} deleted successfully`, 'success');
            }
            
            this.pendingDeleteId = null;
            this.deleteModal.hide();
            
            // Refresh all data
            await this.loadDistressSignals();
            
            if (window.assignmentsController) {
                await window.assignmentsController.loadAssignments();
            }
            if (window.rescueTeamController) {
                await window.rescueTeamController.loadTeamsAndMembers();
            }
            if (window.dashboardController) {
                await window.dashboardController.loadDashboardData(true);
            }
            
        } else {
            const error = await response.json();
            throw new Error(error.error || 'Failed to delete emergency');
        }
    } catch (error) {
        console.error('Error deleting emergency:', error);
        if (window.showToast) {
            window.showToast(error.message || 'Failed to delete emergency', 'error');
        }
    }
}

    viewDistressDetails(id) {
        const signal = this.distressSignals.find(s => s.id == id);
        if (!signal) return;
        
        let coordinates, displayStatus, reported, originNodeId;
        
        if (window.Emergency && signal.getCoordinates) {
            coordinates = signal.getCoordinates();
            displayStatus = signal.getStatusText();
            reported = signal.getFormattedTime();
            originNodeId = signal.originNodeId || signal.origin_node_id;
            
            this.detailsModal.show({
                id: signal.id,
                code: signal.code || `DS-${signal.id}`,
                type: this.formatReason(signal.reason || signal.type || 'Emergency'),
                location: coordinates,
                status: displayStatus,
                reported: reported,
                description: this.formatReason(signal.description || signal.reason),
                lat: signal.latitude || signal.lat,
                lng: signal.longitude || signal.lng,
                source: originNodeId,
                origin_node_id: originNodeId,
                reporter: {
                    name: signal.getReporterName ? signal.getReporterName() : (signal.name || signal.first_name || 'Anonymous'),
                    firstName: signal.first_name,
                    lastName: signal.last_name,
                    phone: signal.phone,
                    age: signal.age,
                    blood_type: signal.blood_type
                },
                assigned_team: signal.assignedTeam || signal.assigned_team,
                assigned_at: signal.assigned_at,
                rescuer_id: signal.rescuerId || signal.rescuer_id,
                rescuer_name: signal.rescuerName || signal.rescuer_name,
                created_at: signal.created_at || signal.timestamp,
                ack_received: signal.ack_received
            });
        } else {
            const lat = signal.latitude || signal.lat;
            const lng = signal.longitude || signal.lng;
            coordinates = lat && lng ? `${lat.toFixed(6)}, ${lng.toFixed(6)}` : '—';
            displayStatus = signal.display_status || signal.displayStatus || signal.status;
            reported = this.formatTime(signal.created_at || signal.timestamp);
            originNodeId = signal.origin_node_id || signal.originNodeId;
            
            this.detailsModal.show({
                id: signal.id,
                code: signal.code || `DS-${signal.id}`,
                type: this.formatReason(signal.reason || signal.type || 'Emergency'),
                location: coordinates,
                status: displayStatus,
                reported: reported,
                description: this.formatReason(signal.description || signal.reason),
                lat: lat,
                lng: lng,
                source: originNodeId,
                origin_node_id: originNodeId,
                reporter: {
                    name: signal.name || signal.first_name || 'Anonymous',
                    firstName: signal.first_name,
                    lastName: signal.last_name,
                    phone: signal.phone,
                    age: signal.age,
                    blood_type: signal.blood_type
                },
                assigned_team: signal.assignedTeam || signal.assigned_team,
                assigned_at: signal.assigned_at,
                rescuer_id: signal.rescuerId || signal.rescuer_id,
                rescuer_name: signal.rescuerName || signal.rescuer_name,
                created_at: signal.created_at || signal.timestamp,
                ack_received: signal.ack_received
            });
        }
    }

    async updateMapAfterAssignment() {
        if (window.dashboardController && window.dashboardController.map) {
            await window.dashboardController.loadDashboardData(true);
            console.log('Map updated with new assignment');
        }
    }

    setupEventListeners() {
        const statusFilter = document.getElementById('distress-status-filter');
        const searchInput = document.getElementById('distress-search');
        
        if (statusFilter) statusFilter.addEventListener('change', () => {
            this.currentPage = 1;
            this.renderDistressTable();
        });
        if (searchInput) searchInput.addEventListener('input', () => {
            this.currentPage = 1;
            this.renderDistressTable();
        });
    }

    setupCloudSync() {
        window.addEventListener('cloudSyncComplete', () => {
            const openModals = document.querySelectorAll('.modal.show, .modal[style*="display: flex"]');
            if (openModals.length > 0) {
                console.log('Modal open, skipping refresh');
                return;
            }
            this.loadDistressSignals(true);
        });
    }

    setupWebSocketListener() {
        window.addEventListener('websocketMessage', (event) => {
            const data = event.detail;
            if (data.type === 'NEW_DISTRESS_SIGNAL' || data.type === 'DISTRESS_UPDATE' || data.type === 'ASSIGNMENT_CREATED') {
                this.loadDistressSignals(true);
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