import { Link } from 'expo-router'
import { SafeAreaView, Text, View, Pressable } from 'react-native'

export default function MobileHome() {
  return <SafeAreaView style={{ flex: 1, backgroundColor: '#0b1f33' }}><View style={{ flex: 1, padding: 24, gap: 12 }}>
    <Text style={{ color: '#8f98a3', fontSize: 15 }}>Jaagta Real Estate</Text><Text style={{ color: '#f5f7fa', fontSize: 34, fontWeight: '700', marginBottom: 8 }}>Field sales, built for mobile.</Text><Text style={{ color: '#a8b0ba', fontSize: 16, lineHeight: 24, marginBottom: 12 }}>Your leads and follow-ups on your phone.</Text>
    <Link href="/leads" asChild><Pressable style={{ backgroundColor: '#d8bb7c', padding: 14, borderRadius: 10 }}><Text style={{ color: '#071522', textAlign: 'center', fontWeight: '700' }}>Leads</Text></Pressable></Link>
    <Link href="/tasks" asChild><Pressable style={{ borderWidth: 1, borderColor: '#333', padding: 14, borderRadius: 10 }}><Text style={{ color: '#f5f7fa', textAlign: 'center', fontWeight: '700' }}>Tasks</Text></Pressable></Link>
  </View></SafeAreaView>
}
