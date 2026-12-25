import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { ExternalLink, FileText } from 'lucide-react-native';
import Modal from './Modal';
import { COLORS } from '../../constants/theme';
import { getMemoryToken, getStoredToken } from '../../services/api/client';
import { getApiBaseUrl, getServerRootUrl } from '../../config/api';
import { notify } from './Toast';

interface DocumentViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  url: string | null;
}

export const DocumentViewerModal: React.FC<DocumentViewerModalProps> = ({
  isOpen,
  onClose,
  title,
  url,
}) => {
  if (!url) return null;

  const isPdf = url.toLowerCase().includes('/pdf') || url.toLowerCase().includes('.pdf') || url.toLowerCase().includes('/download');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} noScroll>
      <View style={styles.viewerWrap}>
        <View style={styles.infoBar}>
          <FileText size={16} color={COLORS.brand700} />
          <Text style={styles.infoText} numberOfLines={2}>
            {url}
          </Text>
          <TouchableOpacity
            style={styles.openExtBtn}
            onPress={() => Linking.openURL(url)}
          >
            <ExternalLink size={14} color={COLORS.white} />
            <Text style={styles.openExtText}>Open / Download</Text>
          </TouchableOpacity>
        </View>
        {isPdf ? (
          <View style={styles.pdfHintBox}>
            <Text style={styles.pdfHintTitle}>PDF / File Preview Ready</Text>
            <Text style={styles.pdfHintSub}>
              Tap Open / Download above to view or save in Android PDF Viewer / Chrome, or wait for embedded render below.
            </Text>
          </View>
        ) : null}
        <View style={styles.webviewBox}>
          <WebView
            source={{ uri: url }}
            style={{ flex: 1 }}
            startInLoadingState
            originWhitelist={['*']}
            allowFileAccess
          />
        </View>
      </View>
    </Modal>
  );
};

interface FileUploadWebModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  uploadPath: string; // e.g. '/documents/upload'
  extraFields?: Record<string, string | number | undefined | null>;
  fieldName?: string;
  onUploaded: (response: any) => void;
}

export const FileUploadWebModal: React.FC<FileUploadWebModalProps> = ({
  isOpen,
  onClose,
  title,
  uploadPath,
  extraFields = {},
  fieldName = 'file',
  onUploaded,
}) => {
  const [token, setToken] = useState<string>(() => getMemoryToken() || '');

  useEffect(() => {
    if (!isOpen) return;
    getStoredToken()
      .then((t) => setToken(t || getMemoryToken() || ''))
      .catch(() => {});
  }, [isOpen]);

  const targetUrl = `${getApiBaseUrl()}${uploadPath.startsWith('/') ? uploadPath : `/${uploadPath}`}`;
  const originUrl = getServerRootUrl();
  const fieldsJson = JSON.stringify(extraFields || {});

  const html = `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  body { font-family: -apple-system, sans-serif; padding: 14px; margin: 0; background: #F7F8F9; color: #1C1F23; }
  .box { background: #fff; border: 2px dashed #F1CFAF; border-radius: 14px; padding: 18px; text-align: center; }
  .title { font-weight: 800; font-size: 14px; color: #1C1F23; margin-bottom: 6px; }
  .sub { font-size: 11px; color: #646B73; margin-bottom: 10px; }
  input[type=file] { width: 100%; margin: 10px 0 14px; font-size: 13px; color: #1C1F23; }
  button { background: #1C1F23; color: #fff; border: none; border-radius: 10px; padding: 12px 18px; font-weight: 800; font-size: 14px; width: 100%; }
  button:disabled { opacity: 0.5; }
  #msg { margin-top: 10px; font-size: 12px; font-weight: 700; word-break: break-word; }
</style>
</head>
<body>
  <div class="box">
    <div class="title">Select File from Phone</div>
    <div class="sub" id="fileInfo">PDF, Photo (JPG/PNG), or Excel/Doc (max 25 MB)</div>
    <input id="f" type="file" onchange="onFilePick()" />
    <button id="btn" onclick="doUpload()">Upload File</button>
    <div id="msg"></div>
  </div>
<script>
  const TARGET = ${JSON.stringify(targetUrl)};
  const TOKEN = ${JSON.stringify(token)};
  const FIELD = ${JSON.stringify(fieldName)};
  const EXTRA = ${fieldsJson};
  function onFilePick() {
    const inp = document.getElementById('f');
    const info = document.getElementById('fileInfo');
    const msg = document.getElementById('msg');
    msg.textContent = '';
    if (inp.files && inp.files[0]) {
      const f = inp.files[0];
      const kb = Math.max(1, Math.round((f.size || 0) / 1024));
      info.textContent = f.name + ' (' + kb + ' KB)';
    } else {
      info.textContent = 'PDF, Photo (JPG/PNG), or Excel/Doc (max 25 MB)';
    }
  }
  async function doUpload() {
    const inp = document.getElementById('f');
    const msg = document.getElementById('msg');
    const btn = document.getElementById('btn');
    if (!inp.files || !inp.files[0]) {
      msg.style.color = '#e11d48';
      msg.textContent = 'Please select a file first.';
      return;
    }
    btn.disabled = true;
    msg.style.color = '#C26A2B';
    msg.textContent = 'Uploading file...';
    try {
      const fd = new FormData();
      fd.append(FIELD, inp.files[0]);
      Object.keys(EXTRA).forEach((k) => {
        if (EXTRA[k] !== undefined && EXTRA[k] !== null && EXTRA[k] !== '') {
          fd.append(k, String(EXTRA[k]));
        }
      });
      const res = await fetch(TARGET, {
        method: 'POST',
        headers: TOKEN ? { 'Authorization': 'Bearer ' + TOKEN } : {},
        body: fd
      });
      const rawText = await res.text();
      let data = {};
      try { data = JSON.parse(rawText); } catch (_) {}
      if (!res.ok || !data.success) {
        throw new Error(data.message || ('Upload failed (HTTP ' + res.status + ')'));
      }
      msg.style.color = '#047857';
      msg.textContent = data.message || 'Uploaded successfully';
      window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ ok: true, data }));
    } catch (err) {
      const errMsg = err && err.message ? err.message : 'Upload failed';
      msg.style.color = '#e11d48';
      msg.textContent = errMsg;
      window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ ok: false, message: errMsg }));
    } finally {
      btn.disabled = false;
    }
  }
</script>
</body>
</html>`;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} noScroll>
      <View style={styles.uploadBox}>
        <WebView
          key={`${targetUrl}-${token ? 'auth' : 'noauth'}`}
          source={{ html, baseUrl: originUrl }}
          style={{ flex: 1 }}
          javaScriptEnabled
          domStorageEnabled
          allowFileAccess
          allowContentAccess
          allowFileAccessFromFileURLs
          allowUniversalAccessFromFileURLs
          mixedContentMode="always"
          setSupportMultipleWindows={false}
          originWhitelist={['*']}
          onMessage={(event) => {
            try {
              const payload = JSON.parse(event.nativeEvent.data);
              if (payload.ok) {
                onUploaded(payload.data);
                onClose();
              } else if (payload.message) {
                notify.error(payload.message);
              }
            } catch {
              // ignore non-json message
            }
          }}
        />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  viewerWrap: {
    height: 460,
    gap: 8,
  },
  infoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.slate50,
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  infoText: {
    flex: 1,
    fontSize: 10,
    color: COLORS.slate600,
  },
  openExtBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.brand600,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  openExtText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '800',
  },
  pdfHintBox: {
    backgroundColor: COLORS.brand50,
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.brand200,
  },
  pdfHintTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.brand800,
  },
  pdfHintSub: {
    fontSize: 10,
    color: COLORS.brand700,
    marginTop: 2,
  },
  webviewBox: {
    flex: 1,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  uploadBox: {
    height: 250,
    borderRadius: 10,
    overflow: 'hidden',
  },
});
