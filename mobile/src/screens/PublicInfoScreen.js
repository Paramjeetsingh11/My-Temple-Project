import React, { useState } from 'react';
import { Pressable, SafeAreaView, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Snackbar } from 'react-native-paper';
import { ArrowLeft, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react-native';
import AnimatedButton from '../components/AnimatedButton';
import { trusteeApplicationService } from '../api/services';
import { COLORS } from '../utils/theme';

const pageCopy = {
  About: {
    title: 'About Tirtha Kshetra',
    body: 'Tirtha Kshetra Digital Platform connects public temple discovery with protected devotee services and governed dashboard workflows for temple institutions.',
  },
  Contact: {
    title: 'Contact',
    body: 'Reach the platform team for onboarding, verification, support, and institutional partnership requests.',
  },
  BecomeTrustee: {
    title: 'Become Trustee',
    body: 'Submit temple and trust details for Super Admin verification. Approval continues through the existing trustee review workflow.',
  },
};

const PublicInfoScreen = ({ route, navigation }) => {
  const page = route.name;
  const content = pageCopy[page] || pageCopy.About;
  const { width } = useWindowDimensions();
  const isWide = width >= 820;
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    templeName: '',
    templeLocation: '',
    trustName: '',
    governmentId: '',
    description: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [snackbar, setSnackbar] = useState({ visible: false, message: '', type: 'default' });

  const updateField = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const submitTrustee = async () => {
    if (!form.fullName || !form.email || !form.phone || !form.templeName || !form.templeLocation) {
      setSnackbar({ visible: true, message: 'Please fill the required trustee details.', type: 'error' });
      return;
    }

    try {
      setSubmitting(true);
      await trusteeApplicationService.submit(form);
      setSnackbar({ visible: true, message: 'Trustee verification request submitted.', type: 'success' });
      setForm({
        fullName: '',
        email: '',
        phone: '',
        templeName: '',
        templeLocation: '',
        trustName: '',
        governmentId: '',
        description: '',
      });
    } catch (err) {
      setSnackbar({
        visible: true,
        message: err?.response?.data?.message || 'Unable to submit trustee request right now.',
        type: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.white }}>
      <ScrollView contentContainerStyle={{ padding: width < 640 ? 18 : 32 }}>
        <View style={{ width: Math.min(width, 1040), maxWidth: '100%', alignSelf: 'center' }}>
          <Pressable onPress={() => navigation.navigate('Landing')} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 32 }}>
            <ArrowLeft size={18} color={COLORS.primary} />
            <Text style={{ color: COLORS.primary, fontWeight: '900', marginLeft: 8 }}>Back to home</Text>
          </Pressable>

          <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 28 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: COLORS.dark, fontSize: 42, lineHeight: 48, fontWeight: '900' }}>{content.title}</Text>
              <Text style={{ color: COLORS.gray, fontSize: 17, lineHeight: 27, marginTop: 14 }}>{content.body}</Text>

              <View style={{ marginTop: 28, gap: 14 }}>
                {[
                  [ShieldCheck, 'Role-based protected access after common login'],
                  [MapPin, 'Temple discovery previews for public visitors'],
                  [Mail, 'Verification support through platform review'],
                  [Phone, 'Operator and trustee workflows remain governed'],
                ].map(([Icon, text]) => (
                  <View key={text} style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{ width: 38, height: 38, borderRadius: 8, backgroundColor: COLORS.amberSoft, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon size={18} color={COLORS.primary} />
                    </View>
                    <Text style={{ color: COLORS.dark, fontWeight: '800', marginLeft: 12, flex: 1 }}>{text}</Text>
                  </View>
                ))}
              </View>
            </View>

            {page === 'BecomeTrustee' ? (
              <View style={{ flex: 1, borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 20 }}>
                <Text style={{ color: COLORS.dark, fontWeight: '900', fontSize: 22, marginBottom: 16 }}>Trustee verification request</Text>
                {[
                  ['fullName', 'Applicant name*'],
                  ['email', 'Email address*'],
                  ['phone', 'Phone number*'],
                  ['templeName', 'Temple name*'],
                  ['templeLocation', 'Temple location*'],
                  ['trustName', 'Trust Name (Optional)'],
                  ['governmentId', 'Government ID (Optional)'],
                ].map(([field, placeholder]) => (
                  <TextInput
                    key={field}
                    value={form[field]}
                    onChangeText={(value) => updateField(field, value)}
                    placeholder={placeholder}
                    keyboardType={field === 'email' ? 'email-address' : field === 'phone' ? 'phone-pad' : 'default'}
                    autoCapitalize={field === 'email' ? 'none' : 'words'}
                    style={{ minHeight: 48, borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, paddingHorizontal: 14, marginBottom: 12, color: COLORS.dark }}
                    placeholderTextColor="#9CA3AF"
                  />
                ))}
                <TextInput
                  value={form.description}
                  onChangeText={(value) => updateField('description', value)}
                  placeholder="Additional verification details"
                  multiline
                  style={{ minHeight: 104, borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 14, marginBottom: 16, color: COLORS.dark, textAlignVertical: 'top' }}
                  placeholderTextColor="#9CA3AF"
                />
                <AnimatedButton title={submitting ? 'Submitting...' : 'Submit Request'} onPress={submitTrustee} variant="primary" disabled={submitting} />
              </View>
            ) : (
              <View style={{ flex: 1, borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 22, backgroundColor: '#FAFAF9' }}>
                <Text style={{ color: COLORS.dark, fontWeight: '900', fontSize: 22 }}>Public access boundary</Text>
                <Text style={{ color: COLORS.gray, lineHeight: 24, marginTop: 10 }}>
                  Visitors can browse platform information, contact details, trustee onboarding, and the common login/register entry point. Devotee services and dashboards remain protected.
                </Text>
                <View style={{ marginTop: 18 }}>
                  <AnimatedButton title="Go to Login" onPress={() => navigation.navigate('Login')} variant="primary" />
                </View>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
      <Snackbar
        visible={snackbar.visible}
        onDismiss={() => setSnackbar({ ...snackbar, visible: false })}
        duration={3000}
        style={{ backgroundColor: snackbar.type === 'error' ? '#EF4444' : '#10B981', borderRadius: 12 }}
      >
        {snackbar.message}
      </Snackbar>
    </SafeAreaView>
  );
};

export default PublicInfoScreen;
