import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Download, Folder, Trash2 } from 'lucide-react-native';
import api, { buildAuthenticatedUrl } from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../constants/theme';
import ModuleHeader from '../../components/common/SearchFilterBar';
import { DocumentViewerModal, FileUploadWebModal } from '../../components/common/DocumentViewerModal';
import RecordActions from '../../components/common/RecordActions';
import Modal from '../../components/common/Modal';
import { InputField, PrimaryButton, SelectField } from '../../components/common/FormControls';
import { notify } from '../../components/common/Toast';

export const DocumentsHubScreen: React.FC = () => {
  const { isSuperAdmin, hasPermission } = useAuth();
  const canDeleteDoc = isSuperAdmin || hasPermission('documents', 'delete');
  const [documents, setDocuments] = useState<any[]>([]);
  const [foldersData, setFoldersData] = useState<any>({
    folders: [],
    totalCount: 0,
    storageUsedGB: '0.00',
    storageLimitGB: 50,
  });
  const [selectedFolder, setSelectedFolder] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [entities, setEntities] = useState<{
    exports: any[];
    imports: any[];
    purchases: any[];
    shipments: any[];
    trips: any[];
  }>({ exports: [], imports: [], purchases: [], shipments: [], trips: [] });

  const [metaModalOpen, setMetaModalOpen] = useState(false);
  const [uploadPickerOpen, setUploadPickerOpen] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docTypeId, setDocTypeId] = useState('');
  const [linkEntityType, setLinkEntityType] = useState('export');
  const [linkEntityId, setLinkEntityId] = useState('');

  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [viewerTitle, setViewerTitle] = useState('');

  const fetchAll = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const params: any = { search };
      if (selectedFolder !== 'all') params.document_type_id = selectedFolder;
      const [fRes, dRes] = await Promise.all([
        api.get('/documents/folders'),
        api.get('/documents', { params }),
      ]);
      if (fRes.data?.success) {
        setFoldersData(fRes.data.data);
        const firstId = fRes.data.data?.folders?.[0]?.id;
        if (firstId) setDocTypeId((prev) => prev || String(firstId));
      }
      if (dRes.data?.success) setDocuments(dRes.data.data || []);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load documents');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, selectedFolder]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    Promise.all([
      api.get('/exports'),
      api.get('/imports'),
      api.get('/purchases'),
      api.get('/shipments'),
      api.get('/trips'),
    ])
      .then(([ex, im, po, shp, tr]) => {
        setEntities({
          exports: ex.data?.data || [],
          imports: im.data?.data || [],
          purchases: po.data?.data || [],
          shipments: shp.data?.data || [],
          trips: tr.data?.data || [],
        });
      })
      .catch(() => {});
  }, []);

  const handleDelete = (doc: any) => {
    Alert.alert('Delete Document', `Delete "${doc.title || doc.file_name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/documents/${doc.id}`);
            notify.success('Document deleted');
            fetchAll(true);
          } catch (err: any) {
            notify.error(err?.response?.data?.message || 'Delete failed');
          }
        },
      },
    ]);
  };

  const linkOptions =
    linkEntityType === 'export'
      ? entities.exports.map((o) => ({ label: o.export_no, value: String(o.id) }))
      : linkEntityType === 'import'
        ? entities.imports.map((o) => ({ label: o.import_no, value: String(o.id) }))
        : linkEntityType === 'po'
          ? entities.purchases.map((o) => ({ label: o.po_no, value: String(o.id) }))
          : linkEntityType === 'trip'
            ? entities.trips.map((o) => ({ label: o.trip_no, value: String(o.id) }))
            : entities.shipments.map((o) => ({ label: o.shipment_no, value: String(o.id) }));

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchAll(true);
            }}
          />
        }
      >
        <ModuleHeader
          title="Document Vault & Uploads"
          subtitle={`Total Files: ${foldersData.totalCount ?? documents.length} · Storage: ${foldersData.storageUsedGB ?? '0'} / ${foldersData.storageLimitGB ?? 50} GB`}
          icon={<Folder size={18} color={COLORS.brand600} />}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search document title or file name..."
          primaryActionLabel="Upload Doc"
          onPrimaryAction={() => setMetaModalOpen(true)}
          onRefresh={() => fetchAll()}
          filters={[
            {
              label: 'Folder',
              value: selectedFolder,
              onChange: setSelectedFolder,
              options: [
                { label: `All (${foldersData.totalCount ?? documents.length})`, value: 'all' },
                ...(foldersData.folders || []).map((f: any) => ({
                  label: `${f.name} (${f.count ?? 0})`,
                  value: String(f.id),
                })),
              ],
            },
          ]}
        />

        {loading ? (
          <ActivityIndicator style={{ marginTop: 30 }} color={COLORS.brand600} />
        ) : documents.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No documents found in this folder.</Text>
          </View>
        ) : (
          documents.map((doc) => (
            <View key={doc.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{doc.title || doc.file_name}</Text>
                  <Text style={styles.meta}>
                    {doc.document_type_name || 'Document'} ·{' '}
                    {doc.order_ref || (doc.entity_type ? `${doc.entity_type} #${doc.entity_id}` : 'General')}
                    {doc.party_name ? ` · ${doc.party_name}` : ''}
                  </Text>
                  <Text style={styles.meta}>
                    {doc.size_bytes ? `${Math.max(1, Math.round(Number(doc.size_bytes) / 1024))} KB` : ''}
                    {doc.uploaded_by_name || doc.uploader_cha_name
                      ? ` · By ${doc.uploader_cha_name || doc.uploaded_by_name}`
                      : ''}
                    {doc.uploaded_at ? ` · ${String(doc.uploaded_at).slice(0, 10)}` : ''}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => {
                    setViewerTitle(doc.title || doc.file_name);
                    setViewerUrl(buildAuthenticatedUrl(`/documents/${doc.id}/download`));
                  }}
                  style={styles.dlBtn}
                >
                  <Download size={13} color={COLORS.brand700} />
                  <Text style={styles.dlText}>View</Text>
                </TouchableOpacity>
                {canDeleteDoc ? (
                  <TouchableOpacity onPress={() => handleDelete(doc)} style={styles.delBtn}>
                    <Trash2 size={14} color={COLORS.rose600} />
                  </TouchableOpacity>
                ) : null}
              </View>
              <View style={{ paddingTop: 6, alignItems: 'flex-end' }}>
                <RecordActions
                  resource="documents"
                  id={doc.id}
                  name={doc.title || doc.file_name}
                  module="documents"
                  disableDelete
                  onChanged={() => fetchAll(true)}
                />
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <Modal
        isOpen={metaModalOpen}
        onClose={() => setMetaModalOpen(false)}
        title="Prepare Document Upload"
      >
        <InputField
          label="Document Title"
          value={docTitle}
          onChangeText={setDocTitle}
          placeholder="e.g. Bill of Lading - EXP-001"
        />
        <SelectField
          label="Document Folder / Type"
          value={docTypeId}
          options={(foldersData.folders || []).length > 0
            ? foldersData.folders.map((f: any) => ({ label: f.name, value: String(f.id) }))
            : [{ label: 'General Customs Document', value: '1' }]}
          onChange={setDocTypeId}
        />
        <SelectField
          label="Link Record Type"
          value={linkEntityType}
          options={[
            { label: 'Export Order', value: 'export' },
            { label: 'Import Order', value: 'import' },
            { label: 'Purchase Order', value: 'po' },
            { label: 'Shipment', value: 'shipment' },
            { label: 'Trip', value: 'trip' },
          ]}
          onChange={(v) => {
            setLinkEntityType(v);
            setLinkEntityId('');
          }}
        />
        <SelectField
          label="Target Order / Shipment"
          value={linkEntityId}
          options={linkOptions}
          onChange={setLinkEntityId}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setMetaModalOpen(false)} />
          <PrimaryButton
            title="Select File & Upload"
            onPress={() => {
              setMetaModalOpen(false);
              setTimeout(() => setUploadPickerOpen(true), 150);
            }}
          />
        </View>
      </Modal>

      <FileUploadWebModal
        isOpen={uploadPickerOpen}
        onClose={() => setUploadPickerOpen(false)}
        title="Upload Document File"
        uploadPath="/documents/upload"
        extraFields={{
          title: docTitle || undefined,
          document_type_id: docTypeId,
          entity_type:
            linkEntityId && ['export', 'import'].includes(linkEntityType)
              ? `${linkEntityType}_order`
              : linkEntityId
                ? linkEntityType
                : undefined,
          entity_id: linkEntityId || undefined,
        }}
        onUploaded={() => {
          notify.success('Document uploaded to vault');
          setDocTitle('');
          setLinkEntityId('');
          fetchAll(true);
        }}
      />

      <DocumentViewerModal
        isOpen={Boolean(viewerUrl)}
        onClose={() => setViewerUrl(null)}
        title={viewerTitle}
        url={viewerUrl}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.slate50 },
  content: { padding: 12, paddingBottom: 28, gap: 10 },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  emptyText: { fontSize: 12, color: COLORS.slate400 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 14, fontWeight: '900', color: COLORS.slate900 },
  meta: { fontSize: 11, color: COLORS.slate500, marginTop: 2 },
  dlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.brand50,
    borderWidth: 1,
    borderColor: COLORS.brand200,
  },
  dlText: { fontSize: 11, fontWeight: '800', color: COLORS.brand700 },
  delBtn: {
    padding: 7,
    borderRadius: 8,
    backgroundColor: COLORS.rose50,
    borderWidth: 1,
    borderColor: COLORS.rose200,
  },
  modalBtns: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate200,
  },
});

export default DocumentsHubScreen;
