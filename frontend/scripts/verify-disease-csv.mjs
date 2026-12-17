import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const root = fileURLToPath(new URL('../../', import.meta.url))
const source = readFileSync(resolve(root, 'frontend/src/lib/diseaseCsv.ts'), 'utf8')
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
const { parseDiseaseCsv } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'))
const fields = [
  { key: 'age', kind: 'choice', options: Array.from({ length: 10 }, (_, i) => '[' + i * 10 + '-' + (i * 10 + 10) + ')') },
  ...[['number_inpatient', 0, 100], ['number_emergency', 0, 100], ['number_outpatient', 0, 200],
    ['time_in_hospital', 1, 14], ['num_lab_procedures', 0, 200], ['num_medications', 0, 100],
    ['number_diagnoses', 0, 30]].map(([key, min, max]) => ({ key, kind: 'number', min, max })),
  { key: 'A1Cresult', kind: 'choice', options: ['not_recorded', 'Norm', '>7', '>8'] },
]
const header = fields.map(f => f.key).join(',')
const row = '[60-70),1,0,2,4,30,12,7,not_recorded'
assert.equal(parseDiseaseCsv(header + '\n' + row, fields).ignoredId, false)
const identified = parseDiseaseCsv('member_id,' + header + '\r\n"private, value",' + row, fields)
assert.equal(identified.ignoredId, true)
assert.equal('member_id' in identified.rows[0], false)
assert.throws(() => parseDiseaseCsv('name,' + header + '\nname,' + row, fields))
assert.throws(() => parseDiseaseCsv(header + '\n' + row.replace(',4,', ',99,'), fields))
assert.throws(() => parseDiseaseCsv(header + '\n' + row.replace('not_recorded', 'invalid'), fields))

const dir = resolve(root, 'data/external/Sample Patient data/RiskLens CSV')
for (const name of ['type1_diabetes_01.csv', 'type2_diabetes_01.csv', 'hypertension_01.csv']) {
  const result = parseDiseaseCsv(readFileSync(resolve(dir, name), 'utf8'), fields)
  assert.equal(result.ignoredId, true)
  assert.ok(result.rows.every(record => !('member_id' in record)))
  console.log(name + ': ' + result.rows.length + ' rows accepted with IDs removed')
}
