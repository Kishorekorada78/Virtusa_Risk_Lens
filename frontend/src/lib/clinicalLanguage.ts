const FIELD_LABELS: Record<string, string> = {
  member_id: 'Record code',
  age: 'Age',
  previous_admissions_12m: 'Hospital stays in the past 12 months',
  inpatient_visits_12m: 'Hospital stays in the past 12 months',
  number_inpatient: 'Hospital stays in the past 12 months',
  ed_visits_90d: 'Emergency department visits in the past 90 days',
  number_emergency: 'Emergency visits in the past 12 months',
  outpatient_visits_12m: 'Clinic visits in the past 12 months',
  number_outpatient: 'Clinic visits in the past 12 months',
  chronic_condition_count: 'Number of long-term health conditions',
  diabetes: 'Diabetes diagnosis',
  hypertension: 'High blood pressure diagnosis',
  medication_adherence: 'Taking prescribed medicines as directed',
  healthcare_access_barrier: 'Difficulty getting healthcare',
  hba1c_last: 'Most recent HbA1c blood test',
  A1Cresult: 'HbA1c blood test result',
  encounter_type: 'Type of hospital visit',
  snapshot_date: 'Date of the health record',
  time_in_hospital: 'Days spent in hospital',
  num_lab_procedures: 'Lab tests during the hospital stay',
  num_medications: 'Medicines during the hospital stay',
  number_diagnoses: 'Number of recorded diagnoses',
  age_band: 'Age group',
  inpatient_visits: 'Hospital stays',
  ed_visits: 'Emergency department visits',
  outpatient_visits: 'Clinic visits',
  chronic_conditions: 'Long-term health conditions',
  hba1c: 'HbA1c blood test',
}

/** Keep CSV keys intact in requests; use these labels only in visible interface text. */
export function clinicalFieldLabel(value: string): string {
  const normalized = value.trim()
  return FIELD_LABELS[normalized] ?? FIELD_LABELS[normalized.toLowerCase()] ?? normalized
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b90d\b/gi, 'past 90 days')
    .replace(/\b12m\b/gi, 'past 12 months')
    .replace(/\bED\b/g, 'emergency department')
    .replace(/\bHbA1c\b/gi, 'HbA1c blood test')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export function clinicalReasonLabel(value: string): string {
  const replacements: Array<[RegExp, string]> = [
    [/Estimated (\d+ days) risk score (\d+\/100) \([\d.]+% probability\)\./gi, 'Sample score for $1: $2. This is not a percent chance.'],
    [/Primary upward drivers:/gi, 'Factors that raised the score:'],
    [/Main offsetting factor:/gi, 'Factor that lowered the score:'],
    [/\bED visits?\b/gi, 'Emergency department visits'],
    [/\bemergency-department visit\(s\)\b/gi, 'Emergency department visits'],
    [/\btrailing 90 days\b/gi, 'past 90 days'],
    [/\bprior year\b/gi, 'past 12 months'],
    [/\bprior inpatient admissions?\b/gi, 'Previous hospital stays'],
    [/\binpatient admissions?\b/gi, 'Hospital stays'],
    [/\boutpatient visits?\b/gi, 'Clinic visits'],
    [/\bchronic conditions?\b/gi, 'Long-term health conditions'],
    [/\bmedication adherence\b/gi, 'Taking prescribed medicines as directed'],
    [/\bhealthcare access barriers?\b/gi, 'Difficulty getting healthcare'],
    [/\bHbA1c\b/gi, 'HbA1c blood test'],
    [/\braises?\b/gi, 'increases'],
    [/\blowers?\b/gi, 'decreases'],
  ]
  return replacements.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), value)
}
