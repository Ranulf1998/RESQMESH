import { ConfirmationModal } from '../ConfirmationModal.js';

export class AssignEmergencyModal {
    constructor() {
        this.modal = null;
        this.callback = null;
        this.emergency = null;
        this.teams = [];
        this.nodes = [];
        this.defaultOriginNodeId = 'MN00003';
        this.confirmationModal = new ConfirmationModal();
    }

    render() {
        const container = document.getElementById('modals');
        if (!container) return;

        if (document.getElementById('assign-emergency-modal')) {
            this.modal = document.getElementById('assign-emergency-modal');
            this.bindEvents();
            return;
        }

        const modalDiv = document.createElement('div');
        modalDiv.id = 'assign-emergency-modal';
        modalDiv.className = 'modal';

        modalDiv.innerHTML = `
            <div class="modal-content" style="max-width: 500px;">
                <div class="modal-header">
                    <h2><i class="fas fa-user-plus"></i> Assign Rescue Team</h2>
                    <span class="close-btn">&times;</span>
                </div>
                <div class="modal-body">
                    <div id="assign-emergency-info"></div>
                    <div class="form-group">
                        <label for="assign-origin-node">Origin Node *</label>
                        <select id="assign-origin-node" class="form-control" required>
                            <option value="">Loading origin nodes...</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="assign-team">Select Team *</label>
                        <select id="assign-team" class="form-control" required>
                            <option value="">Loading teams...</option>
                        </select>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-secondary cancel-btn">Cancel</button>
                    <button class="btn btn-primary assign-btn">Assign Team</button>
                </div>
            </div>
        `;

        container.appendChild(modalDiv);
        this.modal = modalDiv;

        this.bindEvents();

        this.loadTeams();
        this.loadOriginNodes();
    }

    bindEvents() {
        if (!this.modal) return;

        this.confirmationModal.render();

        const closeBtn = this.modal.querySelector('.close-btn');
        const cancelBtn = this.modal.querySelector('.cancel-btn');
        const assignBtn = this.modal.querySelector('.assign-btn');

        if (closeBtn) closeBtn.onclick = () => this.hide();
        if (cancelBtn) cancelBtn.onclick = () => this.hide();
        if (assignBtn) assignBtn.onclick = () => this.showConfirmation();

        this.modal.onclick = (e) => { if (e.target === this.modal) this.hide(); };
    }

    showConfirmation() {
        const teamId = document.getElementById('assign-team').value;
        const originNodeId = document.getElementById('assign-origin-node')?.value;
        const targetNodeId = this.emergency?.origin_node_id || this.emergency?.originNodeId || '';
        const selectedTeam = this.teams.find(t => t.id == teamId);
        const teamName = selectedTeam?.name || 'Selected Team';

        if (!teamId) {
            this.showError('Please select an available team');
            return;
        }

        if (!originNodeId) {
            this.showError('Please select an origin node');
            return;
        }

        if (!targetNodeId) {
            this.showError('Target node is missing for this distress signal');
            return;
        }
        
        this.confirmationModal.show({
            title: 'Confirm Action',
            message: `Are you sure you want to dispatch ${teamName} to this emergency?`,
            confirmText: 'Confirm',
            confirmClass: 'btn-primary',
            onConfirm: () => this.executeAssign()
        });
    }

    async executeAssign() {
        const teamId = document.getElementById('assign-team').value;
        const originNodeId = document.getElementById('assign-origin-node')?.value;
        const targetNodeId = this.emergency?.origin_node_id || this.emergency?.originNodeId || '';
        
        if (!teamId) {
            this.showError('Please select a team');
            return;
        }

        if (!originNodeId) {
            this.showError('Please select an origin node');
            return;
        }

        if (!targetNodeId) {
            this.showError('Target node is missing for this distress signal');
            return;
        }
        
        const btn = this.modal.querySelector('.assign-btn');
        const original = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Dispatching...';
        btn.disabled = true;
        
        try {
            if (this.callback) {
                await this.callback(this.emergency.id, teamId, originNodeId, targetNodeId);
                if (window.showToast) {
                    window.showToast('Team dispatched successfully', 'success');
                }
                this.hide();
                if (this.confirmationModal) {
                    this.confirmationModal.hide();
                }
            }
        } catch (error) {
            this.showError(error.message || 'Failed to dispatch team');
        } finally {
            btn.innerHTML = original;
            btn.disabled = false;
        }
    }

    async loadOriginNodes() {
        const originSelect = document.getElementById('assign-origin-node');
        if (!originSelect) return;

        try {
            const response = await fetch('http://localhost:5000/api/nodes?_=' + Date.now());
            this.nodes = await response.json();

            const activeNodes = this.nodes.filter(n => n && n.id);
            const hasDefaultNode = activeNodes.some(n => String(n.id) === this.defaultOriginNodeId);

            const options = [];

            if (!hasDefaultNode) {
                options.push(`<option value="${this.defaultOriginNodeId}">MN00003 - CDRRMO_HQ</option>`);
            }

            options.push(
                ...activeNodes.map(n => {
                    const nodeLabel = n.name ? `${this.escapeHtml(n.id)} - ${this.escapeHtml(n.name)}` : this.escapeHtml(n.id);
                    return `<option value="${this.escapeHtml(n.id)}">${nodeLabel}</option>`;
                })
            );

            originSelect.innerHTML = options.join('');
            originSelect.value = this.defaultOriginNodeId;

            if (originSelect.value !== this.defaultOriginNodeId && originSelect.options.length > 1) {
                originSelect.selectedIndex = 0;
            }
        } catch (error) {
            console.error('Error loading origin nodes:', error);
            originSelect.innerHTML = `<option value="${this.defaultOriginNodeId}">MN00003 - CDRRMO_HQ</option>`;
            originSelect.value = this.defaultOriginNodeId;
        }
    }

    async loadTeams() {
        try {
            const [teamsResponse, assignmentsResponse] = await Promise.all([
                fetch('http://localhost:5000/api/teams?_=' + Date.now()),
                fetch('http://localhost:5000/api/assignments?_=' + Date.now())
            ]);

            this.teams = await teamsResponse.json();
            const assignments = await assignmentsResponse.json();
            const activeTeamIds = new Set(
                assignments
                    .filter(assignment => assignment.deleted !== true && ['assigned', 'in-progress'].includes(assignment.status))
                    .map(assignment => String(assignment.team_id))
            );

            const teamSelect = document.getElementById('assign-team');
            const activeTeams = this.teams.filter(t => t.deleted !== true && !activeTeamIds.has(String(t.id)));
            
            if (activeTeams.length === 0) {
                teamSelect.innerHTML = '<option value="">No available teams</option>';
            } else {
                teamSelect.innerHTML = '<option value="">Select a team</option>' + 
                    activeTeams.map(t => `<option value="${t.id}">${this.escapeHtml(t.name)}</option>`).join('');
            }
        } catch (error) {
            console.error('Error loading teams:', error);
            document.getElementById('assign-team').innerHTML = '<option value="">Error loading teams</option>';
        }
    }

    show(emergency, callback) {
        this.emergency = emergency;
        this.callback = callback;
        this.bindEvents();
        this.loadTeams();
        this.loadOriginNodes();
        
        const infoDiv = document.getElementById('assign-emergency-info');
        const lat = emergency.latitude || emergency.lat;
        const lng = emergency.longitude || emergency.lng;
        const targetNodeId = emergency.origin_node_id || emergency.originNodeId || '—';
        const coordinates = lat && lng ? `${parseFloat(lat).toFixed(6)}, ${parseFloat(lng).toFixed(6)}` : '—';
        
        infoDiv.innerHTML = `
            <div style="background: #f8f9fa; padding: 12px; border-radius: 8px; margin-bottom: 16px;">
                <p><strong>Emergency ID:</strong> #${emergency.id}</p>
                <p><strong>Code:</strong> ${emergency.code || '—'}</p>
                <p><strong>Target Node:</strong> ${this.escapeHtml(targetNodeId)}</p>
                <p><strong>Type:</strong> ${this.escapeHtml(emergency.reason || emergency.type || 'Emergency')}</p>
                <p><strong>Location:</strong> ${coordinates}</p>
                <p><strong>Reporter:</strong> ${this.escapeHtml(emergency.name || emergency.first_name || 'Anonymous')}</p>
                <p><strong>Phone:</strong> ${this.escapeHtml(emergency.phone || '—')}</p>
            </div>
        `;
        
        document.getElementById('assign-team').value = '';
        const originSelect = document.getElementById('assign-origin-node');
        if (originSelect) {
            originSelect.value = this.defaultOriginNodeId;
        }
        this.modal.classList.add('show');
    }

    showError(message) {
        const errorDiv = document.createElement('div');
        errorDiv.className = 'error-message';
        errorDiv.style.cssText = 'background: rgba(220,53,69,0.1); color: #dc3545; padding: 10px; border-radius: 4px; margin-bottom: 15px;';
        errorDiv.innerHTML = `<i class="fas fa-exclamation-circle"></i> ${this.escapeHtml(message)}`;
        const body = this.modal.querySelector('.modal-body');
        const existing = body.querySelector('.error-message');
        if (existing) existing.remove();
        body.insertBefore(errorDiv, body.firstChild);
        setTimeout(() => errorDiv.remove(), 4000);
    }

    hide() {
        if (this.modal) {
            this.modal.classList.remove('show');
            this.emergency = null;
            this.callback = null;
        }
    }

    escapeHtml(str) {
        if (!str) return '';
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
}