import { Document, Font, Image, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer'
import type { RxDocument } from '@/shared/api/queries'
import { bmi, fmtDate } from '@/shared/lib/utils'
import { parseDosage } from '@/shared/lib/dosage'
import { timingLabel } from './PrescriptionBuilder'

/**
 * FE-019: the prescription as a real PDF (A4), built in the browser with @react-pdf/renderer.
 * This file is loaded lazily, so the PDF engine only downloads when someone opens a prescription.
 * Built-in Helvetica has no ℞ / ₂ glyphs, so the PDF writes "Rx" and "SpO2".
 */
// Keep words whole (no 'regis-tration' splits on a medical document).
Font.registerHyphenationCallback((word) => [word])

const TEAL = '#0f766e'
const s = StyleSheet.create({
  page: { padding: 36, fontSize: 9.5, fontFamily: 'Helvetica', color: '#0f172a' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 2,
    borderBottomColor: TEAL,
    paddingBottom: 8,
  },
  clinicRow: { flexDirection: 'row', gap: 8, alignItems: 'center', maxWidth: 300 },
  logo: { width: 40, height: 40, objectFit: 'contain' },
  clinicName: { fontSize: 14, fontFamily: 'Helvetica-Bold', color: TEAL },
  muted: { color: '#475569', fontSize: 8.5 },
  right: { textAlign: 'right' },
  bold: { fontFamily: 'Helvetica-Bold' },
  box: {
    marginTop: 10,
    padding: 8,
    backgroundColor: '#f8fafc',
    borderRadius: 3,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  half: { width: '50%', marginBottom: 2 },
  allergy: { width: '100%', color: '#b91c1c', fontFamily: 'Helvetica-Bold', marginTop: 2 },
  line: { marginTop: 3 },
  rx: { fontSize: 18, fontFamily: 'Helvetica-Bold', color: TEAL, marginTop: 12, marginBottom: 4 },
  th: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#cbd5e1',
    paddingBottom: 3,
    color: '#64748b',
  },
  tr: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: '#e2e8f0', paddingVertical: 4 },
  cNo: { width: '5%' },
  cMed: { width: '40%', paddingRight: 6 },
  cDose: { width: '20%', paddingRight: 6 },
  cWhen: { width: '20%', paddingRight: 6 },
  cDays: { width: '15%' },
  footer: { marginTop: 28, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  sign: { width: 140, alignItems: 'center' },
  signImg: { height: 36, objectFit: 'contain' },
  signName: {
    borderTopWidth: 0.5,
    borderTopColor: '#94a3b8',
    paddingTop: 2,
    width: '100%',
    textAlign: 'center',
  },
  stamp: {
    position: 'absolute',
    top: 330,
    left: 120,
    fontSize: 48,
    color: '#dc2626',
    opacity: 0.18,
    transform: 'rotate(-20deg)',
    fontFamily: 'Helvetica-Bold',
  },
})

function RxPdfDocument({
  doc,
  logo,
  signature,
}: {
  doc: RxDocument
  logo: string | null
  signature: string | null
}) {
  const { prescription: rx, doctor, clinic, patient, visit } = doc
  const v = visit?.vitals
  const b = bmi(v?.weightKg, v?.heightCm)
  const vitals = v
    ? [
        v.bpSystolic && v.bpDiastolic && `BP ${v.bpSystolic}/${v.bpDiastolic}`,
        v.pulse && `Pulse ${v.pulse}`,
        v.tempC && `Temp ${v.tempC}°C`,
        v.spo2 && `SpO2 ${v.spo2}%`,
        v.weightKg && `Wt ${v.weightKg} kg`,
        b && `BMI ${b}`,
      ].filter(Boolean)
    : []
  return (
    <Document title={`Prescription ${rx.id.slice(-8).toUpperCase()}`} author={clinic.name} creator="MediSync">
      <Page size="A4" style={s.page}>
        {rx.status === 'superseded' && <Text style={s.stamp}>SUPERSEDED</Text>}
        <View style={s.header}>
          <View style={s.clinicRow}>
            {logo && <Image src={logo} style={s.logo} />}
            <View>
              <Text style={s.clinicName}>{clinic.name}</Text>
              <Text style={s.muted}>
                {clinic.address}, {clinic.city} · {clinic.phone}
              </Text>
              {clinic.letterheadNote ? <Text style={s.muted}>{clinic.letterheadNote}</Text> : null}
            </View>
          </View>
          <View style={s.right}>
            <Text style={s.bold}>{doctor.name}</Text>
            <Text style={s.muted}>{doctor.qualification}</Text>
            <Text style={s.muted}>{doctor.specialty}</Text>
            <Text style={s.muted}>Reg. No. {doctor.registrationNo}</Text>
          </View>
        </View>

        <View style={s.box}>
          <Text style={s.half}>
            <Text style={s.bold}>Patient: </Text>
            {patient.name}
          </Text>
          <Text style={[s.half, s.right]}>
            <Text style={s.bold}>Date: </Text>
            {fmtDate(rx.finalisedAt ?? rx.createdAt)}
          </Text>
          <Text style={s.half}>
            <Text style={s.bold}>Age/Sex: </Text>
            {patient.ageYears ?? '-'} / {patient.gender[0]?.toUpperCase()}
          </Text>
          <Text style={[s.half, s.right]}>
            <Text style={s.bold}>Rx ID: </Text>
            {rx.id.slice(-8).toUpperCase()} · v{rx.version}
          </Text>
          {patient.allergies.length > 0 && (
            <Text style={s.allergy}>Allergies: {patient.allergies.join(', ')}</Text>
          )}
        </View>

        {visit && (
          <View style={{ marginTop: 8 }}>
            {vitals.length > 0 && (
              <Text style={s.line}>
                <Text style={s.bold}>Vitals: </Text>
                {vitals.join(' · ')}
              </Text>
            )}
            {visit.complaints ? (
              <Text style={s.line}>
                <Text style={s.bold}>Complaints: </Text>
                {visit.complaints}
              </Text>
            ) : null}
            {visit.diagnosis.length > 0 && (
              <Text style={s.line}>
                <Text style={s.bold}>Diagnosis: </Text>
                {visit.diagnosis.join(', ')}
              </Text>
            )}
          </View>
        )}

        <Text style={s.rx}>Rx</Text>
        <View style={s.th}>
          <Text style={s.cNo}>#</Text>
          <Text style={s.cMed}>Medicine</Text>
          <Text style={s.cDose}>Dose</Text>
          <Text style={s.cWhen}>When</Text>
          <Text style={s.cDays}>Duration</Text>
        </View>
        {rx.items.map((i, n) => {
          const d = parseDosage(i.dose)
          return (
            <View key={i.id} style={s.tr} wrap={false}>
              <Text style={s.cNo}>{n + 1}</Text>
              <View style={s.cMed}>
                <Text style={s.bold}>{i.medicine}</Text>
                {i.instructions ? <Text style={s.muted}>{i.instructions}</Text> : null}
              </View>
              <View style={s.cDose}>
                <Text style={{ fontFamily: 'Courier' }}>{d?.pattern ?? i.dose}</Text>
                {d?.label ? <Text style={s.muted}>{d.label}</Text> : null}
              </View>
              <Text style={s.cWhen}>{timingLabel(i.timing)}</Text>
              <Text style={s.cDays}>{i.days} days</Text>
            </View>
          )
        })}

        {rx.advice ? (
          <Text style={{ marginTop: 10 }}>
            <Text style={s.bold}>Advice: </Text>
            {rx.advice}
          </Text>
        ) : null}
        {rx.followUpDate ? (
          <Text style={s.line}>
            <Text style={s.bold}>Follow-up: </Text>
            {fmtDate(rx.followUpDate)}
          </Text>
        ) : null}

        <View style={s.footer} wrap={false}>
          <Text style={[s.muted, { maxWidth: 260, fontSize: 7.5 }]}>
            This prescription was issued electronically and is valid with the doctor’s registration number.
          </Text>
          <View style={s.sign}>
            {signature ? (
              <Image src={signature} style={s.signImg} />
            ) : (
              <Text style={{ fontFamily: 'Times-Italic', fontSize: 14, color: '#475569' }}>
                {doctor.name.replace('Dr. ', '')}
              </Text>
            )}
            <Text style={s.signName}>{doctor.name}</Text>
          </View>
        </View>
      </Page>
    </Document>
  )
}

/** PNG/JPEG only: the PDF engine can't draw SVG or HEIC, so other logo formats are left out. */
async function imageData(fileId?: string | null) {
  if (!fileId) return null
  try {
    const res = await fetch(`/api/public/files/${fileId}`)
    if (!res.ok) return null
    const blob = await res.blob()
    if (!['image/png', 'image/jpeg'].includes(blob.type)) return null
    return await new Promise<string>((ok, bad) => {
      const r = new FileReader()
      r.onload = () => ok(String(r.result))
      r.onerror = bad
      r.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

export async function buildRxPdf(doc: RxDocument): Promise<Blob> {
  const [logo, signature] = await Promise.all([
    imageData(doc.clinic.logoFileId),
    imageData(doc.doctor.signatureFileId),
  ])
  return pdf(<RxPdfDocument doc={doc} logo={logo} signature={signature} />).toBlob()
}
