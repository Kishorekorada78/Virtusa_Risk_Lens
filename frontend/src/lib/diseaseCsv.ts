export type DiseaseField = { key: string; kind: 'number' | 'choice'; options?: string[]; min?: number; max?: number }
export type DiseaseRow = Record<string, string | number>

// Parse quoted fields and CRLF without retaining any optional identifier values in the result.
function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], cell = '', quoted = false, closed = false
  const source = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') { cell += '"'; i++ }
      else if (ch === '"') { quoted = false; closed = true }
      else cell += ch
    } else if (ch === '"' && !cell && !closed) quoted = true
    else if (ch === ',' || ch === '\n' || ch === '\r') {
      row.push(cell); cell = ''; closed = false
      if (ch !== ',') {
        if (ch === '\r' && source[i + 1] === '\n') i++
        rows.push(row); row = []
      }
    } else {
      if (closed || ch === '"') throw new Error('Invalid CSV quoting.')
      cell += ch
    }
  }
  if (quoted) throw new Error('Unclosed CSV quote.')
  if (cell || row.length || closed) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((v) => v.trim() !== ''))
}

export function parseDiseaseCsv(text: string, fields: DiseaseField[]): { rows: DiseaseRow[]; ignoredId: boolean } {
  const [header, ...records] = parseCsv(text)
  const keys = fields.map((field) => field.key)
  const ignoredId = !!header?.includes('member_id')
  const expected = [...keys, ...(ignoredId ? ['member_id'] : [])]
  if (!header || header.length !== expected.length || new Set(header).size !== expected.length || expected.some((key) => !header.includes(key))) {
    throw new Error('Use the clinical template columns. Only an optional member_id column is also supported.')
  }
  if (!records.length || records.length > 250) throw new Error('Provide 1–250 encounter rows.')
  const rows = records.map((record, index) => {
    if (record.length !== header.length) throw new Error(`Check the number of fields on row ${index + 1}.`)
    return Object.fromEntries(fields.map((field) => {
      const value = record[header.indexOf(field.key)].trim()
      if (field.kind === 'number') {
        const number = Number(value)
        if (!/^\d+$/.test(value) || (field.min !== undefined && number < field.min) || (field.max !== undefined && number > field.max)) {
          throw new Error(`Check ${field.key} on row ${index + 1}.`)
        }
        return [field.key, number]
      }
      if (!field.options?.includes(value)) throw new Error(`Check ${field.key} on row ${index + 1}.`)
      return [field.key, value]
    }))
  })
  return { rows, ignoredId }
}
