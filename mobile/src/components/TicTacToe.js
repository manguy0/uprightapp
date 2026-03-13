import React, {useState, useCallback} from 'react';
import {View, Text, TouchableOpacity, StyleSheet} from 'react-native';

const EMPTY = Array(9).fill(null);

function checkWinner(board) {
  const lines = [
    [0,1,2],[3,4,5],[6,7,8], // rows
    [0,3,6],[1,4,7],[2,5,8], // cols
    [0,4,8],[2,4,6],         // diags
  ];
  for (const [a,b,c] of lines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }
  return null;
}

function isFull(board) {
  return board.every(c => c !== null);
}

// Medium bot: sometimes plays best move, sometimes random
function botMove(board) {
  const empty = board.map((c, i) => c === null ? i : -1).filter(i => i >= 0);
  if (!empty.length) return -1;

  // 40% chance: play smart (block or win)
  if (Math.random() < 0.4) {
    // Try to win
    for (const i of empty) {
      const test = [...board];
      test[i] = 'O';
      if (checkWinner(test) === 'O') return i;
    }
    // Try to block
    for (const i of empty) {
      const test = [...board];
      test[i] = 'X';
      if (checkWinner(test) === 'X') return i;
    }
    // Take center
    if (board[4] === null) return 4;
  }

  // Otherwise random
  return empty[Math.floor(Math.random() * empty.length)];
}

export default function TicTacToe({onWin}) {
  const [board, setBoard] = useState([...EMPTY]);
  const [message, setMessage] = useState('Your turn (X)');
  const [locked, setLocked] = useState(false);

  const reset = useCallback(() => {
    setBoard([...EMPTY]);
    setMessage('Your turn (X)');
    setLocked(false);
  }, []);

  const handlePress = useCallback((i) => {
    if (locked || board[i]) return;

    const next = [...board];
    next[i] = 'X';

    const winner = checkWinner(next);
    if (winner === 'X') {
      setBoard(next);
      setMessage('You win!');
      setLocked(true);
      setTimeout(() => onWin(), 800);
      return;
    }

    if (isFull(next)) {
      setBoard(next);
      setMessage('Draw! Try again...');
      setLocked(true);
      setTimeout(reset, 1200);
      return;
    }

    // Bot turn
    setLocked(true);
    const bi = botMove(next);
    next[bi] = 'O';
    setBoard(next);

    const botWin = checkWinner(next);
    if (botWin === 'O') {
      setMessage('Bot wins! Try again...');
      setTimeout(reset, 1200);
      return;
    }

    if (isFull(next)) {
      setMessage('Draw! Try again...');
      setTimeout(reset, 1200);
      return;
    }

    setMessage('Your turn (X)');
    setLocked(false);
  }, [board, locked, onWin, reset]);

  return (
    <View style={s.wrapper}>
      <View style={s.grid}>
        {board.map((cell, i) => (
          <TouchableOpacity
            key={i}
            style={s.cell}
            onPress={() => handlePress(i)}
            activeOpacity={0.7}>
            <Text style={[s.cellTxt, cell === 'X' ? s.x : s.o]}>
              {cell || ''}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={s.msg}>{message}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  wrapper: {alignItems: 'center', width: '100%'},
  grid: {
    flexDirection: 'row', flexWrap: 'wrap',
    width: 240, height: 240,
  },
  cell: {
    width: 80, height: 80,
    borderWidth: 1, borderColor: '#2a2a4a',
    justifyContent: 'center', alignItems: 'center',
  },
  cellTxt: {fontSize: 36, fontWeight: '700'},
  x: {color: '#4caf50'},
  o: {color: '#e74c3c'},
  msg: {color: '#aaa', fontSize: 16, marginTop: 12},
});
