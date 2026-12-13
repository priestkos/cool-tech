export type FixtureId = "sloppy-web" | "clean-web" | "sloppy-mobile" | "clean-mobile"

export type Fixture = {
  id: FixtureId
  label: string
  filename: string
  platform: "web" | "mobile"
  description: string
  code: string
}

export const FIXTURES: Fixture[] = [
  {
    id: "sloppy-web",
    label: "Sloppy dashboard (web)",
    filename: "Dashboard.tsx",
    platform: "web",
    description: "Purple gradients, AI copy, and sparkle CTA — classic slop.",
    code: `import { motion } from "framer-motion";

export default function Dashboard() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <div className="bg-gradient-to-br from-purple-600 to-indigo-600 p-8 rounded-2xl shadow-xl">
        <p className="text-xs uppercase tracking-widest text-purple-200">Welcome back</p>
        <h1 className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-600">
          Unlock your potential
        </h1>
        <p className="text-gray-500">AI-powered insights for modern teams</p>
        <div className="grid grid-cols-3 gap-4 mt-6">
          <div className="bg-white rounded-xl shadow-lg p-4 border border-gray-100">
            <span className="text-3xl font-bold text-purple-600">10K+</span>
            <p className="text-sm text-gray-400">Active users</p>
          </div>
          <div className="bg-white rounded-xl shadow-lg p-4 border border-gray-100">
            <span className="text-3xl font-bold text-purple-600">99.9%</span>
            <p className="text-sm text-gray-400">Uptime</p>
          </div>
        </div>
        <button
          type="button"
          className="mt-6 bg-gradient-to-r from-violet-500 to-purple-600 hover:scale-105 transition-all px-6 py-3 rounded-full text-white"
        >
          Get Started ✨
        </button>
      </div>
    </motion.div>
  );
}
`,
  },
  {
    id: "clean-web",
    label: "Clean zones list (web)",
    filename: "Zones.tsx",
    platform: "web",
    description: "Plain hierarchy and named actions — passes the detector.",
    code: `export default function Zones() {
  return (
    <main className="mx-auto max-w-lg p-4">
      <h1 className="text-lg font-semibold">Your zones</h1>
      <p className="text-sm text-muted-foreground">Tap a site to edit DNS or caching.</p>
      <ul className="mt-4 divide-y rounded-md border">
        <li className="flex items-center justify-between px-3 py-2">
          <span>example.com</span>
          <button type="button" className="text-sm underline">
            Manage
          </button>
        </li>
        <li className="flex items-center justify-between px-3 py-2">
          <span>docs.example.com</span>
          <button type="button" className="text-sm underline">
            Manage
          </button>
        </li>
      </ul>
      <button type="button" className="mt-4 w-full rounded-md border px-3 py-2 text-sm">
        Add site
      </button>
    </main>
  );
}
`,
  },
  {
    id: "sloppy-mobile",
    label: "Sloppy RN screen (mobile)",
    filename: "HomeScreen.tsx",
    platform: "mobile",
    description: "Website-in-a-phone patterns for React Native context.",
    code: `import { View, Text, TouchableOpacity, ScrollView } from "react-native";

export default function HomeScreen() {
  return (
    <ScrollView contentContainerStyle={{ padding: 24 }}>
      <Text style={{ fontSize: 32, fontWeight: "700", textAlign: "center" }}>
        Welcome to Your Dashboard
      </Text>
      <Text style={{ textAlign: "center", color: "#6b7280" }}>
        All-in-one platform for modern creators
      </Text>
      <View style={{ flexDirection: "row", gap: 12, marginTop: 24 }}>
        <View style={{ flex: 1, padding: 16, borderRadius: 16, backgroundColor: "#7c3aed" }}>
          <Text style={{ color: "#fff", fontSize: 28 }}>12.4K</Text>
          <Text style={{ color: "#e9d5ff" }}>Followers gained</Text>
        </View>
      </View>
      <TouchableOpacity
        style={{
          marginTop: 24,
          paddingVertical: 14,
          borderRadius: 999,
          backgroundColor: "#8b5cf6",
        }}
      >
        <Text style={{ color: "#fff", textAlign: "center" }}>Explore features ✨</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}
`,
  },
  {
    id: "clean-mobile",
    label: "Clean RN list (mobile)",
    filename: "ZonesScreen.tsx",
    platform: "mobile",
    description: "Task-first list rows without hero chrome.",
    code: `import { View, Text, Pressable, FlatList } from "react-native";

const ZONES = [
  { id: "1", name: "example.com" },
  { id: "2", name: "api.example.com" },
];

export default function ZonesScreen() {
  return (
    <View style={{ padding: 16 }}>
      <Text style={{ fontSize: 20, fontWeight: "600" }}>Zones</Text>
      <FlatList
        data={ZONES}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" style={{ paddingVertical: 12 }}>
            <Text>{item.name}</Text>
          </Pressable>
        )}
      />
      <Pressable accessibilityRole="button" style={{ marginTop: 12, padding: 12, borderWidth: 1 }}>
        <Text>Add site</Text>
      </Pressable>
    </View>
  );
}
`,
  },
]

export function fixtureById(id: FixtureId) {
  const f = FIXTURES.find((x) => x.id === id)
  if (!f) throw new Error(`unknown fixture ${id}`)
  return f
}