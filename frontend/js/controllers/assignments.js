import { AssignmentDetailsModal } from '../components/modals/assignmentModals/AssignmentDetailsModal.js';
import { TrackMissionModal } from '../components/modals/assignmentModals/TrackMissionModal.js';
import { CompleteMissionModal } from '../components/modals/assignmentModals/CompleteMissionModal.js';
import { CancelAssignmentModal } from '../components/modals/assignmentModals/CancelAssignmentModal.js';

export default class AssignmentsController {
    constructor() {
        console.log('Assignments controller loading...');
        this.assignments = [];
        this.detailsModal = new AssignmentDetailsModal();
        this.trackModal = new TrackMissionModal();
        this.completeModal = new CompleteMissionModal();
        this.cancelModal = new CancelAssignmentModal();
        this.currentPage = 1;
        this.itemsPerPage = 10;
        this.totalPages = 1;
        this.init();
    }

    init() {
        this.detailsModal.render();
        this.trackModal.render();
        this.completeModal.render();
        this.cancelModal.render();
        this.loadAssignments();
        this.setupEventListeners();
        this.setupWebSocketListener();
        
        window.assignmentsController = this;
    }

    silentRefresh() {
        this.loadAssignments(true);
    }

    async loadAssignments(silent = false) {
        console.log('Loading assignments...');
        
        if (!silent) {
            this.showLoadingState();
        }
        
        try {
            let assignmentsData;
            if (window.api && window.api.getAssignments) {
                assignmentsData = await window.api.getAssignments();
            } else {
                const response = await fetch('http://localhost:5000/api/assignments');
                assignmentsData = await response.json();
            }
            
            if (window.Assignment) {
                this.assignments = assignmentsData.map(data => new window.Assignment(data));
            } else {
                this.assignments = assignmentsData;
            }
            
            console.log('Assignments loaded:', this.assignments.length);
            
            this.updateStats();
            this.renderAssignments();
            
        } catch (error) {
            console.error('Error loading assignments:', error);
            if (!silent) {
                this.showErrorState();
            }
            if (!silent && window.showToast) {
                window.showToast('Failed to load assignments', 'error');
            }
        }
    }

    showLoadingState() {
        const tbody = document.getElementById('assignments-table-body');
        if (!tbody) return;
        
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="loading-row">
                    <div class="spinner"></div>
                    <p>Loading assignments...</p>
                </td>
            </tr>
        `;
    }

    showErrorState() {
        const tbody = document.getElementById('assignments-table-body');
        if (!tbody) return;
        
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="error-row">
                    <i class="fas fa-exclamation-circle"></i>
                    <p>Failed to load assignments</p>
                    <button class="btn btn-primary btn-sm" onclick="window.assignmentsController.loadAssignments()">
                        Retry
                    </button>
                </td>
            </tr>
        `;
    }

    showEmptyState() {
        const tbody = document.getElementById('assignments-table-body');
        if (!tbody) return;
        
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-row">
                    <p>No assignments found</p>
                </td>
            </tr>
        `;
    }

    updateStats() {
        const total = this.assignments.length;
        let assigned = 0, completed = 0;
        
        if (window.Assignment && this.assignments[0] instanceof window.Assignment) {
            assigned = this.assignments.filter(a => a.isAssigned()).length;
            completed = this.assignments.filter(a => a.isCompleted()).length;
        } else {
            assigned = this.assignments.filter(a => a.status === 'assigned' || a.status === 'in_progress').length;
            completed = this.assignments.filter(a => a.status === 'completed').length;
        }
        
        const totalEl = document.getElementById('total-assignments');
        const activeEl = document.getElementById('active-assignments');
        const completedEl = document.getElementById('completed-assignments');
        
        if (totalEl) totalEl.textContent = total;
        if (activeEl) activeEl.textContent = assigned;
        if (completedEl) completedEl.textContent = completed;
    }

    renderAssignments() {
        const tbody = document.getElementById('assignments-table-body');
        if (!tbody) return;
        
        const statusFilter = document.getElementById('status-filter')?.value;
        const searchTerm = document.getElementById('search-assignment')?.value?.toLowerCase();
        
        let filtered = [...this.assignments];
        
        if (statusFilter && statusFilter !== '') {
            filtered = filtered.filter(a => a.status === statusFilter);
        }
        
        if (searchTerm) {
            filtered = filtered.filter(a => {
                let emergencyType, teamName, location;
                
                if (window.Assignment && a.emergencyType) {
                    emergencyType = a.emergencyType;
                    teamName = a.teamName;
                    location = a.getLocation();
                } else {
                    emergencyType = a.emergency_type;
                    teamName = a.team_name;
                    location = a.emergency_lat && a.emergency_lng ? `${a.emergency_lat}, ${a.emergency_lng}` : '';
                }
                
                return a.id?.toString().includes(searchTerm) ||
                    emergencyType?.toLowerCase().includes(searchTerm) ||
                    teamName?.toLowerCase().includes(searchTerm) ||
                    location?.includes(searchTerm);
            });
        }
        
        const paginatedAssignments = this.getPaginatedData(filtered);
        
        if (paginatedAssignments.length === 0) {
            this.showEmptyState();
            this.renderPagination(filtered);
            return;
        }
        
        tbody.innerHTML = '';
        const template = document.getElementById('assignment-row-template');
        
        for (const assignment of paginatedAssignments) {
            const row = template.content.cloneNode(true);
            
            let displayStatus, statusClass, location, eta, assignedDate, emergencyType, teamName, distressId, rescuerName;
            
            if (window.Assignment && assignment.getStatusText) {
                displayStatus = assignment.getStatusText();
                statusClass = assignment.getStatusClass();
                location = assignment.getLocation();
                eta = assignment.getFormattedEta();
                assignedDate = assignment.getFormattedAssignedAt();
                emergencyType = assignment.emergencyType;
                teamName = assignment.teamName;
                distressId = assignment.distressId;
                rescuerName = assignment.rescuerName;
            } else {
                displayStatus = assignment.status === 'assigned' ? 'In Progress' :
                               assignment.status === 'completed' ? 'Completed' : assignment.status;
                statusClass = assignment.status === 'assigned' ? 'in-progress' :
                             assignment.status === 'completed' ? 'completed' : 'pending';
                location = assignment.emergency_lat && assignment.emergency_lng ? 
                    `${parseFloat(assignment.emergency_lat).toFixed(6)}, ${parseFloat(assignment.emergency_lng).toFixed(6)}` : '—';
                
                let rawEta = assignment.eta || assignment.eta_minutes || '—';
                let etaDisplay = '—';
                if (rawEta && rawEta !== '—') {
                    if (typeof rawEta === 'number') {
                        if (rawEta < 60) {
                            etaDisplay = `${rawEta} min`;
                        } else {
                            const hours = Math.floor(rawEta / 60);
                            const minutes = rawEta % 60;
                            etaDisplay = `${hours}h ${minutes}m`;
                        }
                    } else if (typeof rawEta === 'string' && !rawEta.includes('min')) {
                        const etaNum = parseInt(rawEta);
                        if (!isNaN(etaNum)) {
                            etaDisplay = `${etaNum} min`;
                        } else {
                            etaDisplay = rawEta;
                        }
                    } else {
                        etaDisplay = rawEta;
                    }
                }
                eta = etaDisplay;
                
                assignedDate = assignment.assigned_at ? new Date(assignment.assigned_at).toLocaleString() : '—';
                emergencyType = assignment.emergency_type || 'Emergency';
                teamName = assignment.team_name || 'Unassigned';
                distressId = assignment.distress_id || '—';
                rescuerName = assignment.rescuer_name;
            }
            
            row.querySelector('.assignment-id').textContent = `#${assignment.id}`;
            row.querySelector('.signal-id').textContent = distressId;
            row.querySelector('.rescuer-name').textContent = rescuerName || 'Not assigned';
            row.querySelector('.emergency-type').textContent = emergencyType;
            row.querySelector('.team-name').textContent = teamName;
            row.querySelector('.coordinates').textContent = location;
            
            const statusBadge = row.querySelector('.badge');
            statusBadge.textContent = displayStatus;
            statusBadge.className = `badge ${statusClass}`;
            
            row.querySelector('.eta').textContent = eta;
            row.querySelector('.assigned-date').textContent = assignedDate;
            
            const trackBtn = row.querySelector('.track-btn');
            const viewBtn = row.querySelector('.view-btn');
            const completeBtn = row.querySelector('.complete-btn');
            const cancelBtn = row.querySelector('.cancel-btn');
            
            if (trackBtn && location !== '—') {
                trackBtn.onclick = () => this.showTrackModal(assignment.id);
            } else if (trackBtn) {
                trackBtn.style.display = 'none';
            }
            
            if (viewBtn) {
                viewBtn.onclick = () => this.viewDetails(assignment.id);
            }
            
            if (completeBtn && displayStatus !== 'Completed') {
                completeBtn.onclick = () => this.showCompleteModal(assignment.id);
            } else if (completeBtn) {
                completeBtn.style.display = 'none';
            }
            
            if (cancelBtn) {
                cancelBtn.onclick = () => this.showCancelModal(assignment.id);
            }
            
            tbody.appendChild(row);
        }
        
        this.renderPagination(filtered);
    }

    getPaginatedData(filteredAssignments) {
        const startIndex = (this.currentPage - 1) * this.itemsPerPage;
        const endIndex = startIndex + this.itemsPerPage;
        return filteredAssignments.slice(startIndex, endIndex);
    }

    renderPagination(filteredAssignments) {
        this.totalPages = Math.ceil(filteredAssignments.length / this.itemsPerPage);
        
        const paginationContainer = document.getElementById('assignments-pagination');
        if (!paginationContainer) return;
        
        if (this.totalPages <= 1) {
            paginationContainer.innerHTML = '';
            return;
        }
        
        let paginationHtml = '<div class="pagination">';
        
        paginationHtml += `
            <button class="pagination-btn" onclick="window.assignmentsController.goToPage(${this.currentPage - 1})" 
                ${this.currentPage === 1 ? 'disabled' : ''}>
                <i class="fas fa-chevron-left"></i> Previous
            </button>
        `;
        
        const startPage = Math.max(1, this.currentPage - 2);
        const endPage = Math.min(this.totalPages, this.currentPage + 2);
        
        if (startPage > 1) {
            paginationHtml += `<button class="pagination-btn" onclick="window.assignmentsController.goToPage(1)">1</button>`;
            if (startPage > 2) paginationHtml += `<span class="pagination-dots">...</span>`;
        }
        
        for (let i = startPage; i <= endPage; i++) {
            paginationHtml += `
                <button class="pagination-btn ${i === this.currentPage ? 'active' : ''}" 
                    onclick="window.assignmentsController.goToPage(${i})">
                    ${i}
                </button>
            `;
        }
        
        if (endPage < this.totalPages) {
            if (endPage < this.totalPages - 1) paginationHtml += `<span class="pagination-dots">...</span>`;
            paginationHtml += `<button class="pagination-btn" onclick="window.assignmentsController.goToPage(${this.totalPages})">${this.totalPages}</button>`;
        }
        
        paginationHtml += `
            <button class="pagination-btn" onclick="window.assignmentsController.goToPage(${this.currentPage + 1})" 
                ${this.currentPage === this.totalPages ? 'disabled' : ''}>
                Next <i class="fas fa-chevron-right"></i>
            </button>
        `;
        
        paginationHtml += `
            <div class="pagination-info">
                <select class="pagination-select" onchange="window.assignmentsController.changeItemsPerPage(this.value)">
                    <option value="10" ${this.itemsPerPage === 10 ? 'selected' : ''}>10 per page</option>
                    <option value="25" ${this.itemsPerPage === 25 ? 'selected' : ''}>25 per page</option>
                    <option value="50" ${this.itemsPerPage === 50 ? 'selected' : ''}>50 per page</option>
                    <option value="100" ${this.itemsPerPage === 100 ? 'selected' : ''}>100 per page</option>
                </select>
                <span class="pagination-count">
                    Showing ${Math.min((this.currentPage - 1) * this.itemsPerPage + 1, filteredAssignments.length)} - 
                    ${Math.min(this.currentPage * this.itemsPerPage, filteredAssignments.length)} of ${filteredAssignments.length}
                </span>
            </div>
        `;
        
        paginationHtml += '</div>';
        paginationContainer.innerHTML = paginationHtml;
    }

    goToPage(page) {
        if (page < 1 || page > this.totalPages) return;
        this.currentPage = page;
        this.renderAssignments();
    }

    changeItemsPerPage(itemsPerPage) {
        this.itemsPerPage = parseInt(itemsPerPage);
        this.currentPage = 1;
        this.renderAssignments();
    }

    showTrackModal(id) {
        const assignment = this.assignments.find(a => a.id == id);
        if (!assignment) {
            if (window.showToast) window.showToast('Assignment not found', 'error');
            return;
        }
        this.showTrackModalWithData(assignment);
    }

    async showTrackModalWithData(assignment) {
        const enrichedAssignment = { ...assignment };
        
        if (enrichedAssignment.team_id) {
            try {
                const response = await fetch(`http://localhost:5000/api/teams/${enrichedAssignment.team_id}/live-location`);
                if (response.ok) {
                    const teamLocation = await response.json();
                    if (teamLocation && teamLocation.latitude && teamLocation.longitude) {
                        enrichedAssignment.team_lat = teamLocation.latitude;
                        enrichedAssignment.team_lng = teamLocation.longitude;
                    }
                }
            } catch (error) {
                console.error('Error fetching team location:', error);
            }
        }
        
        this.trackModal.show(enrichedAssignment);
    }

    showCompleteModal(id) {
        const assignment = this.assignments.find(a => a.id == id);
        if (!assignment) return;
        
        this.completeModal.show(assignment, async (assignmentId) => {
            await this.completeMission(assignmentId);
        });
    }

    showCancelModal(id) {
        const assignment = this.assignments.find(a => a.id == id);
        if (!assignment) return;
        
        this.cancelModal.show(assignment, async (assignmentId) => {
            await this.cancelAssignment(assignmentId);
        });
    }

    async viewDetails(id) {
        const assignment = this.assignments.find(a => a.id == id);
        if (!assignment) {
            await this.loadAssignments();
            const found = this.assignments.find(a => a.id == id);
            if (!found) {
                if (window.showToast) window.showToast('Assignment not found', 'error');
                return;
            }
            this.detailsModal.show(found);
        } else {
            this.detailsModal.show(assignment);
        }
    }

    async completeMission(id) {
        try {
            const response = await fetch(`http://localhost:5000/api/assignments/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'completed' })
            });
            
            if (response.ok) {
                if (window.showToast) window.showToast(`✅ Mission #${id} completed!`, 'success');
                await this.loadAssignments();
                if (window.emergenciesController) {
                    await window.emergenciesController.loadDistressSignals();
                }
                if (window.rescueTeamController) {
                    await window.rescueTeamController.loadTeamsAndMembers();
                }
            } else {
                throw new Error('Failed to complete mission');
            }
        } catch (error) {
            console.error('Error:', error);
            if (window.showToast) window.showToast('Failed to complete mission', 'error');
        }
    }

    async cancelAssignment(id) {
        try {
            const response = await fetch(`http://localhost:5000/api/assignments/${id}`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' }
            });
            
            if (response.ok) {
                if (window.showToast) window.showToast(`✅ Assignment #${id} cancelled`, 'success');
                await this.loadAssignments();
                if (window.emergenciesController) {
                    await window.emergenciesController.loadDistressSignals();
                }
                if (window.rescueTeamController) {
                    await window.rescueTeamController.loadTeamsAndMembers();
                }
            } else {
                throw new Error('Failed to cancel assignment');
            }
        } catch (error) {
            console.error('Error cancelling assignment:', error);
            if (window.showToast) window.showToast('Failed to cancel assignment', 'error');
        }
    }

    setupEventListeners() {
        const statusFilter = document.getElementById('status-filter');
        const searchInput = document.getElementById('search-assignment');
        
        if (statusFilter) {
            statusFilter.addEventListener('change', () => {
                this.currentPage = 1;
                this.renderAssignments();
            });
        }
        if (searchInput) {
            searchInput.addEventListener('input', () => {
                this.currentPage = 1;
                this.renderAssignments();
            });
        }
    }

    setupWebSocketListener() {
        window.addEventListener('websocketMessage', (event) => {
            const data = event.detail;
            
            if (data.type === 'ASSIGNMENT_CREATED' || 
                data.type === 'ASSIGNMENT_UPDATE' || 
                data.type === 'MISSION_COMPLETE') {
                this.loadAssignments(true);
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