/* Draws the demo lab reports and scans attached in the seed, so opening one shows a believable document. */
import type { Attachment, Clinic, Patient } from '@/shared/api/types'

type Row = [test: string, value: string, unit: string, range: string, flag?: 'H' | 'L']

const RESULTS: Record<string, Row[]> = {
  thyroid: [
    ['TSH', '6.8', 'µIU/mL', '0.4 – 4.0', 'H'],
    ['Free T4', '0.8', 'ng/dL', '0.9 – 1.7', 'L'],
    ['Free T3', '2.6', 'pg/mL', '2.3 – 4.2'],
  ],
  cbc: [
    ['Haemoglobin', '12.1', 'g/dL', '12.0 – 15.5'],
    ['Total WBC count', '11,400', '/µL', '4,000 – 11,000', 'H'],
    ['Neutrophils', '76', '%', '40 – 75', 'H'],
    ['Platelets', '2.4', 'lakh/µL', '1.5 – 4.5'],
  ],
  hba1c: [
    ['HbA1c', '8.9', '%', '< 5.7', 'H'],
    ['Fasting glucose', '168', 'mg/dL', '70 – 100', 'H'],
    ['Post-meal glucose', '242', 'mg/dL', '< 140', 'H'],
  ],
  lipid: [
    ['Total cholesterol', '214', 'mg/dL', '< 200', 'H'],
    ['LDL', '138', 'mg/dL', '< 100', 'H'],
    ['HDL', '41', 'mg/dL', '> 40'],
    ['Triglycerides', '186', 'mg/dL', '< 150', 'H'],
  ],
  iron: [
    ['Haemoglobin', '9.4', 'g/dL', '12.0 – 15.5', 'L'],
    ['Serum ferritin', '8', 'ng/mL', '15 – 150', 'L'],
    ['Serum iron', '38', 'µg/dL', '60 – 170', 'L'],
  ],
  kidney: [
    ['Serum creatinine', '1.4', 'mg/dL', '0.7 – 1.3', 'H'],
    ['eGFR', '68', 'mL/min/1.73m²', '> 90', 'L'],
    ['Urea', '42', 'mg/dL', '15 – 40', 'H'],
    ['Potassium', '4.6', 'mmol/L', '3.5 – 5.1'],
  ],
  ra: [
    ['RA factor', '64', 'IU/mL', '< 14', 'H'],
    ['Anti-CCP', '182', 'U/mL', '< 17', 'H'],
    ['ESR', '38', 'mm/hr', '0 – 20', 'H'],
    ['CRP', '18', 'mg/L', '< 5', 'H'],
  ],
  glucose: [
    ['Average fasting', '146', 'mg/dL', '80 – 130', 'H'],
    ['Lowest reading', '58', 'mg/dL', '> 70', 'L'],
    ['Readings below 70', '3', 'times', '0', 'H'],
  ],
}

const IMPRESSIONS: Record<string, string[]> = {
  x_ray_knee: [
    'Reduced medial joint space in both knees.',
    'Marginal osteophytes. Findings suggest grade II osteoarthritis.',
  ],
  x_ray_chest: [
    'Hyperinflated lung fields with flattened diaphragm.',
    'No consolidation or effusion. Suggestive of COPD.',
  ],
  ecg: ['Sinus rhythm, rate 78 per minute.', 'ST depression 1 mm in V4–V6. Correlate clinically.'],
  usg: [
    'Single live intrauterine fetus, 20 weeks 3 days.',
    'No structural anomaly seen. Placenta posterior, normal liquor.',
  ],
  dexa: ['Lumbar spine T-score −2.9.', 'Left hip T-score −2.4. Consistent with osteoporosis.'],
}

function pick(name: string): { rows?: Row[]; lines?: string[] } {
  const n = name.toLowerCase()
  if (n.includes('thyroid')) return { rows: RESULTS.thyroid }
  if (n.includes('blood count')) return { rows: RESULTS.cbc }
  if (n.includes('hba1c')) return { rows: RESULTS.hba1c }
  if (n.includes('lipid')) return { rows: RESULTS.lipid }
  if (n.includes('iron')) return { rows: RESULTS.iron }
  if (n.includes('kidney')) return { rows: RESULTS.kidney }
  if (n.includes('ra factor')) return { rows: RESULTS.ra }
  if (n.includes('glucose')) return { rows: RESULTS.glucose }
  if (n.includes('knee')) return { lines: IMPRESSIONS.x_ray_knee }
  if (n.includes('chest')) return { lines: IMPRESSIONS.x_ray_chest }
  if (n.includes('ecg')) return { lines: IMPRESSIONS.ecg }
  if (n.includes('usg') || n.includes('scan (')) return { lines: IMPRESSIONS.usg }
  return { lines: IMPRESSIONS.dexa }
}

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;')

export function sampleReportSvg(att: Attachment, patient: Patient | undefined, clinic: Clinic | undefined) {
  const title = att.name.replace(/\.svg$/i, '')
  const date = new Date(att.createdAt).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
  const { rows, lines } = pick(att.name)
  const lab =
    att.kind === 'blood_test' || att.kind === 'other'
      ? 'Medline Diagnostics (demo lab)'
      : `${clinic?.name ?? 'Clinic'} imaging`
  let y = 250
  let body = ''
  if (rows) {
    body += `<g font-size="15" font-weight="600" fill="#475569"><text x="48" y="${y}">Test</text><text x="330" y="${y}">Result</text><text x="460" y="${y}">Unit</text><text x="600" y="${y}">Reference</text></g>`
    body += `<line x1="48" x2="752" y1="${y + 12}" y2="${y + 12}" stroke="#cbd5e1"/>`
    for (const [test, value, unit, range, flag] of rows) {
      y += 40
      const c = flag ? '#b91c1c' : '#0f172a'
      body += `<g font-size="16"><text x="48" y="${y}" fill="#0f172a">${esc(test)}</text><text x="330" y="${y}" fill="${c}" font-weight="${flag ? 700 : 400}">${esc(value)}${flag ? ` ${flag}` : ''}</text><text x="460" y="${y}" fill="#475569">${esc(unit)}</text><text x="600" y="${y}" fill="#475569">${esc(range)}</text></g>`
    }
  } else {
    body += `<rect x="48" y="${y - 20}" width="704" height="300" rx="8" fill="#0b1220"/>`
    body += `<g stroke="#94a3b8" stroke-opacity=".5" fill="none"><ellipse cx="400" cy="${y + 130}" rx="190" ry="110"/><ellipse cx="400" cy="${y + 130}" rx="110" ry="70"/><path d="M210 ${y + 130} H590"/></g>`
    body += `<text x="64" y="${y + 6}" font-size="13" fill="#94a3b8">${esc(title)} · image for demo</text>`
    y += 330
    body += `<text x="48" y="${y}" font-size="15" font-weight="600" fill="#475569">Impression</text>`
    for (const l of lines ?? []) {
      y += 28
      body += `<text x="48" y="${y}" font-size="16" fill="#0f172a">${esc(l)}</text>`
    }
  }
  const h = Math.max(y + 120, 700)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="${h}" viewBox="0 0 800 ${h}" font-family="Helvetica, Arial, sans-serif">
<rect width="800" height="${h}" fill="#fff"/>
<rect width="800" height="8" fill="#0f766e"/>
<text x="48" y="64" font-size="24" font-weight="700" fill="#0f766e">${esc(lab)}</text>
<text x="48" y="92" font-size="14" fill="#475569">Sample report generated for the MediSync demo. Not a real medical record.</text>
<text x="48" y="140" font-size="20" font-weight="700" fill="#0f172a">${esc(title)}</text>
<g font-size="15" fill="#0f172a">
<text x="48" y="176">Patient: ${esc(patient?.name ?? '—')}</text>
<text x="48" y="200">Gender: ${patient?.gender ?? '—'}${patient?.dob ? ` · DOB ${patient.dob}` : ''}</text>
<text x="560" y="176">Date: ${date}</text>
<text x="560" y="200">Ref: ${att.id.toUpperCase()}</text>
</g>
<line x1="48" x2="752" y1="216" y2="216" stroke="#0f766e" stroke-width="1.5"/>
${body}
<text x="48" y="${h - 40}" font-size="13" fill="#64748b">Reported by: Dr. Sunil Bhat, MD (Pathology) · demo signature</text>
</svg>`
}
