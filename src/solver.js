const SIZE = 6

const inBounds = (r, c) => r >= 0 && r < SIZE && c >= 0 && c < SIZE

function neighbors(r, c) {
  const result = []
  for (let rr = r - 1; rr <= r + 1; rr += 1) {
    for (let cc = c - 1; cc <= c + 1; cc += 1) {
      if ((rr !== r || cc !== c) && inBounds(rr, cc)) result.push([rr, cc])
    }
  }
  return result
}

function validateInput(rowTotals, colTotals, cells) {
  if (rowTotals.length !== SIZE || colTotals.length !== SIZE || cells.length !== SIZE) {
    return 'The board must be exactly 6 × 6.'
  }
  for (const total of [...rowTotals, ...colTotals]) {
    if (!Number.isInteger(total) || total < 0 || total > SIZE) {
      return 'Enter a whole-number bomb total from 0 to 6 for every row and column.'
    }
  }
  if (rowTotals.reduce((a, b) => a + b, 0) !== colTotals.reduce((a, b) => a + b, 0)) {
    return 'The row totals and column totals do not add up to the same number of bombs.'
  }
  for (let r = 0; r < SIZE; r += 1) {
    if (!Array.isArray(cells[r]) || cells[r].length !== SIZE) return 'The board must be exactly 6 × 6.'
    for (const cell of cells[r]) {
      if (!cell || !['unknown', 'bomb', 'number'].includes(cell.type)) return 'A cell has an invalid state.'
      if (cell.type === 'number' && (!Number.isInteger(cell.value) || cell.value < 0 || cell.value > 8)) {
        return 'Revealed numbers must be whole numbers from 0 to 8.'
      }
    }
  }
  return null
}

function makeInitialStates(cells) {
  return cells.map(row => row.map(cell => (
    cell.type === 'bomb' ? 1 : cell.type === 'number' ? 0 : -1
  )))
}

function propagate(rowTotals, colTotals, cells) {
  const states = makeInitialStates(cells)
  let changed = true

  function applyConstraint(coords, requiredBombs) {
    let knownBombs = 0
    const unknown = []
    for (const [r, c] of coords) {
      if (states[r][c] === 1) knownBombs += 1
      else if (states[r][c] === -1) unknown.push([r, c])
    }
    const remaining = requiredBombs - knownBombs
    if (remaining < 0 || remaining > unknown.length) return false
    if (unknown.length > 0 && (remaining === 0 || remaining === unknown.length)) {
      const forced = remaining === 0 ? 0 : 1
      for (const [r, c] of unknown) states[r][c] = forced
      changed = true
    }
    return true
  }

  while (changed) {
    changed = false

    for (let r = 0; r < SIZE; r += 1) {
      if (!applyConstraint(Array.from({ length: SIZE }, (_, c) => [r, c]), rowTotals[r])) {
        return { contradiction: true, reason: `Row ${r + 1} conflicts with its bomb total.` }
      }
    }

    for (let c = 0; c < SIZE; c += 1) {
      if (!applyConstraint(Array.from({ length: SIZE }, (_, r) => [r, c]), colTotals[c])) {
        return { contradiction: true, reason: `Column ${c + 1} conflicts with its bomb total.` }
      }
    }

    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        if (cells[r][c].type !== 'number') continue
        const coords = neighbors(r, c)
        if (!applyConstraint(coords, cells[r][c].value)) {
          return { contradiction: true, reason: `The revealed ${cells[r][c].value} at ${cellName(r, c)} conflicts with its neighbors.` }
        }
      }
    }
  }

  return { states, contradiction: false }
}

function entropy(counts, total) {
  let result = 0
  for (const count of counts.values()) {
    if (!count) continue
    const p = count / total
    result -= p * Math.log2(p)
  }
  return result
}

function cellName(r, c) {
  return `${String.fromCharCode(65 + c)}${r + 1}`
}

export function solveBoard(rowTotals, colTotals, cells) {
  const inputError = validateInput(rowTotals, colTotals, cells)
  if (inputError) return { status: 'invalid', message: inputError }

  const propagated = propagate(rowTotals, colTotals, cells)
  if (propagated.contradiction) {
    return { status: 'inconsistent', message: propagated.reason }
  }

  const fixed = propagated.states
  const candidates = Array.from({ length: SIZE }, (_, r) => {
    const masks = []
    for (let mask = 0; mask < 64; mask += 1) {
      let bits = 0
      for (let c = 0; c < SIZE; c += 1) bits += (mask >> c) & 1
      if (bits !== rowTotals[r]) continue
      let allowed = true
      for (let c = 0; c < SIZE; c += 1) {
        const bit = (mask >> c) & 1
        if (fixed[r][c] !== -1 && fixed[r][c] !== bit) {
          allowed = false
          break
        }
      }
      if (allowed) masks.push(mask)
    }
    return masks
  })

  if (candidates.some(list => list.length === 0)) {
    return { status: 'inconsistent', message: 'At least one row cannot satisfy its total and the entered cell information.' }
  }

  const columnUsed = Array(SIZE).fill(0)
  const chosenRows = Array(SIZE).fill(0)
  const solutions = []
  let exceededLimit = false
  const MAX_SOLUTIONS = 2_000_000

  function clueRowIsValid(clueRow) {
    for (let c = 0; c < SIZE; c += 1) {
      const clue = cells[clueRow][c]
      if (clue.type !== 'number') continue
      let count = 0
      for (const [rr, cc] of neighbors(clueRow, c)) {
        count += (chosenRows[rr] >> cc) & 1
      }
      if (count !== clue.value) return false
    }
    return true
  }

  function visit(r) {
    if (solutions.length >= MAX_SOLUTIONS) {
      exceededLimit = true
      return
    }

    if (r === SIZE) {
      for (let c = 0; c < SIZE; c += 1) {
        if (columnUsed[c] !== colTotals[c]) return
      }
      if (!clueRowIsValid(SIZE - 1)) return
      solutions.push(chosenRows.slice())
      return
    }

    for (const mask of candidates[r]) {
      let valid = true
      for (let c = 0; c < SIZE; c += 1) {
        columnUsed[c] += (mask >> c) & 1
        const remainingRows = SIZE - r - 1
        if (columnUsed[c] > colTotals[c] || columnUsed[c] + remainingRows < colTotals[c]) valid = false
      }

      if (valid) {
        chosenRows[r] = mask
        // Once row r is selected, every clue in row r-1 has all its neighbors assigned.
        if (r === 0 || clueRowIsValid(r - 1)) visit(r + 1)
      }

      for (let c = 0; c < SIZE; c += 1) columnUsed[c] -= (mask >> c) & 1
      if (exceededLimit) return
    }
  }

  visit(0)

  if (exceededLimit) {
    return {
      status: 'too-many',
      message: `More than ${MAX_SOLUTIONS.toLocaleString()} valid boards fit the information. Add another revealed cell or confirmed bomb and solve again.`,
    }
  }

  if (solutions.length === 0) {
    return {
      status: 'inconsistent',
      message: 'No possible board satisfies all row totals, column totals, revealed numbers, and confirmed bombs. Check the entries.',
    }
  }

  const total = solutions.length
  const certain = []
  const unknownCells = []

  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (cells[r][c].type !== 'unknown') continue
      let bombCount = 0
      const outcomes = new Map()
      for (const solution of solutions) {
        const isBomb = (solution[r] >> c) & 1
        if (isBomb) {
          bombCount += 1
          outcomes.set('Bomb', (outcomes.get('Bomb') || 0) + 1)
        } else {
          let adjacent = 0
          for (const [rr, cc] of neighbors(r, c)) adjacent += (solution[rr] >> cc) & 1
          outcomes.set(String(adjacent), (outcomes.get(String(adjacent)) || 0) + 1)
        }
      }

      if (bombCount === 0 || bombCount === total) {
        const kind = bombCount === total ? 'bomb' : 'safe'
        const wasDirect = fixed[r][c] !== -1
        certain.push({
          row: r, col: c, name: cellName(r, c), kind,
          method: wasDirect ? 'direct' : 'contradiction',
          explanation: wasDirect
            ? 'The row, column, or a revealed number forces this cell.'
            : `Assuming this cell is ${kind === 'bomb' ? 'safe' : 'a bomb'} leaves no valid board.`,
        })
      } else {
        unknownCells.push({
          row: r, col: c, name: cellName(r, c),
          bombProbability: bombCount / total,
          information: entropy(outcomes, total),
          outcomes: Object.fromEntries(outcomes),
        })
      }
    }
  }

  unknownCells.sort((a, b) => b.information - a.information)
  const direct = certain.filter(item => item.method === 'direct')
  const contradiction = certain.filter(item => item.method === 'contradiction')

  return {
    status: 'solved',
    solutionCount: total,
    certain,
    direct,
    contradiction,
    recommendation: certain.length === 0 ? (unknownCells[0] || null) : null,
    unknownCount: cells.flat().filter(cell => cell.type === 'unknown').length,
  }
}
