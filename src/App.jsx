import React, { useState } from 'react';
import {
  Container,
  Typography,
  Box,
  Button,
  Paper,
  TextField,
  Alert,
  Stack,
  Chip,
  ThemeProvider,
  createTheme,
  CssBaseline,
  Tooltip
} from '@mui/material';
import {
  LocalFireDepartment as BombIcon,
  CheckCircle as SafeIcon,
  Lightbulb as HintIcon,
  Refresh as ResetIcon,
  Psychology as SolveIcon
} from '@mui/icons-material';

const darkTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#90caf9' },
    success: { main: '#66bb6a' },
    error: { main: '#f44336' },
    warning: { main: '#ffa726' },
  },
});

const GRID_SIZE = 6;

function analyzeBoard(rowTotals, colTotals, grid) {
  const solutions = [];
  const unknownCells = [];
  const mask = Array(GRID_SIZE).fill(0).map(() => Array(GRID_SIZE).fill(0));
  const rowPlacedBombs = Array(GRID_SIZE).fill(0);
  const colPlacedBombs = Array(GRID_SIZE).fill(0);
  const rowRemaining = Array(GRID_SIZE).fill(0);
  const colRemaining = Array(GRID_SIZE).fill(0);

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const val = grid[r][c];
      if (val === 'B') {
        mask[r][c] = 1;
        rowPlacedBombs[r]++;
        colPlacedBombs[c]++;
      } else if (val === null) {
        unknownCells.push({ r, c });
        rowRemaining[r]++;
        colRemaining[c]++;
      }
    }
  }

  for (let i = 0; i < GRID_SIZE; i++) {
    if (rowPlacedBombs[i] > rowTotals[i] || rowPlacedBombs[i] + rowRemaining[i] < rowTotals[i]) {
      return { error: `Row ${i + 1} total (${rowTotals[i]}) is impossible with current bombs/spaces.` };
    }
    if (colPlacedBombs[i] > colTotals[i] || colPlacedBombs[i] + colRemaining[i] < colTotals[i]) {
      return { error: `Column ${i + 1} total (${colTotals[i]}) is impossible with current bombs/spaces.` };
    }
  }

  const isAssigned = Array(GRID_SIZE).fill(false).map(() => Array(GRID_SIZE).fill(false));

  const checkAdjacency = (r, c, strict) => {
    const target = grid[r][c];
    if (typeof target !== 'number') return true;
    let bombs = 0;
    let unknowns = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
          if (mask[nr][nc] === 1) bombs++;
          else if (grid[nr][nc] === null && !isAssigned[nr][nc]) unknowns++;
        }
      }
    }
    if (bombs > target) return false;
    if (strict && bombs !== target) return false;
    if (!strict && bombs + unknowns < target) return false;
    return true;
  };

  function backtrack(idx) {
    if (solutions.length >= 15000) return;

    if (idx === unknownCells.length) {
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          if (typeof grid[r][c] === 'number' && !checkAdjacency(r, c, true)) return;
        }
      }
      solutions.push(mask.map(row => [...row]));
      return;
    }

    const { r, c } = unknownCells[idx];
    rowRemaining[r]--;
    colRemaining[c]--;
    isAssigned[r][c] = true;

    if (rowPlacedBombs[r] + rowRemaining[r] >= rowTotals[r] &&
        colPlacedBombs[c] + colRemaining[c] >= colTotals[c]) {
      mask[r][c] = 0;
      let valid = true;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
            if (!checkAdjacency(nr, nc, false)) {
              valid = false;
              break;
            }
          }
        }
        if (!valid) break;
      }
      if (valid) backtrack(idx + 1);
    }

    if (rowPlacedBombs[r] + 1 <= rowTotals[r] &&
        colPlacedBombs[c] + 1 <= colTotals[c]) {
      mask[r][c] = 1;
      rowPlacedBombs[r]++;
      colPlacedBombs[c]++;
      let valid = true;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
            if (!checkAdjacency(nr, nc, false)) {
              valid = false;
              break;
            }
          }
        }
        if (!valid) break;
      }
      if (valid) backtrack(idx + 1);
      rowPlacedBombs[r]--;
      colPlacedBombs[c]--;
    }

    mask[r][c] = 0;
    isAssigned[r][c] = false;
    rowRemaining[r]++;
    colRemaining[c]++;
  }

  backtrack(0);

  if (solutions.length === 0) {
    return { error: 'No valid board exists! Double-check your row/column totals and revealed numbers.' };
  }

  const analysis = Array(GRID_SIZE).fill(null).map(() => Array(GRID_SIZE).fill(null));
  let foundCertainty = false;
  let bestCell = null;
  let minDiff = Infinity;

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (grid[r][c] !== null) continue;

      let bombCount = 0;
      for (let s = 0; s < solutions.length; s++) {
        if (solutions[s][r][c] === 1) bombCount++;
      }

      if (bombCount === solutions.length) {
        analysis[r][c] = 'CERTAIN_BOMB';
        foundCertainty = true;
      } else if (bombCount === 0) {
        analysis[r][c] = 'CERTAIN_SAFE';
        foundCertainty = true;
      } else {
        const safeCount = solutions.length - bombCount;
        const diff = Math.abs(bombCount - safeCount);
        const bombProb = Math.round((bombCount / solutions.length) * 100);
        if (diff < minDiff) {
          minDiff = diff;
          bestCell = { r, c, bombProb };
        }
      }
    }
  }

  return {
    foundCertainty,
    analysis,
    bestCell: foundCertainty ? null : bestCell,
    totalValidBoards: solutions.length,
    capped: solutions.length >= 15000
  };
}

export default function App() {
  const [rowTotals, setRowTotals] = useState(Array(GRID_SIZE).fill(0));
  const [colTotals, setColTotals] = useState(Array(GRID_SIZE).fill(0));
  const [grid, setGrid] = useState(Array(GRID_SIZE).fill(null).map(() => Array(GRID_SIZE).fill(null)));
  const [selectedCell, setSelectedCell] = useState(null);
  const [solverResult, setSolverResult] = useState(null);

  const handleTotalChange = (type, index, value) => {
    const num = Math.max(0, Math.min(6, parseInt(value, 10) || 0));
    if (type === 'row') {
      const updated = [...rowTotals];
      updated[index] = num;
      setRowTotals(updated);
    } else {
      const updated = [...colTotals];
      updated[index] = num;
      setColTotals(updated);
    }
    setSolverResult(null);
  };

  const updateCell = (r, c, value) => {
    const updated = grid.map(row => [...row]);
    updated[r][c] = value;
    setGrid(updated);
    setSolverResult(null);
  };

  const handleKeyDown = (e) => {
    if (!selectedCell) return;
    const { r, c } = selectedCell;
    if (e.key >= '0' && e.key <= '8') {
      updateCell(r, c, parseInt(e.key, 10));
    } else if (e.key.toLowerCase() === 'b') {
      updateCell(r, c, 'B');
    } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === ' ') {
      updateCell(r, c, null);
    }
  };

  const handleAnalyze = () => {
    const result = analyzeBoard(rowTotals, colTotals, grid);
    setSolverResult(result);
  };

  const handleReset = () => {
    setRowTotals(Array(GRID_SIZE).fill(0));
    setColTotals(Array(GRID_SIZE).fill(0));
    setGrid(Array(GRID_SIZE).fill(null).map(() => Array(GRID_SIZE).fill(null)));
    setSelectedCell(null);
    setSolverResult(null);
  };

  const getCellAppearance = (r, c) => {
    const val = grid[r][c];
    const isSelected = selectedCell && selectedCell.r === r && selectedCell.c === c;
    const hint = solverResult && solverResult.analysis && solverResult.analysis[r][c];
    const isBestGuess = solverResult && solverResult.bestCell && solverResult.bestCell.r === r && solverResult.bestCell.c === c;

    let bgcolor = '#1e1e1e';
    let borderColor = isSelected ? '#90caf9' : '#444';
    let borderWidth = isSelected ? 3 : 1;
    let content = null;

    if (val === 'B') {
      bgcolor = '#4a1515';
      content = <BombIcon color="error" />;
    } else if (typeof val === 'number') {
      bgcolor = '#2c3e50';
      content = <Typography variant="h6" fontWeight="bold">{val}</Typography>;
    } else if (hint === 'CERTAIN_SAFE') {
      bgcolor = 'rgba(102, 187, 106, 0.25)';
      borderColor = '#66bb6a';
      borderWidth = 2;
      content = <SafeIcon color="success" fontSize="small" />;
    } else if (hint === 'CERTAIN_BOMB') {
      bgcolor = 'rgba(244, 67, 54, 0.25)';
      borderColor = '#f44336';
      borderWidth = 2;
      content = <BombIcon color="error" fontSize="small" />;
    } else if (isBestGuess) {
      bgcolor = 'rgba(255, 167, 38, 0.25)';
      borderColor = '#ffa726';
      borderWidth = 2;
      content = <HintIcon color="warning" fontSize="small" />;
    }

    return { bgcolor, borderColor, borderWidth, content };
  };

  const numberButtons =;

  return (
    <ThemeProvider theme={darkTheme}>
      <CssBaseline />
      <Container maxWidth="sm" sx={{ py: 4 }} onKeyDown={handleKeyDown} tabIndex={0}>
        <Paper elevation={4} sx={{ p: 3, borderRadius: 3 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
            <Typography variant="h5" fontWeight="bold">
              6x6 Grid Bomb Solver
            </Typography>
            <Button
              variant="outlined"
              color="secondary"
              startIcon={<ResetIcon />}
              onClick={handleReset}
            >
              Solve New Game
            </Button>
          </Stack>

          <Typography variant="body2" color="text.secondary" mb={3}>
            1. Enter the bomb totals for each row and column.
            <br />
            2. Click a cell and use the buttons below (or type 0-8, B, or Backspace) to input revealed tiles.
3. Click Analyze Board to get the next deduction or optimal guess.
<Paper variant="outlined" sx={{ p: 1.5, mb: 3, bgcolor: 'background.default' }}>

{selectedCell
? Editing Cell (Row ${selectedCell.r + 1}, Col ${selectedCell.c + 1})
: 'Select a cell above to set its revealed value'}


<Button
size="small"
variant="outlined"
disabled={!selectedCell}
onClick={() => updateCell(selectedCell.r, selectedCell.c, null)}
>
Unknown

<Button
size="small"
variant="outlined"
color="error"
disabled={!selectedCell}
onClick={() => updateCell(selectedCell.r, selectedCell.c, 'B')}
>
Bomb

{numberButtons.map((num) => (
<Button
key={num}
size="small"
variant="contained"
color="primary"
disabled={!selectedCell}
onClick={() => updateCell(selectedCell.r, selectedCell.c, num)}
sx={{ minWidth: 34 }}
>
{num}

))}

<Button
fullWidth
variant="contained"
size="large"
startIcon={}
onClick={handleAnalyze}
sx={{ mb: 2, py: 1.2, fontWeight: 'bold' }}
>
Analyze Board
{solverResult && solverResult.error && (
<Alert severity="error" sx={{ mb: 2 }}>
{solverResult.error}

)}
{solverResult && !solverResult.error && (
)}



);
}
