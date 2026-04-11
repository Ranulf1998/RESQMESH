/**
 * ResqMap - Lightweight map component for ResQMesh
 * Focuses on Valencia City, Bukidnon with minimal footprint
 * Uses real data from the API with active/inactive status
 * Shows distress signals, nodes, rescuers, and teams (based on rescuer locations)
 */
export class ResqMap {
  constructor() {
    this.map = null;
    this.markers = [];
    this.distressMarkers = [];
    this.emergencyMarkers = [];
    this.nodeMarkers = [];
    this.rescuerMarkers = [];
    this.teamMarkers = []; // ADDED - for team markers
    this.nodeConnections = []; // Connecting lines between mesh nodes
    this.bounds = null;
    this.currentRoute = null;
    this.routeArrow = null;
    this.currentMissionMarker = null;
    this.currentInfoControl = null;
    this.renderOptions = { showCityOverlays: true };
    console.log("✅ ResqMap created");
  }

  /**
   * Render the map in the specified container
   * @param {string} containerId - ID of the container element
   */
  render(containerId, options = {}) {
    this.renderOptions = {
      showCityOverlays: true,
      ...options,
    };

    this.container = document.getElementById(containerId);
    if (!this.container) {
      console.error("Container not found:", containerId);
      return;
    }

    this.container.innerHTML = "";
    this.container.style.position = "relative";
    this.container.style.width = "100%";
    this.container.style.height = "450px";
    this.container.style.backgroundColor = "#e9ecef";
    this.container.style.borderRadius = "12px";
    this.container.style.overflow = "hidden";
    this.container.style.boxShadow = "0 4px 12px rgba(0,0,0,0.15)";

    this.loadMapLibrary();
  }

  loadMapLibrary() {
    if (window.L) {
      this.initMap();
      return;
    }

    this.container.innerHTML = `
            <div style="display: flex; align-items: center; justify-content: center; height: 100%; background: #f5f5f5; color: #666;">
                <div style="text-align: center;">
                    <div class="spinner" style="margin-bottom: 10px;"></div>
                    <p>Loading map...</p>
                </div>
            </div>
        `;

    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(link);

    const script = document.createElement("script");
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.onload = () => {
      if (window.L) {
        delete L.Icon.Default.prototype._getIconUrl;
        L.Icon.Default.mergeOptions({
          iconRetinaUrl:
            "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
          iconUrl:
            "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
          shadowUrl:
            "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
        });
      }
      this.initMap();
    };
    document.body.appendChild(script);
  }

  initMap() {
    this.container.innerHTML = "";

    const mapDiv = document.createElement("div");
    mapDiv.id = "resq-map-" + Date.now();
    mapDiv.style.width = "100%";
    mapDiv.style.height = "100%";
    this.container.appendChild(mapDiv);

    const valencia = [7.9064, 125.0942];
    this.map = L.map(mapDiv.id, { zoomControl: false }).setView(valencia, 13);

    L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; CartoDB',
        subdomains: "abcd",
        maxZoom: 19,
        minZoom: 10,
      },
    ).addTo(this.map);

    if (this.renderOptions.showCityOverlays) {
      const bounds = [
        [7.85, 125.02],
        [7.95, 125.15],
      ];
      L.rectangle(bounds, {
        color: "#FF3636",
        weight: 3,
        fill: true,
        fillColor: "#FF3636",
        fillOpacity: 0.05,
        dashArray: "5, 5",
      })
        .addTo(this.map)
        .bindTooltip("Valencia City Boundary", { permanent: false });

      const cityIcon = L.divIcon({
        html: `<div style="
                background-color: #FF3636;
                width: 20px;
                height: 20px;
                border-radius: 50%;
                border: 4px solid white;
                box-shadow: 0 2px 8px rgba(0,0,0,0.2);
                animation: pulse 2s infinite;
            "></div>`,
        className: "city-center",
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });

      L.marker(valencia, { icon: cityIcon }).addTo(this.map).bindPopup(`
                <div style="text-align: center; min-width: 160px;">
                    <strong style="color: #FF3636;"> CDRRMO Command Center</strong><br>
                    <small>Valencia City, Bukidnon</small>
                    <hr style="margin: 6px 0;">
                    <span style="font-size: 11px;">Emergency Response Hub</span>
                </div>
            `);
    }

    L.control
      .scale({ imperial: false, metric: true, position: "bottomleft" })
      .addTo(this.map);
    this.addLegend();
    this.addZoomControls();
    this.addStyles();

    console.log("Map initialized at Valencia City");
  }

  addZoomControls() {
    L.control.zoom({ position: "topright" }).addTo(this.map);
  }

  addLegend() {
    const legend = L.control({ position: "bottomright" });

    legend.onAdd = () => {
      const div = L.DomUtil.create("div", "info legend");
      div.style.backgroundColor = "white";
      div.style.padding = "12px";
      div.style.borderRadius = "10px";
      div.style.boxShadow = "0 2px 12px rgba(0,0,0,0.15)";
      div.style.fontSize = "12px";
      div.style.minWidth = "220px";
      div.innerHTML = `
                <div style="font-weight: bold; margin-bottom: 10px; color: #FF3636; border-bottom: 1px solid #eee; padding-bottom: 6px;">
                    <i class="fas fa-map-marker-alt"></i> Map Legend
                </div>
                <div style="margin-bottom: 8px;">
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px;">
                        <div style="width: 14px; height: 14px; background: #dc3545; border-radius: 50%; animation: pulse 1.5s infinite;"></div>
                        <span> Distress Signal</span>
                    </div>
                </div>
                <div style="margin-bottom: 8px; padding-top: 4px; border-top: 1px solid #eee;">
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px;">
                        <div style="width: 14px; height: 14px; background: #28a745; border-radius: 50%;"></div>
                        <span>Mesh Node (Active)</span>
                    </div>
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px;">
                        <div style="width: 14px; height: 14px; background: #6c757d; border-radius: 50%;"></div>
                        <span>Mesh Node (Inactive)</span>
                    </div>
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <div style="width: 14px; height: 14px; background: #dc3545; border-radius: 50%;"></div>
                        <span>Mesh Node (Distressed)</span>
                    </div>
                </div>
                <div style="margin-top: 8px; font-size: 10px; color: #999; text-align: center;">
                    <i class="fas fa-sync-alt fa-spin"></i> Live updates every 10s
                </div>
            `;
      return div;
    };

    legend.addTo(this.map);
  }

  /**
   * Add team marker with location from its rescuers
   */
  addTeamMarker(team, popupOptions = {}) {
    if (!this.map || !team.lat || !team.lng) return null;

    const {
      variant = "default",
      openOnHover = true,
      ...leafletPopupOptions
    } = popupOptions;

    const icon = L.divIcon({
      html: `
                <div style="
                    background-color: #17a2b8;
                    width: 32px;
                    height: 32px;
                    border-radius: 50%;
                    border: 3px solid white;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    transition: transform 0.2s;
                ">
                    <i class="fas fa-truck-fast" style="color: white; font-size: 14px;"></i>
                </div>
            `,
      className: "team-marker",
      iconSize: [32, 32],
      iconAnchor: [16, 16],
      popupAnchor: [0, -16],
    });

    const parsedMemberCount = Number.parseInt(team.memberCount, 10);
    const memberCount = Number.isFinite(parsedMemberCount)
      ? parsedMemberCount
      : team.members?.length || 0;
    const statusText =
      team.status === "available"
        ? "Available"
        : team.status === "deployed"
          ? "Deployed"
          : "Standby";
    const statusColor =
      team.status === "available"
        ? "#28a745"
        : team.status === "deployed"
          ? "#ffc107"
          : "#6c757d";

    const coordinates = `${team.lat.toFixed(6)}, ${team.lng.toFixed(6)}`;

    const popupContent =
      variant === "mission"
        ? `
        <div class="mission-lite-popup">
          <div class="mission-lite-popup-header">
            <i class="fas fa-truck-fast mission-lite-icon team"></i>
            <div>
              <strong>${this.escapeHtml(team.name)}</strong>
              <small>${statusText}</small>
            </div>
          </div>
          <div class="mission-lite-popup-body">
            <div><i class="fas fa-user-friends"></i> ${memberCount} members</div>
            <div><i class="fas fa-map-marker-alt"></i> ${coordinates}</div>
          </div>
        </div>
      `
        : `
            <div style="min-width: 240px; font-family: -apple-system, BlinkMacSystemFont, sans-serif;">
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px; border-bottom: 1px solid #eee; padding-bottom: 8px;">
                    <i class="fas fa-truck-fast" style="font-size: 24px; color: #17a2b8;"></i>
                    <div>
                        <strong style="font-size: 14px;">${this.escapeHtml(team.name)}</strong><br>
                        <span style="font-size: 11px; color: ${statusColor};">${statusText}</span>
                    </div>
                </div>
                <div style="margin-bottom: 8px;">
                    <div><i class="fas fa-user-friends"></i> ${memberCount} members</div>
                    <div><i class="fas fa-map-marker-alt"></i>  ${coordinates}</div>
                    <div><i class="fas fa-info-circle"></i> <small>Location from active rescuer</small></div>
                </div>
                <button onclick="if(window.rescueTeamController) window.rescueTeamController.viewTeam('${team.id}')" 
                    style="margin-top: 10px; padding: 6px 12px; background: #17a2b8; color: white; border: none; border-radius: 6px; cursor: pointer; width: 100%; font-size: 12px;">
                    <i class="fas fa-info-circle"></i> View Team
                </button>
            </div>
        `;

    const marker = L.marker([team.lat, team.lng], { icon })
      .addTo(this.map)
      .bindPopup(popupContent, { maxWidth: 280, ...leafletPopupOptions });

    if (openOnHover) {
      marker.on("mouseover", function () {
        this.openPopup();
      });
    }

    marker.options = { ...marker.options, teamId: team.id };

    this.teamMarkers.push(marker);
    this.markers.push(marker);
    this.updateBounds([team.lat, team.lng]);

    return marker;
  }

  /**
   * Add rescuer marker with location from rescuer_locations table
   * @param {Object} rescuer - Rescuer data with latitude, longitude from database
   */
  addRescuerMarker(rescuer) {
    if (!this.map || !rescuer.latitude || !rescuer.longitude) return null;

    // Determine status color (available = blue, deployed = orange)
    const statusColor = rescuer.status === "deployed" ? "#fd7e14" : "#0d6efd";
    const statusText = rescuer.status === "deployed" ? "Deployed" : "Available";

    const coordinates = `${rescuer.latitude.toFixed(6)}, ${rescuer.longitude.toFixed(6)}`;
    const fullName = `${rescuer.first_name} ${rescuer.last_name}`;

    const icon = L.divIcon({
      html: `
                <div style="
                    background-color: ${statusColor};
                    width: 28px;
                    height: 28px;
                    border-radius: 50%;
                    border: 3px solid white;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    transition: transform 0.2s;
                ">
                    <i class="fas fa-user-md" style="color: white; font-size: 12px;"></i>
                </div>
            `,
      className: "rescuer-marker",
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      popupAnchor: [0, -14],
    });

    const popupContent = `
            <div style="min-width: 240px; font-family: -apple-system, BlinkMacSystemFont, sans-serif;">
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px; border-bottom: 1px solid #eee; padding-bottom: 8px;">
                    <i class="fas fa-user-md" style="font-size: 24px; color: ${statusColor};"></i>
                    <div>
                        <strong style="font-size: 14px;">${this.escapeHtml(fullName)}</strong><br>
                        <span style="font-size: 11px; color: ${statusColor};">${statusText}</span>
                    </div>
                </div>
                <div style="margin-bottom: 8px;">
                    <div><i class="fas fa-id-badge"></i> Code: ${this.escapeHtml(rescuer.code || "N/A")}</div>
                    <div><i class="fas fa-users"></i> Team: ${this.escapeHtml(rescuer.team_name || "No Team")}</div>
                    <div><i class="fas fa-map-marker-alt"></i> ${coordinates}</div>
                    ${rescuer.last_location_update ? `<div><i class="fas fa-clock"></i> Last Update: ${new Date(rescuer.last_location_update).toLocaleString()}</div>` : ""}
                    ${rescuer.blood_type ? `<div><i class="fas fa-tint"></i> Blood Type: ${this.escapeHtml(rescuer.blood_type)}</div>` : ""}
                </div>
                <button onclick="if(window.rescuersController) window.rescuersController.viewRescuer('${rescuer.id}')" 
                    style="margin-top: 10px; padding: 6px 12px; background: ${statusColor}; color: white; border: none; border-radius: 6px; cursor: pointer; width: 100%; font-size: 12px;">
                    <i class="fas fa-info-circle"></i> View Rescuer
                </button>
            </div>
        `;

    const marker = L.marker([rescuer.latitude, rescuer.longitude], { icon })
      .addTo(this.map)
      .bindPopup(popupContent, { maxWidth: 280 });

    marker.on("mouseover", function () {
      this.openPopup();
    });

    marker.options = { ...marker.options, rescuerId: rescuer.id };

    this.rescuerMarkers.push(marker);
    this.markers.push(marker);
    this.updateBounds([rescuer.latitude, rescuer.longitude]);

    return marker;
  }

  /**
   * Add multiple rescuers to the map
   * @param {Array} rescuers - Array of rescuer objects from /api/team-members
   */
  addRescuers(rescuers) {
    if (!Array.isArray(rescuers)) return;

    let addedCount = 0;
    rescuers.forEach((rescuer) => {
      if (rescuer.latitude && rescuer.longitude) {
        this.addRescuerMarker(rescuer);
        addedCount++;
      }
    });

    console.log(
      `✅ Added ${addedCount} rescuers to map (${this.rescuerMarkers.length} total)`,
    );

    if (this.rescuerMarkers.length > 0) {
      this.fitBounds();
    }
  }

  /**
   * Draw route between rescuer and emergency
   */
  drawRoute(
    rescuerLat,
    rescuerLng,
    emergencyLat,
    emergencyLng,
    color = "#ff6b6b",
  ) {
    if (!this.map) return;

    // Remove existing route
    if (this.currentRoute) {
      this.map.removeLayer(this.currentRoute);
    }
    if (this.routeArrow) {
      this.map.removeLayer(this.routeArrow);
    }

    // Create path line
    const pathPoints = [
      [rescuerLat, rescuerLng],
      [emergencyLat, emergencyLng],
    ];
    this.currentRoute = L.polyline(pathPoints, {
      color: color,
      weight: 4,
      opacity: 0.8,
      dashArray: "5, 10",
    }).addTo(this.map);

    // Add arrow marker at the middle
    const midLat = (rescuerLat + emergencyLat) / 2;
    const midLng = (rescuerLng + emergencyLng) / 2;

    const arrowIcon = L.divIcon({
      html: '<i class="fas fa-arrow-right" style="color: #ff6b6b; font-size: 20px; text-shadow: 0 0 2px white;"></i>',
      iconSize: [20, 20],
      className: "route-arrow",
    });

    this.routeArrow = L.marker([midLat, midLng], { icon: arrowIcon }).addTo(
      this.map,
    );

    return this.currentRoute;
  }

  /**
   * Add mission tracking marker with route (using rescuer instead of team)
   */
  async showMissionTracking(assignment) {
    if (!this.map) return;

    // Clear previous tracking
    this.clearTracking();

    // Add emergency marker with pulsing effect
    const emergencyIcon = L.divIcon({
      html: `
                <div style="
                    background-color: #dc3545;
                    width: 28px;
                    height: 28px;
                    border-radius: 50%;
                    border: 3px solid white;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
                    animation: pulse 1.5s infinite;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                ">
                    <i class="fas fa-exclamation-triangle" style="color: white; font-size: 12px;"></i>
                </div>
            `,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    const emergencyMarker = L.marker(
      [assignment.emergency_lat, assignment.emergency_lng],
      { icon: emergencyIcon },
    )
      .addTo(this.map)
      .bindPopup(
        `
                <strong> MISSION #${assignment.id}</strong><br>
                Emergency: ${assignment.emergency_type}<br>
                Location: ${assignment.emergency_lat.toFixed(6)}, ${assignment.emergency_lng.toFixed(6)}<br>
                Status: ${assignment.status}<br>
                ETA: ${assignment.eta} min
            `,
      )
      .openPopup();

    this.currentMissionMarker = emergencyMarker;

    // Add rescuer marker if available
    if (assignment.rescuer_lat && assignment.rescuer_lng) {
      const rescuerIcon = L.divIcon({
        html: `
                    <div style="
                        background-color: #fd7e14;
                        width: 32px;
                        height: 32px;
                        border-radius: 50%;
                        border: 3px solid white;
                        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
                        display: flex;
                        align-items: center;
                        justify-content: center;
                    ">
                        <i class="fas fa-user-md" style="color: white; font-size: 14px;"></i>
                    </div>
                `,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      const rescuerMarker = L.marker(
        [assignment.rescuer_lat, assignment.rescuer_lng],
        { icon: rescuerIcon },
      ).addTo(this.map).bindPopup(`
                    <strong> ${assignment.rescuer_name}</strong><br>
                    Current Location: ${assignment.rescuer_lat.toFixed(6)}, ${assignment.rescuer_lng.toFixed(6)}<br>
                    Status: En Route
                `);

      // Draw route
      this.drawRoute(
        assignment.rescuer_lat,
        assignment.rescuer_lng,
        assignment.emergency_lat,
        assignment.emergency_lng,
      );

      // Add info control
      this.addMissionInfoControl(assignment);

      // Fit bounds to show both points
      const bounds = L.latLngBounds([
        [assignment.emergency_lat, assignment.emergency_lng],
        [assignment.rescuer_lat, assignment.rescuer_lng],
      ]);
      this.map.fitBounds(bounds, { padding: [50, 50] });
    } else {
      // Just center on emergency
      this.map.setView(
        [assignment.emergency_lat, assignment.emergency_lng],
        15,
      );
    }
  }

  /**
   * Add mission info panel (updated for rescuer)
   */
  addMissionInfoControl(assignment) {
    // Remove existing info control
    if (this.currentInfoControl) {
      this.map.removeControl(this.currentInfoControl);
    }

    // Calculate distance
    const distance = this.calculateDistance(
      assignment.rescuer_lat,
      assignment.rescuer_lng,
      assignment.emergency_lat,
      assignment.emergency_lng,
    );

    const InfoControl = L.Control.extend({
      onAdd: () => {
        const div = L.DomUtil.create("div", "mission-info-panel");
        div.innerHTML = `
                    <div style="background: white; padding: 12px 16px; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.2); min-width: 240px; border-left: 4px solid #ff6b6b;">
                        <div style="font-weight: bold; margin-bottom: 8px; color: #dc3545;">
                            <i class="fas fa-tasks"></i> MISSION #${assignment.id}
                        </div>
                        <div style="margin-bottom: 6px;">
                            <span style="font-weight: 500;"> Emergency:</span> ${assignment.emergency_type}
                        </div>
                        <div style="margin-bottom: 6px;">
                            <span style="font-weight: 500;"> Rescuer:</span> ${assignment.rescuer_name}
                        </div>
                        <div style="margin-bottom: 6px;">
                            <span style="font-weight: 500;"> Distance:</span> ${distance.toFixed(1)} km
                        </div>
                        <div style="margin-bottom: 6px;">
                            <span style="font-weight: 500;">⏱ ETA:</span> ${assignment.eta} minutes
                        </div>
                        <div>
                            <span style="font-weight: 500;"> Status:</span> 
                            <span class="badge ${assignment.status === "in-progress" ? "in-progress" : "pending"}">
                                ${assignment.status === "in-progress" ? "In Progress" : "Pending"}
                            </span>
                        </div>
                    </div>
                `;
        return div;
      },
    });

    this.currentInfoControl = new InfoControl({ position: "bottomleft" });
    this.currentInfoControl.addTo(this.map);
  }

  /**
   * Calculate distance between two points using Haversine formula
   */
  calculateDistance(lat1, lng1, lat2, lng2) {
    if (!lat1 || !lng1 || !lat2 || !lng2) return 0;
    const R = 6371; // Earth's radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  /**
   * Clear all tracking elements
   */
  clearTracking() {
    if (this.currentMissionMarker) {
      this.map.removeLayer(this.currentMissionMarker);
      this.currentMissionMarker = null;
    }
    if (this.currentRoute) {
      this.map.removeLayer(this.currentRoute);
      this.currentRoute = null;
    }
    if (this.routeArrow) {
      this.map.removeLayer(this.routeArrow);
      this.routeArrow = null;
    }
    if (this.currentInfoControl) {
      this.map.removeControl(this.currentInfoControl);
      this.currentInfoControl = null;
    }
  }

  /**
   * Add distress signal as emergency marker - Only for ACTIVE signals
   * @param {Object} distress - Distress signal data with lat, lng, name, reason
   */
  addDistressMarker(distress, popupOptions = {}) {
    // Skip canceled and resolved signals
    if (distress.status === "canceled" || distress.status === "resolved") {
      console.log(
        `Skipping ${distress.status} distress signal #${distress.id}`,
      );
      return null;
    }

    if (!this.map || !distress.latitude || !distress.longitude) return null;

    const {
      variant = "default",
      openOnHover = true,
      ...leafletPopupOptions
    } = popupOptions;

    // Format coordinates
    const coordinates = `${distress.latitude.toFixed(6)}, ${distress.longitude.toFixed(6)}`;
    const statusIcon = distress.status === "active" ? "" : "";

    const icon = L.divIcon({
      html: `
                <div style="
                    background-color: #dc3545;
                    width: 36px;
                    height: 36px;
                    border-radius: 50%;
                    border: 3px solid white;
                    box-shadow: 0 2px 12px rgba(0,0,0,0.3);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    animation: pulse 1.5s infinite;
                    cursor: pointer;
                    transition: transform 0.2s;
                ">
                    <i class="fas fa-exclamation-triangle" style="color: white; font-size: 16px;"></i>
                </div>
            `,
      className: "distress-marker",
      iconSize: [36, 36],
      iconAnchor: [18, 18],
      popupAnchor: [0, -18],
    });

    const popupContent =
      variant === "mission"
        ? `
        <div class="mission-lite-popup">
          <div class="mission-lite-popup-header emergency">
            <i class="fas fa-exclamation-triangle mission-lite-icon emergency"></i>
            <div>
              <strong>ACTIVE EMERGENCY</strong>
              <small>#${distress.id}</small>
            </div>
          </div>
          <div class="mission-lite-popup-body">
            <div><i class="fas fa-user"></i> ${this.escapeHtml(distress.name || distress.first_name || "Anonymous")}</div>
            <div><i class="fas fa-map-marker-alt"></i> ${this.escapeHtml(coordinates)}</div>
            <div><i class="fas fa-exclamation-circle"></i> ${this.escapeHtml(String(distress.reason || "Emergency"))}</div>
            <div><i class="fas fa-clock"></i> ${new Date(distress.created_at).toLocaleString()}</div>
          </div>
        </div>
      `
        : `
            <div style="min-width: 260px; font-family: -apple-system, BlinkMacSystemFont, sans-serif;">
                <div style="background: #dc3545; color: white; padding: 8px 12px; border-radius: 8px 8px 0 0; margin: -12px -12px 10px -12px;">
                    <strong>${statusIcon} ACTIVE EMERGENCY</strong>
                </div>
                <div style="margin-bottom: 12px;">
                    <div style="display: flex; gap: 8px; margin-bottom: 6px;">
                        <i class="fas fa-id-card" style="width: 20px; color: #666;"></i>
                        <span><strong>ID:</strong> #${distress.id}</span>
                    </div>
                    <div style="display: flex; gap: 8px; margin-bottom: 6px;">
                        <i class="fas fa-user" style="width: 20px; color: #666;"></i>
                        <span><strong>Reporter:</strong> ${this.escapeHtml(distress.name || distress.first_name || "Anonymous")}</span>
                    </div>
                    ${
                      distress.phone
                        ? `
                    <div style="display: flex; gap: 8px; margin-bottom: 6px;">
                        <i class="fas fa-phone" style="width: 20px; color: #666;"></i>
                        <span><strong>Contact:</strong> ${this.escapeHtml(distress.phone)}</span>
                    </div>
                    `
                        : ""
                    }
                    <div style="display: flex; gap: 8px; margin-bottom: 6px;">
                        <i class="fas fa-map-marker-alt" style="width: 20px; color: #dc3545;"></i>
                        <span><strong>Location:</strong>  ${this.escapeHtml(coordinates)}</span>
                    </div>
                    <div style="display: flex; gap: 8px; margin-bottom: 6px;">
                        <i class="fas fa-exclamation-circle" style="width: 20px; color: #dc3545;"></i>
                        <span><strong>Reason:</strong> ${this.escapeHtml(distress.reason || "Emergency")}</span>
                    </div>
                    ${
                      distress.medical_condition
                        ? `
                    <div style="display: flex; gap: 8px; margin-bottom: 6px;">
                        <i class="fas fa-notes-medical" style="width: 20px; color: #666;"></i>
                        <span><strong>Medical:</strong> ${this.escapeHtml(distress.medical_condition)}</span>
                    </div>
                    `
                        : ""
                    }
                    <div style="display: flex; gap: 8px; margin-bottom: 6px;">
                        <i class="fas fa-clock" style="width: 20px; color: #666;"></i>
                        <span><strong>Reported:</strong> ${new Date(distress.created_at).toLocaleString()}</span>
                    </div>
                    <div style="display: flex; gap: 8px;">
                        <i class="fas fa-tag" style="width: 20px; color: #666;"></i>
                        <span><strong>Status:</strong> <span class="badge active">ACTIVE</span></span>
                    </div>
                </div>
                <div style="display: flex; gap: 8px; margin-top: 8px;">
                    <button onclick="if(window.emergenciesController) window.emergenciesController.assignRescuer(${distress.id})" 
                        style="flex: 1; padding: 8px; background: #fd7e14; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 12px;">
                        <i class="fas fa-user-md"></i> Assign Rescuer
                    </button>
                    <button onclick="if(window.emergenciesController) window.emergenciesController.viewDistressDetails(${distress.id})" 
                        style="flex: 1; padding: 8px; background: #6c757d; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 12px;">
                        <i class="fas fa-eye"></i> Details
                    </button>
                </div>
            </div>
        `;

    const marker = L.marker([distress.latitude, distress.longitude], { icon })
      .addTo(this.map)
      .bindPopup(popupContent, { maxWidth: 320, ...leafletPopupOptions });

    if (openOnHover) {
      marker.on("mouseover", function () {
        this.openPopup();
      });
    }

    // Store distress ID in marker options for later reference
    marker.options = { ...marker.options, distressId: distress.id };

    this.distressMarkers.push(marker);
    this.markers.push(marker);
    this.updateBounds([distress.latitude, distress.longitude]);

    return marker;
  }

  /**
   * Add node marker with coordinates only (active/inactive status)
   * @param {Object} node - Node data with lat, lng, name, status, battery
   */
  addNodeMarker(node) {
    if (!this.map || !node.lat || !node.lng) return null;

    // Convert status to active/inactive/distressed
    let nodeStatus = "inactive";
    const hasBattery =
      node.battery !== null &&
      node.battery !== undefined &&
      node.battery !== "" &&
      !Number.isNaN(Number(node.battery));
    const battery = hasBattery ? Number(node.battery) : null;
    const normalizedStatus = (node.status || "").toLowerCase();

    // Check for distressed state first (battery critical or error status)
    if ((hasBattery && battery < 20) || normalizedStatus === "error") {
      nodeStatus = "distressed";
    } else if (
      normalizedStatus === "active" ||
      normalizedStatus === "online" ||
      normalizedStatus === "connected"
    ) {
      nodeStatus = "active";
    } else if (
      normalizedStatus === "offline" ||
      normalizedStatus === "disconnected"
    ) {
      nodeStatus = "inactive";
    } else if (normalizedStatus === "warning") {
      const lastSeenTime = node.last_seen ? new Date(node.last_seen) : null;
      const now = new Date();
      const fiveMinutesAgo = new Date(now.getTime() - 5 * 60000);

      if (lastSeenTime && lastSeenTime > fiveMinutesAgo) {
        nodeStatus = "active";
      } else {
        nodeStatus = "inactive";
      }
    }

    // Color mapping: active=green, inactive=gray, distressed=red
    const statusColor =
      nodeStatus === "active"
        ? "#28a745"
        : nodeStatus === "distressed"
          ? "#dc3545"
          : "#6c757d";

    const batteryColor = !hasBattery
      ? "#6c757d"
      : battery < 20
        ? "#dc3545"
        : battery < 50
          ? "#ffc107"
          : "#28a745";
    const batteryWidth = hasBattery ? Math.max(0, Math.min(100, battery)) : 0;
    const batteryLabel = hasBattery ? `${Math.round(battery)}%` : "N/A";

    // Format coordinates
    const coordinates = `${node.lat.toFixed(6)}, ${node.lng.toFixed(6)}`;

    const icon = L.divIcon({
      html: `
                <div style="
                    background-color: ${statusColor};
                    width: 32px;
                    height: 32px;
                    border-radius: 50%;
                    border: 3px solid white;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
                    position: relative;
                    transition: transform 0.2s;
                    cursor: pointer;
                ">
                    <i class="fas fa-microchip" style="
                        position: absolute;
                        top: 50%;
                        left: 50%;
                        transform: translate(-50%, -50%);
                        color: white;
                        font-size: 14px;
                    "></i>
                    <div style="
                        position: absolute;
                        bottom: -8px;
                        right: -8px;
                        background: ${batteryColor};
                        border-radius: 10px;
                        padding: 2px 4px;
                        font-size: 8px;
                        font-weight: bold;
                        color: white;
                        border: 1px solid white;
                        min-width: 24px;
                        text-align: center;
                    ">${batteryLabel}</div>
                </div>
            `,
      className: "node-marker",
      iconSize: [32, 32],
      iconAnchor: [16, 16],
      popupAnchor: [0, -16],
    });

    const nodeType = node.type || "Mesh Node";
    const nodeIcon = this.getNodeIcon(nodeType);
    const statusLabel =
      nodeStatus === "active"
        ? "Active"
        : nodeStatus === "distressed"
          ? "Distressed"
          : "Inactive";
    const nodeIdLabel = this.escapeHtml(node.id || "Unknown Node");
    const nodeNameLabel = this.escapeHtml(node.name || node.id || "Mesh Node");
    const usersConnectedRaw = Number.isFinite(Number(node.users_connected))
      ? Number(node.users_connected)
      : Number.isFinite(Number(node.usersConnected))
        ? Number(node.usersConnected)
        : null;
    const usersConnectedDisplay =
      usersConnectedRaw === null ? "N/A" : String(usersConnectedRaw);
    const lastSeenDisplay = node.formatted_last_seen
      ? this.escapeHtml(node.formatted_last_seen)
      : node.last_seen
        ? this.escapeHtml(new Date(node.last_seen).toLocaleString())
        : "Never";
    const hasTemperature =
      node.temperature !== undefined &&
      node.temperature !== null &&
      node.temperature !== "";
    const temperatureText = hasTemperature
      ? `${node.temperature}${String(node.temperature).includes("°") ? "" : "°C"}`
      : "";
    const hasRam =
      node.ram_usage !== undefined &&
      node.ram_usage !== null &&
      node.ram_usage !== "";
    const ramText = hasRam
      ? `${node.ram_usage}${String(node.ram_usage).includes("%") ? "" : "%"}`
      : "";
    const storageValue = node.storage || node.storage_usage;
    const hasStorage =
      storageValue !== undefined &&
      storageValue !== null &&
      storageValue !== "" &&
      String(storageValue).toUpperCase() !== "N/A";

    const metrics = [
      hasTemperature
        ? `<span class="metric-chip metric-temperature"><i class="fas fa-temperature-high"></i>${this.escapeHtml(temperatureText)}</span>`
        : "",
      hasRam
        ? `<span class="metric-chip metric-memory"><i class="fas fa-memory"></i>${this.escapeHtml(ramText)}</span>`
        : "",
      hasStorage
        ? `<span class="metric-chip metric-storage"><i class="fas fa-hdd"></i>${this.escapeHtml(String(storageValue))}</span>`
        : "",
    ]
      .filter(Boolean)
      .join("");

    const popupContent = `
            <div class="mesh-node-popup" style="--node-accent: ${statusColor}; --battery-color: ${batteryColor}; --battery-width: ${batteryWidth}%;">
                <div class="mesh-node-popup-header">
                    <div class="mesh-node-popup-icon">
                        <i class="fas ${nodeIcon}"></i>
                    </div>
                    <div class="mesh-node-popup-title-wrap">
                        <strong class="mesh-node-popup-title">${nodeNameLabel}</strong>
                        <span class="mesh-node-popup-id">${nodeIdLabel}</span>
                    </div>
                    <span class="mesh-node-status is-${nodeStatus}">${statusLabel}</span>
                </div>

                <div class="mesh-node-popup-grid">
                    <div class="mesh-node-popup-row">
                        <span class="mesh-node-popup-label">Coordinates</span>
                    <span class="mesh-node-popup-value is-coordinate">${this.escapeHtml(coordinates)}</span>
                    </div>
                    <div class="mesh-node-popup-row">
                        <span class="mesh-node-popup-label">Type</span>
                        <span class="mesh-node-popup-value">${this.escapeHtml(nodeType)}</span>
                    </div>
                  <div class="mesh-node-popup-row mesh-node-popup-row-battery">
                    <span class="mesh-node-popup-label">Battery</span>
                    <span class="mesh-node-popup-value mesh-node-popup-battery-wrap">
                      <span class="mesh-node-popup-battery-track">
                        <span class="mesh-node-popup-battery-fill"></span>
                      </span>
                      <span class="mesh-node-popup-battery-text">${this.escapeHtml(batteryLabel)}</span>
                    </span>
                  </div>
                    <div class="mesh-node-popup-row">
                        <span class="mesh-node-popup-label">Users Connected</span>
                    <span class="mesh-node-popup-value">${usersConnectedDisplay}</span>
                    </div>
                    <div class="mesh-node-popup-row">
                        <span class="mesh-node-popup-label">Last Seen</span>
                        <span class="mesh-node-popup-value">${lastSeenDisplay}</span>
                    </div>
                </div>

                ${
                  metrics
                    ? `<div class="mesh-node-metrics">${metrics}</div>`
                    : ""
                }

                <button class="mesh-node-popup-action" onclick="if(window.dashboardController) window.dashboardController.viewNode('${node.id}')">
                    <i class="fas fa-arrow-right"></i> View Full Details
                </button>
            </div>
        `;

    const marker = L.marker([node.lat, node.lng], { icon })
      .addTo(this.map)
      .bindPopup(popupContent, {
        maxWidth: 340,
        className: "mesh-node-popup-shell",
        closeButton: false,
      });

    marker.on("mouseover", function () {
      this.openPopup();
    });

    // Store node ID in marker options for later reference
    marker.options = { ...marker.options, nodeId: node.id };

    this.nodeMarkers.push(marker);
    this.markers.push(marker);
    this.updateBounds([node.lat, node.lng]);

    return marker;
  }

  getNodeIcon(type) {
    const icons = {
      Gateway: "fa-server",
      Sensor: "fa-microchip",
      Repeater: "fa-broadcast-tower",
      Router: "fa-wifi",
      "End Device": "fa-plug",
    };
    return icons[type] || "fa-microchip";
  }

  /**
   * Draw connecting lines between mesh nodes that are close to each other
   * @param {Array} nodes - Array of node objects with lat/lng
   */
  drawNodeConnections(nodes) {
    if (!this.map || !Array.isArray(nodes) || nodes.length < 2) return;

    // Clear existing connections
    this.clearNodeConnections();

    // Helper function to calculate distance between two points (in km)
    const calculateDistance = (lat1, lng1, lat2, lng2) => {
      const R = 6371; // Earth's radius in km
      const dLat = ((lat2 - lat1) * Math.PI) / 180;
      const dLng = ((lng2 - lng1) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) *
          Math.cos((lat2 * Math.PI) / 180) *
          Math.sin(dLng / 2) *
          Math.sin(dLng / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return R * c;
    };

    // Distance threshold (in km) - adjust as needed
    const maxDistance = 2; // Connect nodes within 2km

    // Draw lines between nearby nodes
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const node1 = nodes[i];
        const node2 = nodes[j];

        if (!node1.lat || !node1.lng || !node2.lat || !node2.lng) continue;

        const distance = calculateDistance(
          node1.lat,
          node1.lng,
          node2.lat,
          node2.lng,
        );

        if (distance <= maxDistance) {
          // Determine line color based on node statuses
          let lineColor = "#ccc"; // default gray
          if (
            (node1.status === "active" ||
              node1.status === "online" ||
              node1.status === "connected") &&
            (node2.status === "active" ||
              node2.status === "online" ||
              node2.status === "connected")
          ) {
            lineColor = "#28a745"; // green for active-to-active
          } else if (
            node1.status === "error" ||
            node1.battery < 20 ||
            node2.status === "error" ||
            node2.battery < 20
          ) {
            lineColor = "#dc3545"; // red for distressed
          }

          // Draw polyline
          const polyline = L.polyline(
            [
              [node1.lat, node1.lng],
              [node2.lat, node2.lng],
            ],
            {
              color: lineColor,
              weight: 2,
              opacity: 0.6,
              dashArray: "4, 4",
              lineCap: "round",
              lineJoin: "round",
            },
          ).addTo(this.map);

          if (!this.nodeConnections) {
            this.nodeConnections = [];
          }
          this.nodeConnections.push(polyline);
        }
      }
    }

    console.log(
      `✅ Drew ${this.nodeConnections?.length || 0} node connections`,
    );
  }

  /**
   * Clear all node connection lines
   */
  clearNodeConnections() {
    if (this.nodeConnections && Array.isArray(this.nodeConnections)) {
      this.nodeConnections.forEach((line) => {
        if (this.map) {
          this.map.removeLayer(line);
        }
      });
      this.nodeConnections = [];
    }
  }

  /**
   * Clear all markers and connections
   */
  clearDistressMarkers() {
    this.distressMarkers.forEach((m) => this.map?.removeLayer(m));
    this.distressMarkers = [];
  }

  clearEmergencyMarkers() {
    this.emergencyMarkers.forEach((m) => this.map?.removeLayer(m));
    this.emergencyMarkers = [];
  }

  clearNodeMarkers() {
    this.nodeMarkers.forEach((m) => this.map?.removeLayer(m));
    this.nodeMarkers = [];
  }

  clearRescuerMarkers() {
    this.rescuerMarkers.forEach((m) => this.map?.removeLayer(m));
    this.rescuerMarkers = [];
  }

  clearTeamMarkers() {
    this.teamMarkers.forEach((m) => this.map?.removeLayer(m));
    this.teamMarkers = [];
  }

  clearMarkers() {
    this.clearDistressMarkers();
    this.clearEmergencyMarkers();
    this.clearNodeMarkers();
    this.clearRescuerMarkers();
    this.clearTeamMarkers();
    this.markers = [];
    this.bounds = null;
  }

  updateBounds(coords) {
    if (!this.bounds) {
      this.bounds = L.latLngBounds(coords, coords);
    } else {
      this.bounds.extend(coords);
    }
  }

  fitBounds() {
    if (this.bounds && this.markers.length > 0 && this.map) {
      this.map.fitBounds(this.bounds.pad(0.1));
    }
  }

  escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  addStyles() {
    if (document.getElementById("map-styles")) return;

    const style = document.createElement("style");
    style.id = "map-styles";
    style.textContent = `
            @keyframes pulse {
                0% { transform: scale(1); opacity: 1; }
                50% { transform: scale(1.15); opacity: 0.9; }
                100% { transform: scale(1); opacity: 1; }
            }
            .team-marker:hover div { transform: scale(1.05); transition: transform 0.2s; }
            .node-marker:hover div { transform: scale(1.05); transition: transform 0.2s; }
            .distress-marker:hover div { transform: scale(1.05); transition: transform 0.2s; }
            .rescuer-marker:hover div { transform: scale(1.05); transition: transform 0.2s; }
            .leaflet-popup-content { margin: 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
            .leaflet-popup-content-wrapper { border-radius: 12px; padding: 0; box-shadow: 0 4px 20px rgba(0,0,0,0.2); }
            .leaflet-popup-tip { background: white; }
            .leaflet-popup-close-button { 
                top: 8px !important; 
                right: 8px !important; 
                width: 28px !important; 
                height: 28px !important; 
                font-size: 20px !important; 
                background: rgba(220, 53, 69, 0.9) !important; 
                color: white !important; 
                border: none !important; 
                border-radius: 50% !important; 
                display: flex !important; 
                align-items: center !important; 
                justify-content: center !important; 
                cursor: pointer !important; 
                transition: background 0.2s !important; 
                z-index: 1000 !important; 
            }
            .leaflet-popup-close-button:hover { 
                background: rgba(220, 53, 69, 1) !important; 
            }
            .leaflet-popup.mesh-node-popup-shell .leaflet-popup-content-wrapper {
              padding: 0 !important;
              border-radius: 12px;
              overflow: hidden;
            }
            .leaflet-popup.mesh-node-popup-shell .leaflet-popup-content {
              margin: 0 !important;
              width: auto !important;
            }
            .leaflet-popup.mesh-node-popup-shell .leaflet-popup-close-button {
              display: none !important;
            }
            .leaflet-popup.mission-popup-shell .leaflet-popup-content-wrapper {
              padding: 0 !important;
              border-radius: 12px;
            }
            .leaflet-popup.mission-popup-shell .leaflet-popup-content {
              margin: 0 !important;
              width: auto !important;
            }
            .leaflet-popup.mission-popup-shell .leaflet-popup-close-button {
              display: none !important;
            }
            .mission-lite-popup {
              min-width: 220px;
              background: #ffffff;
              border: 1px solid #e9ecef;
              border-radius: 10px;
              overflow: hidden;
            }
            .mission-lite-popup-header {
              display: flex;
              align-items: center;
              gap: 10px;
              padding: 10px 12px;
              border-bottom: 1px solid #eef1f4;
              background: #f8fafb;
            }
            .mission-lite-popup-header.emergency {
              background: #fff5f6;
              border-bottom-color: #ffd9de;
            }
            .mission-lite-popup-header strong {
              display: block;
              font-size: 13px;
              color: #2f363d;
              line-height: 1.2;
            }
            .mission-lite-popup-header small {
              display: block;
              margin-top: 2px;
              font-size: 11px;
              color: #7b858f;
              line-height: 1.2;
            }
            .mission-lite-icon {
              width: 26px;
              text-align: center;
              font-size: 17px;
            }
            .mission-lite-icon.team {
              color: #17a2b8;
            }
            .mission-lite-icon.emergency {
              color: #dc3545;
            }
            .mission-lite-popup-body {
              padding: 10px 12px;
              display: grid;
              gap: 7px;
              color: #3a434b;
              font-size: 13px;
            }
            .mission-lite-popup-body > div {
              display: flex;
              align-items: center;
              gap: 8px;
              line-height: 1.3;
            }
            .mission-lite-popup-body i {
              width: 14px;
              color: #7a858f;
            }
            .mesh-node-popup {
              width: 316px;
              background: #ffffff;
              border-radius: 12px;
              overflow: hidden;
              border: 1px solid #e9ecef;
              box-shadow: inset 0 1px 0 rgba(255,255,255,0.85);
            }
            .mesh-node-popup-header {
              display: flex;
              align-items: center;
              gap: 10px;
              padding: 12px 14px;
              background: linear-gradient(135deg, #fcfcfd 0%, #f3f5f7 100%);
              border-bottom: 1px solid #e9ecef;
              border-top: 3px solid var(--node-accent);
            }
            .mesh-node-popup-icon {
              width: 30px;
              height: 30px;
              border-radius: 8px;
              background: var(--node-accent);
              color: #ffffff;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 13px;
              flex-shrink: 0;
            }
            .mesh-node-popup-title-wrap {
              min-width: 0;
              flex: 1;
            }
            .mesh-node-popup-title {
              display: block;
              font-size: 13px;
              line-height: 1.3;
              color: #1f2937;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            }
            .mesh-node-popup-id {
              display: block;
              font-size: 11px;
              line-height: 1.2;
              color: #6b7280;
              margin-top: 2px;
            }
            .mesh-node-status {
              border-radius: 999px;
              padding: 3px 10px;
              font-size: 10px;
              font-weight: 700;
              text-transform: uppercase;
              letter-spacing: 0.04em;
              flex-shrink: 0;
              border: 1px solid transparent;
            }
            .mesh-node-status.is-active {
              background: #e7f8ee;
              color: #0f7b3a;
              border-color: #b5e6c8;
            }
            .mesh-node-status.is-inactive {
              background: #f1f3f5;
              color: #556070;
              border-color: #dde1e5;
            }
            .mesh-node-status.is-distressed {
              background: #fde9e9;
              color: #b42318;
              border-color: #f5c8c8;
            }
            .mesh-node-popup-grid {
              display: grid;
              gap: 8px;
              padding: 12px 14px;
            }
            .mesh-node-popup-row {
              display: flex;
              justify-content: space-between;
              align-items: baseline;
              gap: 12px;
              border-bottom: 1px dashed #eceff3;
              padding-bottom: 6px;
            }
            .mesh-node-popup-row:last-child {
              border-bottom: 0;
              padding-bottom: 0;
            }
            .mesh-node-popup-label {
              font-size: 11px;
              color: #6b7280;
              font-weight: 600;
              letter-spacing: 0.02em;
            }
            .mesh-node-popup-value {
              font-size: 12px;
              color: #111827;
              text-align: right;
              word-break: break-word;
              font-weight: 600;
            }
            .mesh-node-popup-value.is-coordinate {
              font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
              font-size: 11px;
            }
            .mesh-node-popup-row-battery {
              align-items: center;
            }
            .mesh-node-popup-battery-wrap {
              display: inline-flex;
              align-items: center;
              gap: 8px;
            }
            .mesh-node-popup-battery-track {
              width: 56px;
              height: 8px;
              border-radius: 999px;
              background: #e6ebf0;
              overflow: hidden;
              border: 1px solid #dbe2e8;
            }
            .mesh-node-popup-battery-fill {
              display: block;
              width: var(--battery-width);
              height: 100%;
              background: var(--battery-color);
            }
            .mesh-node-popup-battery-text {
              min-width: 30px;
              text-align: right;
              font-size: 11px;
              font-weight: 700;
              color: #1f2937;
            }
            .mesh-node-metrics {
              display: flex;
              flex-wrap: wrap;
              gap: 6px;
              padding: 0 14px 12px;
            }
            .metric-chip {
              display: inline-flex;
              align-items: center;
              gap: 5px;
              padding: 4px 8px;
              border-radius: 999px;
              font-size: 11px;
              font-weight: 700;
              border: 1px solid transparent;
              white-space: nowrap;
            }
            .metric-chip i {
              font-size: 10px;
            }
            .metric-chip.metric-battery {
              background: color-mix(in srgb, var(--battery-color) 18%, #ffffff);
              color: #24303d;
              border-color: color-mix(in srgb, var(--battery-color) 40%, #d9e0e6);
            }
            .metric-chip.metric-temperature {
              background: #feeceb;
              color: #b42318;
              border-color: #f6d3d1;
            }
            .metric-chip.metric-memory {
              background: #e8f4ff;
              color: #0c4a8a;
              border-color: #c9e2fb;
            }
            .metric-chip.metric-storage {
              background: #f1f6eb;
              color: #335d1f;
              border-color: #dce8d0;
            }
            .mesh-node-popup-action {
              width: calc(100% - 28px);
              margin: 0 14px 14px;
              border: 0;
              border-radius: 8px;
              background: var(--node-accent);
              color: #ffffff;
              font-size: 12px;
              font-weight: 700;
              letter-spacing: 0.01em;
              padding: 10px 12px;
              cursor: pointer;
              transition: filter 0.2s ease;
            }
            .mesh-node-popup-action i {
              margin-right: 6px;
            }
            .mesh-node-popup-action:hover {
              filter: brightness(0.94);
            }
        `;
    document.head.appendChild(style);
  }
}
