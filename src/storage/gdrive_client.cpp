#include "dharti/storage/gdrive_client.hpp"
#include "dharti/utils/sha256.hpp"
#include <cstdlib>
#include <cstdio>
#include <sstream>
#include <iomanip>
#include <chrono>
#include <fstream>
#include <iostream>
#include <array>
#include <algorithm>
#include <cctype>
#include <ctime>
#include <random>

#if !defined(_WIN32) && !defined(_WIN64)
#include <unistd.h>
#include <sys/wait.h>
#endif

namespace dharti {
namespace storage {

namespace {

static const char B64_CHARS[] =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    "abcdefghijklmnopqrstuvwxyz"
    "0123456789+/";

bool is_safe_https_url(const std::string& url) {
    if (url.rfind("https://", 0) != 0) return false;
    if (url.size() > 2048) return false;
    for (unsigned char c : url) {
        if (c <= 0x20 || c == 0x7f || c == '"' || c == '\'' ||
            c == '`' || c == '$' || c == ';' || c == '|' || c == '&' ||
            c == '<' || c == '>' || c == '\\') {
            return false;
        }
    }
    return true;
}

std::string json_escape(const std::string& in) {
    std::string out;
    out.reserve(in.size() + 16);
    for (unsigned char c : in) {
        switch (c) {
            case '"': out += "\\\""; break;
            case '\\': out += "\\\\"; break;
            case '\b': out += "\\b"; break;
            case '\f': out += "\\f"; break;
            case '\n': out += "\\n"; break;
            case '\r': out += "\\r"; break;
            case '\t': out += "\\t"; break;
            default:
                if (c < 0x20) {
                    char buf[8];
                    std::snprintf(buf, sizeof(buf), "\\u%04x", c);
                    out += buf;
                } else {
                    out += static_cast<char>(c);
                }
        }
    }
    return out;
}

std::string sanitize_path_segment(const std::string& s) {
    std::string out;
    out.reserve(s.size());
    for (unsigned char c : s) {
        if (std::isalnum(c) || c == '_' || c == '-' || c == '.' || c == '/') {
            out += static_cast<char>(c);
        } else {
            out += '_';
        }
    }
    // Strip path traversal
    std::string clean;
    size_t pos = 0;
    while (pos <= out.size()) {
        size_t slash = out.find('/', pos);
        std::string seg = (slash == std::string::npos) ? out.substr(pos) : out.substr(pos, slash - pos);
        if (!seg.empty() && seg != "." && seg != "..") {
            if (!clean.empty()) clean += '/';
            clean += seg;
        }
        if (slash == std::string::npos) break;
        pos = slash + 1;
    }
    return clean;
}

std::string read_env_or_dotenv(const std::string& key) {
    const char* env_val = std::getenv(key.c_str());
    if (env_val && *env_val) {
        return std::string(env_val);
    }
    std::ifstream env_file(".env");
    std::string line;
    std::string prefix = key + "=";
    while (std::getline(env_file, line)) {
        if (line.rfind(prefix, 0) == 0) {
            std::string val = line.substr(prefix.size());
            if (!val.empty() && val.back() == '\r') val.pop_back();
            if (val.size() >= 2 &&
                ((val.front() == '"' && val.back() == '"') ||
                 (val.front() == '\'' && val.back() == '\''))) {
                val = val.substr(1, val.length() - 2);
            }
            return val;
        }
    }
    return "";
}

std::string make_temp_filename(const std::string& prefix, const std::string& ext) {
    std::random_device rd;
    std::mt19937_64 gen(rd());
    std::uniform_int_distribution<uint64_t> dist;
    std::stringstream ss;
#if defined(_WIN32) || defined(_WIN64)
    const char* tmp = std::getenv("TEMP");
    ss << (tmp ? tmp : ".") << "\\" << prefix << "_" << std::hex << dist(gen) << ext;
#else
    ss << "/tmp/" << prefix << "_" << std::hex << dist(gen) << ext;
#endif
    return ss.str();
}

} // namespace

std::string GDriveClient::base64_encode(const std::string& in) {
    std::string out;
    int val = 0, valb = -6;
    for (uint8_t c : in) {
        val = (val << 8) + c;
        valb += 8;
        while (valb >= 0) {
            out.push_back(B64_CHARS[(val >> valb) & 0x3F]);
            valb -= 6;
        }
    }
    if (valb > -6) out.push_back(B64_CHARS[((val << 8) >> (valb + 8)) & 0x3F]);
    while (out.size() % 4) out.push_back('=');
    return out;
}

GDriveClient::GDriveClient(std::string webhook_url)
    : m_webhook_url(std::move(webhook_url)) {
    if (m_webhook_url.empty()) {
        // Security: never fall back to a hardcoded anonymous webhook URL.
        m_webhook_url = read_env_or_dotenv("GDRIVE_WEBHOOK_URL");
    }
}

std::string GDriveClient::build_partition_folder(const std::string& source_code) {
    auto now = std::chrono::system_clock::now();
    auto in_time = std::chrono::system_clock::to_time_t(now);
    struct tm tm_buf;
#if defined(_WIN32) || defined(_WIN64)
    gmtime_s(&tm_buf, &in_time);
#else
    gmtime_r(&in_time, &tm_buf);
#endif
    std::stringstream ss;
    ss << "dharti/raw/" << sanitize_path_segment(source_code) << "/"
       << std::put_time(&tm_buf, "%Y/%m/%d");
    return ss.str();
}

std::string GDriveClient::build_evidence_folder(const std::string& category) {
    return "dharti/evidence/" + sanitize_path_segment(category);
}

GDriveUploadResult GDriveClient::upload_raw_snapshot(
    const std::string& source_code,
    const std::string& filename,
    const std::string& content,
    const std::string& mime_type,
    const std::string& explicit_folder
) {
    GDriveUploadResult res;
    res.filename = filename;
    res.file_size = content.size();
    res.sha256 = utils::SHA256::hash_string(content);
    res.folder_path = explicit_folder.empty()
        ? build_partition_folder(source_code)
        : sanitize_path_segment(explicit_folder);

    if (m_webhook_url.empty()) {
        res.success = false;
        res.error_message = "GDRIVE_WEBHOOK_URL is not configured. Refusing unconfigured upload.";
        return res;
    }

    if (!is_safe_https_url(m_webhook_url)) {
        res.success = false;
        res.error_message = "Invalid GDRIVE_WEBHOOK_URL: only strictly sanitized https:// URLs are permitted.";
        return res;
    }

    std::string vault_secret = read_env_or_dotenv("DHARTI_VAULT_SECRET");
    if (vault_secret.size() < 16) {
        res.success = false;
        res.error_message = "DHARTI_VAULT_SECRET must be set (min 16 chars) to authenticate vault webhook uploads.";
        return res;
    }

    std::string b64_content = base64_encode(content);
    std::string temp_payload_file = make_temp_filename("dharti_gdrive_payload", ".json");

    {
        std::ofstream req_out(temp_payload_file, std::ios::binary);
        req_out << "{\n"
                << "  \"auth_token\": \"" << json_escape(vault_secret) << "\",\n"
                << "  \"root_folder\": \"dharti\",\n"
                << "  \"folder_path\": \"" << json_escape(res.folder_path) << "\",\n"
                << "  \"folder_name\": \"" << json_escape(res.folder_path) << "\",\n"
                << "  \"file_name\": \"" << json_escape(filename) << "\",\n"
                << "  \"mime_type\": \"" << json_escape(mime_type) << "\",\n"
                << "  \"sha256\": \"" << json_escape(res.sha256) << "\",\n"
                << "  \"file_base64\": \"" << b64_content << "\",\n"
                << "  \"description\": \"Vault: " << json_escape(res.folder_path)
                << " | SHA256: " << json_escape(res.sha256) << "\"\n"
                << "}";
    }

    std::string response_str;
#if defined(_WIN32) || defined(_WIN64)
    // URL and temp path are strictly validated against shell metacharacters.
    std::string cmd = "curl.exe -sS --max-time 30 -L -H \"Content-Type: application/json\" --data-binary \"@" +
                      temp_payload_file + "\" \"" + m_webhook_url + "\"";
    FILE* pipe = _popen(cmd.c_str(), "r");
    if (!pipe) {
        res.success = false;
        res.error_message = "Failed to execute curl uploader process";
        std::remove(temp_payload_file.c_str());
        return res;
    }
    std::array<char, 512> buffer;
    while (fgets(buffer.data(), buffer.size(), pipe) != nullptr) {
        response_str += buffer.data();
    }
    _pclose(pipe);
#else
    // POSIX: execvp with explicit argv array eliminates shell command injection completely.
    int pipefd[2];
    if (pipe(pipefd) != 0) {
        res.success = false;
        res.error_message = "Failed to create pipe for curl uploader";
        std::remove(temp_payload_file.c_str());
        return res;
    }
    pid_t pid = fork();
    if (pid == 0) {
        dup2(pipefd[1], STDOUT_FILENO);
        close(pipefd[0]);
        close(pipefd[1]);
        std::string data_arg = "@" + temp_payload_file;
        char* const argv[] = {
            const_cast<char*>("curl"),
            const_cast<char*>("-sS"),
            const_cast<char*>("--max-time"),
            const_cast<char*>("30"),
            const_cast<char*>("-L"),
            const_cast<char*>("-H"),
            const_cast<char*>("Content-Type: application/json"),
            const_cast<char*>("--data-binary"),
            const_cast<char*>(data_arg.c_str()),
            const_cast<char*>(m_webhook_url.c_str()),
            nullptr
        };
        execvp("curl", argv);
        _exit(127);
    } else if (pid > 0) {
        close(pipefd[1]);
        std::array<char, 512> buffer;
        ssize_t n;
        while ((n = read(pipefd[0], buffer.data(), buffer.size())) > 0) {
            response_str.append(buffer.data(), static_cast<size_t>(n));
        }
        close(pipefd[0]);
        int status = 0;
        waitpid(pid, &status, 0);
    } else {
        close(pipefd[0]);
        close(pipefd[1]);
        res.success = false;
        res.error_message = "Failed to fork curl uploader process";
        std::remove(temp_payload_file.c_str());
        return res;
    }
#endif
    std::remove(temp_payload_file.c_str());

    auto find_json_val = [](const std::string& json, const std::string& key) -> std::string {
        std::string search = "\"" + key + "\":";
        size_t pos = json.find(search);
        if (pos == std::string::npos) {
            search = "\"" + key + "\" :";
            pos = json.find(search);
        }
        if (pos == std::string::npos) return "";

        size_t quote_start = json.find("\"", pos + search.length());
        if (quote_start == std::string::npos) return "";
        size_t quote_end = json.find("\"", quote_start + 1);
        if (quote_end == std::string::npos) return "";
        return json.substr(quote_start + 1, quote_end - quote_start - 1);
    };

    std::string status = find_json_val(response_str, "status");
    std::transform(status.begin(), status.end(), status.begin(), ::toupper);
    std::string file_id = find_json_val(response_str, "file_id");
    std::string web_link = find_json_val(response_str, "web_link");

    if (status == "SUCCESS" && !file_id.empty()) {
        res.success = true;
        res.file_id = file_id;
        res.web_link = web_link;
    } else {
        res.success = false;
        res.error_message = response_str.empty() ? "Empty response from Drive webhook" : response_str;
    }

    return res;
}

} // namespace storage
} // namespace dharti
