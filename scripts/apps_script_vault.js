/**
 * DHARTI - Authenticated Google Apps Script Webhook Vault Receiver
 * Root Directory: 'dharti'
 *
 * SECURITY SETUP (REQUIRED):
 * 1. Open Project Settings -> Script Properties in Apps Script.
 * 2. Add property DHARTI_VAULT_SECRET with a 32+ byte random secret.
 * 3. Configure the exact same value in the DHARTI server environment.
 * 4. Do NOT expose the deployment URL publicly without this secret.
 *
 * NOTE: For government production deployments under the DPDP Act, use
 * India-region S3-compatible object storage (AWS ap-south-1/ap-south-2 or MeghRaj)
 * instead of Google Drive.
 */

var MAX_PAYLOAD_BYTES = 10 * 1024 * 1024; // 10 MiB

function constantTimeEquals(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function sanitizeFolderPath(rawPath) {
  var cleaned = String(rawPath || "dharti/raw/general")
    .replace(/\\/g, "/")
    .replace(/\.\./g, "")
    .replace(/[^a-zA-Z0-9_\/-]/g, "_");
  var segments = cleaned.split("/").filter(function (p) {
    return p.length > 0 && p !== "." && p !== "..";
  });
  if (segments.length === 0 || segments[0] !== "dharti") {
    segments.unshift("dharti");
  }
  return segments.join("/");
}

function sanitizeFileName(rawName) {
  var base = String(rawName || ("snapshot_" + new Date().getTime() + ".json"))
    .replace(/\\/g, "/")
    .split("/")
    .pop();
  return base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 180) || "artifact.bin";
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    var configuredSecret = PropertiesService.getScriptProperties().getProperty("DHARTI_VAULT_SECRET");
    if (!configuredSecret || configuredSecret.length < 16) {
      return jsonResponse({
        status: "ERROR",
        code: "VAULT_SECRET_NOT_CONFIGURED",
        error: "Server misconfiguration: DHARTI_VAULT_SECRET script property is missing or too short."
      });
    }

    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ status: "ERROR", code: "EMPTY_BODY", error: "Missing JSON request body." });
    }

    var data = JSON.parse(e.postData.contents);
    var providedSecret = data.auth_token || "";
    if (!constantTimeEquals(String(providedSecret), String(configuredSecret))) {
      return jsonResponse({
        status: "ERROR",
        code: "UNAUTHORIZED",
        error: "Invalid or missing vault authentication token."
      });
    }

    var fileName = sanitizeFileName(data.file_name);
    var mimeType = String(data.mime_type || "application/octet-stream").slice(0, 100);
    var fileBase64 = String(data.file_base64 || "");
    var description = String(data.description || "DHARTI Evidentiary Vault Object").slice(0, 1000);
    var folderPath = sanitizeFolderPath(data.folder_path || data.folder_name || "dharti/raw/general");

    if (fileBase64.length === 0) {
      return jsonResponse({ status: "ERROR", code: "EMPTY_FILE", error: "file_base64 is required." });
    }
    var approxBytes = Math.floor((fileBase64.length * 3) / 4);
    if (approxBytes > MAX_PAYLOAD_BYTES) {
      return jsonResponse({ status: "ERROR", code: "PAYLOAD_TOO_LARGE", error: "File exceeds 10 MiB limit." });
    }

    var decodedBytes = Utilities.base64Decode(fileBase64);
    var targetFolder = getOrCreateFolderHierarchy(folderPath);
    var blob = Utilities.newBlob(decodedBytes, mimeType, fileName);
    var file = targetFolder.createFile(blob);
    file.setDescription(description);

    return jsonResponse({
      status: "SUCCESS",
      file_id: file.getId(),
      file_name: file.getName(),
      folder_path: folderPath,
      expected_sha256: data.sha256 || null,
      web_link: file.getUrl(),
      download_link: "https://drive.google.com/uc?export=download&id=" + file.getId()
    });
  } catch (err) {
    return jsonResponse({
      status: "ERROR",
      code: "INTERNAL_ERROR",
      error: err.toString()
    });
  }
}

function getOrCreateFolderHierarchy(pathString) {
  var parts = pathString.split("/").filter(function (p) { return p.trim().length > 0; });
  var currentFolder = DriveApp.getRootFolder();

  for (var i = 0; i < parts.length; i++) {
    var name = parts[i].trim();
    var subfolders = currentFolder.getFoldersByName(name);
    if (subfolders.hasNext()) {
      currentFolder = subfolders.next();
    } else {
      currentFolder = currentFolder.createFolder(name);
    }
  }
  return currentFolder;
}
