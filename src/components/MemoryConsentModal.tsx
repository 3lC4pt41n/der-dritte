// ============================================================
// DER DRITTE – R6: Memory Consent Modal
// ============================================================
// Allows users to opt-in/out of cross-session memory and
// to object to safety memory storage (DSGVO Art. 21).
// Shown from SettingsScreen. Updates `profiles.memory_consent`
// and `profiles.safety_memory_objection` via Supabase.
// ============================================================

import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Switch, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { track } from '../lib/analytics';

interface MemoryConsentModalProps {
  visible: boolean;
  onClose: () => void;
}

const MemoryConsentModal: React.FC<MemoryConsentModalProps> = ({ visible, onClose }) => {
  const { t } = useTranslation();
  const [memoryConsent, setMemoryConsent] = useState(false);
  const [safetyObjection, setSafetyObjection] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadConsentState = useCallback(async () => {
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase.from('profiles').select('memory_consent, safety_memory_objection').eq('id', user.id).maybeSingle();

      if (data) {
        setMemoryConsent(data.memory_consent === true);
        setSafetyObjection(data.safety_memory_objection === true);
      }
    } catch (err) {
      console.error('Failed to load memory consent state:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      loadConsentState();
    }
  }, [visible, loadConsentState]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from('profiles')
        .update({
          memory_consent: memoryConsent,
          safety_memory_objection: safetyObjection,
        })
        .eq('id', user.id);

      if (error) throw error;

      track('memory_consent_updated', {
        memory_consent: memoryConsent,
        safety_objection: safetyObjection,
      });

      // If user withdraws consent, trigger memory deletion
      if (!memoryConsent) {
        await supabase.rpc('delete_user_memory');
        track('memory_deleted_via_consent_withdrawal');
      }

      onClose();
    } catch (err) {
      console.error('Failed to save memory consent:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <Text style={styles.title}>{t('memoryConsent.title')}</Text>
          <Text style={styles.description}>{t('memoryConsent.description')}</Text>

          {loading ? (
            <ActivityIndicator style={styles.loader} color="#6B8E7B" />
          ) : (
            <>
              {/* Memory Consent Toggle */}
              <View style={styles.toggleRow}>
                <View style={styles.toggleTextContainer}>
                  <Text style={styles.toggleLabel}>{t('memoryConsent.consentLabel')}</Text>
                  <Text style={styles.toggleHint}>{t('memoryConsent.consentHint')}</Text>
                </View>
                <Switch
                  testID="memory-consent-toggle"
                  value={memoryConsent}
                  onValueChange={setMemoryConsent}
                  trackColor={{ false: '#D1D1D1', true: '#6B8E7B' }}
                  thumbColor="#FFFFFF"
                  accessibilityLabel={t('memoryConsent.consentLabel')}
                />
              </View>

              {/* Safety Memory Objection Toggle */}
              <View style={styles.toggleRow}>
                <View style={styles.toggleTextContainer}>
                  <Text style={styles.toggleLabel}>{t('memoryConsent.safetyLabel')}</Text>
                  <Text style={styles.toggleHint}>{t('memoryConsent.safetyHint')}</Text>
                </View>
                <Switch
                  testID="safety-objection-toggle"
                  value={safetyObjection}
                  onValueChange={setSafetyObjection}
                  trackColor={{ false: '#D1D1D1', true: '#C85A54' }}
                  thumbColor="#FFFFFF"
                  accessibilityLabel={t('memoryConsent.safetyLabel')}
                />
              </View>

              {/* Info box */}
              <View style={styles.infoBox}>
                <Text style={styles.infoText}>{t('memoryConsent.infoText')}</Text>
              </View>

              {/* Actions */}
              <View style={styles.actions}>
                <TouchableOpacity style={styles.cancelButton} onPress={onClose} activeOpacity={0.7}>
                  <Text style={styles.cancelText}>{t('common.cancel')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  testID="memory-consent-save"
                  style={styles.saveButton}
                  onPress={handleSave}
                  disabled={saving}
                  activeOpacity={0.7}
                >
                  {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveText}>{t('common.save')}</Text>}
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modal: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: 40,
    maxHeight: '80%',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2D2D2D',
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: '#6B6B6B',
    lineHeight: 20,
    marginBottom: 24,
  },
  loader: {
    marginVertical: 40,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0EDE8',
  },
  toggleTextContainer: {
    flex: 1,
    marginRight: 16,
  },
  toggleLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2D2D2D',
    marginBottom: 4,
  },
  toggleHint: {
    fontSize: 13,
    color: '#8B8B8B',
    lineHeight: 18,
  },
  infoBox: {
    backgroundColor: '#F8F7F4',
    borderRadius: 8,
    padding: 14,
    marginTop: 20,
    marginBottom: 24,
  },
  infoText: {
    fontSize: 12,
    color: '#6B6B6B',
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E8E5E0',
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B6B6B',
  },
  saveButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    backgroundColor: '#6B8E7B',
    alignItems: 'center',
  },
  saveText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});

export default MemoryConsentModal;
