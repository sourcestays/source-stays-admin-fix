import { useState } from "react";
import { ImageBackground, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router, Stack } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppTheme } from "@/src/theme/ThemeProvider";
import { SectionIcon } from "@/src/components/SectionIcon";

const categories = [
  {
    type: "shortlet",
    title: "Shortlets",
    subtitle: "Serviced apartments, villas & getaways",
    icon: "shortlets",
    image: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=1200&q=85",
    tint: "rgba(18,61,43,0.78)",
  },
  {
    type: "hotel",
    title: "Hotels",
    subtitle: "Comfortable rooms for every trip",
    icon: "hotels",
    image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=1200&q=85",
    tint: "rgba(24,48,62,0.76)",
  },
  {
    type: "realestate",
    title: "Real Estate",
    subtitle: "Discover properties to buy, rent or invest",
    icon: "realestate",
    image: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1200&q=85",
    tint: "rgba(48,39,25,0.76)",
  },
];

export default function ExploreTab() {
  const { colors, isDark } = useAppTheme();
  const [search, setSearch] = useState("");

  const openCategory = (type: string) => {
    router.push({ pathname: "/division/[type]", params: { type, ...(search.trim() ? { q: search.trim() } : {}) } });
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={["top"]}>
      <Stack.Screen options={{ title: "Explore", headerShown: false }} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.headingRow}>
          <View style={styles.headingCopy}>
            <Text style={[styles.eyebrow, { color: colors.gold }]}>DISCOVER SOURCE STAYS</Text>
            <Text style={[styles.heading, { color: colors.text }]}>Where would you like to go?</Text>
            <Text style={[styles.description, { color: colors.muted }]}>Find a place to stay or your next property opportunity.</Text>
          </View>
          <SectionIcon name="search" size={23} color={colors.gold} background={isDark ? "rgba(214,182,110,0.13)" : "rgba(18,61,43,0.08)"} />
        </View>

        <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <SectionIcon name="location" size={17} color={colors.muted} background="transparent" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search by area or location"
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            onSubmitEditing={() => openCategory("shortlet")}
            style={[styles.searchInput, { color: colors.text }]}
            accessibilityLabel="Search by area or location"
          />
          {search.length > 0 ? (
            <Pressable onPress={() => setSearch("")} accessibilityRole="button" accessibilityLabel="Clear search">
              <Text style={[styles.clear, { color: colors.gold }]}>Clear</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.sectionHeading}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Explore by category</Text>
          <Text style={[styles.sectionHint, { color: colors.muted }]}>Choose what you need</Text>
        </View>

        {categories.map((category) => (
          <Pressable
            key={category.type}
            onPress={() => openCategory(category.type)}
            accessibilityRole="button"
            accessibilityLabel={`Explore ${category.title}`}
            style={({ pressed }) => [styles.categoryCard, pressed && styles.pressed]}
          >
            <ImageBackground source={{ uri: category.image }} style={styles.categoryImage} imageStyle={styles.imageRadius}>
              <View style={[styles.imageOverlay, { backgroundColor: category.tint }]} />
              <View style={styles.categoryContent}>
                <View style={styles.categoryTop}>
                  <View style={styles.iconPill}>
                    <SectionIcon name={category.icon} size={20} color="#E4C77F" background="rgba(255,255,255,0.13)" />
                  </View>
                  <View style={styles.arrowCircle}><Text style={styles.arrow}>↗</Text></View>
                </View>
                <View>
                  <Text style={styles.categoryTitle}>{category.title}</Text>
                  <Text style={styles.categorySubtitle}>{category.subtitle}</Text>
                </View>
              </View>
            </ImageBackground>
          </Pressable>
        ))}

        <View style={[styles.tip, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <SectionIcon name="shield" size={18} color={colors.success} background={isDark ? "rgba(255,255,255,0.06)" : "rgba(18,61,43,0.07)"} />
          <View style={styles.tipCopy}>
            <Text style={[styles.tipTitle, { color: colors.text }]}>Discover with confidence</Text>
            <Text style={[styles.tipText, { color: colors.muted }]}>Browse available listings and review the details before sending an enquiry or booking request.</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 36 },
  headingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 19 },
  headingCopy: { flex: 1 },
  eyebrow: { fontSize: 9, fontWeight: "900", letterSpacing: 1.5, marginBottom: 7 },
  heading: { fontSize: 25, lineHeight: 31, fontWeight: "900", letterSpacing: -0.5 },
  description: { fontSize: 12, lineHeight: 18, marginTop: 6, maxWidth: 290 },
  searchBox: { minHeight: 54, borderWidth: 1, borderRadius: 15, paddingHorizontal: 9, flexDirection: "row", alignItems: "center", gap: 3, marginBottom: 25 },
  searchInput: { flex: 1, fontSize: 13, paddingVertical: 12 },
  clear: { fontSize: 11, fontWeight: "800", paddingHorizontal: 8 },
  sectionHeading: { marginBottom: 13 },
  sectionTitle: { fontSize: 17, fontWeight: "900" },
  sectionHint: { fontSize: 11, marginTop: 3 },
  categoryCard: { height: 166, borderRadius: 18, overflow: "hidden", marginBottom: 13, elevation: 3, shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 9, shadowOffset: { width: 0, height: 4 } },
  categoryImage: { flex: 1, justifyContent: "space-between" },
  imageRadius: { borderRadius: 18 },
  imageOverlay: { ...StyleSheet.absoluteFillObject },
  categoryContent: { flex: 1, padding: 16, justifyContent: "space-between" },
  categoryTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  iconPill: { borderRadius: 13, overflow: "hidden" },
  arrowCircle: { width: 31, height: 31, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  arrow: { color: "#FFFFFF", fontSize: 19, fontWeight: "700", marginTop: -2 },
  categoryTitle: { color: "#FFFFFF", fontSize: 22, fontWeight: "900", letterSpacing: 0.1 },
  categorySubtitle: { color: "rgba(255,255,255,0.9)", fontSize: 11, marginTop: 4 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
  tip: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderWidth: 1, borderRadius: 15, marginTop: 5 },
  tipCopy: { flex: 1, gap: 3 },
  tipTitle: { fontSize: 12, fontWeight: "900" },
  tipText: { fontSize: 10, lineHeight: 16 },
});
