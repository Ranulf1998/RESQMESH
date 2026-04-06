import { AddTeamModal } from '../components/modals/teamModals/AddTeamModal.js';
import { AddMemberModal } from '../components/modals/teamModals/AddMemberModal.js';
import { TeamDetailsModal } from '../components/modals/teamModals/TeamDetailsModal.js';
import { MemberDetailsModal } from '../components/modals/teamModals/MemberDetailsModal.js';
import { EditTeamModal } from '../components/modals/teamModals/EditTeamModal.js';
import { EditMemberModal } from '../components/modals/teamModals/EditMemberModal.js';
import { DeleteTeamModal } from '../components/modals/teamModals/DeleteTeamModal.js';
import { DeleteMemberModal } from '../components/modals/teamModals/DeleteMemberModal.js';

export default class RescueTeamController {
    constructor() {
        console.log('Rescue Team controller loading...');
        this.teams = [];
        this.members = [];
        this.assignments = [];
        this.activeTab = 'teams';
        this.addTeamModal = new AddTeamModal();
        this.addMemberModal = new AddMemberModal();
        this.teamDetailsModal = new TeamDetailsModal();
        this.memberDetailsModal = new MemberDetailsModal();
        this.editTeamModal = new EditTeamModal();
        this.editMemberModal = new EditMemberModal();
        this.deleteTeamModal = new DeleteTeamModal();
        this.deleteMemberModal = new DeleteMemberModal();
        
        this.currentPage = 1;
        this.itemsPerPage = 10;
        this.totalPages = 1;
        
        this.init();
    }

    init() {
        this.addTeamModal.render();
        this.addMemberModal.render();
        this.teamDetailsModal.render();
        this.memberDetailsModal.render();
        this.editTeamModal.render();
        this.editMemberModal.render();
        this.deleteTeamModal.render();
        this.deleteMemberModal.render();
        this.loadTeamsAndMembers();
        this.setupEventListeners();
        this.setupTabs();
        this.setupWebSocketListener();
        
        window.rescueTeamController = this;
        window.closeDeleteTeamModal = () => this.closeDeleteTeamModal();
        window.confirmDeleteTeam = () => this.confirmDeleteTeam();
        window.closeDeleteMemberModal = () => this.closeDeleteMemberModal();
        window.confirmDeleteMember = () => this.confirmDeleteMember();
    }

    silentRefresh() {
        this.loadTeamsAndMembers(true);
    }

    setupTabs() {
        const tabs = document.querySelectorAll('.tab-btn');
        if (!tabs.length) return;
        
        tabs.forEach(btn => {
            btn.addEventListener('click', () => {
                const tab = btn.dataset.tab;
                this.activeTab = tab;
                this.currentPage = 1;
                
                tabs.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                
                document.querySelectorAll('.tab-content').forEach(content => {
                    content.classList.remove('active');
                });
                document.getElementById(`${tab}-tab`).classList.add('active');
                
                if (tab === 'teams') {
                    this.renderTeams();
                } else {
                    this.renderMembers();
                }
            });
        });
    }

    refresh(silent = false) {
        const openModals = document.querySelectorAll('.modal[style*="display: flex"], .modal.show');
        if (openModals.length > 0) {
            console.log('Modal is open, skipping refresh');
            return;
        }
        console.log('Refreshing rescue team data...');
        this.loadTeamsAndMembers(silent);
    }

    async loadTeamsAndMembers(silent = false) {
        console.log('Loading teams and members...');
        
        if (!silent) {
            const tbody = document.getElementById('teams-table-body');
            if (tbody) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="6" class="loading-row">
                            <div class="spinner"></div>
                            <p>Loading teams...</p>
                        </td>
                    </tr>
                `;
            }
        }
        
        try {
            let teamsData;
            if (window.api && window.api.getTeams) {
                teamsData = await window.api.getTeams();
            } else {
                const response = await fetch('http://localhost:5000/api/teams');
                teamsData = await response.json();
            }
            
            let usersData = [];
            try {
                const usersResponse = await fetch('http://localhost:5000/api/users');
                usersData = await usersResponse.json();
                usersData = usersData.filter(u => u.role === 'rescuer');
            } catch (e) {
                console.log('Users not available:', e.message);
            }
            
            let assignmentsData = [];
            try {
                const assignmentsResponse = await fetch('http://localhost:5000/api/assignments');
                assignmentsData = await assignmentsResponse.json();
            } catch (e) {
                console.log('Assignments not available:', e.message);
            }
            this.assignments = assignmentsData;
            
            const activeAssignments = this.assignments.filter(a => a.status !== 'completed');
            const deployedTeamIds = new Set(activeAssignments.map(a => a.team_id));
            
            for (const team of teamsData) {
                if (deployedTeamIds.has(team.id)) {
                    team.status = 'deployed';
                } else if (team.status !== 'available') {
                    team.status = 'available';
                }
            }
            
            if (window.Team) {
                this.teams = teamsData.map(data => new window.Team(data));
            } else {
                this.teams = teamsData;
            }
            
            this.members = [];
            for (const team of this.teams) {
                const teamUsers = usersData.filter(u => u.team_id === team.id);
                const memberStatus = team.status === 'deployed' ? 'deployed' : 'available';
                
                for (const user of teamUsers) {
                    const memberWithTeam = {
                        id: user.id,
                        code: user.code,
                        firstName: user.first_name,
                        lastName: user.last_name,
                        middleName: user.middle_name,
                        name: `${user.first_name} ${user.last_name}`.trim(),
                        fullName: `${user.first_name} ${user.middle_name ? user.middle_name + ' ' : ''}${user.last_name}`.trim(),
                        age: user.age,
                        occupation: user.occupation,
                        bloodType: user.blood_type,
                        address: user.address,
                        phone: user.phone,
                        role: user.role,
                        status: memberStatus,
                        teamId: team.id,
                        teamName: team.name,
                        createdAt: user.created_at,
                        lastSeen: user.last_seen
                    };
                    
                    if (window.TeamMember) {
                        this.members.push(new window.TeamMember(memberWithTeam));
                    } else {
                        this.members.push(memberWithTeam);
                    }
                }
            }
            
            console.log('✅ Teams loaded:', this.teams.length);
            console.log('✅ Members loaded:', this.members.length);
            
            const teamsCount = document.getElementById('teams-count');
            const membersCount = document.getElementById('members-count');
            if (teamsCount) teamsCount.textContent = this.teams.length;
            if (membersCount) membersCount.textContent = this.members.length;
            
            this.updateStats();
            this.populateTeamFilter();
            
            if (this.activeTab === 'teams') {
                this.renderTeams();
            } else {
                this.renderMembers();
            }
            
        } catch (error) {
            console.error('❌ Error loading teams:', error);
            if (!silent && window.showToast) {
                window.showToast('Failed to load teams and members', 'error');
            }
        }
    }

    updateStats() {
        const totalTeams = this.teams.length;
        const totalMembers = this.members.length;
        
        let available = 0, deployed = 0, offline = 0;
        
        if (window.TeamMember && this.members[0] instanceof window.TeamMember) {
            available = this.members.filter(m => m.isAvailable()).length;
            deployed = this.members.filter(m => m.isOnMission()).length;
            offline = this.members.filter(m => m.status === 'offline').length;
        } else {
            available = this.members.filter(m => m.status === 'available').length;
            deployed = this.members.filter(m => m.status === 'deployed').length;
            offline = this.members.filter(m => m.status === 'offline').length;
        }

        const teamsEl = document.getElementById('stat-teams');
        const membersEl = document.getElementById('stat-members');
        const availableEl = document.getElementById('stat-available');
        const deployedEl = document.getElementById('stat-deployed');
        const offlineEl = document.getElementById('stat-offline');
        
        if (teamsEl) teamsEl.textContent = totalTeams;
        if (membersEl) membersEl.textContent = totalMembers;
        if (availableEl) availableEl.textContent = available;
        if (deployedEl) deployedEl.textContent = deployed;
        if (offlineEl) offlineEl.textContent = offline;
    }

    getPaginatedData(data) {
        const startIndex = (this.currentPage - 1) * this.itemsPerPage;
        const endIndex = startIndex + this.itemsPerPage;
        return data.slice(startIndex, endIndex);
    }

    renderPagination(containerId, totalItems) {
        this.totalPages = Math.ceil(totalItems / this.itemsPerPage);
        
        const paginationContainer = document.getElementById(containerId);
        if (!paginationContainer) return;
        
        if (this.totalPages <= 1) {
            paginationContainer.innerHTML = '';
            return;
        }
        
        let paginationHtml = '<div class="pagination">';
        
        paginationHtml += `
            <button class="pagination-btn" onclick="window.rescueTeamController.goToPage(${this.currentPage - 1})" 
                ${this.currentPage === 1 ? 'disabled' : ''}>
                <i class="fas fa-chevron-left"></i> Previous
            </button>
        `;
        
        const startPage = Math.max(1, this.currentPage - 2);
        const endPage = Math.min(this.totalPages, this.currentPage + 2);
        
        if (startPage > 1) {
            paginationHtml += `<button class="pagination-btn" onclick="window.rescueTeamController.goToPage(1)">1</button>`;
            if (startPage > 2) paginationHtml += `<span class="pagination-dots">...</span>`;
        }
        
        for (let i = startPage; i <= endPage; i++) {
            paginationHtml += `
                <button class="pagination-btn ${i === this.currentPage ? 'active' : ''}" 
                    onclick="window.rescueTeamController.goToPage(${i})">
                    ${i}
                </button>
            `;
        }
        
        if (endPage < this.totalPages) {
            if (endPage < this.totalPages - 1) paginationHtml += `<span class="pagination-dots">...</span>`;
            paginationHtml += `<button class="pagination-btn" onclick="window.rescueTeamController.goToPage(${this.totalPages})">${this.totalPages}</button>`;
        }
        
        paginationHtml += `
            <button class="pagination-btn" onclick="window.rescueTeamController.goToPage(${this.currentPage + 1})" 
                ${this.currentPage === this.totalPages ? 'disabled' : ''}>
                Next <i class="fas fa-chevron-right"></i>
            </button>
        `;
        
        paginationHtml += `
            <div class="pagination-info">
                <select class="pagination-select" onchange="window.rescueTeamController.changeItemsPerPage(this.value)">
                    <option value="10" ${this.itemsPerPage === 10 ? 'selected' : ''}>10 per page</option>
                    <option value="25" ${this.itemsPerPage === 25 ? 'selected' : ''}>25 per page</option>
                    <option value="50" ${this.itemsPerPage === 50 ? 'selected' : ''}>50 per page</option>
                    <option value="100" ${this.itemsPerPage === 100 ? 'selected' : ''}>100 per page</option>
                </select>
                <span class="pagination-count">
                    Showing ${Math.min((this.currentPage - 1) * this.itemsPerPage + 1, totalItems)} - 
                    ${Math.min(this.currentPage * this.itemsPerPage, totalItems)} of ${totalItems}
                </span>
            </div>
        `;
        
        paginationHtml += '</div>';
        paginationContainer.innerHTML = paginationHtml;
    }

    goToPage(page) {
        if (page < 1 || page > this.totalPages) return;
        this.currentPage = page;
        
        if (this.activeTab === 'teams') {
            this.renderTeams();
        } else {
            this.renderMembers();
        }
    }

    changeItemsPerPage(itemsPerPage) {
        this.itemsPerPage = parseInt(itemsPerPage);
        this.currentPage = 1;
        
        if (this.activeTab === 'teams') {
            this.renderTeams();
        } else {
            this.renderMembers();
        }
    }

    renderTeams() {
        const tbody = document.getElementById('teams-table-body');
        if (!tbody) return;

        let filteredTeams = [...this.teams];
        
        const statusFilter = document.getElementById('team-status-filter')?.value;
        const searchTerm = document.getElementById('team-search')?.value?.toLowerCase();
        
        if (statusFilter) {
            filteredTeams = filteredTeams.filter(team => team.status === statusFilter);
        }
        
        if (searchTerm) {
            filteredTeams = filteredTeams.filter(team => 
                team.name?.toLowerCase().includes(searchTerm) ||
                team.id?.toString().includes(searchTerm)
            );
        }
        
        const paginatedTeams = this.getPaginatedData(filteredTeams);
        
        if (paginatedTeams.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="empty-row"><p>No teams found</p></td></tr>';
            this.renderPagination('teams-pagination', filteredTeams.length);
            return;
        }
        
        tbody.innerHTML = '';
        const template = document.getElementById('team-row-template');
        
        for (const team of paginatedTeams) {
            const row = template.content.cloneNode(true);
            
            let statusClass, statusText;
            if (team.status === 'available') {
                statusClass = 'available';
                statusText = 'Available';
            } else if (team.status === 'deployed') {
                statusClass = 'deployed';
                statusText = 'Deployed';
            } else {
                statusClass = 'standby';
                statusText = 'Standby';
            }
            
            const memberCount = team.members?.length || 0;
            
            let createdDate = '—';
            const dateValue = team.created_at || team.createdAt;
            if (dateValue) {
                try {
                    const date = new Date(dateValue);
                    if (!isNaN(date.getTime())) {
                        createdDate = date.toLocaleDateString('en-PH', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric'
                        });
                    }
                } catch (e) {}
            }
            
            row.querySelector('.team-name').textContent = this.escapeHtml(team.name);
            
            const badge = row.querySelector('.badge');
            badge.textContent = statusText;
            badge.className = `badge ${statusClass}`;
            
            row.querySelector('.member-count').textContent = `${memberCount} members`;
            row.querySelector('.created-date').textContent = createdDate;
            
            const viewBtn = row.querySelector('.view-team');
            const editBtn = row.querySelector('.edit-team');
            const deleteBtn = row.querySelector('.delete-team');
            
            viewBtn.onclick = () => this.viewTeamDetails(team.id);
            editBtn.onclick = () => this.editTeam(team.id);
            deleteBtn.onclick = () => this.showDeleteTeamModal(team.id);
            
            tbody.appendChild(row);
        }
        
        this.renderPagination('teams-pagination', filteredTeams.length);
    }

    renderMembers() {
        const tbody = document.getElementById('team-table');
        if (!tbody) return;
        
        const statusFilter = document.getElementById('member-status-filter')?.value;
        const teamFilter = document.getElementById('member-team-filter')?.value;
        const searchTerm = document.getElementById('member-search')?.value?.toLowerCase();
        
        let filtered = [...this.members];
        
        if (statusFilter) {
            filtered = filtered.filter(m => m.status === statusFilter);
        }
        
        if (teamFilter) {
            filtered = filtered.filter(m => m.teamId == teamFilter);
        }
        
        if (searchTerm) {
            filtered = filtered.filter(m => 
                (m.name?.toLowerCase().includes(searchTerm)) ||
                (m.firstName?.toLowerCase().includes(searchTerm)) ||
                (m.lastName?.toLowerCase().includes(searchTerm)) ||
                (m.code?.toLowerCase().includes(searchTerm)) ||
                (m.phone?.includes(searchTerm)) ||
                (m.occupation?.toLowerCase().includes(searchTerm)) ||
                (m.bloodType?.toLowerCase().includes(searchTerm))
            );
        }
        
        const paginatedMembers = this.getPaginatedData(filtered);
        
        if (paginatedMembers.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="empty-row"><p>No members found</p></td></tr>';
            this.renderPagination('members-pagination', filtered.length);
            return;
        }
        
        tbody.innerHTML = '';
        const template = document.getElementById('member-row-template');
        
        for (const member of paginatedMembers) {
            const row = template.content.cloneNode(true);
            
            let statusClass, statusText;
            if (member.status === 'available') {
                statusClass = 'available';
                statusText = 'Available';
            } else if (member.status === 'deployed') {
                statusClass = 'deployed';
                statusText = 'On Mission';
            } else {
                statusClass = 'offline';
                statusText = 'Offline';
            }
            
            const displayName = member.fullName || member.name || `${member.firstName || ''} ${member.lastName || ''}`.trim() || 'Unknown';
            const phone = member.phone || '—';
            const displayCode = member.code || `RS${String(member.id).padStart(4, '0')}`;
            
            const avatar = row.querySelector('.member-avatar');
            avatar.textContent = displayName.charAt(0).toUpperCase();
            
            row.querySelector('.member-name').textContent = this.escapeHtml(displayName);
            row.querySelector('.member-id').textContent = `Code: ${displayCode}`;
            
            const badge = row.querySelector('.badge');
            badge.textContent = statusText;
            badge.className = `badge ${statusClass}`;
            
            row.querySelector('.age-cell').textContent = member.age || '—';
            row.querySelector('.blood-cell').textContent = member.bloodType || '—';
            row.querySelector('.phone-cell').textContent = phone;
            row.querySelector('.team-cell').textContent = this.escapeHtml(member.teamName || '—');
            
            const viewBtn = row.querySelector('.view-member');
            const editBtn = row.querySelector('.edit-member');
            const deleteBtn = row.querySelector('.delete-member');
            
            viewBtn.onclick = () => this.viewMemberDetails(member.id);
            editBtn.onclick = () => this.editMember(member.id);
            deleteBtn.onclick = () => this.showDeleteMemberModal(member.id);
            
            tbody.appendChild(row);
        }
        
        this.renderPagination('members-pagination', filtered.length);
    }

    populateTeamFilter() {
        const teamFilter = document.getElementById('member-team-filter');
        if (!teamFilter) return;
        
        while (teamFilter.options.length > 1) {
            teamFilter.remove(1);
        }
        
        for (const team of this.teams) {
            const option = document.createElement('option');
            option.value = team.id;
            option.textContent = team.name;
            teamFilter.appendChild(option);
        }
    }

    showDeleteTeamModal(id) {
        const team = this.teams.find(t => t.id == id);
        if (!team) {
            if (window.showToast) window.showToast('Team not found', 'error');
            return;
        }
        
        const memberCount = this.members.filter(m => m.teamId == id).length;
        const teamData = {
            id: team.id,
            name: team.name,
            memberCount: memberCount
        };
        
        this.deleteTeamModal.show(teamData, async (teamId) => {
            await this.deleteTeam(teamId);
        });
    }

    showDeleteMemberModal(id) {
        const member = this.members.find(m => m.id == id);
        if (!member) {
            if (window.showToast) window.showToast('Member not found', 'error');
            return;
        }
        
        const memberData = {
            id: member.id,
            name: member.fullName || member.name || `${member.firstName} ${member.lastName}`,
            teamName: member.teamName,
            status: member.status
        };
        
        this.deleteMemberModal.show(memberData, async (memberId) => {
            await this.deleteMember(memberId);
        });
    }

    async deleteTeam(id) {
        try {
            const response = await fetch(`http://localhost:5000/api/teams/${id}`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' }
            });
            
            if (response.ok) {
                if (window.showToast) {
                    window.showToast(`✅ Team deleted successfully`, 'success');
                }
                
                await this.loadTeamsAndMembers();
            } else {
                const error = await response.json();
                throw new Error(error.error || 'Failed to delete team');
            }
        } catch (error) {
            console.error('Error deleting team:', error);
            if (window.showToast) {
                window.showToast('Failed to delete team', 'error');
            }
        }
    }

    async deleteMember(id) {
        try {
            const response = await fetch(`http://localhost:5000/api/team-members/${id}`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' }
            });
            
            if (response.ok) {
                if (window.showToast) {
                    window.showToast(`✅ Member deleted successfully`, 'success');
                }
                
                await this.loadTeamsAndMembers();
            } else {
                const error = await response.json();
                throw new Error(error.error || 'Failed to delete member');
            }
        } catch (error) {
            console.error('Error deleting member:', error);
            if (window.showToast) {
                window.showToast('Failed to delete member', 'error');
            }
        }
    }

    closeDeleteTeamModal() {
        this.deleteTeamModal.hide();
        setTimeout(async () => {
            await this.loadTeamsAndMembers();
        }, 200);
    }

    async confirmDeleteTeam() {
        const teamId = this.deleteTeamModal.currentTeam?.id;
        
        if (teamId && this.deleteTeamModal.onConfirm) {
            await this.deleteTeamModal.onConfirm(teamId);
            this.deleteTeamModal.hide();
        }
    }

    closeDeleteMemberModal() {
        this.deleteMemberModal.hide();
        setTimeout(async () => {
            await this.loadTeamsAndMembers();
        }, 200);
    }

    async confirmDeleteMember() {
        const memberId = this.deleteMemberModal.currentMember?.id;
        
        if (memberId && this.deleteMemberModal.onConfirm) {
            await this.deleteMemberModal.onConfirm(memberId);
            this.deleteMemberModal.hide();
        }
    }

    async viewTeamDetails(id) {
        console.log('viewTeamDetails called with ID:', id);
        
        if (this.teams.length === 0) {
            console.log('Teams array empty, loading teams first...');
            await this.loadTeamsAndMembers();
        }
        
        const teamId = parseInt(id);
        const team = this.teams.find(t => t.id == teamId);
        
        if (!team) {
            console.error('Team not found for ID:', teamId);
            if (window.showToast) window.showToast('Team not found', 'error');
            return;
        }
        
        const teamMembers = this.members.filter(m => m.teamId == teamId);
        
        const teamData = {
            name: team.name || '—',
            status: team.status || 'available',
            availableMembers: teamMembers.filter(m => m.status === 'available').length,
            deployedMembers: teamMembers.filter(m => m.status === 'deployed').length,
            offlineMembers: teamMembers.filter(m => m.status === 'offline').length,
            totalMembers: teamMembers.length,
            created: team.created_at || team.createdAt ? new Date(team.created_at || team.createdAt).toLocaleString() : '—'
        };
        
        this.teamDetailsModal.show(teamData);
    }

    viewMemberDetails(id) {
        const member = this.members.find(m => m.id == id);
        if (!member) {
            console.error('Member not found for ID:', id);
            if (window.showToast) window.showToast('Member not found', 'error');
            return;
        }
        
        let missionDetails = null;
        if (member.status === 'deployed') {
            const assignment = this.assignments.find(a => a.team_id === member.teamId && a.status !== 'completed');
            if (assignment) {
                missionDetails = {
                    type: assignment.emergency_type || 'Emergency Response',
                    eta: assignment.eta || '—',
                    location: assignment.emergency_lat && assignment.emergency_lng ? 
                        `${assignment.emergency_lat.toFixed(6)}, ${assignment.emergency_lng.toFixed(6)}` : '—'
                };
            }
        }
        
        const displayCode = member.code || `RS${String(member.id).padStart(4, '0')}`;
        
        const memberData = {
            id: member.id,
            code: displayCode,
            name: member.fullName || member.name,
            firstName: member.firstName,
            middleName: member.middleName,
            lastName: member.lastName,
            age: member.age,
            occupation: member.occupation,
            bloodType: member.bloodType,
            address: member.address,
            status: member.status || 'available',
            teamName: member.teamName,
            phone: member.phone,
            missionDetails: missionDetails,
            createdAt: member.createdAt,
            lastSeen: member.lastSeen
        };
        
        this.memberDetailsModal.show(memberData);
    }

    editTeam(id) {
        const team = this.teams.find(t => t.id == id);
        if (!team) {
            if (window.showToast) window.showToast('Team not found', 'error');
            return;
        }
        
        this.editTeamModal.show(team, async (teamData) => {
            await this.updateTeam(teamData);
        });
    }

    async updateTeam(teamData) {
        try {
            const url = `http://localhost:5000/api/teams/${teamData.id}`;
            
            let response = await fetch(url, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: teamData.name,
                    status: teamData.status
                })
            });
            
            if (response.status === 404) {
                console.log('PUT failed, trying PATCH...');
                response = await fetch(`http://localhost:5000/api/teams/${teamData.id}/status`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: teamData.status })
                });
            }
            
            if (response.ok) {
                if (window.showToast) {
                    window.showToast(`✅ Team "${teamData.name}" updated`, 'success');
                }
                await this.loadTeamsAndMembers();
            } else {
                throw new Error('Failed to update team');
            }
        } catch (error) {
            console.error('Error updating team:', error);
            if (window.showToast) {
                window.showToast('Failed to update team', 'error');
            }
        }
    }

    editMember(id) {
        const member = this.members.find(m => m.id == id);
        if (!member) {
            if (window.showToast) window.showToast('Member not found', 'error');
            return;
        }
        
        this.editMemberModal.show(member, this.teams, async (memberData) => {
            await this.updateMember(memberData);
        });
    }

    async updateMember(memberData) {
        try {
            const url = `http://localhost:5000/api/team-members/${memberData.id}`;
            const body = JSON.stringify({
                name: `${memberData.firstName} ${memberData.lastName}`,
                firstName: memberData.firstName,
                lastName: memberData.lastName,
                middleName: memberData.middleName,
                age: memberData.age,
                occupation: memberData.occupation,
                blood_type: memberData.bloodType,
                address: memberData.address,
                status: memberData.status,
                phone: memberData.phone,
                password: memberData.password,  
                team_id: memberData.teamId
            });
            
            const response = await fetch(url, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: body
            });
            
            if (response.ok) {
                if (window.showToast) {
                    window.showToast(`✅ Member "${memberData.firstName} ${memberData.lastName}" updated`, 'success');
                }
                
                await this.loadTeamsAndMembers();
            } else {
                const error = await response.json();
                throw new Error(error.error || 'Failed to update member');
            }
        } catch (error) {
            console.error('Error updating member:', error);
            if (window.showToast) {
                window.showToast('Failed to update member', 'error');
            }
        }
    }

    showAddTeamModal() {
        this.addTeamModal.show(async (teamData) => {
            await this.addTeam(teamData);
        });
    }

    async addTeam(teamData) {
        try {
            console.log('Adding team with data:', teamData);
            
            const url = 'http://localhost:5000/api/teams';
            const body = JSON.stringify({
                name: teamData.name,
                status: teamData.status || 'available'
            });
            
            let result;
            let isSuccess = false;
            
            if (window.api && window.api.createTeam) {
                console.log('Using window.api.createTeam');
                result = await window.api.createTeam(teamData);
                console.log('API result:', result);
                
                isSuccess = result && (result.id || result.success === true);
                
                if (isSuccess) {
                    console.log('Team created successfully via API wrapper');
                    if (window.showToast) {
                        window.showToast(`✅ Team "${teamData.name}" created`, 'success');
                    }
                    
                    await this.loadTeamsAndMembers();
                    return result;
                } else {
                    throw new Error(result?.error || result?.message || 'Failed to create team');
                }
            } else {
                console.log('Using standard fetch');
                const response = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: body
                });
                
                console.log('Response status:', response.status);
                
                let responseData;
                const contentType = response.headers.get('content-type');
                if (contentType && contentType.includes('application/json')) {
                    responseData = await response.json();
                } else {
                    responseData = await response.text();
                }
                
                console.log('Response data:', responseData);
                
                if (response.ok) {
                    console.log('Team created successfully via fetch');
                    if (window.showToast) {
                        window.showToast(`✅ Team "${teamData.name}" created`, 'success');
                    }
                    
                    await this.loadTeamsAndMembers();
                    return responseData;
                } else {
                    const errorMsg = responseData?.error || responseData?.message || 'Failed to create team';
                    throw new Error(errorMsg);
                }
            }
            
        } catch (error) {
            console.error('Error creating team:', error);
            if (window.showToast) {
                window.showToast(error.message || 'Failed to create team', 'error');
            }
            throw error;
        }
    }

    showAddMemberModal() {
        this.addMemberModal.show(async (memberData) => {
            await this.addMember(memberData);
        }, this.teams);
    }

    async addMember(memberData) {
        console.log('Adding member with data:', memberData);
        
        try {
            const url = `http://localhost:5000/api/teams/${memberData.teamId}/members`;
            const body = JSON.stringify({
                firstName: memberData.firstName,
                lastName: memberData.lastName,
                middleName: memberData.middleName,
                age: memberData.age,
                occupation: memberData.occupation,
                blood_type: memberData.bloodType,
                address: memberData.address,
                phone: memberData.phone,
                password: memberData.password,
                team_id: memberData.teamId
            });
            
            console.log('Request body:', body);
            
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: body
            });
            
            if (response.ok) {
                if (window.showToast) {
                    window.showToast(`✅ ${memberData.firstName} ${memberData.lastName} added to team`, 'success');
                }
                await this.loadTeamsAndMembers();
            } else {
                const error = await response.json();
                console.error('Server error:', error);
                throw new Error(error.error || 'Failed to add member');
            }
        } catch (error) {
            console.error('Error adding member:', error);
            if (window.showToast) {
                window.showToast(error.message || 'Failed to add member', 'error');
            }
        }
    }

    setupEventListeners() {
        const teamStatusFilter = document.getElementById('team-status-filter');
        const teamSearch = document.getElementById('team-search');
        
        if (teamStatusFilter) {
            teamStatusFilter.addEventListener('change', () => {
                this.currentPage = 1;
                this.renderTeams();
            });
        }
        if (teamSearch) {
            teamSearch.addEventListener('input', () => {
                this.currentPage = 1;
                this.renderTeams();
            });
        }
        
        const memberStatusFilter = document.getElementById('member-status-filter');
        const memberTeamFilter = document.getElementById('member-team-filter');
        const memberSearch = document.getElementById('member-search');
        
        if (memberStatusFilter) {
            memberStatusFilter.addEventListener('change', () => {
                this.currentPage = 1;
                this.renderMembers();
            });
        }
        if (memberTeamFilter) {
            memberTeamFilter.addEventListener('change', () => {
                this.currentPage = 1;
                this.renderMembers();
            });
        }
        if (memberSearch) {
            memberSearch.addEventListener('input', () => {
                this.currentPage = 1;
                this.renderMembers();
            });
        }
        
        const addTeamBtn = document.getElementById('add-team-btn');
        if (addTeamBtn) {
            addTeamBtn.addEventListener('click', () => this.showAddTeamModal());
        }
        
        const addMemberBtn = document.getElementById('add-member-btn');
        if (addMemberBtn) {
            addMemberBtn.addEventListener('click', () => this.showAddMemberModal());
        }
    }

    setupWebSocketListener() {
        window.addEventListener('websocketMessage', (event) => {
            const data = event.detail;
            
            if (data.type === 'ASSIGNMENT_CREATED' || 
                data.type === 'ASSIGNMENT_UPDATE' || 
                data.type === 'MISSION_COMPLETE' ||
                data.type === 'TEAM_STATUS' ||
                data.type === 'TEAM_DELETED' ||
                data.type === 'TEAM_MEMBER_DELETED') {
                
                this.loadTeamsAndMembers(true);
                
                if (window.emergenciesController) {
                    window.emergenciesController.loadDistressSignals(true);
                }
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