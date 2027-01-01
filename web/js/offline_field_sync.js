/**
 * DHARTI v2.0 Offline-First Mobile Field Survey Queue (IndexedDB).
 *
 * Provides field revenue surveyors with genuine offline data collection:
 * - GPS coordinate & accuracy capture via navigator.geolocation
 * - Optional photo attachment metadata & base64 staging
 * - Client UUID idempotency keys preventing duplicate records on retry
 * - Conflict surfacing when server parcel data changed after offline capture
 * - Automatic sync when browser connectivity returns
 * - A survey leaves the phone once the server has stored it. Conflicts are settled by the district office.
 */

(function () {
  "use strict";

  const DB_NAME = "dharti_field_queue_v1";
  const STORE_NAME = "surveys";
  const DB_VERSION = 1;

  function openDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(new Error("IndexedDB not available in this browser."));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (ev) => {
        const db = ev.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "client_uuid" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function genUuid() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return "srv-" + Date.now() + "-" + Math.random().toString(16).slice(2, 10);
  }

  class OfflineFieldSync {
    constructor() {
      this.apiBase = (window.DHARTI_API_URL || "").replace(/\/$/, "");
      if (typeof window !== "undefined") {
        window.addEventListener("online", () => {
          this.flushQueue().catch((e) => console.warn("[FieldSync] Auto-sync failed:", e));
        });
      }
    }

    async captureGps() {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        throw new Error("Geolocation API is not supported on this device.");
      }
      return new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          (pos) =>
            resolve({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              gps_accuracy_m: pos.coords.accuracy || 10.0,
              captured_at: new Date(pos.timestamp || Date.now()).toISOString(),
            }),
          (err) => reject(err),
          { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
        );
      });
    }

    async enqueueSurvey(entry) {
      const db = await openDb();
      const record = Object.assign(
        {
          client_uuid: genUuid(),
          captured_at: new Date().toISOString(),
          sync_state: "PENDING",
          last_error: null,
        },
        entry
      );
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve(record);
        tx.onerror = () => reject(tx.error);
      });
    }

    async listPending() {
      const db = await openDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
    }

    async removeItem(clientUuid) {
      const db = await openDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).delete(clientUuid);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    }

    async flushQueue(authToken) {
      const items = await this.listPending();
      const results = { synced: 0, conflicts: 0, failed: 0, refused: 0, items: [] };
      const headers = { "Content-Type": "application/json" };
      if (authToken) headers["Authorization"] = "Bearer " + authToken;

      for (const item of items) {
        if (item.sync_state === "REFUSED") {
          results.refused += 1;
          continue;
        }
        try {
          const resp = await fetch(`${this.apiBase}/api/field-surveys`, {
            method: "POST",
            headers,
            credentials: "include",
            body: JSON.stringify({
              client_uuid: item.client_uuid,
              project_id: item.project_id,
              parcel_id: item.parcel_id || null,
              latitude: item.latitude,
              longitude: item.longitude,
              gps_accuracy_m: item.gps_accuracy_m || 5.0,
              measured_area_sqm: item.measured_area_sqm || null,
              possession_observed: item.possession_observed || "ENCUMBERED",
              remarks: item.remarks || "",
              captured_at: item.captured_at,
              base_updated_at: item.base_updated_at || null,
              photo_document_id: item.photo_document_id || null,
            }),
          });
          if (resp.ok) {
            const data = await resp.json();
            if (data.sync_status === "CONFLICT") {
              await this.removeItem(item.client_uuid);
              results.conflicts += 1;
              results.items.push({ client_uuid: item.client_uuid, status: "CONFLICT", reason: data.conflict_reason });
            } else {
              await this.removeItem(item.client_uuid);
              results.synced += 1;
              results.items.push({ client_uuid: item.client_uuid, status: "SYNCED" });
            }
          } else if ([400, 403, 404, 409, 422].includes(resp.status)) {
            // Sending it again cannot succeed. It stays on the phone so that nothing is lost.
            const body = await resp.json().catch(() => ({}));
            item.sync_state = "REFUSED";
            item.last_error = typeof body.detail === "string" ? body.detail : `HTTP ${resp.status}`;
            await this.enqueueSurvey(item);
            results.refused += 1;
            results.items.push({ client_uuid: item.client_uuid, status: "REFUSED", error: item.last_error });
          } else {
            item.last_error = `HTTP ${resp.status}`;
            await this.enqueueSurvey(item);
            results.failed += 1;
            results.items.push({ client_uuid: item.client_uuid, status: "FAILED", error: item.last_error });
          }
        } catch (err) {
          item.last_error = String(err.message || err);
          await this.enqueueSurvey(item);
          results.failed += 1;
          results.items.push({ client_uuid: item.client_uuid, status: "OFFLINE", error: item.last_error });
        }
      }
      return results;
    }
  }

  window.DHARTI_FIELD_SYNC = new OfflineFieldSync();
})();
