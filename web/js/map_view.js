/**
 * DHARTI - Leaflet GIS Map Visualization Service
 * Parses WKT geometries, renders parcel boundaries, binds interactive inspectors,
 * and dynamically adapts polygon styles, popups, and legends based on the active role:
 * CALA, MoRTH Ministry, State Revenue (Bhoomi), NHAI PIU, or CAG Auditor.
 */

const ROLE_MAP_CONFIGS = {
  cala: {
    title: "🏛️ CALA Office (Devanahalli)",
    subtitle: "Section 3G Awards & Sec 3H Court Stays",
    badgeClass: "badge-cala",
    badgeColor: "#1d4ed8",
    badgeBg: "#eff6ff",
    items: [
      { color: "#dc2626", label: "Injunction / Sec 3H Dispute (P-118)", dashed: true },
      { color: "#d97706", label: "Sec 3G Award Determined", dashed: false },
      { color: "#2563eb", label: "Sec 3E Possession Notice Issued", dashed: false },
      { color: "#059669", label: "Compensation Disbursed (Title Clear)", dashed: false }
    ]
  },
  ministry: {
    title: "🇮🇳 MoRTH Central Ministry",
    subtitle: "Macro Corridor & Statutory Clearances",
    badgeClass: "badge-ministry",
    badgeColor: "#7c3aed",
    badgeBg: "#faf5ff",
    items: [
      { color: "#7c3aed", label: "Stage-I/II Forest Clearance Pending", dashed: true },
      { color: "#0284c7", label: "Gazetted Sec 3D National Alignment", dashed: false },
      { color: "#059669", label: "100% Cleared & Central Sanctioned", dashed: false }
    ]
  },
  state: {
    title: "🌾 State Revenue (Bhoomi Karnataka)",
    subtitle: "Bhoomi Cadastral Area & RoR Reconciliation",
    badgeClass: "badge-state",
    badgeColor: "#ea580c",
    badgeBg: "#fff7ed",
    items: [
      { color: "#ea580c", label: "Cadastral Area Mismatch (>350 sqm)", dashed: true },
      { color: "#d97706", label: "Khata Mutation in Process", dashed: false },
      { color: "#059669", label: "Bhoomi RTC Verified & Mutated", dashed: false }
    ]
  },
  piu: {
    title: "🛣️ NHAI PIU (Project Directorate)",
    subtitle: "Continuous Frontage (PCI) & Civil Handover",
    badgeClass: "badge-piu",
    badgeColor: "#059669",
    badgeBg: "#f0fdf4",
    items: [
      { color: "#e11d48", label: "Critical Bottleneck (0m PCI Barrier)", dashed: true },
      { color: "#2563eb", label: "Site Panchnama Certified", dashed: false },
      { color: "#16a34a", label: "Unbroken Continuous Frontage", dashed: false }
    ]
  },
  auditor: {
    title: "⚖️ CAG / Statutory Auditor",
    subtitle: "PFMS Bank Reconciliation & Invariants",
    badgeClass: "badge-auditor",
    badgeColor: "#b91c1c",
    badgeBg: "#fef2f2",
    items: [
      { color: "#b91c1c", label: "Missing UTR / Invariant-3 Violation", dashed: true },
      { color: "#ca8a04", label: "Treasury Payment In-Transit", dashed: false },
      { color: "#15803d", label: "PFMS Reconciled & SHA-256 Verified", dashed: false }
    ]
  }
};

const NATIONAL_PROJECTS_REGISTRY = [
  {
    id: "NHAI-NE7-PKG-04",
    name: "Bengaluru-Chennai Expressway (NE-7)",
    code: "NE-7",
    package: "Package IV (Devanahalli - Hosakote)",
    state: "Karnataka",
    district: "Bengaluru Rural",
    lat: 13.2450,
    lng: 77.7370,
    lengthKm: 12.0,
    parcelsCount: 6,
    pci: "41.7%",
    status: "Active Acquisition",
    color: "#dc2626"
  },
  {
    id: "NHAI-NE4-PKG-17",
    name: "Delhi-Mumbai Expressway (NE-4)",
    code: "NE-4",
    package: "Package 17 (Vadodara - Kim Section)",
    state: "Gujarat",
    district: "Bharuch",
    lat: 21.7150,
    lng: 73.0100,
    lengthKm: 45.0,
    parcelsCount: 4,
    pci: "88.9%",
    status: "Near Completion",
    color: "#059669"
  },
  {
    id: "NHAI-NE5-PKG-05",
    name: "Delhi-Amritsar-Katra Expressway (NE-5)",
    code: "NE-5",
    package: "Package 5 (Phillaur Section)",
    state: "Punjab",
    district: "Jalandhar",
    lat: 31.0264,
    lng: 75.7820,
    lengthKm: 25.0,
    parcelsCount: 3,
    pci: "24.0%",
    status: "Critical Bottleneck",
    color: "#dc2626"
  },
  {
    id: "NHAI-NH319B-PKG-06",
    name: "Varanasi-Ranchi-Kolkata Expressway (NH-319B)",
    code: "NH-319B",
    package: "Package 6 (Chatra / Hunterganj Section)",
    state: "Jharkhand",
    district: "Chatra",
    lat: 24.3412,
    lng: 84.9621,
    lengthKm: 32.0,
    parcelsCount: 3,
    pci: "65.6%",
    status: "Active Possession",
    color: "#2563eb"
  },
  {
    id: "NHAI-NE2-PKG-02",
    name: "Eastern Peripheral Expressway (NH-NE-II)",
    code: "NE-2",
    package: "Package 2 (Kundli-Ghaziabad-Palwal)",
    state: "Uttar Pradesh",
    district: "Ghaziabad",
    lat: 28.6692,
    lng: 77.4538,
    lengthKm: 28.0,
    parcelsCount: 2,
    pci: "100.0%",
    status: "Fully Handed Over",
    color: "#16a34a"
  },
  {
    id: "NHAI-PURVANCHAL-PKG03",
    name: "Purvanchal Expressway (UPEIDA)",
    code: "UPEIDA",
    package: "Package 3 (Sultanpur / Kadipur)",
    state: "Uttar Pradesh",
    district: "Sultanpur",
    lat: 26.2650,
    lng: 82.0500,
    lengthKm: 25.0,
    parcelsCount: 5,
    pci: "85.0%",
    status: "Award Distributed",
    color: "#d97706"
  }
];

class MapView {
  constructor(mapContainerId) {
    this.mapContainerId = mapContainerId;
    this.map = null;
    this.parcelLayers = {};
    this.alignmentLine = null;
    this.currentRole = "piu";
    this.legendControl = null;
    this.allIndiaControl = null;
    this.nationalMarkersLayer = null;
    this.isAllIndiaView = false;
    this.ZOOM_THRESHOLD = 10;
  }

  init() {
    if (this.map) return;

    // Centered around Devanahalli, Bengaluru Rural corridor (13.245° N, 77.735° E)
    this.map = L.map(this.mapContainerId, {
      center: [13.245, 77.737],
      zoom: 13,
      zoomControl: true,
      scrollWheelZoom: false // Prevents mouse wheel hijack when scrolling down the page
    });

    // Keyless, high-performance OpenStreetMap basemap layer
    const osmStreet = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | Government of India GIS',
      maxZoom: 19
    });

    osmStreet.addTo(this.map);

    // ISRO Bhuvan overlay, off until the user turns it on
    const bhuvan = L.tileLayer.wms("https://bhuvan-vec1.nrsc.gov.in/bhuvan/gwc/service/wms/?", {
      layers: "india3", format: "image/png", transparent: true, version: "1.1.1",
      attribution: '<a href="https://bhuvan.nrsc.gov.in">Bhuvan, NRSC/ISRO</a>'
    });
    bhuvan.once("tileerror", () => window.app.showNotification("Bhuvan is not answering. The base map still works.", "warning"));
    L.control.layers(null, { "Bhuvan (ISRO)": bhuvan }, { position: "bottomleft" }).addTo(this.map);

    // National Projects Layer Group (attached to map when zoomed out)
    this.nationalMarkersLayer = L.layerGroup();

    // Create and attach Dynamic Role-Aware Legend Control
    this.createLegendControl();

    // Create and attach In-Map "Click Here to View All Projects (All-India)" Control
    this.createAllIndiaControl();

    // Bind zoom and zoomend listeners for automatic switching between National Overview and Corridor Detail
    this.bindZoomListener();

    // Render Parcels
    this.renderParcels();
  }

  bindZoomListener() {
    if (!this.map) return;
    this.map.on('zoom', () => {
      this.handleZoomLevelChange();
    });
    this.map.on('zoomend', () => {
      this.handleZoomLevelChange();
    });
  }

  handleZoomLevelChange() {
    if (!this.map) return;
    const currentZoom = this.map.getZoom();
    if (currentZoom <= this.ZOOM_THRESHOLD) {
      if (!this.isAllIndiaView) {
        this.switchToAllIndiaMode(false);
      }
    } else {
      if (this.isAllIndiaView) {
        this.switchToCorridorMode();
      }
    }
  }

  createAllIndiaControl() {
    this.allIndiaControl = L.control({ position: 'topleft' });
    this.allIndiaControl.onAdd = () => {
      const div = L.DomUtil.create('div', 'leaflet-bar map-all-india-control-wrap');
      div.innerHTML = `
        <button type="button" class="btn-map-all-india" id="btn-map-view-all" title="Click Here to View All National Projects Across India">
          <span class="btn-map-icon">🇮🇳</span>
          <span class="btn-map-text">Click Here to View All Projects</span>
        </button>
      `;
      L.DomEvent.disableClickPropagation(div);
      L.DomEvent.disableScrollPropagation(div);
      div.querySelector('button').addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.toggleAllIndiaView();
      });
      return div;
    };
    this.allIndiaControl.addTo(this.map);
  }

  toggleAllIndiaView() {
    if (this.isAllIndiaView || (this.map && this.map.getZoom() <= this.ZOOM_THRESHOLD)) {
      this.focusCurrentCorridor();
    } else {
      this.showAllIndiaOverview();
    }
  }

  showAllIndiaOverview() {
    if (!this.map) return;
    this.switchToAllIndiaMode(true);
  }

  focusCurrentCorridor() {
    this.switchToCorridorMode();
    this.fitCorridorBounds(true);
  }

  switchToAllIndiaMode(shouldFly = true) {
    this.isAllIndiaView = true;

    // Explicitly close tooltips/popups and remove parcel polygons and alignment polyline
    Object.values(this.parcelLayers).forEach(layer => {
      if (layer) {
        if (typeof layer.closeTooltip === 'function') layer.closeTooltip();
        if (typeof layer.closePopup === 'function') layer.closePopup();
        if (this.map && this.map.hasLayer(layer)) {
          this.map.removeLayer(layer);
        }
      }
    });
    if (this.alignmentLine && this.map && this.map.hasLayer(this.alignmentLine)) {
      this.map.removeLayer(this.alignmentLine);
    }

    // Render & display all national project markers
    this.renderNationalProjectMarkers();
    if (this.map && !this.map.hasLayer(this.nationalMarkersLayer)) {
      this.nationalMarkersLayer.addTo(this.map);
    }

    // Update buttons, CTA bar & legend
    this.updateAllIndiaButtonUI(true);
    this.updateLegendForAllIndia();

    // Fly to India Overview bounds if requested
    if (shouldFly && this.map) {
      this.map.flyTo([22.5, 79.0], 5, { duration: 1.4 });
    }
  }

  switchToCorridorMode() {
    this.isAllIndiaView = false;

    // Remove national markers layer
    if (this.map && this.map.hasLayer(this.nationalMarkersLayer)) {
      this.map.removeLayer(this.nationalMarkersLayer);
    }

    // Re-add parcel polygons and alignment polyline
    Object.values(this.parcelLayers).forEach(layer => {
      if (layer && this.map && !this.map.hasLayer(layer)) {
        layer.addTo(this.map);
      }
    });
    if (this.alignmentLine && this.map && !this.map.hasLayer(this.alignmentLine)) {
      this.alignmentLine.addTo(this.map);
    }

    // Re-open permanent stay tooltip on P-118 if present
    const stayParcel = window.dataStore && window.dataStore.parcels ? window.dataStore.parcels.find(p => p.parcel_id === 118 || p.court_stay) : null;
    if (stayParcel && this.parcelLayers[stayParcel.parcel_id]) {
      const stayLayer = this.parcelLayers[stayParcel.parcel_id];
      if (typeof stayLayer.openTooltip === 'function') {
        stayLayer.openTooltip();
      }
    }

    // Update buttons, CTA bar & restore role legend
    this.updateAllIndiaButtonUI(false);
    this.updateLegend(this.currentRole);
  }

  updateAllIndiaButtonUI(isAllIndia) {
    const inMapBtn = document.getElementById('btn-map-view-all');
    const headerBtnText = document.getElementById('btn-header-view-all-text');
    const headerBtn = document.getElementById('btn-toggle-all-india-map');

    const currPid = window.dataStore && window.dataStore.project ? window.dataStore.project.project_id : "NE-7";
    const currCode = currPid.includes("NE7") ? "NE-7 (Karnataka)" : (currPid.includes("NE4") ? "NE-4 (Gujarat)" : (currPid.includes("NE5") ? "NE-5 (Punjab)" : (currPid.includes("319B") ? "NH-319B" : (currPid.includes("NE2") ? "NE-2" : "Current Corridor"))));

    if (inMapBtn) {
      inMapBtn.classList.toggle('in-all-india-mode', isAllIndia);
      const textSpan = inMapBtn.querySelector('.btn-map-text');
      if (textSpan) {
        textSpan.textContent = isAllIndia ? `🎯 Click to Focus ${currCode}` : "Click Here to View All Projects";
      }
    }

    if (headerBtnText) {
      headerBtnText.textContent = isAllIndia ? `🎯 Focus ${currCode}` : "Click Here to View All Projects";
    }
    if (headerBtn) {
      headerBtn.classList.toggle('is-all-india-active', isAllIndia);
      if (isAllIndia) {
        headerBtn.style.background = "#065f46";
        headerBtn.style.borderColor = "#34d399";
        headerBtn.style.color = "#ffffff";
      } else {
        headerBtn.style.background = "#002147";
        headerBtn.style.borderColor = "#ff9933";
        headerBtn.style.color = "#ffffff";
      }
    }
  }

  getNationalProjectsList() {
    const list = JSON.parse(JSON.stringify(NATIONAL_PROJECTS_REGISTRY));

    // Dynamically incorporate any custom scraped projects
    if (window.DHARTI_LIVE_EVIDENCE && Array.isArray(window.DHARTI_LIVE_EVIDENCE.projects)) {
      window.DHARTI_LIVE_EVIDENCE.projects.forEach(p => {
        if (!list.some(x => x.id === p.project_id) && p.geolocation) {
          list.push({
            id: p.project_id,
            name: p.project_name,
            code: p.highway_no || "NHAI",
            package: `${p.district || ''} Section`,
            state: p.state_name || p.state || "India",
            district: p.district || "",
            lat: p.geolocation.latitude,
            lng: p.geolocation.longitude,
            lengthKm: p.corridor_length_km || 15.0,
            parcelsCount: (p.parcels && p.parcels.length) || 3,
            pci: (p.pci_current ? (p.pci_current * 100).toFixed(1) + "%" : "50.0%"),
            status: p.clearance_status || "In Progress",
            color: "#ea580c"
          });
        }
      });
    }

    return list;
  }

  renderNationalProjectMarkers() {
    if (!this.nationalMarkersLayer) return;
    this.nationalMarkersLayer.clearLayers();

    const projects = this.getNationalProjectsList();
    const currentPid = window.dataStore && window.dataStore.project ? window.dataStore.project.project_id : "NHAI-NE7-PKG-04";

    projects.forEach(proj => {
      const isActive = proj.id === currentPid;
      const markerHtml = `
        <div class="national-project-pin ${isActive ? 'is-active-project' : ''}" data-pid="${proj.id}" style="--beacon-color: ${proj.color || '#dc2626'};">
          <div class="pin-beacon-pulse"></div>
          <div class="pin-beacon-core"></div>
          <div class="pin-card-pill">
            <div class="pin-card-top">
              <span class="pin-highway-code">${proj.code}</span>
              <span class="pin-state-badge">${proj.state}</span>
            </div>
            <div class="pin-proj-name" title="${proj.name}">${proj.name}</div>
            <div class="pin-meta-row">
              <span>📏 ${proj.lengthKm} km</span>
              <span class="pin-pci-badge">${proj.pci}</span>
            </div>
          </div>
        </div>
      `;

      const icon = L.divIcon({
        className: 'custom-national-marker-container',
        html: markerHtml,
        iconSize: [160, 48],
        iconAnchor: [12, 12]
      });

      const marker = L.marker([proj.lat, proj.lng], { icon: icon });

      // Rich popup for each national project
      const popupHtml = `
        <div class="map-popup-card national-overview-popup">
          <div class="popup-header" style="border-bottom: 2px solid ${proj.color || '#ff9933'};">
            <div>
              <span class="popup-badge" style="background: #002147; color: #ffffff; font-weight: 800; margin-right: 4px;">${proj.code}</span>
              <span class="popup-badge" style="background: #fff7ed; color: #ea580c; border: 1px solid #fed7aa;">${proj.state}</span>
            </div>
            <span class="popup-badge ${isActive ? 'badge-ConstructionReady' : ''}" style="font-weight: 800;">${isActive ? 'CURRENT CORRIDOR' : proj.status}</span>
          </div>
          <div class="popup-body">
            <h4 style="margin: 4px 0 6px 0; font-size: 0.88rem; color: #002147; font-weight: 800;">${proj.name}</h4>
            <p><b>Section/Package:</b> ${proj.package}</p>
            <p><b>District / Jurisdiction:</b> ${proj.district}, ${proj.state}</p>
            <p><b>Alignment Length:</b> ${proj.lengthKm} km (${proj.parcelsCount} Cadastral Parcels)</p>
            <p><b>Continuous Frontage (PCI):</b> <strong style="color: ${proj.pci === '100.0%' ? '#059669' : '#dc2626'};">${proj.pci}</strong></p>
          </div>
          <button type="button" class="popup-action-btn btn-focus-corridor-action" onclick="if(window.app && window.app.mapView){ window.app.mapView.selectAndZoomProject('${proj.id}'); }" style="background: #002147; color: #ffffff; width: 100%; padding: 8px; margin-top: 6px; border-radius: 6px; font-weight: 700; cursor: pointer; border: none; display: flex; align-items: center; justify-content: center; gap: 6px;">
            <span>🔍 Zoom into Corridor & Cadastral Parcels &rarr;</span>
          </button>
        </div>
      `;

      marker.bindPopup(popupHtml, { maxWidth: 320, offset: [0, -10] });

      // Direct click on marker zooms into project
      marker.on('click', (e) => {
        if (e && e.originalEvent) {
          L.DomEvent.stopPropagation(e.originalEvent);
        }
        this.selectAndZoomProject(proj.id);
      });

      this.nationalMarkersLayer.addLayer(marker);
    });
  }

  selectAndZoomProject(projectId) {
    // 1. Switch project across platform
    if (window.selectQuickCorridor) {
      window.selectQuickCorridor(projectId);
    } else if (window.dataStore && typeof window.dataStore.loadCorridor === "function") {
      window.dataStore.loadCorridor(projectId);
      if (window.app && typeof window.app.updateUI === "function") {
        window.app.updateUI();
      }
    }

    // 2. Mark not in all-India view
    this.isAllIndiaView = false;

    // 3. Render parcels for this corridor
    this.renderParcels();

    // 4. Smoothly fly to the corridor's bounding box
    this.fitCorridorBounds(true);
  }

  updateLegendForAllIndia() {
    const box = document.getElementById('map-role-legend-box');
    if (!box) return;

    box.innerHTML = `
      <div class="role-legend-header">
        <div class="role-legend-title">
          <span>🇮🇳 All-India National Corridors</span>
        </div>
        <span class="role-legend-badge" style="background: #fff7ed; color: #ea580c; border: 1px solid #ea580c40;">
          OVERVIEW
        </span>
      </div>
      <div style="font-size: 0.68rem; color: #64748b; margin-bottom: 6px;">
        Macro Strategic Land Acquisition Network
      </div>
      <div class="role-legend-items">
        <div class="role-legend-item">
          <span class="role-legend-swatch" style="background: #059669; border-radius: 50%;"></span>
          <span>High PCI (>80% Handed Over)</span>
        </div>
        <div class="role-legend-item">
          <span class="role-legend-swatch" style="background: #d97706; border-radius: 50%;"></span>
          <span>Moderate PCI (Award/Possession)</span>
        </div>
        <div class="role-legend-item">
          <span class="role-legend-swatch" style="background: #dc2626; border-radius: 50%;"></span>
          <span>Bottleneck / Sec 3H Judicial Stay</span>
        </div>
      </div>
      <div class="role-legend-footer" style="cursor: pointer; color: #002147; font-weight: 700;" onclick="if(window.app && window.app.mapView){ window.app.mapView.focusCurrentCorridor(); }">
        <span>🎯 Click to Zoom into Current Corridor &rarr;</span>
      </div>
    `;
  }

  createLegendControl() {
    this.legendControl = L.control({ position: 'bottomright' });
    this.legendControl.onAdd = () => {
      const div = L.DomUtil.create('div', 'map-role-legend');
      div.id = 'map-role-legend-box';
      return div;
    };
    this.legendControl.addTo(this.map);
    this.updateLegend(this.currentRole);
  }

  setRole(roleId) {
    if (!ROLE_MAP_CONFIGS[roleId]) return;
    this.currentRole = roleId;
    if (!this.isAllIndiaView) {
      this.updateLegend(roleId);
    }
    this.renderParcels();
  }

  updateLegend(roleId) {
    const box = document.getElementById('map-role-legend-box');
    if (!box) return;

    const conf = ROLE_MAP_CONFIGS[roleId] || ROLE_MAP_CONFIGS.cala;
    const project = window.dataStore && window.dataStore.project ? window.dataStore.project : null;
    const districtTitle = project && project.district ? `CALA Office (${project.district})` : conf.title;
    const headerTitle = roleId === "cala" ? `🏛️ ${districtTitle}` : conf.title;

    box.innerHTML = `
      <div class="role-legend-header">
        <div class="role-legend-title">
          <span>${headerTitle}</span>
        </div>
        <span class="role-legend-badge" style="background: ${conf.badgeBg}; color: ${conf.badgeColor}; border: 1px solid ${conf.badgeColor}40;">
          ${roleId.toUpperCase()}
        </span>
      </div>
      <div style="font-size: 0.68rem; color: #64748b; margin-bottom: 6px;">
        ${conf.subtitle}
      </div>
      <div class="role-legend-items">
        ${conf.items.map(item => `
          <div class="role-legend-item">
            <span class="role-legend-swatch ${item.dashed ? 'dashed' : ''}" style="background: ${item.color}; border-color: ${item.color};"></span>
            <span>${item.label}</span>
          </div>
        `).join('')}
      </div>
      <div class="role-legend-footer">
        <span>CRS: EPSG:4326</span>
        <span>${window.dataStore.parcels.length} Cadastral Polygons</span>
      </div>
    `;
  }

  parseWKT(wktString) {
    if (!wktString) return [];
    const coordsMatch = wktString.match(/\(\((.*?)\)\)/);
    if (!coordsMatch || !coordsMatch[1]) return [];

    const coordPairs = coordsMatch[1].split(",");
    const latLngs = [];

    for (const pair of coordPairs) {
      const parts = pair.trim().split(/\s+/);
      if (parts.length >= 2) {
        const lon = parseFloat(parts[0]);
        const lat = parseFloat(parts[1]);
        if (!isNaN(lat) && !isNaN(lon)) {
          latLngs.push([lat, lon]);
        }
      }
    }
    return latLngs;
  }

  getStyleForRole(p, roleId) {
    const isStay = p.court_stay || p.state === "InjunctionImposed";

    switch (roleId) {
      case "ministry":
        if (p.parcel_id === 118 || isStay) {
          return { color: "#7c3aed", fillColor: "#a855f7", weight: 3, fillOpacity: 0.65, dashArray: "6, 4" };
        }
        if (p.state === "ConstructionReady") {
          return { color: "#059669", fillColor: "#10b981", weight: 2, fillOpacity: 0.55 };
        }
        return { color: "#0284c7", fillColor: "#38bdf8", weight: 2, fillOpacity: 0.45 };

      case "state":
        // Highlight cadastral discrepancy (P-118 has 11,200 sqm polygon vs 10,850 sqm RoR)
        if (p.parcel_id === 118 || Math.abs(p.polygon_area_sqm - p.ror_area_sqm) > 200) {
          return { color: "#ea580c", fillColor: "#f97316", weight: 3, fillOpacity: 0.65, dashArray: "6, 4" };
        }
        if (p.state === "ConstructionReady") {
          return { color: "#059669", fillColor: "#10b981", weight: 2, fillOpacity: 0.55 };
        }
        return { color: "#d97706", fillColor: "#f59e0b", weight: 2, fillOpacity: 0.45 };

      case "piu":
        // Highlight PCI bottleneck barrier (P-118 breaks the corridor run)
        if (p.parcel_id === 118 || isStay) {
          return { color: "#e11d48", fillColor: "#f43f5e", weight: 4, fillOpacity: 0.70, dashArray: "4, 4" };
        }
        if (p.state === "ConstructionReady") {
          return { color: "#16a34a", fillColor: "#22c55e", weight: 2, fillOpacity: 0.60 };
        }
        return { color: "#2563eb", fillColor: "#3b82f6", weight: 2, fillOpacity: 0.50 };

      case "auditor":
        // Highlight missing UTR or audit invariant violations
        if (p.parcel_id === 118 || !p.bank_utr || isStay) {
          return { color: "#b91c1c", fillColor: "#ef4444", weight: 3, fillOpacity: 0.65, dashArray: "6, 3" };
        }
        if (p.state === "ConstructionReady" && p.bank_utr) {
          return { color: "#15803d", fillColor: "#22c55e", weight: 2, fillOpacity: 0.55 };
        }
        return { color: "#ca8a04", fillColor: "#facc15", weight: 2, fillOpacity: 0.45 };

      case "cala":
      default:
        if (isStay) {
          return { color: "#dc2626", fillColor: "#ef4444", weight: 3, fillOpacity: 0.60, dashArray: "6, 4" };
        }
        if (p.state === "ConstructionReady") {
          return { color: "#059669", fillColor: "#10b981", weight: 2, fillOpacity: 0.55 };
        }
        if (p.state === "PossessionConfirmed") {
          return { color: "#2563eb", fillColor: "#3b82f6", weight: 2, fillOpacity: 0.50 };
        }
        if (p.state === "AwardDeclared") {
          return { color: "#d97706", fillColor: "#f59e0b", weight: 2, fillOpacity: 0.45 };
        }
        return { color: "#475569", fillColor: "#94a3b8", weight: 2, fillOpacity: 0.40 };
    }
  }

  getPopupForRole(p, roleId) {
    const areaDelta = p.polygon_area_sqm - p.ror_area_sqm;
    const isDelta = Math.abs(areaDelta) > 100;

    let roleBody = "";
    if (roleId === "cala") {
      roleBody = `
        <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 6px; padding: 6px 8px; margin: 8px 0; font-size: 0.73rem;">
          <div style="font-weight: 700; color: #1e40af; margin-bottom: 2px;">🏛️ CALA Statutory Hearing Details</div>
          <div><b>Sec 3G Determination:</b> ${p.parcel_id === 118 ? 'Contested Dispute' : 'Award Published'}</div>
          <div><b>Award Sanctioned:</b> ₹${(p.sanctioned_amount_inr / 1e7).toFixed(2)} Cr (100% Solatium Included)</div>
          <div><b>Sec 3H Reference:</b> ${p.court_stay ? '<span class="text-danger">Escrow Court Deposit Required</span>' : 'Cleared for Release'}</div>
        </div>
      `;
    } else if (roleId === "ministry") {
      roleBody = `
        <div style="background: #faf5ff; border: 1px solid #e9d5ff; border-radius: 6px; padding: 6px 8px; margin: 8px 0; font-size: 0.73rem;">
          <div style="font-weight: 700; color: #6b21a8; margin-bottom: 2px;">🇮🇳 MoRTH National Corridor Status</div>
          <div><b>Corridor S.O. Notification:</b> S.O. 3842(E) Gazetted</div>
          <div><b>Forest Stage-II:</b> ${p.parcel_id === 118 ? '<span class="text-danger">PARIVESH Stage-II Pending</span>' : '<span class="text-success">Forest Clear (Stage-II Granted)</span>'}</div>
          <div><b>Central Budget Allocation:</b> ₹${(p.sanctioned_amount_inr / 1e7).toFixed(2)} Cr</div>
        </div>
      `;
    } else if (roleId === "state") {
      roleBody = `
        <div style="background: #fff7ed; border: 1px solid #fed7aa; border-radius: 6px; padding: 6px 8px; margin: 8px 0; font-size: 0.73rem;">
          <div style="font-weight: 700; color: #9a3412; margin-bottom: 2px;">🌾 Bhoomi Land Records Reconciliation</div>
          <div><b>Cadastral Polygon Area:</b> ${p.polygon_area_sqm.toLocaleString()} sqm</div>
          <div><b>Bhoomi RoR / Pahani Area:</b> ${p.ror_area_sqm.toLocaleString()} sqm</div>
          <div><b>Area Discrepancy:</b> ${isDelta ? `<span class="text-danger font-bold">${areaDelta > 0 ? '+' : ''}${areaDelta} sqm (Cadastral Overlap)</span>` : '<span class="text-success">Exact Match (0 delta)</span>'}</div>
          <div><b>Mutation Status:</b> ${p.parcel_id === 118 ? 'Stayed by Revenue Inspector' : 'Mutated to NHAI'}</div>
        </div>
      `;
    } else if (roleId === "piu") {
      roleBody = `
        <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 6px 8px; margin: 8px 0; font-size: 0.73rem;">
          <div style="font-weight: 700; color: #166534; margin-bottom: 2px;">🛣️ NHAI PIU Civil Works Status</div>
          <div><b>Chainage Window:</b> KM ${p.chainage_start_km} &rarr; KM ${p.chainage_end_km} (${(p.chainage_end_km - p.chainage_start_km).toFixed(1)} km)</div>
          <div><b>Continuous Frontage:</b> ${p.parcel_id === 118 ? '<span class="text-danger font-bold">⛔ Bottleneck Breaks PCI Run</span>' : '<span class="text-success font-bold">✅ Continuous Run Unlocked</span>'}</div>
          <div><b>Civil Contractor Access:</b> ${p.state === "ConstructionReady" ? 'Handed Over to EPC Agency' : 'Access Restricted'}</div>
        </div>
      `;
    } else if (roleId === "auditor") {
      roleBody = `
        <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 6px 8px; margin: 8px 0; font-size: 0.73rem;">
          <div style="font-weight: 700; color: #991b1b; margin-bottom: 2px;">⚖️ CAG Statutory Audit Trail</div>
          <div><b>PFMS Bank UTR:</b> ${p.bank_utr ? `<code>${p.bank_utr}</code>` : '<span class="text-danger">None / Unreconciled</span>'}</div>
          <div><b>Invariant-3 (Premature Handover):</b> ${p.bank_utr ? '<span class="text-success">PASS</span>' : '<span class="text-danger">BLOCKED</span>'}</div>
          <div><b>Invariant-4 (SIA Vulnerable Census):</b> ${p.parcel_id === 118 ? '<span class="text-danger">4 Families Omitted</span>' : '<span class="text-success">100% Surveyed</span>'}</div>
        </div>
      `;
    }

    return `
      <div class="map-popup-card">
        <div class="popup-header">
          <span class="popup-title">Parcel P-${p.parcel_id} (Sy ${escapeHtml(p.survey_number)})</span>
          <span class="popup-badge badge-${p.state}">${p.state}</span>
        </div>
        <div class="popup-body">
          <p><b>ULPIN:</b> <code>${escapeHtml(p.ulpin)}</code></p>
          <p><b>Owner:</b> ${escapeHtml(p.owner_name || "Not provided")}</p>
          <p><b>Chainage:</b> KM ${p.chainage_start_km} &rarr; KM ${p.chainage_end_km}</p>
          <p><b>Disbursement:</b> ₹${(p.disbursed_amount_inr / 1e7).toFixed(2)} Cr / ₹${(p.sanctioned_amount_inr / 1e7).toFixed(2)} Cr</p>
          ${roleBody}
          ${p.court_stay ? `<div class="popup-alert-danger"><b>High Court Stay Active:</b> ${escapeHtml(p.stay_details)}</div>` : ""}
        </div>
        <button class="popup-action-btn" onclick="window.app.selectParcel(${p.parcel_id})">Inspect in Sandbox</button>
      </div>
    `;
  }

  renderParcels() {
    if (!this.map) return;

    // Clear existing
    Object.values(this.parcelLayers).forEach(layer => this.map.removeLayer(layer));
    this.parcelLayers = {};
    if (this.alignmentLine) this.map.removeLayer(this.alignmentLine);

    const isZoomedOut = this.isAllIndiaView || (this.map.getZoom() <= this.ZOOM_THRESHOLD);
    const parcels = window.dataStore.parcels;
    const bounds = L.latLngBounds([]);
    const alignmentPoints = [];

    parcels.forEach(p => {
      const latLngs = this.parseWKT(p.boundary_wkt);
      if (latLngs.length > 0) {
        latLngs.forEach(pt => bounds.extend(pt));
        alignmentPoints.push(latLngs[0]);

        const style = this.getStyleForRole(p, this.currentRole);
        const polygon = L.polygon(latLngs, style);

        // Only attach parcel polygon to map if we are in corridor detail mode
        if (!isZoomedOut) {
          polygon.addTo(this.map);
        }

        // Interactive Callout Tooltip tailored to role and dispute status
        const isStay = p.parcel_id === 118 || p.court_stay;
        if (isStay) {
          const calloutHtml = `
            <div class="gis-parcel-callout-pill" onclick="if(window.openParcelPopup){ window.openParcelPopup(${p.parcel_id}, event); }">
              <div class="callout-pill-row">
                <span class="callout-pulse-dot"></span>
                <span>Parcel P-${p.parcel_id} (Sy ${escapeHtml(p.survey_number)}/${escapeHtml(p.sub_division)})</span>
                <span class="callout-stay-badge">Stay Active</span>
              </div>
              <div class="callout-click-prompt">
                <span>👆 Click here to view parcel information &rarr;</span>
              </div>
            </div>
          `;
          polygon.bindTooltip(calloutHtml, {
            permanent: true,
            direction: "top",
            className: "gis-parcel-interactive-callout",
            interactive: true,
            offset: [0, -10]
          });
        } else {
          const calloutHtml = `
            <div class="gis-parcel-callout-pill regular-parcel-pill" onclick="if(window.openParcelPopup){ window.openParcelPopup(${p.parcel_id}, event); }">
              <div class="callout-pill-row">
                <span>Parcel ${p.parcel_id} (Sy ${escapeHtml(p.survey_number)})</span>
                <span class="callout-state-badge">${p.state}</span>
              </div>
              <div class="callout-click-prompt">
                <span>👆 Click to view information &rarr;</span>
              </div>
            </div>
          `;
          polygon.bindTooltip(calloutHtml, {
            sticky: true,
            direction: "top",
            className: "custom-map-tooltip",
            interactive: true,
            offset: [0, -10]
          });
        }

        polygon.bindPopup(this.getPopupForRole(p, this.currentRole));

        polygon.on('click', (e) => {
          if (e && e.originalEvent) {
            L.DomEvent.stopPropagation(e.originalEvent);
          }
          if (window.openParcelPopup) {
            window.openParcelPopup(p.parcel_id, e ? e.originalEvent : null);
          }
        });

        polygon.on('popupopen', () => {
          if (polygon.getTooltip()) {
            polygon.closeTooltip();
          }
        });

        polygon.on('popupclose', () => {
          if (isStay && polygon.getTooltip()) {
            polygon.openTooltip();
          }
        });

        this.parcelLayers[p.parcel_id] = polygon;
      }
    });

    if (alignmentPoints.length > 1) {
      this.alignmentLine = L.polyline(alignmentPoints, {
        color: "#002147",
        weight: 3.5,
        dashArray: "8, 6",
        opacity: 0.8
      });
      if (!isZoomedOut) {
        this.alignmentLine.addTo(this.map);
      }
    }

    if (isZoomedOut) {
      this.renderNationalProjectMarkers();
      if (!this.map.hasLayer(this.nationalMarkersLayer)) {
        this.nationalMarkersLayer.addTo(this.map);
      }
    } else {
      if (this.nationalMarkersLayer && this.map.hasLayer(this.nationalMarkersLayer)) {
        this.map.removeLayer(this.nationalMarkersLayer);
      }
      this.fitCorridorBounds(false);
    }
  }

  fitCorridorBounds(fly = true) {
    // While its tab is hidden the map has no size. Switching to the tab fits it again.
    if (!this.map || (this.map.getSize && !this.map.getSize().x)) return;
    const parcels = window.dataStore && window.dataStore.parcels ? window.dataStore.parcels : [];
    const bounds = L.latLngBounds([]);
    parcels.forEach(p => {
      const latLngs = this.parseWKT(p.boundary_wkt);
      latLngs.forEach(pt => bounds.extend(pt));
    });
    if (bounds.isValid()) {
      if (fly) {
        this.map.flyToBounds(bounds, { padding: [50, 50], maxZoom: 13, duration: 1.4 });
      } else {
        this.map.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 });
      }
    } else {
      const proj = window.dataStore && window.dataStore.project;
      const regMatch = NATIONAL_PROJECTS_REGISTRY.find(r => r.id === (proj ? proj.project_id : ''));
      const center = regMatch ? [regMatch.lat, regMatch.lng] : [13.245, 77.737];
      if (fly) {
        this.map.flyTo(center, 13, { duration: 1.4 });
      } else {
        this.map.setView(center, 13);
      }
    }
  }

  highlightParcel(parcelId, openPopup = false) {
    Object.keys(this.parcelLayers).forEach(id => {
      const layer = this.parcelLayers[id];
      const p = window.dataStore.parcels.find(x => x.parcel_id === parseInt(id));
      if (parseInt(id) === parcelId) {
        layer.setStyle({
          weight: 4,
          color: "#002147",
          fillOpacity: 0.85
        });
        if (openPopup) {
          layer.openPopup();
        }
      } else if (p) {
        layer.setStyle(this.getStyleForRole(p, this.currentRole));
        layer.closePopup();
      }
    });
  }

  openParcelPopup(parcelId) {
    const layer = this.parcelLayers[parcelId];
    if (layer) {
      if (window.app) {
        window.app.selectParcel(parcelId, false);
      }
      setTimeout(() => {
        layer.openPopup();
      }, 30);
    }
  }
}

// Global handler so clicks anywhere in tooltips or callouts reliably open parcel info and drawer
window.openParcelPopup = function(parcelId, evt) {
  if (evt) {
    if (typeof evt.stopPropagation === 'function') evt.stopPropagation();
    if (typeof evt.preventDefault === 'function') evt.preventDefault();
  }
  if (window.app && window.app.mapView) {
    window.app.mapView.openParcelPopup(parcelId);
  } else if (window.app) {
    window.app.selectParcel(parcelId, true);
  }
};

window.MapView = MapView;
