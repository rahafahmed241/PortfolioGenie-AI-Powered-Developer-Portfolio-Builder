/**
 * Read an uploaded .xlsx or .csv file in the browser — same API as on Whacka.
 * @returns {Promise<{ columns: string[], rows: Array<object>|Array<string[]>, rowCount: number, sheetNames?: string[], sheet?: string }>}
 */

function parseCsv(text) {
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  const delim = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ','
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i += 1 }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === delim) { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += ch
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ''))
}

function shape(matrix, header) {
  const cells = matrix.map((r) => r.map((c) => (c == null ? '' : String(c instanceof Date ? c.toISOString().slice(0, 10) : c).trim())))
  if (!header) return { columns: [], rows: cells, rowCount: cells.length }
  const [head = [], ...rest] = cells
  const columns = head.map((h, i) => h || `Column ${i + 1}`)
  const rows = rest.map((r) => Object.fromEntries(columns.map((c, i) => [c, r[i] ?? ''])))
  return { columns, rows, rowCount: rows.length }
}

export async function readSpreadsheet(file, options = {}) {
  if (!file) throw new Error('readSpreadsheet: no file provided')
  if (typeof file.size === 'number' && file.size === 0) throw new Error('That file is empty.')
  const header = options.header !== false
  const name = String(file.name || '').toLowerCase()
  if (name.endsWith('.csv') || name.endsWith('.tsv') || (file.type || '').includes('csv') || name.endsWith('.txt')) {
    const text = (await file.text()).replace(/^﻿/, '')
    return shape(parseCsv(name.endsWith('.tsv') ? text.replace(/\t/g, ',') : text), header)
  }
  const { default: readExcelFile } = await import('read-excel-file/browser')
  const sheets = await readExcelFile(file)
  const sheetNames = sheets.map((s) => s.sheet)
  let pick = null
  if (typeof options.sheet === 'number') pick = sheets[options.sheet]
  else if (options.sheet) pick = sheets.find((s) => s.sheet === options.sheet)
  if (!pick) pick = sheets.find((s) => Array.isArray(s.data) && s.data.length) || sheets[0]
  if (!pick) throw new Error('That file has no sheets.')
  return { ...shape(pick.data || [], header), sheetNames, sheet: pick.sheet }
}

export const spreadsheet = { read: readSpreadsheet }
