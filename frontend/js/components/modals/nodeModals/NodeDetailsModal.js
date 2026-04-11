import {
  resolveApiBaseUrl,
  buildApiEndpoint,
} from "../../../utils/apiHelpers.js";

export class NodeDetailsModal {
  constructor() {
    this.modal = null;
    this.currentNode = null;
    this.metricsMap = new Map();
    this.activeTab = "overview";
    this.messagesPage = 1;
    this.auditPage = 1;
    this.pageSize = 10;
    this.messagesLoaded = false;
    this.auditLoaded = false;
    this.messagesRequestToken = 0;
    this.auditRequestToken = 0;
  }

  getApiBaseUrl() {
    return resolveApiBaseUrl();
  }

  getApiEndpoint(path) {
    return buildApiEndpoint(path);
  }

  render() {
    if (document.getElementById("nodeDetailsModal")) {
      this.modal = document.getElementById("nodeDetailsModal");
      return;
    }

    const modalHtml = `
            <div id="nodeDetailsModal" class="modal">
          <div class="modal-content" style="max-width: 760px;">
                    <div class="modal-header">
                        <h2><i class="fas fa-microchip"></i> Node Details</h2>
                        <span class="close-btn">&times;</span>
                    </div>
            <div class="node-activity-tabs" id="nodeActivityTabs">
              <button class="node-tab-btn active" data-tab="overview">Overview</button>
              <button class="node-tab-btn" data-tab="messages">Messages</button>
              <button class="node-tab-btn" data-tab="audit">Audit Logs</button>
            </div>
                    <div class="modal-body">
              <div class="node-tab-panel active" id="nodeTabOverview">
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

                          <div class="node-tab-panel" id="nodeTabMessages">
                            <div class="emergency-info">
                              <h3 style="margin-bottom: 12px; font-size: 14px; color: var(--gray);">
                                <i class="fas fa-envelope"></i> Recent Messages
                              </h3>
                              <div id="nodeMessagesList" class="node-activity-list"></div>
                              <div class="node-activity-pagination">
                                <button class="btn btn-secondary btn-sm" id="nodeMessagesPrevBtn">Prev</button>
                                <span id="nodeMessagesPageInfo">Page 1</span>
                                <button class="btn btn-secondary btn-sm" id="nodeMessagesNextBtn">Next</button>
                              </div>
                            </div>
                          </div>

                          <div class="node-tab-panel" id="nodeTabAudit">
                            <div class="emergency-info">
                              <h3 style="margin-bottom: 12px; font-size: 14px; color: var(--gray);">
                                <i class="fas fa-clipboard-list"></i> Recent Audit Logs
                              </h3>
                              <div id="nodeAuditList" class="node-activity-list"></div>
                              <div class="node-activity-pagination">
                                <button class="btn btn-secondary btn-sm" id="nodeAuditPrevBtn">Prev</button>
                                <span id="nodeAuditPageInfo">Page 1</span>
                                <button class="btn btn-secondary btn-sm" id="nodeAuditNextBtn">Next</button>
                              </div>
                            </div>
                          </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" id="closeNodeModalBtn">Close</button>
                    </div>
                </div>
            </div>
        `;

    document.body.insertAdjacentHTML("beforeend", modalHtml);

    this.modal = document.getElementById("nodeDetailsModal");

    const closeBtn = this.modal.querySelector(".close-btn");
    const closeModalBtn = document.getElementById("closeNodeModalBtn");

    if (closeBtn) closeBtn.addEventListener("click", () => this.hide());
    if (closeModalBtn)
      closeModalBtn.addEventListener("click", () => this.hide());

    const tabButtons = this.modal.querySelectorAll(".node-tab-btn");
    tabButtons.forEach((btn) => {
      btn.addEventListener("click", async () => {
        const tabName = btn.dataset.tab;
        await this.setActiveTab(tabName);
      });
    });

    const messagesPrevBtn = document.getElementById("nodeMessagesPrevBtn");
    const messagesNextBtn = document.getElementById("nodeMessagesNextBtn");
    const auditPrevBtn = document.getElementById("nodeAuditPrevBtn");
    const auditNextBtn = document.getElementById("nodeAuditNextBtn");

    if (messagesPrevBtn) {
      messagesPrevBtn.addEventListener("click", async () => {
        if (this.messagesPage > 1) {
          await this.loadNodeMessages(this.messagesPage - 1);
        }
      });
    }

    if (messagesNextBtn) {
      messagesNextBtn.addEventListener("click", async () => {
        await this.loadNodeMessages(this.messagesPage + 1);
      });
    }

    if (auditPrevBtn) {
      auditPrevBtn.addEventListener("click", async () => {
        if (this.auditPage > 1) {
          await this.loadNodeAuditLogs(this.auditPage - 1);
        }
      });
    }

    if (auditNextBtn) {
      auditNextBtn.addEventListener("click", async () => {
        await this.loadNodeAuditLogs(this.auditPage + 1);
      });
    }

    this.modal.addEventListener("click", (e) => {
      if (e.target === this.modal) this.hide();
    });
  }

  formatDateTime(value) {
    if (!value) return "—";
    const date = new Date(value);
    if (isNaN(date.getTime())) return "—";
    return date.toLocaleString();
  }

  async setActiveTab(tabName) {
    this.activeTab = tabName;

    const buttons = this.modal.querySelectorAll(".node-tab-btn");
    const panels = this.modal.querySelectorAll(".node-tab-panel");

    buttons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });

    panels.forEach((panel) => {
      const isActive =
        (tabName === "overview" && panel.id === "nodeTabOverview") ||
        (tabName === "messages" && panel.id === "nodeTabMessages") ||
        (tabName === "audit" && panel.id === "nodeTabAudit");
      panel.classList.toggle("active", isActive);
    });

    if (tabName === "messages" && !this.messagesLoaded) {
      const loaded = await this.loadNodeMessages(1);
      this.messagesLoaded = loaded;
    }

    if (tabName === "audit" && !this.auditLoaded) {
      const loaded = await this.loadNodeAuditLogs(1);
      this.auditLoaded = loaded;
    }
  }

  async loadNodeMessages(page = 1) {
    if (!this.currentNode) return false;

    const requestNodeId = this.currentNode.id;
    const requestToken = ++this.messagesRequestToken;

    const listEl = document.getElementById("nodeMessagesList");
    const pageInfoEl = document.getElementById("nodeMessagesPageInfo");
    const prevBtn = document.getElementById("nodeMessagesPrevBtn");
    const nextBtn = document.getElementById("nodeMessagesNextBtn");

    if (listEl) {
      listEl.innerHTML =
        '<p style="color: var(--gray);">Loading messages...</p>';
    }

    try {
      const response = await fetch(
        this.getApiEndpoint(
          `/nodes/${encodeURIComponent(requestNodeId)}/messages?page=${page}&limit=${this.pageSize}`,
        ),
      );

      if (!response.ok) {
        throw new Error("Failed to fetch messages");
      }

      const data = await response.json();

      const requestIsStale =
        !this.currentNode ||
        this.currentNode.id !== requestNodeId ||
        !this.modal?.classList.contains("show") ||
        requestToken !== this.messagesRequestToken;

      if (requestIsStale) {
        return false;
      }

      const items = Array.isArray(data.items) ? data.items : [];
      const totalPages = Math.max(parseInt(data.totalPages || 1, 10), 1);
      this.messagesPage = Math.min(page, totalPages);

      if (listEl) {
        if (items.length === 0) {
          listEl.innerHTML =
            '<p style="color: var(--gray);">No messages found for this node.</p>';
        } else {
          listEl.innerHTML = items
            .map(
              (item) => `
                <div class="node-activity-item">
                  <div class="node-activity-title">${this.escapeHtml(item.msg_type || "message")}</div>
                  <div class="node-activity-subtitle">${this.escapeHtml(
                    [
                      [item.sender_first_name, item.sender_last_name]
                        .filter(Boolean)
                        .join(" ")
                        .trim(),
                      item.sender_code ||
                        item.sender_local_user_id ||
                        item.source_node_id,
                    ]
                      .filter(Boolean)
                      .join(" - ") || "Unknown sender",
                  )}</div>
                  <div class="node-activity-content">${this.escapeHtml(item.content || "—")}</div>
                  <div class="node-activity-time">${this.formatDateTime(item.message_timestamp)}</div>
                </div>
              `,
            )
            .join("");
        }
      }

      if (pageInfoEl) {
        pageInfoEl.textContent = `Page ${this.messagesPage} of ${totalPages}`;
      }
      if (prevBtn) prevBtn.disabled = this.messagesPage <= 1;
      if (nextBtn) nextBtn.disabled = this.messagesPage >= totalPages;
      return true;
    } catch (error) {
      const requestIsStale =
        !this.currentNode ||
        this.currentNode.id !== requestNodeId ||
        !this.modal?.classList.contains("show") ||
        requestToken !== this.messagesRequestToken;

      if (requestIsStale) {
        return false;
      }

      if (listEl) {
        listEl.innerHTML =
          '<p style="color: var(--danger);">Failed to load messages.</p>';
      }
      if (pageInfoEl) pageInfoEl.textContent = "Page 1";
      if (prevBtn) prevBtn.disabled = true;
      if (nextBtn) nextBtn.disabled = true;
      return false;
    }
  }

  async loadNodeAuditLogs(page = 1) {
    if (!this.currentNode) return false;

    const requestNodeId = this.currentNode.id;
    const requestToken = ++this.auditRequestToken;

    const listEl = document.getElementById("nodeAuditList");
    const pageInfoEl = document.getElementById("nodeAuditPageInfo");
    const prevBtn = document.getElementById("nodeAuditPrevBtn");
    const nextBtn = document.getElementById("nodeAuditNextBtn");

    if (listEl) {
      listEl.innerHTML =
        '<p style="color: var(--gray);">Loading audit logs...</p>';
    }

    try {
      const response = await fetch(
        this.getApiEndpoint(
          `/nodes/${encodeURIComponent(requestNodeId)}/audit-logs?page=${page}&limit=${this.pageSize}`,
        ),
      );

      if (!response.ok) {
        throw new Error("Failed to fetch audit logs");
      }

      const data = await response.json();

      const requestIsStale =
        !this.currentNode ||
        this.currentNode.id !== requestNodeId ||
        !this.modal?.classList.contains("show") ||
        requestToken !== this.auditRequestToken;

      if (requestIsStale) {
        return false;
      }

      const items = Array.isArray(data.items) ? data.items : [];
      const totalPages = Math.max(parseInt(data.totalPages || 1, 10), 1);
      this.auditPage = Math.min(page, totalPages);

      if (listEl) {
        if (items.length === 0) {
          listEl.innerHTML =
            '<p style="color: var(--gray);">No audit logs found for this node.</p>';
        } else {
          listEl.innerHTML = items
            .map(
              (item) => `
                <div class="node-activity-item">
                  <div class="node-activity-title">${this.escapeHtml(item.action || "action")}</div>
                  <div class="node-activity-subtitle">${this.escapeHtml(
                    [
                      [item.user_first_name, item.user_last_name]
                        .filter(Boolean)
                        .join(" ")
                        .trim(),
                      item.user_code || item.local_user_id,
                    ]
                      .filter(Boolean)
                      .join(" - ") ||
                      item.user_role ||
                      "Unknown user",
                  )}</div>
                  <div class="node-activity-content">Target: ${this.escapeHtml(item.target_type || "—")} / ${this.escapeHtml(item.target_id || "—")}</div>
                  <div class="node-activity-time">${this.formatDateTime(item.event_timestamp)}</div>
                </div>
              `,
            )
            .join("");
        }
      }

      if (pageInfoEl) {
        pageInfoEl.textContent = `Page ${this.auditPage} of ${totalPages}`;
      }
      if (prevBtn) prevBtn.disabled = this.auditPage <= 1;
      if (nextBtn) nextBtn.disabled = this.auditPage >= totalPages;
      return true;
    } catch (error) {
      const requestIsStale =
        !this.currentNode ||
        this.currentNode.id !== requestNodeId ||
        !this.modal?.classList.contains("show") ||
        requestToken !== this.auditRequestToken;

      if (requestIsStale) {
        return false;
      }

      if (listEl) {
        listEl.innerHTML =
          '<p style="color: var(--danger);">Failed to load audit logs.</p>';
      }
      if (pageInfoEl) pageInfoEl.textContent = "Page 1";
      if (prevBtn) prevBtn.disabled = true;
      if (nextBtn) nextBtn.disabled = true;
      return false;
    }
  }

  escapeHtml(value) {
    if (value === undefined || value === null) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  getHealthClass(value, type) {
    if (value === "N/A" || !value || value === "—") return "na";
    const num = parseFloat(value);
    if (isNaN(num)) return "na";

    if (type === "temp") {
      if (num > 70) return "critical";
      if (num > 50) return "warning";
      return "good";
    }
    if (type === "ram") {
      if (num > 90) return "critical";
      if (num > 70) return "warning";
      return "good";
    }
    if (type === "storage") {
      if (num > 95) return "critical";
      if (num > 80) return "warning";
      return "good";
    }
    if (type === "battery") {
      if (num <= 15) return "critical";
      if (num <= 30) return "warning";
      return "good";
    }
    return "good";
  }

  async loadMetrics() {
    try {
      const response = await fetch(this.getApiEndpoint("/node-metrics/latest"));
      const metrics = await response.json();
      this.metricsMap.clear();
      metrics.forEach((metric) => {
        this.metricsMap.set(metric.node_id, metric);
      });
      return true;
    } catch (error) {
      console.error("Error loading metrics:", error);
      return false;
    }
  }

  async show(node) {
    this.currentNode = node;
    this.messagesPage = 1;
    this.auditPage = 1;
    this.messagesLoaded = false;
    this.auditLoaded = false;
    this.messagesRequestToken += 1;
    this.auditRequestToken += 1;

    if (!this.modal) this.render();

    const messagesListEl = document.getElementById("nodeMessagesList");
    const auditListEl = document.getElementById("nodeAuditList");
    const messagesPageInfoEl = document.getElementById("nodeMessagesPageInfo");
    const auditPageInfoEl = document.getElementById("nodeAuditPageInfo");
    const messagesPrevBtn = document.getElementById("nodeMessagesPrevBtn");
    const messagesNextBtn = document.getElementById("nodeMessagesNextBtn");
    const auditPrevBtn = document.getElementById("nodeAuditPrevBtn");
    const auditNextBtn = document.getElementById("nodeAuditNextBtn");

    if (messagesListEl) messagesListEl.innerHTML = "";
    if (auditListEl) auditListEl.innerHTML = "";
    if (messagesPageInfoEl) messagesPageInfoEl.textContent = "Page 1";
    if (auditPageInfoEl) auditPageInfoEl.textContent = "Page 1";
    if (messagesPrevBtn) messagesPrevBtn.disabled = true;
    if (messagesNextBtn) messagesNextBtn.disabled = true;
    if (auditPrevBtn) auditPrevBtn.disabled = true;
    if (auditNextBtn) auditNextBtn.disabled = true;

    // Reload metrics every time the modal is shown
    await this.loadMetrics();

    const metrics = this.metricsMap.get(node.id);

    const getNumericValue = (value) => {
      if (value === undefined || value === null) return null;
      const num = parseFloat(value);
      return isNaN(num) ? null : num;
    };

    // Basic Info
    const nodeIdEl = document.getElementById("modalNodeId");
    const nodeNameEl = document.getElementById("modalNodeName");
    const usersConnectedEl = document.getElementById("modalUsersConnected");
    const lastSeenEl = document.getElementById("modalLastSeen");
    const statusElement = document.getElementById("modalNodeStatus");
    const coordinatesEl = document.getElementById("modalCurrentCoords");
    const tempEl = document.getElementById("modalTemp");
    const ramEl = document.getElementById("modalRam");
    const storageEl = document.getElementById("modalStorage");
    const batteryEl = document.getElementById("modalBattery");

    if (nodeIdEl) nodeIdEl.textContent = node.id || "—";
    if (nodeNameEl) nodeNameEl.textContent = node.name || "—";
    if (usersConnectedEl)
      usersConnectedEl.textContent = node.users_connected || "0";

    // Format last seen (UTC-safe)
    let lastSeenText = "Never";
    if (node.formatted_last_seen) {
      lastSeenText = node.formatted_last_seen;
    } else if (node.last_seen) {
      const str = String(node.last_seen).trim();
      const hasZ = str.endsWith("Z");
      const hasOffset = /[+\-]\d{2}:?\d{2}$/.test(str);
      const dateStr = hasZ || hasOffset ? str : str + "Z";
      const lastSeenDate = new Date(dateStr);

      if (!isNaN(lastSeenDate.getTime())) {
        const now = new Date();
        const diffMins = Math.floor(
          (now.getTime() - lastSeenDate.getTime()) / 60000,
        );

        if (diffMins < 1) lastSeenText = "Just now";
        else if (diffMins < 60) lastSeenText = `${diffMins} minutes ago`;
        else if (diffMins < 1440)
          lastSeenText = `${Math.floor(diffMins / 60)} hours ago`;
        else lastSeenText = `${Math.floor(diffMins / 1440)} days ago`;
      }
    }
    if (lastSeenEl) lastSeenEl.textContent = lastSeenText;

    // Status
    let statusText = "Inactive";
    let statusClass = "inactive";

    if (node.status === "active" || node.status === "online") {
      statusText = "Active";
      statusClass = "active";
    } else if (node.status === "warning") {
      statusText = "Warning";
      statusClass = "warning";
    }

    if (statusElement) {
      statusElement.textContent = statusText;
      statusElement.className = `badge ${statusClass}`;
    }

    // Location
    let coordinates = "—";
    if (node.lat && node.lng) {
      coordinates = `${parseFloat(node.lat).toFixed(6)}, ${parseFloat(node.lng).toFixed(6)}`;
    } else if (node.currentCoordinates) {
      coordinates = node.currentCoordinates;
    }
    if (coordinatesEl) coordinatesEl.textContent = coordinates;

    // Temperature
    let tempValue = metrics ? getNumericValue(metrics.cpu_temp) : null;
    let tempDisplay = "—";
    let tempClass = "na";

    if (tempValue !== null) {
      tempDisplay = `${tempValue.toFixed(1)}°C`;
      tempClass = this.getHealthClass(tempValue, "temp");
    }
    if (tempEl) {
      tempEl.textContent = tempDisplay;
      tempEl.className = `health-badge ${tempClass}`;
    }

    // RAM Usage
    let ramValue = metrics ? getNumericValue(metrics.ram_usage) : null;
    let ramDisplay = "—";
    let ramClass = "na";

    if (ramValue !== null) {
      ramDisplay = `${ramValue.toFixed(0)}%`;
      ramClass = this.getHealthClass(ramValue, "ram");
    }
    if (ramEl) {
      ramEl.textContent = ramDisplay;
      ramEl.className = `health-badge ${ramClass}`;
    }

    // Storage
    let storageValue = metrics ? getNumericValue(metrics.storage_usage) : null;
    let storageDisplay = "—";
    let storageClass = "na";

    if (storageValue !== null) {
      if (storageValue > 1024) {
        storageDisplay = `${(storageValue / 1024).toFixed(1)} GB`;
        storageClass = this.getHealthClass(storageValue / 1024, "storage");
      } else {
        storageDisplay = `${storageValue.toFixed(0)} MB`;
        storageClass = this.getHealthClass(storageValue, "storage");
      }
    } else if (node.storage && node.storage !== "N/A") {
      storageDisplay = node.storage;
      const storageNum = parseFloat(node.storage);
      storageClass = !isNaN(storageNum)
        ? this.getHealthClass(storageNum, "storage")
        : "na";
    }
    if (storageEl) {
      storageEl.textContent = storageDisplay;
      storageEl.className = `health-badge ${storageClass}`;
    }

    // Battery
    let batteryValue = metrics ? getNumericValue(metrics.battery_level) : null;
    let batteryDisplay = "—";
    let batteryClass = "na";

    if (batteryValue !== null && batteryValue > 0) {
      batteryDisplay = `${batteryValue.toFixed(0)}%`;
      batteryClass = this.getHealthClass(batteryValue, "battery");
    } else if (node.battery && node.battery > 0) {
      batteryDisplay = `${Math.round(node.battery)}%`;
      batteryClass = this.getHealthClass(node.battery, "battery");
    }
    if (batteryEl) {
      batteryEl.textContent = batteryDisplay;
      batteryEl.className = `health-badge ${batteryClass}`;
    }

    // Show modal
    this.modal.classList.add("show");
    await this.setActiveTab("overview");
  }

  hide() {
    if (this.modal) {
      this.modal.classList.remove("show");
      this.messagesRequestToken += 1;
      this.auditRequestToken += 1;
      this.messagesLoaded = false;
      this.auditLoaded = false;
      this.currentNode = null;
    }
  }
}
