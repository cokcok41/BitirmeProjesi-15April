import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  Image,
  Pressable,
  Alert,
  TextInput,
  Modal,
  ActivityIndicator,
  Dimensions,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { SafeAreaView } from "react-native-safe-area-context";

import Layout from "../components/Layout";
import { useFocusEffect } from "@react-navigation/native";
import { useSelector, useDispatch } from "react-redux";
import { setUserDetails, setUser, clearUser } from "../redux/userSlice";
import apiService from "../services/api";
import { showNotificationsIfNewlyUnlocked } from "../utils/achievementNotifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTheme } from "../theme/ThemeContext";
import * as ImagePicker from "expo-image-picker";

const { height: WINDOW_HEIGHT } = Dimensions.get("window");

/** Profil → API `injuries` string dizisi ile birebir eşleşen etiketler (sıra kullanıcıya gösterim için). */
const ILLNESS_OPTIONS = [
  { key: "belFitigi", label: "Bel Fıtığı" },
  { key: "boyunFitigi", label: "Boyun Fıtığı" },
  { key: "dizSakatligi", label: "Diz Sakatlığı" },
  { key: "omuzSakatligi", label: "Omuz Sakatlığı" },
  { key: "ayakBilegiSakatligi", label: "Ayak Bileği Sakatlığı" },
  { key: "bilekDirsekTendiniti", label: "Bilek / Dirsek Tendiniti" },
  { key: "kalcaSakroiliak", label: "Kalça Ağrısı / Sakroiliak" },
  { key: "meniskusBag", label: "Menisküs / Bağ Yaralanması" },
  { key: "skolyozKifoz", label: "Skolyoz / Kifoz" },
  { key: "osteoporoz", label: "Osteoporoz" },
  { key: "kalpDamarAritmi", label: "Kalp-Damar Hastalığı / Aritmi" },
  { key: "astim", label: "Astım" },
  { key: "yuksekTansiyon", label: "Yüksek Tansiyon" },
  { key: "dusukTansiyon", label: "Düşük Tansiyon" },
  { key: "obezlik", label: "Obezlik" },
  { key: "tip2Diyabet", label: "Tip 2 Diyabet" },
  { key: "tiroidHastaligi", label: "Tiroid Hastalığı" },
  { key: "hamilelikLohusalik", label: "Hamilelik / Lohusalık" },
  { key: "epilepsi", label: "Epilepsi" },
  { key: "kronikBobrekKaraciger", label: "Kronik Böbrek / Karaciğer Hastalığı" },
];

function buildIllnessStateFromArray(arr) {
  const set = new Set(Array.isArray(arr) ? arr : []);
  return ILLNESS_OPTIONS.reduce((acc, { key, label }) => {
    acc[key] = set.has(label);
    return acc;
  }, {});
}

function getProfileCommonStyles(COLORS) {
  return StyleSheet.create({
    shadowLight: {
      ...Platform.select({
        ios: {
          shadowColor: COLORS.shadow,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.06,
          shadowRadius: 10,
        },
        android: {
          elevation: 2,
        },
      }),
    },
  });
}

const ProfilePage = ({ navigation }) => {
  const { colors: COLORS, setMode, resolvedMode } = useTheme();
  const styles = useMemo(() => createProfilePageStyles(COLORS), [COLORS]);
  const COMMON_STYLES = useMemo(() => getProfileCommonStyles(COLORS), [COLORS]);

  const dispatch = useDispatch();
  const { user, userDetails } = useSelector((state) => state.user);

  const [illnesses, setIllnesses] = useState(() => buildIllnessStateFromArray([]));

  const [goal, setGoal] = useState("Kilo Alma");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [gender, setGender] = useState("");
  const [age, setAge] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [userData, setUserData] = useState(null);

  const [goalModal, setGoalModal] = useState(false);
  const [illnessModal, setIllnessModal] = useState(false);
  const [genderModal, setGenderModal] = useState(false);
  const [subLoading, setSubLoading] = useState(false);
  const [achievementLevel, setAchievementLevel] = useState(1);

  const loadAchievementSummary = useCallback(async () => {
    try {
      const res = await apiService.getAchievements();
      showNotificationsIfNewlyUnlocked(res);
      const lvl = res?.data?.summary?.level;
      if (res?.success && typeof lvl === "number" && !Number.isNaN(lvl)) {
        setAchievementLevel(lvl);
      }
    } catch {
      /* sessiz */
    }
  }, []);

  useEffect(() => {
    loadUserData();
  }, [user]);

  useEffect(() => {
    if (user?.id) loadUserDetails();
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      if (user?.id) loadAchievementSummary();
    }, [user?.id, loadAchievementSummary])
  );

  const loadUserData = async () => {
    try {
      if (user) {
        setUserData(user);
        return;
      }
      const userString = await AsyncStorage.getItem("user");
      if (userString) {
        const parsedUser = JSON.parse(userString);
        setUserData(parsedUser);
      }
    } catch (error) {
      console.error("Kullanıcı bilgileri yüklenirken hata:", error);
    }
  };

  const loadUserDetails = async () => {
    try {
      const response = await apiService.getUserDetails();
      if (response.success && response.data) {
        const d = response.data;
        dispatch(setUserDetails(d));
        const storedRaw = await AsyncStorage.getItem("user");
        const stored = storedRaw ? JSON.parse(storedRaw) : {};
        dispatch(
          setUser({
            ...stored,
            ...user,
            isPro: d.isPro,
            membershipTier: d.membershipTier,
            proExpiresAt: d.proExpiresAt,
          })
        );
        setUserData((prev) => ({
          ...(prev || {}),
          isPro: d.isPro,
          membershipTier: d.membershipTier,
          proExpiresAt: d.proExpiresAt,
        }));
        setHeight(d.height?.toString() || "");
        setWeight(d.weight?.toString() || "");
        setGoal(d.goal || "Kilo Alma");
        setGender(d.gender || "");
        setAge(d.age != null ? String(d.age) : "");

        if (d.injuries != null) {
          setIllnesses(buildIllnessStateFromArray(d.injuries));
        }
      }
    } catch (err) {
      console.error("User details hatası:", err);
    }
  };

  const handleSubscribePro = () => {
    Alert.alert(
      "Pro üyelik",
      "Aylık 100 ₺. Şu an gerçek ödeme bağlantısı yok; onayladığında hesabına 30 günlük Pro tanımlanır (AI video form analizi).",
      [
        { text: "İptal", style: "cancel" },
        {
          text: "Pro’ya geç",
          onPress: async () => {
            setSubLoading(true);
            try {
              const r = await apiService.subscribePro();
              if (r.success && r.data) {
                dispatch(setUser({ ...(user || {}), ...r.data }));
                setUserData((prev) => ({ ...(prev || {}), ...r.data }));
                await loadUserDetails();
                showNotificationsIfNewlyUnlocked(r);
                Alert.alert("Tamam", r.message || "Pro üyeliğin etkin.");
                loadAchievementSummary();
              } else {
                Alert.alert("Hata", r.message || "İşlem tamamlanamadı.");
              }
            } catch (e) {
              Alert.alert("Hata", e?.message || "İşlem başarısız.");
            } finally {
              setSubLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleCancelPro = () => {
    Alert.alert(
      "Pro üyeliğini iptal et",
      "Form Puanla ve diğer Pro özellikleri hemen kullanılamaz hale gelir. Ücretsiz üyeliğe dönersin. Devam edilsin mi?",
      [
        { text: "Vazgeç", style: "cancel" },
        {
          text: "İptal et",
          style: "destructive",
          onPress: async () => {
            setSubLoading(true);
            try {
              const r = await apiService.cancelProSubscription();
              if (r.success && r.data) {
                dispatch(setUser({ ...(user || {}), ...r.data }));
                setUserData((prev) => ({ ...(prev || {}), ...r.data }));
                await loadUserDetails();
                Alert.alert("Tamam", r.message || "Pro üyeliğin iptal edildi.");
                loadAchievementSummary();
              } else {
                Alert.alert("Hata", r.message || "İşlem tamamlanamadı.");
              }
            } catch (e) {
              Alert.alert("Hata", e?.message || "İşlem başarısız.");
            } finally {
              setSubLoading(false);
            }
          },
        },
      ]
    );
  };

  const formatProExpiry = (iso) => {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
    } catch {
      return "";
    }
  };

  const isProMember = !!(userData?.isPro ?? user?.isPro);

  const toggleIllness = (key) => setIllnesses((prev) => ({ ...prev, [key]: !prev[key] }));

  const getHealthStatus = () => {
    const list = ILLNESS_OPTIONS.filter(({ key }) => illnesses[key]).map(({ label }) => label);
    return list.length ? list.join(", ") : "Belirtilmemiş";
  };

  const getInjuriesArray = () =>
    ILLNESS_OPTIONS.filter(({ key }) => illnesses[key]).map(({ label }) => label);

  const handleSaveProfile = async () => {
    if (!height || !weight) return Alert.alert("Hata", "Boy ve kilo girmeniz gerekli.");
    setIsLoading(true);
    try {
      const detailsData = {
        height: parseInt(height),
        weight: parseFloat(weight),
        injuries: getInjuriesArray(),
        goal: goal.trim(),
        gender: gender.trim() || undefined,
        age: age.trim() ? parseInt(age, 10) : undefined,
      };
      const response = await apiService.updateUserDetails(detailsData);
      if (response.success) {
        dispatch(setUserDetails(response.data));
        showNotificationsIfNewlyUnlocked(response);
        Alert.alert("Başarılı", "Profiliniz güncellendi!");
        loadAchievementSummary();
      }
    } catch (err) {
      console.error("Profil kaydetme hatası:", err);
      Alert.alert("Hata", "Kaydedilirken bir sorun oluştu.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert("Çıkış Yap", "Hesabınızdan çıkış yapmak istiyor musunuz?", [
      { text: "İptal", style: "cancel" },
      { text: "Çıkış", style: "destructive", onPress: async () => {
          await apiService.logout();
          dispatch(clearUser());
      }},
    ]);
  };

  const handlePickAvatar = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("İzin gerekli", "Galeriden fotoğraf seçmek için medya erişimine izin verin.");
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.55,
        base64: true,
      });
      if (picked.canceled) return;
      const asset = picked.assets?.[0];
      if (!asset?.base64) {
        Alert.alert("Hata", "Görsel okunamadı. Başka bir fotoğraf deneyin.");
        return;
      }
      const mime = asset.mimeType && asset.mimeType.startsWith("image/") ? asset.mimeType : "image/jpeg";
      const dataUrl = `data:${mime};base64,${asset.base64}`;
      setAvatarUploading(true);
      const res = await apiService.updateProfileAvatar({ avatarDataUrl: dataUrl });
      if (res.success && res.data) {
        const merged = { ...(userData || {}), ...res.data };
        setUserData(merged);
        dispatch(setUser(merged));
        await AsyncStorage.setItem("user", JSON.stringify(merged));
        Alert.alert("Başarılı", "Profil fotoğrafı güncellendi.");
      } else {
        Alert.alert("Hata", res.message || "Sunucu yanıtı beklenmedik.");
      }
    } catch (err) {
      console.error("Avatar yükleme:", err);
      Alert.alert("Hata", err?.message || "Fotoğraf yüklenemedi.");
    } finally {
      setAvatarUploading(false);
    }
  };

  return (
    <Layout>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={true}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {/* 🔝 ÜST BAR */}
            <View style={styles.topBar}>
                <Text style={styles.pageTitle}>Profil</Text>
                <Pressable style={styles.logoutIconButton} onPress={handleLogout}>
                    <Ionicons name="log-out-outline" size={20} color={COLORS.redish} />
                </Pressable>
            </View>

            {/* 👤 PROFİL ALANI */}
            <View style={styles.profileCenterBlock}>
                <Pressable
                  onPress={handlePickAvatar}
                  disabled={avatarUploading}
                  style={({ pressed }) => [{ opacity: pressed || avatarUploading ? 0.85 : 1 }]}
                >
                  <View style={[styles.profileImageWrapper, COMMON_STYLES.shadowLight]}>
                    <Image
                      style={styles.profileImage}
                      source={
                        userData?.avatarDataUrl
                          ? { uri: userData.avatarDataUrl }
                          : require("../../assets/images/profiletabicon.png")
                      }
                    />
                    <View style={styles.editIconBadge}>
                      {avatarUploading ? (
                        <ActivityIndicator size="small" color={COLORS.white} />
                      ) : (
                        <Ionicons name="camera" size={12} color={COLORS.white} />
                      )}
                    </View>
                  </View>
                </Pressable>
                <Text style={styles.nameText} numberOfLines={1}>{userData?.firstName} {userData?.lastName}</Text>
                <Text style={styles.emailText} numberOfLines={1}>{userData?.email}</Text>
                
                <View style={[styles.badgeLight, !isProMember && { backgroundColor: COLORS.bg }]}>
                    <Ionicons
                      name={isProMember ? "star" : "person-outline"}
                      size={10}
                      color={isProMember ? COLORS.primary : COLORS.textLight}
                      style={{ marginRight: 4 }}
                    />
                    <Text style={[styles.badgeTextLight, !isProMember && { color: COLORS.textMain }]}>
                      {isProMember ? "PRO ÜYE" : "Ücretsiz üye"}
                    </Text>
                </View>
                {isProMember && (userData?.proExpiresAt || user?.proExpiresAt) ? (
                  <Text style={styles.proExpiryHint}>
                    Pro bitiş: {formatProExpiry(userData?.proExpiresAt || user?.proExpiresAt)}
                  </Text>
                ) : null}

                {isProMember && (
                  <Pressable
                    style={[styles.cancelProBtn, subLoading && { opacity: 0.7 }]}
                    onPress={handleCancelPro}
                    disabled={subLoading}
                  >
                    <Ionicons name="close-circle-outline" size={18} color={COLORS.redish} style={{ marginRight: 6 }} />
                    <Text style={styles.cancelProBtnText}>Pro üyeliğini iptal et</Text>
                  </Pressable>
                )}

                {/* Üyelik kartı */}
                {!isProMember && (
                  <View style={[styles.membershipCard, COMMON_STYLES.shadowLight]}>
                    <View style={styles.membershipHeader}>
                      <Ionicons name="diamond" size={22} color={COLORS.purple} />
                      <Text style={styles.membershipTitle}>Pro’ya yükselt</Text>
                    </View>
                    <Text style={styles.membershipPrice}>100 ₺ / ay</Text>
                    <Text style={styles.membershipFeat}>• AI ile hareket videosu form analizi (Form Puanla)</Text>
                    <Pressable
                      style={[styles.membershipBtn, subLoading && { opacity: 0.75 }]}
                      onPress={handleSubscribePro}
                      disabled={subLoading}
                    >
                      {subLoading ? (
                        <ActivityIndicator color={COLORS.white} />
                      ) : (
                        <Text style={styles.membershipBtnText}>Pro’yu etkinleştir (demo)</Text>
                      )}
                    </Pressable>
                  </View>
                )}

                <View style={[styles.membershipCard, COMMON_STYLES.shadowLight]}>
                  <View style={styles.membershipHeader}>
                    <Ionicons name="contrast-outline" size={22} color={COLORS.purple} />
                    <Text style={styles.membershipTitle}>Görünüm</Text>
                  </View>
                  <Text style={styles.membershipFeat}>Açık veya koyu tema.</Text>
                  <View style={styles.themeRow}>
                    <Pressable
                      style={[styles.themePill, resolvedMode === "light" && styles.themePillActive]}
                      onPress={() => setMode("light")}
                    >
                      <Text style={[styles.themePillText, resolvedMode === "light" && styles.themePillTextActive]}>
                        Açık
                      </Text>
                    </Pressable>
                    <Pressable
                      style={[styles.themePill, resolvedMode === "dark" && styles.themePillActive]}
                      onPress={() => setMode("dark")}
                    >
                      <Text style={[styles.themePillText, resolvedMode === "dark" && styles.themePillTextActive]}>
                        Koyu
                      </Text>
                    </Pressable>
                  </View>
                </View>

                {/* 🎖️ GELİŞİM KARTI (TIKLANABİLİR) */}
                <Pressable 
                    style={({pressed}) => [styles.progressPreviewCard, COMMON_STYLES.shadowLight, {opacity: pressed ? 0.9 : 1}]}
                    onPress={() => navigation.navigate("AchievementsPage")}
                >
                    <LinearGradient colors={[COLORS.primary, COLORS.purple]} start={{x:0, y:0}} end={{x:1, y:0}} style={styles.progressGradient}>
                        <View style={styles.progressLeft}>
                            <View style={styles.miniLevelBadge}>
                                <Text style={styles.miniLevelText}>{achievementLevel}</Text>
                            </View>
                            <View>
                                <Text style={styles.progressTitle}>Gelişim Seviyesi</Text>
                                <Text style={styles.progressSub}>Başarımları ve görevleri gör</Text>
                            </View>
                        </View>
                        <Ionicons name="chevron-forward" size={18} color={COLORS.white} />
                    </LinearGradient>
                </Pressable>
            </View>

            {/* 🎛️ 3'LÜ FİZİKSEL BİLGİ SATIRI */}
            <View style={styles.metricsRow}>
                <View style={[styles.metricCard, COMMON_STYLES.shadowLight]}>
                    <View style={[styles.metricIconWrap, {backgroundColor: COLORS.primaryLight}]}>
                        <MaterialCommunityIcons name="human-male-height" size={18} color={COLORS.primary} />
                    </View>
                    <TextInput
                      value={height}
                      onChangeText={setHeight}
                      keyboardType="number-pad"
                      style={styles.metricInput}
                      placeholder="180"
                      maxLength={3}
                    />
                    <Text style={styles.metricLabel}>Boy (cm)</Text>
                </View>

                <View style={[styles.metricCard, COMMON_STYLES.shadowLight]}>
                    <View style={[styles.metricIconWrap, {backgroundColor: COLORS.secondaryLight}]}>
                        <MaterialCommunityIcons name="weight-kilogram" size={18} color={COLORS.secondary} />
                    </View>
                    <TextInput
                      value={weight}
                      onChangeText={setWeight}
                      keyboardType="decimal-pad"
                      style={[styles.metricInput, styles.metricInputWide]}
                      placeholder="80"
                      maxLength={6}
                    />
                    <Text style={styles.metricLabel}>Kilo (kg)</Text>
                </View>

                <View style={[styles.metricCard, COMMON_STYLES.shadowLight]}>
                    <View style={[styles.metricIconWrap, {backgroundColor: COLORS.purpleLight}]}>
                        <Ionicons name="calendar" size={16} color={COLORS.purple} />
                    </View>
                    <TextInput value={age} onChangeText={setAge} keyboardType="number-pad" style={styles.metricInput} placeholder="25" maxLength={3} />
                    <Text style={styles.metricLabel}>Yaş</Text>
                </View>
            </View>

            {/* 📋 AYARLAR LİSTESİ */}
            <View style={styles.settingsHeaderWrap}>
                <Text style={styles.sectionTitle}>Kişisel Detaylar</Text>
            </View>
            <View style={[styles.settingsBlock, COMMON_STYLES.shadowLight]}>
                <Pressable style={styles.settingRow} onPress={() => setGenderModal(true)}>
                    <View style={styles.settingLeft}>
                        <View style={[styles.settingIcon, {backgroundColor: COLORS.bg}]}><Ionicons name="person" size={14} color={COLORS.textMain} /></View>
                        <Text style={styles.settingLabel}>Cinsiyet</Text>
                    </View>
                    <View style={styles.settingRight}>
                        <Text style={styles.settingValue}>{gender || "Seçiniz"}</Text>
                        <Ionicons name="chevron-forward" size={14} color={COLORS.textLight} />
                    </View>
                </Pressable>

                <View style={styles.settingDivider} />

                <Pressable style={styles.settingRow} onPress={() => setGoalModal(true)}>
                    <View style={styles.settingLeft}>
                        <View style={[styles.settingIcon, {backgroundColor: COLORS.accentLight}]}><Ionicons name="flag" size={14} color={COLORS.accent} /></View>
                        <Text style={styles.settingLabel}>Hedef</Text>
                    </View>
                    <View style={styles.settingRight}>
                        <Text style={styles.settingValue} numberOfLines={1}>{goal}</Text>
                        <Ionicons name="chevron-forward" size={14} color={COLORS.textLight} />
                    </View>
                </Pressable>

                <View style={styles.settingDivider} />

                <Pressable style={styles.settingRow} onPress={() => setIllnessModal(true)}>
                    <View style={styles.settingLeft}>
                        <View style={[styles.settingIcon, {backgroundColor: COLORS.redishLight}]}><Ionicons name="medkit" size={14} color={COLORS.redish} /></View>
                        <Text style={styles.settingLabel}>Rahatsızlıklar</Text>
                    </View>
                    <View style={styles.settingRight}>
                        <Text style={styles.settingValue} numberOfLines={1}>{getHealthStatus()}</Text>
                        <Ionicons name="chevron-forward" size={14} color={COLORS.textLight} />
                    </View>
                </Pressable>
            </View>

            <View style={styles.bottomAction}>
                <Pressable style={[styles.primaryButton, isLoading && {opacity: 0.7}]} onPress={handleSaveProfile} disabled={isLoading}>
                    {isLoading ? <ActivityIndicator color={COLORS.white} /> : (
                        <LinearGradient colors={[COLORS.primary, COLORS.primaryDark]} start={{x:0, y:0}} end={{x:1, y:0}} style={styles.primaryButtonGradient}>
                            <Ionicons name="checkmark-circle-outline" size={18} color={COLORS.white} />
                            <Text style={styles.primaryButtonText}>DEĞİŞİKLİKLERİ KAYDET</Text>
                        </LinearGradient>
                    )}
                </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {/* MODALLAR */}
      <Modal visible={goalModal} transparent animationType="fade">
          <BlurView intensity={20} tint="light" style={styles.modalOverlay}>
            <View style={[styles.modalContent, COMMON_STYLES.shadowLight]}>
                <Text style={styles.modalTitle}>Hedefini Seç</Text>
                {["Kilo Alma", "Kilo Verme", "Kilo Koruma", "Kas Geliştirme"].map((item) => (
                    <Pressable key={item} style={[styles.modalOption, goal === item && styles.modalOptionSelected]} onPress={() => { setGoal(item); setGoalModal(false); }}>
                        <Text style={[styles.modalOptionText, goal === item && {color: COLORS.primaryDark}]}>{item}</Text>
                        {goal === item && <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />}
                    </Pressable>
                ))}
                <Pressable style={styles.modalCancel} onPress={() => setGoalModal(false)}>
                    <Text style={styles.modalCancelText}>Vazgeç</Text>
                </Pressable>
            </View>
          </BlurView>
      </Modal>

      <Modal visible={genderModal} transparent animationType="fade">
          <BlurView intensity={20} tint="light" style={styles.modalOverlay}>
            <View style={[styles.modalContent, COMMON_STYLES.shadowLight]}>
                <Text style={styles.modalTitle}>Cinsiyet Seçimi</Text>
                {["Erkek", "Kadın", "Diğer"].map((item) => (
                    <Pressable key={item} style={[styles.modalOption, gender === item && styles.modalOptionSelected]} onPress={() => { setGender(item); setGenderModal(false); }}>
                        <Text style={[styles.modalOptionText, gender === item && {color: COLORS.primaryDark}]}>{item}</Text>
                        {gender === item && <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />}
                    </Pressable>
                ))}
                <Pressable style={styles.modalCancel} onPress={() => setGenderModal(false)}>
                    <Text style={styles.modalCancelText}>Vazgeç</Text>
                </Pressable>
            </View>
          </BlurView>
      </Modal>

      <Modal visible={illnessModal} transparent animationType="fade">
          <BlurView intensity={20} tint="light" style={styles.modalOverlay}>
            <View style={[styles.modalContent, styles.modalContentIllness, COMMON_STYLES.shadowLight]}>
                <Text style={styles.modalTitle}>Sağlık Durumu</Text>
                <Text style={styles.modalSubtitle}>Varsa rahatsızlıklarını işaretle:</Text>
                <ScrollView
                  style={styles.illnessModalScroll}
                  contentContainerStyle={styles.illnessModalScrollContent}
                  showsVerticalScrollIndicator={true}
                  keyboardShouldPersistTaps="handled"
                >
                  {ILLNESS_OPTIONS.map((item) => {
                    const isSelected = illnesses[item.key];
                    return (
                        <Pressable key={item.key} style={[styles.modalOption, isSelected && styles.modalOptionSelectedSecondary]} onPress={() => toggleIllness(item.key)}>
                            <View style={{ flexDirection: "row", alignItems: "center" }}>
                                <Ionicons name={isSelected ? "checkbox" : "square-outline"} size={22} color={isSelected ? COLORS.secondary : COLORS.textLight} style={{ marginRight: 10 }} />
                                <Text style={[styles.modalOptionText, isSelected && { color: COLORS.textDark }]}>{item.label}</Text>
                            </View>
                        </Pressable>
                    );
                  })}
                </ScrollView>
                <Pressable style={styles.primaryButtonModal} onPress={() => setIllnessModal(false)}>
                    <Text style={styles.primaryButtonTextModal}>TAMAMLA</Text>
                </Pressable>
            </View>
          </BlurView>
      </Modal>

    </Layout>
  );
};

function createProfilePageStyles(COLORS) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.bg },
  scrollView: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === "ios" ? 120 : 130,
  },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pageTitle: { fontSize: 24, fontWeight: '800', color: COLORS.textDark, letterSpacing: -0.5 },
  logoutIconButton: { width: 36, height: 36, borderRadius: 12, backgroundColor: COLORS.redishLight, alignItems: 'center', justifyContent: 'center' },
  
  profileCenterBlock: { alignItems: 'center' },
  profileImageWrapper: { position: 'relative', marginBottom: 10, padding: 4, backgroundColor: COLORS.white, borderRadius: 40 },
  profileImage: { width: 76, height: 76, borderRadius: 38 },
  editIconBadge: { position: 'absolute', bottom: 0, right: 0, backgroundColor: COLORS.primary, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: COLORS.white },
  nameText: { color: COLORS.textDark, fontSize: 20, fontWeight: "800", letterSpacing: -0.5, marginBottom: 2 },
  emailText: { color: COLORS.textMain, fontSize: 12, marginBottom: 8, fontWeight: '500' },
  badgeLight: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, backgroundColor: COLORS.primaryLight, marginBottom: 8 },
  badgeTextLight: { color: COLORS.primary, fontSize: 10, fontWeight: "800" },
  proExpiryHint: { fontSize: 11, color: COLORS.textLight, marginBottom: 12, fontWeight: '600' },
  cancelProBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.redish,
    backgroundColor: COLORS.redishLight,
    width: "100%",
  },
  cancelProBtnText: { color: COLORS.redish, fontWeight: "800", fontSize: 13 },
  themeRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  themePill: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  themePillActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  themePillText: { fontWeight: "700", color: COLORS.textMain, fontSize: 13 },
  themePillTextActive: { color: COLORS.primary, fontWeight: "800" },
  membershipCard: {
    width: '100%',
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  membershipHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 },
  membershipTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textDark },
  membershipPrice: { fontSize: 22, fontWeight: '900', color: COLORS.purple, marginBottom: 8 },
  membershipFeat: { fontSize: 13, color: COLORS.textMain, marginBottom: 14, lineHeight: 18 },
  membershipBtn: {
    backgroundColor: COLORS.purple,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  membershipBtnText: { color: COLORS.white, fontWeight: '800', fontSize: 14 },

  // GELİŞİM KARTI
  progressPreviewCard: { width: '100%', borderRadius: 18, overflow: 'hidden', marginBottom: 5 },
  progressGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  progressLeft: { flexDirection: 'row', alignItems: 'center' },
  miniLevelBadge: { width: 32, height: 32, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', marginRight: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)' },
  miniLevelText: { color: COLORS.white, fontWeight: '900', fontSize: 14 },
  progressTitle: { color: COLORS.white, fontSize: 14, fontWeight: '800' },
  progressSub: { color: 'rgba(255,255,255,0.7)', fontSize: 10, fontWeight: '600' },

  metricsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, alignItems: 'stretch' },
  metricCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: COLORS.white,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  metricIconWrap: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  metricInput: {
    width: '100%',
    minWidth: 56,
    alignSelf: 'stretch',
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textDark,
    textAlign: 'center',
    paddingVertical: 4,
    paddingHorizontal: 2,
    marginBottom: 2,
  },
  metricInputWide: { minWidth: 72 },
  metricLabel: { fontSize: 11, color: COLORS.textMain, fontWeight: '600' },
  
  settingsHeaderWrap: { marginTop: 5 },
  sectionTitle: { color: COLORS.textMain, fontSize: 13, fontWeight: "700", textTransform: 'uppercase' },
  settingsBlock: { backgroundColor: COLORS.white, borderRadius: 20, paddingVertical: 5, borderWidth: 1, borderColor: COLORS.border },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16 },
  settingLeft: { flexDirection: 'row', alignItems: 'center' },
  settingIcon: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  settingLabel: { fontSize: 14, color: COLORS.textDark, fontWeight: '600' },
  settingRight: { flexDirection: 'row', alignItems: 'center', flex: 1, justifyContent: 'flex-end' },
  settingValue: { fontSize: 13, color: COLORS.textMain, fontWeight: '500', marginRight: 6 },
  settingDivider: { height: 1, backgroundColor: COLORS.border, marginLeft: 56, marginRight: 16 },
  
  bottomAction: { width: '100%' },
  primaryButton: { borderRadius: 16, overflow: 'hidden' },
  primaryButtonGradient: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 16, gap: 8 },
  primaryButtonText: { color: COLORS.white, fontWeight: "800", fontSize: 14 },
  
  modalOverlay: { flex: 1, backgroundColor: "rgba(45, 55, 72, 0.4)", justifyContent: "center", alignItems: "center" },
  modalContent: { width: "85%", backgroundColor: COLORS.white, borderRadius: 28, padding: 25 },
  modalContentIllness: { maxHeight: WINDOW_HEIGHT * 0.88 },
  illnessModalScroll: { maxHeight: Math.min(460, WINDOW_HEIGHT * 0.55) },
  illnessModalScrollContent: { paddingBottom: 6 },
  modalTitle: { color: COLORS.textDark, fontSize: 18, fontWeight: "800", textAlign: "center", marginBottom: 15 },
  modalSubtitle: { color: COLORS.textMain, textAlign: "center", marginBottom: 15, fontSize: 12 },
  modalOption: { backgroundColor: COLORS.bg, padding: 14, borderRadius: 14, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalOptionSelected: { backgroundColor: COLORS.primaryLight, borderColor: COLORS.primary },
  modalOptionSelectedSecondary: { backgroundColor: COLORS.secondaryLight },
  modalOptionText: { color: COLORS.textDark, fontSize: 14, fontWeight: "700" },
  primaryButtonModal: { backgroundColor: COLORS.primary, paddingVertical: 14, borderRadius: 14, alignItems: 'center', marginTop: 10 },
  primaryButtonTextModal: { color: COLORS.white, fontWeight: '800', fontSize: 13 },
  modalCancel: { marginTop: 12, alignItems: 'center', padding: 10 },
  modalCancelText: { color: COLORS.textLight, fontWeight: "700", fontSize: 13 }
  });
}

export default ProfilePage;