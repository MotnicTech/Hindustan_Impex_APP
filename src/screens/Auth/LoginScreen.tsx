import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Eye, EyeOff, Lock, ShieldCheck, User } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../constants/theme';
import { notify } from '../../components/common/Toast';

export const LoginScreen: React.FC = () => {
  const { login } = useAuth();
  const [emailOrMobile, setEmailOrMobile] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSignIn = async () => {
    setErrorMsg('');
    if (!emailOrMobile.trim() || !password) {
      setErrorMsg('Please enter both Email/Mobile and Password.');
      return;
    }
    try {
      setSubmitting(true);
      const res = await login(emailOrMobile.trim(), password);
      if (!res.success) {
        setErrorMsg(res.message || 'Invalid credentials');
      } else {
        notify.success(`Welcome back, ${res.user?.name || 'User'}`);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            <View style={styles.cardAccentBar} />
            <View style={styles.cardInner}>
              <View style={styles.logoWrap}>
                <View style={styles.logoBadge}>
                  <Image
                    source={require('../../assets/h-logo.png')}
                    style={styles.logo}
                    resizeMode="contain"
                  />
                </View>
              </View>
              <Text style={styles.heading}>HINDUSTAN IMPEX</Text>
              <Text style={styles.subheading}>
                Import-Export, Customs Clearance & Logistics
              </Text>

              {errorMsg ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              ) : null}

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Email or Mobile Number</Text>
                <View style={styles.inputRow}>
                  <User size={16} color={COLORS.accent} />
                  <TextInput
                    value={emailOrMobile}
                    onChangeText={setEmailOrMobile}
                    placeholder="e.g. admin@importexport.com"
                    placeholderTextColor={COLORS.slate400}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    style={styles.input}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Password</Text>
                <View style={styles.inputRow}>
                  <Lock size={16} color={COLORS.accent} />
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Enter your password"
                    placeholderTextColor={COLORS.slate400}
                    secureTextEntry={!showPassword}
                    style={styles.input}
                  />
                  <TouchableOpacity onPress={() => setShowPassword((v) => !v)}>
                    {showPassword ? (
                      <EyeOff size={17} color={COLORS.slate600} />
                    ) : (
                      <Eye size={17} color={COLORS.slate600} />
                    )}
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.signInBtn, submitting && { opacity: 0.65 }]}
                disabled={submitting}
                onPress={handleSignIn}
              >
                {submitting ? (
                  <ActivityIndicator color={COLORS.white} size="small" />
                ) : (
                  <>
                    <ShieldCheck size={17} color={COLORS.white} />
                    <Text style={styles.signInText}>Sign In to Portal</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.slate50,
  },
  flexOne: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: COLORS.slate50,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: COLORS.brand700,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
  },
  cardAccentBar: {
    height: 4,
    backgroundColor: COLORS.accent,
  },
  cardInner: {
    padding: 24,
  },
  logoWrap: {
    alignItems: 'center',
    marginBottom: 12,
  },
  logoBadge: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderRadius: 20,
    padding: 12,
  },
  logo: {
    height: 68,
    width: 68,
  },
  heading: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 1.1,
    color: COLORS.brand700,
    textAlign: 'center',
  },
  subheading: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.accentDark,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 22,
  },
  errorBox: {
    backgroundColor: COLORS.rose50,
    borderWidth: 1,
    borderColor: COLORS.rose200,
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.rose700,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1C1F23',
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderWidth: 1,
    borderColor: COLORS.slate300,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: COLORS.slate50,
  },
  input: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.brand700,
  },
  signInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.brand700,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 8,
  },
  signInText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
});

export default LoginScreen;
