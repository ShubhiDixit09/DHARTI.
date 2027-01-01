package gov.in.morth.dharti;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.webkit.ConsoleMessage;
import android.webkit.GeolocationPermissions;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.ProgressBar;

import java.io.IOException;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * DHARTI Android app: a WebView on the DHARTI server.
 *
 * The page is opened at the server's own address. Screens, scripts and pictures come from the copy
 * inside the app, so the app opens without signal. Everything under /api/ goes to the server. Because
 * both share one address, sign-in works as it does in a browser.
 */
public class MainActivity extends Activity {

    private static final String TAG = "DHARTI";
    private static final Uri SERVER = Uri.parse(BuildConfig.SERVER_URL);
    private static final String LOCATION = android.Manifest.permission.ACCESS_FINE_LOCATION;
    private static final int LOCATION_REQUEST = 1001;
    private static final int FILE_REQUEST = 1002;

    private static final Map<String, String> MIME_TYPES = new HashMap<>();
    static {
        MIME_TYPES.put("html", "text/html");
        MIME_TYPES.put("css", "text/css");
        MIME_TYPES.put("js", "application/javascript");
        MIME_TYPES.put("json", "application/json");
        MIME_TYPES.put("png", "image/png");
        MIME_TYPES.put("jpg", "image/jpeg");
        MIME_TYPES.put("jpeg", "image/jpeg");
        MIME_TYPES.put("svg", "image/svg+xml");
        MIME_TYPES.put("ico", "image/x-icon");
        MIME_TYPES.put("woff2", "font/woff2");
        MIME_TYPES.put("woff", "font/woff");
        MIME_TYPES.put("ttf", "font/ttf");
        MIME_TYPES.put("pdf", "application/pdf");
    }

    private WebView webView;
    private ProgressBar progressBar;
    private ValueCallback<Uri[]> chosenFiles;
    private GeolocationPermissions.Callback locationAnswer;
    private String locationOrigin;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);
        webView = findViewById(R.id.webview);
        progressBar = findViewById(R.id.progressBar);
        configureWebView();
        webView.loadUrl(BuildConfig.SERVER_URL + "/index.html");
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebView() {
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setUseWideViewPort(true);
        settings.setSupportZoom(false);
        settings.setTextZoom(100);
        settings.setUserAgentString(settings.getUserAgentString() + " DHARTI_NATIVE_APP/" + BuildConfig.VERSION_NAME);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setHorizontalScrollBarEnabled(false);

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int progress) {
                progressBar.setVisibility(progress < 100 ? View.VISIBLE : View.GONE);
                progressBar.setProgress(progress);
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage message) {
                if (message.messageLevel() == ConsoleMessage.MessageLevel.ERROR) {
                    Log.e(TAG, message.message() + " (" + message.sourceId() + ":" + message.lineNumber() + ")");
                }
                return true;
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                if (!isServer(Uri.parse(origin))) {
                    callback.invoke(origin, false, false);
                } else if (checkSelfPermission(LOCATION) == PackageManager.PERMISSION_GRANTED) {
                    callback.invoke(origin, true, false);
                } else {
                    // Asked when a survey needs it. The page waits for the person's answer.
                    locationOrigin = origin;
                    locationAnswer = callback;
                    requestPermissions(
                        new String[]{LOCATION, android.Manifest.permission.ACCESS_COARSE_LOCATION}, LOCATION_REQUEST);
                }
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (chosenFiles != null) {
                    chosenFiles.onReceiveValue(null);
                }
                chosenFiles = callback;
                try {
                    startActivityForResult(params.createIntent(), FILE_REQUEST);
                    return true;
                } catch (ActivityNotFoundException e) {
                    chosenFiles = null;
                    return false;
                }
            }
        });

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return "GET".equals(request.getMethod()) ? bundledFile(request.getUrl()) : null;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (isServer(request.getUrl())) {
                    return false;
                }
                if (request.isForMainFrame()) {
                    openOutside(request.getUrl());
                }
                return true;
            }
        });
    }

    private static boolean isServer(Uri uri) {
        return SERVER.getScheme().equalsIgnoreCase(uri.getScheme())
            && SERVER.getHost().equalsIgnoreCase(uri.getHost())
            && SERVER.getPort() == uri.getPort();
    }

    /** The app's own copy of a screen file, or null to fetch it from the server. */
    private WebResourceResponse bundledFile(Uri uri) {
        String path = uri.getPath();
        if (!isServer(uri) || path == null || path.startsWith("/api/")) {
            return null;
        }
        String name = path.equals("/") ? "index.html" : path.substring(1);
        String type = MIME_TYPES.get(name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT));
        if (type == null) {
            return null;
        }
        try {
            WebResourceResponse response = new WebResourceResponse(type, "UTF-8", getAssets().open("www/" + name));
            response.setResponseHeaders(Collections.singletonMap("Cache-Control", "no-cache"));
            return response;
        } catch (IOException e) {
            return null;
        }
    }

    private void openOutside(Uri uri) {
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        if (!scheme.equals("https") && !scheme.equals("http") && !scheme.equals("tel") && !scheme.equals("mailto")) {
            return;
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException e) {
            Log.w(TAG, "No app can open this link.");
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == LOCATION_REQUEST && locationAnswer != null) {
            boolean granted = checkSelfPermission(LOCATION) == PackageManager.PERMISSION_GRANTED;
            locationAnswer.invoke(locationOrigin, granted, false);
            locationAnswer = null;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_REQUEST && chosenFiles != null) {
            chosenFiles.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            chosenFiles = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        webView.destroy();
        super.onDestroy();
    }
}
