import { ResqMap } from "../components/resqMap.js";
import {
  resolveApiBaseUrl,
  buildApiEndpoint,
  isActiveAssignmentStatus as isActiveStatus,
} from "../utils/apiHelpers.js";

export default class DashboardController {
  constructor() {
    console.log("Dashboard controller loading...");
    this.map = new ResqMap();
    this.distressSignals = [];
    this.nodes = [];
    this.teams = [];
    this.rescuers = [];
    this.assignments = [];
    this.isUpdating = false;
    this.updateInterval = null;

    setTimeout(() => {
      this.initMap();
    }, 200);

    this.loadDashboardData();
    this.setupAutoRefresh();
    this.setupWebSocketListener();

    window.dashboardController = this;
  }

  initMap() {
    const mapContainer = document.getElementById("incident-map");
    if (!mapContainer) return;
    this.map.render("incident-map");
  }

  silentRefresh() {
    this.loadDashboardData(true);
  }

  getApiBaseUrl() {
    return resolveApiBaseUrl();
  }

  getApiEndpoint(path) {
    return buildApiEndpoint(path);
  }

  isActiveAssignmentStatus(status) {
    return isActiveStatus(status);
  }

  refresh() {
    this.loadDashboardData();
  }

  async loadDashboardData(silent = false) {
    console.log("Loading dashboard data...");

    if (this.isUpdating) return;
    this.isUpdating = true;

    try {
      const distressResponse = await fetch(
        this.getApiEndpoint("/distress-signals"),
      );
      this.distressSignals = await distressResponse.json();

      const teamsResponse = await fetch(this.getApiEndpoint("/teams"));
      this.teams = await teamsResponse.json();

      const rescuersResponse = await fetch(
        this.getApiEndpoint("/team-members"),
      );
      this.rescuers = await rescuersResponse.json();

      const nodesResponse = await fetch(this.getApiEndpoint("/nodes"));
      this.nodes = await nodesResponse.json();

      const assignmentsResponse = await fetch(
        this.getApiEndpoint("/assignments"),
      );
      this.assignments = await assignmentsResponse.json();

      const statsResponse = await fetch(
        this.getApiEndpoint("/dashboard/stats"),
      );
      const stats = await statsResponse.json();

      this.processDistressSignals();

      if (!silent) {
        this.updateStats(stats);
        this.updateRecentDistress();
        this.updateActiveMissions();
        this.updateNodeStatus();
        this.updateTeamAvailability();
      }

      await this.updateMapMarkers();
    } catch (error) {
      console.error("Error loading dashboard:", error);
      if (!silent && window.showToast) {
        window.showToast("Failed to load dashboard data", "error");
      }
    } finally {
      this.isUpdating = false;
    }
  }

  processDistressSignals() {
    for (const signal of this.distressSignals) {
      const activeAssignment = this.assignments.find(
        (a) =>
          a.distress_id === signal.id &&
          this.isActiveAssignmentStatus(a.status),
      );

      if (signal.status === "resolved") {
        signal.display_status = "Resolved";
      } else if (signal.status === "canceled") {
        signal.display_status = "Canceled";
      } else if (activeAssignment) {
        signal.display_status = "Active";
        signal.assigned_team = activeAssignment.team_name;
        signal.assigned_at = activeAssignment.assigned_at;
        signal.assignment_id = activeAssignment.id;
        signal.rescuer_id = activeAssignment.rescuer_id;
        signal.rescuer_name = activeAssignment.rescuer_name;
      } else {
        signal.display_status = "Active";
      }
    }
  }

  async updateMapMarkers() {
    if (!this.map || !this.map.map) return;

    try {
      const currentCenter = this.map.map.getCenter();
      const currentZoom = this.map.map.getZoom();

      const currentDistressIds = new Set();
      this.map.distressMarkers.forEach((marker) => {
        if (marker.options?.distressId)
          currentDistressIds.add(marker.options.distressId);
      });

      const currentNodeIds = new Set();
      this.map.nodeMarkers.forEach((marker) => {
        if (marker.options?.nodeId) currentNodeIds.add(marker.options.nodeId);
      });

      const activeSignals = this.distressSignals.filter(
        (s) =>
          s.display_status === "Active" &&
          s.status !== "resolved" &&
          s.status !== "canceled",
      );
      const newDistressIds = new Set(activeSignals.map((s) => s.id));
      const newNodeIds = new Set(this.nodes.map((n) => n.id));

      for (const id of currentDistressIds) {
        if (!newDistressIds.has(id)) {
          const marker = this.map.distressMarkers.find(
            (m) => m.options?.distressId === id,
          );
          if (marker) {
            this.map.map.removeLayer(marker);
            this.map.distressMarkers = this.map.distressMarkers.filter(
              (m) => m !== marker,
            );
          }
        }
      }

      for (const id of currentNodeIds) {
        if (!newNodeIds.has(id)) {
          const marker = this.map.nodeMarkers.find(
            (m) => m.options?.nodeId === id,
          );
          if (marker) {
            this.map.map.removeLayer(marker);
            this.map.nodeMarkers = this.map.nodeMarkers.filter(
              (m) => m !== marker,
            );
          }
        }
      }

      for (const signal of activeSignals) {
        const lat = signal.latitude || signal.lat;
        const lng = signal.longitude || signal.lng;
        if (lat && lng && !currentDistressIds.has(signal.id)) {
          await this.map.addDistressMarker(signal);
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      }

      for (const node of this.nodes) {
        if (node.lat && node.lng && !currentNodeIds.has(node.id)) {
          node.status = this.normalizeNodeStatus(node);
          await this.map.addNodeMarker(node);
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      }

      if (this.nodes && this.nodes.length > 1) {
        this.map.drawNodeConnections(this.nodes);
      }

      if (currentCenter && currentZoom) {
        this.map.map.setView(currentCenter, currentZoom);
      }
    } catch (error) {
      console.error("Error updating map markers:", error);
    }
  }

  normalizeNodeStatus(node) {
    const normalizedStatus = (node.status || "").toLowerCase();
    if (
      normalizedStatus === "active" ||
      normalizedStatus === "online" ||
      normalizedStatus === "connected"
    )
      return "active";
    if (
      normalizedStatus === "offline" ||
      normalizedStatus === "disconnected" ||
      normalizedStatus === "error"
    )
      return "inactive";
    if (normalizedStatus === "warning") {
      const lastSeenTime = node.last_seen ? new Date(node.last_seen) : null;
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60000);
      return lastSeenTime && lastSeenTime > fiveMinutesAgo
        ? "active"
        : "inactive";
    }
    return "inactive";
  }

  updateStats(stats) {
    const activeEmergencies = this.distressSignals.filter(
      (s) =>
        s.display_status === "Active" &&
        s.status !== "resolved" &&
        s.status !== "canceled",
    ).length;

    const activeRescuers = this.rescuers.filter(
      (r) => r.status === "available",
    ).length;
    const activeNodes = this.nodes.filter(
      (n) => n.status === "active" || n.status === "online",
    ).length;

    const distressEl = document.getElementById("stat-distress");
    const activeEl = document.getElementById("stat-active-emergencies");
    const respondersEl = document.getElementById("stat-responders");
    const nodesEl = document.getElementById("stat-nodes");
    const activeNodesEl = document.getElementById("stat-active-nodes");

    if (distressEl)
      distressEl.textContent =
        stats.distressCount || this.distressSignals.length;
    if (activeEl) activeEl.textContent = activeEmergencies;
    if (respondersEl) respondersEl.textContent = activeRescuers;
    if (nodesEl) nodesEl.textContent = this.nodes.length;
    if (activeNodesEl) activeNodesEl.textContent = `${activeNodes} active`;
  }

  updateRecentDistress() {
    const container = document.getElementById("recent-distress");
    if (!container) return;

    if (!this.distressSignals || this.distressSignals.length === 0) {
      container.innerHTML = `<div class="empty-state"><p>NO DISTRESS SIGNALS</p></div>`;
      return;
    }

    const activeSignals = this.distressSignals.filter(
      (s) =>
        s.display_status === "Active" &&
        s.status !== "resolved" &&
        s.status !== "canceled",
    );
    const recentSignals = activeSignals.slice(0, 5);

    if (recentSignals.length === 0) {
      container.innerHTML = `<div class="empty-state"><p>NO ACTIVE DISTRESS SIGNALS</p></div>`;
      return;
    }

    container.innerHTML = "";

    for (const signal of recentSignals) {
      const template = document.getElementById("distress-item-template");
      const item = template.content.cloneNode(true);

      const lat = signal.latitude || signal.lat;
      const lng = signal.longitude || signal.lng;
      const reporterName = signal.name || signal.first_name || "Anonymous";
      const reason = signal.reason || "Emergency";
      const displayStatus = signal.display_status || "Active";
      const statusClass =
        displayStatus === "Active"
          ? "active"
          : displayStatus === "Resolved"
            ? "resolved"
            : "canceled";

      item.querySelector(".distress-reason").textContent = reason.toUpperCase();
      item.querySelector(".distress-reporter").textContent = reporterName;
      item.querySelector(".distress-location").textContent =
        `${lat && lng ? `${lat.toFixed(6)}, ${lng.toFixed(6)}` : "UNKNOWN"}`;
      item.querySelector(".distress-time").textContent = this.formatTime(
        signal.timestamp || signal.created_at,
      );
      const badge = item.querySelector(".badge");
      badge.textContent = displayStatus.toUpperCase();
      badge.className = `badge ${statusClass}`;

      const distressItem = item.querySelector(".distress-item");
      distressItem.onclick = () => this.viewDistress(signal.id);

      container.appendChild(item);
    }
  }

  updateActiveMissions() {
    const container = document.getElementById("active-missions");
    if (!container) return;

    const active = (this.assignments || []).filter((a) =>
      this.isActiveAssignmentStatus(a.status),
    );

    if (active.length === 0) {
      container.innerHTML = `<div class="empty-state"><p>NO ACTIVE MISSIONS</p></div>`;
      return;
    }

    container.innerHTML = "";

    for (const mission of active.slice(0, 5)) {
      const template = document.getElementById("mission-item-template");
      const item = template.content.cloneNode(true);

      const statusText = this.isActiveAssignmentStatus(mission.status)
        ? "IN PROGRESS"
        : mission.status?.toUpperCase() || "ACTIVE";
      const progress = mission.progress || 0;

      item.querySelector(".mission-type").textContent = this.escapeHtml(
        mission.emergency_type || "MISSION",
      ).toUpperCase();
      item.querySelector(".mission-team").textContent =
        `${this.escapeHtml(mission.team_name || "UNKNOWN")} • ${statusText}`;
      item.querySelector(".progress-fill").style.width = `${progress}%`;
      item.querySelector(".mission-progress-text").textContent = `${progress}%`;

      const missionItem = item.querySelector(".mission-item");
      missionItem.onclick = () => this.viewMissionDetails(mission.id);

      container.appendChild(item);
    }
  }

  updateNodeStatus() {
    const container = document.getElementById("node-status-grid");
    if (!container) return;

    if (!this.nodes || this.nodes.length === 0) {
      container.innerHTML = `<div class="empty-state"><p>No nodes connected</p></div>`;
      return;
    }

    container.innerHTML = "";

    for (const node of this.nodes.slice(0, 6)) {
      const template = document.getElementById("node-mini-card-template");
      const item = template.content.cloneNode(true);

      const battery = node.battery || 0;
      const batteryClass =
        battery < 20 ? "critical" : battery < 50 ? "warning" : "good";
      const statusClass = node.status === "active" ? "active" : "inactive";
      const statusText = node.status === "active" ? "Active" : "Inactive";

      item.querySelector(".name").textContent = this.escapeHtml(node.name);
      const badge = item.querySelector(".badge");
      badge.textContent = statusText;
      badge.className = `badge ${statusClass}`;
      item.querySelector(".battery-fill").className =
        `battery-fill ${batteryClass}`;
      item.querySelector(".battery-fill").style.width = `${battery}%`;
      item.querySelector(".battery-percent").textContent = `${battery}%`;
      item.querySelector(".node-coordinates").textContent =
        `${node.lat ? node.lat.toFixed(6) : "?"}, ${node.lng ? node.lng.toFixed(6) : "?"}`;

      const nodeCard = item.querySelector(".node-mini-card");
      nodeCard.onclick = () => this.viewNode(node.id);

      container.appendChild(item);
    }
  }

  updateTeamAvailability() {
    const container = document.getElementById("team-availability");
    if (!container) return;

    if (!this.teams || this.teams.length === 0) {
      container.innerHTML = `<div class="empty-state"><i class="fas fa-users"></i><p>No teams available</p></div>`;
      return;
    }

    container.innerHTML = '<div class="team-list"></div>';
    const teamList = container.querySelector(".team-list");

    for (const team of this.teams.slice(0, 6)) {
      const template = document.getElementById("team-member-template");
      const item = template.content.cloneNode(true);

      let statusClass = "available";

      if (team.status === "deployed") {
        statusClass = "deployed";
      } else if (team.status === "standby") {
        statusClass = "standby";
      } else if (team.status === "unavailable" || team.status === "offline") {
        statusClass = "offline";
      }

      const memberCount = team.members?.length || 0;
      const teamInitial = team.name?.charAt(0).toUpperCase() || "T";

      item.querySelector(".team-avatar").textContent =
        this.escapeHtml(teamInitial);
      item.querySelector(".team-name").textContent = this.escapeHtml(team.name);
      item.querySelector(".team-role").textContent =
        `${memberCount} member${memberCount !== 1 ? "s" : ""}`;
      item.querySelector(".team-status").className =
        `team-status ${statusClass}`;

      const teamMember = item.querySelector(".team-member");
      teamMember.onclick = () => this.viewTeam(team.id);

      teamList.appendChild(item);
    }
  }

  async viewMissionDetails(id) {
    const mission = this.assignments.find((a) => a.id == id);
    if (!mission) {
      if (window.showToast) window.showToast("Mission not found", "error");
      return;
    }

    window.location.hash = "assignments";

    setTimeout(async () => {
      let retries = 0;
      const maxRetries = 30;

      while (!window.assignmentsController && retries < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        retries++;
      }

      if (window.assignmentsController) {
        retries = 0;
        while (
          window.assignmentsController.assignments?.length === 0 &&
          retries < maxRetries
        ) {
          await new Promise((resolve) => setTimeout(resolve, 100));
          retries++;
        }

        if (window.assignmentsController.viewDetails) {
          window.assignmentsController.viewDetails(id);
        } else {
          console.error("viewDetails method not found");
          if (window.showToast)
            window.showToast("Cannot view mission details", "error");
        }
      } else {
        console.error("Assignments controller not available");
        if (window.showToast)
          window.showToast(
            "Assignments page loading, please try again",
            "warning",
          );
      }
    }, 200);
  }

  async showMissionTracking(mission) {
    if (!this.map || !this.map.map) return;

    const team = this.teams.find((t) => t.id == mission.team_id);
    const rescuer = this.rescuers.find((r) => r.id == mission.rescuer_id);

    const trackingData = {
      id: mission.id,
      emergency_type: mission.emergency_type,
      emergency_lat: mission.emergency_lat,
      emergency_lng: mission.emergency_lng,
      team_name: mission.team_name,
      team_lat: team?.lat,
      team_lng: team?.lng,
      rescuer_lat: rescuer?.latitude,
      rescuer_lng: rescuer?.longitude,
      rescuer_name:
        mission.rescuer_name ||
        (rescuer ? `${rescuer.first_name} ${rescuer.last_name}` : null),
      status: mission.status,
      eta: mission.eta,
      rescuer_id: mission.rescuer_id,
    };

    await this.map.showMissionTracking(trackingData);

    if (window.showToast) {
      window.showToast(` Tracking Mission #${mission.id}`, "info");
    }
  }

  formatTime(timestamp) {
    if (window.api && window.api.formatRelativeTime) {
      return window.api.formatRelativeTime(timestamp);
    }

    if (window.Formatters && window.Formatters.formatRelativeTime) {
      return window.Formatters.formatRelativeTime(timestamp);
    }

    if (!timestamp) return "Just now";
    const str = String(timestamp).trim();
    const hasZ = str.endsWith("Z");
    const hasOffset = /[+\-]\d{2}:?\d{2}$/.test(str);
    const date = new Date(hasZ || hasOffset ? str : `${str}Z`);

    if (isNaN(date.getTime())) return "Just now";

    const now = new Date();
    const diffMins = Math.floor((now - date) / 60000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h`;
    return `${Math.floor(diffMins / 1440)}d`;
  }

  setupAutoRefresh() {
    this.updateInterval = setInterval(() => {
      const hasOpenModal = document.querySelector(
        ".modal-overlay, .modal.show",
      );
      if (!hasOpenModal) this.loadDashboardData(true);
    }, 10000);
  }

  setupWebSocketListener() {
    window.addEventListener("websocketMessage", async (event) => {
      const data = event.detail;

      if (data.type === "TEAM_LOCATION_UPDATE" && data.team) {
        const teamIndex = this.teams.findIndex((t) => t.id === data.team.id);
        if (teamIndex !== -1) {
          this.teams[teamIndex].lat = data.team.lat;
          this.teams[teamIndex].lng = data.team.lng;

          if (this.map && this.map.map && this.map.teamMarkers) {
            const marker = this.map.teamMarkers.find(
              (m) => m.options?.teamId === data.team.id,
            );
            if (marker) {
              marker.setLatLng([data.team.lat, data.team.lng]);
            }
          }
        }
      }

      if (data.type === "NODE_STATUS" || data.type === "NODE_HEARTBEAT") {
        await this.loadDashboardData(true);
        if (
          window.showToast &&
          !document.querySelector(".modal-overlay, .modal.show")
        ) {
          window.showToast(
            `${data.node?.name || "Node"} status updated`,
            "info",
            3000,
          );
        }
      }

      if (data.type === "NEW_DISTRESS_SIGNAL") {
        await this.loadDashboardData(true);
        if (
          window.showToast &&
          !document.querySelector(".modal-overlay, .modal.show")
        ) {
          const reporter =
            data.signal?.name || data.signal?.first_name || "Anonymous";
          window.showToast(`New distress from ${reporter}`, "error", 5000);
        }
      }

      if (
        data.type === "ASSIGNMENT_CREATED" ||
        data.type === "ASSIGNMENT_UPDATE" ||
        data.type === "MISSION_COMPLETE" ||
        data.type === "ASSIGNMENT_DELETED" ||
        data.type === "DISTRESS_SIGNAL_UPDATE"
      ) {
        await this.loadDashboardData(true);
      }

      if (data.type === "TEAM_UPDATED" || data.type === "TEAM_MEMBER_UPDATED") {
        await this.loadDashboardData(true);
      }
    });
  }

  viewDistress(id) {
    console.log("Dashboard viewDistress called with ID:", id);

    window.location.hash = "emergencies";

    setTimeout(async () => {
      let retries = 0;
      const maxRetries = 30;

      while (!window.emergenciesController && retries < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        retries++;
      }

      if (window.emergenciesController) {
        retries = 0;
        while (
          window.emergenciesController.distressSignals?.length === 0 &&
          retries < maxRetries
        ) {
          await new Promise((resolve) => setTimeout(resolve, 100));
          retries++;
        }

        const signal = window.emergenciesController.distressSignals.find(
          (s) => s.id == id,
        );
        if (!signal) {
          console.error("Signal not found in controller");
          if (window.showToast)
            window.showToast("Distress signal not found", "error");
          return;
        }

        if (window.emergenciesController.viewDistressDetails) {
          window.emergenciesController.viewDistressDetails(id);
        } else if (window.emergenciesController.viewDetails) {
          window.emergenciesController.viewDetails(id);
        }
      } else {
        console.error("Emergencies controller not available");
        if (window.showToast)
          window.showToast(
            "Emergencies page loading, please try again",
            "warning",
          );
      }
    }, 200);
  }

  trackMission(id) {
    this.viewMissionDetails(id);
  }

  viewNode(id) {
    console.log("Dashboard viewNode called with ID:", id);

    window.location.hash = "nodes";

    setTimeout(async () => {
      let retries = 0;
      const maxRetries = 20;

      while (!window.nodesController && retries < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        retries++;
      }

      if (window.nodesController) {
        retries = 0;
        while (
          window.nodesController.nodes.length === 0 &&
          retries < maxRetries
        ) {
          await new Promise((resolve) => setTimeout(resolve, 100));
          retries++;
        }

        window.nodesController.viewNode(id);
      } else {
        console.error("Nodes controller not available");
        if (window.showToast)
          window.showToast("Nodes page loading, please try again", "warning");
      }
    }, 200);
  }

  viewTeam(id) {
    window.location.hash = "rescue-team";
    setTimeout(() => {
      if (window.rescueTeamController?.viewTeamDetails) {
        window.rescueTeamController.viewTeamDetails(id);
      } else if (window.rescueTeamController?.viewTeam) {
        window.rescueTeamController.viewTeam(id);
      } else {
        console.log("Team ID:", id);
        if (window.showToast)
          window.showToast(`Team details for ID: ${id}`, "info");
      }
    }, 200);
  }

  escapeHtml(str) {
    if (!str) return "";
    if (window.Formatters && window.Formatters.escapeHtml) {
      return window.Formatters.escapeHtml(str);
    }
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
}
