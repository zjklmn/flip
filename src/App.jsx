import { useMemo, useState } from 'react'
import {
  Alert, Box, Button, Card, CardContent, Chip, Container, Dialog,
  DialogActions, DialogContent, DialogTitle, Divider, Grid, IconButton,
  Paper, Stack, TextField, Tooltip, Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import BombIcon from '@mui/icons-material/Whatshot'
import LightbulbOutlinedIcon from '@mui/icons-material/LightbulbOutlined'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import SearchIcon from '@mui/icons-material/Search'
import { solveBoard } from './solver.js'

const N = 6
const emptyBoard = () => Array.from({ length: N }, () =>
  Array.from({ length: N }, () => ({ type: 'unknown', value: null })),
)
const defaultTotals = [1, 1, 1, 1, 1, 1]

function CellDialog({ cell, onClose, onChoose }) {
  if (!cell) return null
  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Edit cell {String.fromCharCode(65 + cell.col)}{cell.row + 1}</DialogTitle>
      <DialogContent>
        <Typography color="text.secondary" variant="body2" sx={{ mb: 2 }}>
          Choose what the game currently shows in this cell.
        </Typography>
        <Stack spacing={1}>
          <Button variant="outlined" color="inherit" onClick={() => onChoose({ type: 'unknown', value: null })}>
            Unknown / covered
          </Button>
          <Button variant="outlined" color="error" startIcon={<BombIcon />} onClick={() => onChoose({ type: 'bomb', value: null })}>
            Confirmed bomb
          </Button>
          <Divider sx={{ my: 1 }} />
          <Typography variant="subtitle2">Revealed number (adjacent bombs)</Typography>
          <Grid container spacing={1}>
            {Array.from({ length: 9 }, (_, value) => (
              <Grid item xs={4} key={value}>
                <Button
                  fullWidth
                  variant={cell.type === 'number' && cell.value === value ? 'contained' : 'outlined'}
                  onClick={() => onChoose({ type: 'number', value })}
                >
                  {value}
                </Button>
              </Grid>
            ))}
          </Grid>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
      </DialogActions>
    </Dialog>
  )
}

function Cell({ cell, row, col, result, onClick }) {
  const name = `${String.fromCharCode(65 + col)}${row + 1}`
  const certain = result?.certain?.find(item => item.row === row && item.col === col)
  const recommended = result?.recommendation?.row === row && result?.recommendation?.col === col
  let background = '#f0f2f7'
  let border = '1px solid #dfe3ed'
  let color = '#344054'
  let content = ''

  if (cell.type === 'bomb') {
    background = '#ffebeb'; border = '1px solid #efb5b5'; color = '#b42318'; content = '💣'
  } else if (cell.type === 'number') {
    background = '#e8efff'; border = '1px solid #c6d4ff'; color = '#3048a5'; content = cell.value
  }

  if (certain?.kind === 'bomb') {
    background = '#ffe2e2'; border = '2px solid #d84b4b'; color = '#a51d1d'
    if (cell.type === 'unknown') content = '💣'
  } else if (certain?.kind === 'safe') {
    background = '#ddf5e9'; border = '2px solid #38a574'; color = '#176b48'
    if (cell.type === 'unknown') content = '✓'
  } else if (recommended) {
    background = '#f0eaff'; border = '2px solid #8a63d2'; color = '#6840b0'
    content = '★'
  }

  return (
    <Tooltip title={`${name}${certain ? ` — certain ${certain.kind}` : recommended ? ' — best information pick' : ''}`}>
      <Button
        onClick={onClick}
        aria-label={`Edit cell ${name}`}
        sx={{
          minWidth: 0, width: '100%', aspectRatio: '1 / 1', p: 0,
          borderRadius: 2, border, backgroundColor: background, color,
          fontSize: { xs: '1rem', sm: '1.2rem' }, fontWeight: 800,
          '&:hover': { backgroundColor: background, filter: 'brightness(0.97)' },
        }}
      >
        {content}
      </Button>
    </Tooltip>
  )
}

function TotalInput({ label, value, onChange }) {
  return (
    <TextField
      label={label}
      type="number"
      size="small"
      value={value}
      onChange={event => onChange(event.target.value)}
      inputProps={{ min: 0, max: 6, step: 1, 'aria-label': label }}
      sx={{ width: 76, '& input': { textAlign: 'center', fontWeight: 700 } }}
    />
  )
}

export default function App() {
  const [board, setBoard] = useState(emptyBoard)
  const [rows, setRows] = useState(defaultTotals.map(String))
  const [cols, setCols] = useState(defaultTotals.map(String))
  const [editing, setEditing] = useState(null)
  const [result, setResult] = useState(null)
  const [hasSolved, setHasSolved] = useState(false)

  const numericRows = useMemo(() => rows.map(Number), [rows])
  const numericCols = useMemo(() => cols.map(Number), [cols])

  function updateCell(row, col, value) {
    setBoard(current => current.map((line, r) =>
      line.map((item, c) => r === row && c === col ? value : item),
    ))
    setResult(null)
    setHasSolved(false)
    setEditing(null)
  }

  function updateTotal(setter, index, value) {
    setter(current => current.map((item, i) => i === index ? value : item))
    setResult(null)
    setHasSolved(false)
  }

  function solve() {
    const parsedRows = rows.map(value => value.trim() === '' ? NaN : Number(value))
    const parsedCols = cols.map(value => value.trim() === '' ? NaN : Number(value))
    const next = solveBoard(parsedRows, parsedCols, board)
    setResult(next)
    setHasSolved(true)
  }

  function newGame() {
    setBoard(emptyBoard())
    setRows(defaultTotals.map(String))
    setCols(defaultTotals.map(String))
    setResult(null)
    setHasSolved(false)
    setEditing(null)
  }

  const bombTotal = rows.every(v => v !== '') ? numericRows.reduce((a, b) => a + b, 0) : '—'
  const enteredCells = board.flat().filter(cell => cell.type !== 'unknown').length

  return (
    <Box sx={{ minHeight: '100vh', pb: 6 }}>
      <Container maxWidth="md" sx={{ pt: { xs: 3, sm: 5 } }}>
        <Stack spacing={3}>
          <Box>
            <Stack direction="row" alignItems="center" spacing={1.2} sx={{ mb: 1 }}>
              <Box sx={{ width: 42, height: 42, borderRadius: 3, bgcolor: '#e9eaff', color: 'primary.main', display: 'grid', placeItems: 'center' }}>
                <BombIcon />
              </Box>
              <Typography variant="h4" fontWeight={800} letterSpacing="-0.04em">
                Bomb Grid Solver
              </Typography>
            </Stack>
            <Typography color="text.secondary">
              Enter the row and column bomb totals, record what you have revealed, and find the safest next move.
            </Typography>
          </Box>

          <Card variant="outlined">
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              <Stack spacing={2.5}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
                  <Box>
                    <Typography variant="h6" fontWeight={750}>1. Enter the board</Typography>
                    <Typography variant="body2" color="text.secondary">Tap any cell to mark it as unknown, a bomb, or a revealed number.</Typography>
                  </Box>
                  <Chip size="small" label={`${enteredCells}/36 cells recorded`} variant="outlined" />
                </Stack>

                <Box sx={{ display: 'flex', justifyContent: 'center', overflowX: 'auto', pb: 0.5 }}>
                  <Box sx={{ display: 'grid', gridTemplateColumns: '42px repeat(6, minmax(38px, 58px))', gap: { xs: 0.6, sm: 0.9 }, width: 'max-content' }}>
                    <Box />
                    {cols.map((value, c) => (
                      <Box key={`col-${c}`} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5 }}>
                        <Typography variant="caption" color="text.secondary" fontWeight={700}> {String.fromCharCode(65 + c)} </Typography>
                        <TotalInput label={`Column ${String.fromCharCode(65 + c)}`} value={value} onChange={v => updateTotal(setCols, c, v)} />
                      </Box>
                    ))}
                    {rows.map((value, r) => (
                      <Box key={`row-${r}`} sx={{ display: 'contents' }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
                          <Typography variant="caption" color="text.secondary" fontWeight={700}> {r + 1} </Typography>
                          <TotalInput label={`Row ${r + 1}`} value={value} onChange={v => updateTotal(setRows, r, v)} />
                        </Box>
                        {board[r].map((cell, c) => (
                          <Cell
                            key={`${r}-${c}`}
                            cell={cell}
                            row={r}
                            col={c}
                            result={result?.status === 'solved' ? result : null}
                            onClick={() => setEditing({ ...cell, row: r, col: c })}
                          />
                        ))}
                      </Box>
                    ))}
                  </Box>
                </Box>

                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Chip size="small" sx={{ bgcolor: '#f0f2f7' }} label="Covered / unknown" />
                  <Chip size="small" sx={{ bgcolor: '#e8efff', color: '#3048a5' }} label="Revealed number" />
                  <Chip size="small" sx={{ bgcolor: '#ffebeb', color: '#b42318' }} label="Confirmed bomb" />
                  <Chip size="small" sx={{ bgcolor: '#ddf5e9', color: '#176b48' }} label="Certain safe" />
                </Stack>

                <Alert severity="info" sx={{ py: 0 }}>
                  The number in a revealed cell counts bombs in all 8 surrounding positions, including diagonals. Edge and corner cells have fewer neighbors.
                </Alert>

                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.2}>
                  <Button variant="contained" size="large" startIcon={<SearchIcon />} onClick={solve} fullWidth>
                    Solve board
                  </Button>
                  <Button variant="outlined" color="inherit" size="large" startIcon={<RestartAltIcon />} onClick={newGame}>
                    New game
                  </Button>
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  Total bombs from row entries: {bombTotal}. Row and column totals must agree.
                </Typography>
              </Stack>
            </CardContent>
          </Card>

          {hasSolved && result && (
            <Card variant="outlined">
              <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                <Stack spacing={2}>
                  <Typography variant="h6" fontWeight={750}>2. Solver result</Typography>
                  {result.status === 'invalid' || result.status === 'inconsistent' || result.status === 'too-many' ? (
                    <Alert severity={result.status === 'too-many' ? 'warning' : 'error'}>{result.message}</Alert>
                  ) : (
                    <>
                      <Alert severity="success">
                        {result.solutionCount.toLocaleString()} valid board {result.solutionCount === 1 ? 'configuration' : 'configurations'} match the information entered.
                      </Alert>

                      {result.certain.length > 0 ? (
                        <>
                          <Typography fontWeight={700}>Certain moves</Typography>
                          {result.direct.length > 0 && (
                            <Box>
                              <Chip color="success" size="small" label="Direct deductions" sx={{ mb: 1 }} />
                              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                                Forced by a row total, column total, or revealed number and its adjacent cells.
                              </Typography>
                              <Stack direction="row" flexWrap="wrap" gap={1}>
                                {result.direct.map(item => (
                                  <Chip key={item.name} color={item.kind === 'bomb' ? 'error' : 'success'} variant="outlined" label={`${item.name}: ${item.kind.toUpperCase()}`} />
                                ))}
                              </Stack>
                            </Box>
                          )}
                          {result.contradiction.length > 0 && (
                            <Box>
                              <Chip color="info" size="small" label="Contradiction deductions" sx={{ mb: 1 }} />
                              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                                These cells are certain only after checking whether each possible assumption can lead to a valid complete board.
                              </Typography>
                              <Stack direction="row" flexWrap="wrap" gap={1}>
                                {result.contradiction.map(item => (
                                  <Chip key={item.name} color={item.kind === 'bomb' ? 'error' : 'success'} variant="outlined" label={`${item.name}: ${item.kind.toUpperCase()}`} />
                                ))}
                              </Stack>
                            </Box>
                          )}
                          <Alert severity="success" icon={<LightbulbOutlinedIcon />}>
                            The grid highlights every currently unknown cell that is guaranteed to be a bomb or safe. You can enter the result of a move and solve again.
                          </Alert>
                        </>
                      ) : result.recommendation ? (
                        <Box>
                          <Alert severity="info" icon={<LightbulbOutlinedIcon />}>
                            No cell can be classified as certainly safe or certainly a bomb. The highlighted cell has the highest expected information gain among the remaining choices.
                          </Alert>
                          <Paper variant="outlined" sx={{ mt: 2, p: 2, bgcolor: '#f7f3ff', borderColor: '#c9b7ef' }}>
                            <Typography variant="overline" color="secondary">Best information pick</Typography>
                            <Typography variant="h4" fontWeight={800} color="#6840b0">{result.recommendation.name}</Typography>
                            <Typography variant="body2" sx={{ mt: 0.5 }}>
                              Bomb probability: {(result.recommendation.bombProbability * 100).toFixed(1)}%
                            </Typography>
                            <Typography variant="body2">
                              Expected information: {result.recommendation.information.toFixed(3)} bits
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                              Possible outcomes: {Object.entries(result.recommendation.outcomes).map(([outcome, count]) => `${outcome === 'Bomb' ? 'Bomb' : `Number ${outcome}`} (${(count / result.solutionCount * 100).toFixed(1)}%)`).join(' · ')}
                            </Typography>
                          </Paper>
                        </Box>
                      ) : (
                        <Alert severity="success">All cells have been entered. There are no unknown cells left to recommend.</Alert>
                      )}
                    </>
                  )}
                </Stack>
              </CardContent>
            </Card>
          )}

          <Box sx={{ textAlign: 'center', pt: 1 }}>
            <Typography variant="caption" color="text.secondary">
              Solver checks complete board configurations against every row, column, revealed number, and confirmed bomb.
            </Typography>
          </Box>
        </Stack>
      </Container>

      <CellDialog
        cell={editing}
        onClose={() => setEditing(null)}
        onChoose={value => updateCell(editing.row, editing.col, value)}
      />
    </Box>
  )
}
