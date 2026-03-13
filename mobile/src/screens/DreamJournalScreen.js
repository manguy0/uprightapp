import React, {useState, useCallback, useRef, useEffect} from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  StyleSheet, Alert, NativeModules, NativeEventEmitter, Keyboard,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import * as api from '../services/api';

const {AlarmModule} = NativeModules;
const emitter = new NativeEventEmitter(AlarmModule);

function AudioPlayer({filePath}) {
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const intervalRef = useRef(null);

  useEffect(() => {
    const sub = emitter.addListener('audioPlaybackEnd', () => {
      setPlaying(false);
      setPosition(0);
      clearInterval(intervalRef.current);
    });
    return () => { sub.remove(); clearInterval(intervalRef.current); };
  }, []);

  const play = async () => {
    try {
      const res = await AlarmModule.playAudio(filePath);
      setDuration(res.duration);
      setPosition(0);
      setPlaying(true);
      intervalRef.current = setInterval(async () => {
        try {
          const prog = await AlarmModule.getAudioProgress();
          setPosition(prog.position);
          setDuration(prog.duration);
          if (prog.position === 0 && prog.duration === 0) {
            setPlaying(false);
            clearInterval(intervalRef.current);
          }
        } catch {}
      }, 250);
    } catch {
      Alert.alert('Error', 'Could not play audio');
    }
  };

  const stop = async () => {
    try { await AlarmModule.stopAudio(); } catch {}
    setPlaying(false);
    setPosition(0);
    clearInterval(intervalRef.current);
  };

  const progress = duration > 0 ? position / duration : 0;
  const fmt = (ms) => {
    const s = Math.floor(ms / 1000);
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec < 10 ? '0' : ''}${sec}`;
  };

  return (
    <View style={s.audioRow}>
      <TouchableOpacity onPress={playing ? stop : play} style={s.playBtn}>
        <Text style={s.playIcon}>{playing ? '⏹' : '▶'}</Text>
      </TouchableOpacity>
      <View style={s.progressContainer}>
        <View style={s.progressBg}>
          <View style={[s.progressFill, {width: `${progress * 100}%`}]} />
        </View>
        <Text style={s.timeText}>
          {playing ? `${fmt(position)} / ${fmt(duration)}` : 'Voice recording'}
        </Text>
      </View>
    </View>
  );
}

export default function DreamJournalScreen({navigation}) {
  const [dreams, setDreams] = useState([]);
  const [addMode, setAddMode] = useState(false);
  const [newText, setNewText] = useState('');
  const [kbHeight, setKbHeight] = useState(0);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => setKbHeight(e.endCoordinates.height));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKbHeight(0));
    return () => { showSub.remove(); hideSub.remove(); };
  }, []);

  const loadDreams = async () => {
    // Show local entries instantly
    try {
      const local = await api.getDreams();
      setDreams(Array.isArray(local) ? local.filter(d => d.type !== 'skipped').reverse() : []);
    } catch {}
    // Then try server sync in background
    try {
      const result = await api.getDreamsWithSync();
      if (result) {
        setDreams(Array.isArray(result.data) ? result.data.filter(d => d.type !== 'skipped').reverse() : []);
      }
    } catch {}
  };

  useFocusEffect(useCallback(() => {
    loadDreams();
    return () => { AlarmModule.stopAudio().catch(() => {}); };
  }, []));

  const deleteDream = (item, originalIndex) => {
    Alert.alert('Delete dream?', '', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          if (item._local) {
            await api.deleteLocalDream(item.timestamp);
          } else {
            await api.deleteDream(originalIndex);
          }
          loadDreams();
        } catch {}
      }},
    ]);
  };

  const addDream = async () => {
    if (!newText.trim()) return;
    try {
      await api.saveDream('text', newText.trim());
      setNewText('');
      setAddMode(false);
      loadDreams();
    } catch {
      Alert.alert('Error', 'Could not save');
    }
  };

  const formatDate = (ts) => {
    const d = new Date(ts);
    return d.toLocaleDateString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric',
    }) + ' ' + d.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
  };

  const typeLabel = (type) => {
    switch (type) {
      case 'voice': return '🎙 Voice';
      case 'voice_to_text': return '🗣 Voice→Text';
      case 'skipped': return '⏭ Skipped';
      default: return '✏️ Text';
    }
  };

  const renderDream = ({item, index}) => {
    const originalIndex = dreams.length - 1 - index;
    return (
      <View style={s.card}>
        <View style={s.cardHeader}>
          <Text style={s.date}>{formatDate(item.timestamp)}{item._local ? ' (not synced)' : ''}</Text>
          <Text style={s.type}>{typeLabel(item.type)}</Text>
        </View>
        {item.type === 'skipped' ? (
          <Text style={s.skipped}>No dream recorded</Text>
        ) : item.type === 'voice' ? (
          <AudioPlayer filePath={item.content} />
        ) : (
          <Text style={s.content}>{item.content}</Text>
        )}
        <TouchableOpacity onPress={() => deleteDream(item, originalIndex)} style={s.deleteBtn}>
          <Text style={s.deleteTxt}>Delete</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={s.container}>
      {addMode ? (
        <View style={s.addBox}>
          <TextInput
            style={s.textArea} value={newText} onChangeText={setNewText}
            placeholder="Write your dream..." placeholderTextColor="#666"
            multiline autoFocus
          />
          <View style={s.addRow}>
            <TouchableOpacity style={s.saveBtn} onPress={addDream}>
              <Text style={s.saveTxt}>Save</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.cancelBtn} onPress={() => { setAddMode(false); setNewText(''); }}>
              <Text style={s.cancelTxt}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity style={s.addEntryBtn} onPress={() => setAddMode(true)}>
          <Text style={s.addEntryTxt}>+ Add Dream Entry</Text>
        </TouchableOpacity>
      )}

      {dreams.length === 0 ? (
        <Text style={s.empty}>No dream entries yet</Text>
      ) : (
        <FlatList
          data={dreams}
          renderItem={renderDream}
          keyExtractor={(_, i) => String(i)}
          contentContainerStyle={{paddingBottom: kbHeight > 0 ? kbHeight : 20}}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#0f0f1a', padding: 16},
  card: {
    backgroundColor: '#1a1a2e', borderRadius: 12, padding: 16,
    marginBottom: 12, borderWidth: 1, borderColor: '#2a2a4a',
  },
  cardHeader: {flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8},
  date: {color: '#888', fontSize: 13},
  type: {color: '#4caf50', fontSize: 13, fontWeight: '600'},
  content: {color: '#e0e0e0', fontSize: 15, lineHeight: 22},
  skipped: {color: '#666', fontStyle: 'italic'},
  deleteBtn: {marginTop: 12, alignSelf: 'flex-end'},
  deleteTxt: {color: '#e74c3c', fontSize: 13, fontWeight: '600'},
  empty: {color: '#666', textAlign: 'center', marginTop: 40, fontSize: 16},
  addEntryBtn: {
    backgroundColor: '#2a2a4a', borderRadius: 8, padding: 14,
    alignItems: 'center', marginBottom: 16,
  },
  addEntryTxt: {color: '#aaa', fontWeight: '600', fontSize: 16},
  addBox: {marginBottom: 16},
  textArea: {
    backgroundColor: '#1a1a2e', borderWidth: 1, borderColor: '#2a2a4a',
    borderRadius: 12, padding: 16, color: '#e0e0e0', fontSize: 16,
    minHeight: 100, textAlignVertical: 'top', marginBottom: 8,
  },
  addRow: {flexDirection: 'row', gap: 8},
  saveBtn: {flex: 1, backgroundColor: '#4caf50', borderRadius: 8, padding: 12, alignItems: 'center'},
  saveTxt: {color: '#fff', fontWeight: '700'},
  cancelBtn: {flex: 1, backgroundColor: '#2a2a4a', borderRadius: 8, padding: 12, alignItems: 'center'},
  cancelTxt: {color: '#aaa', fontWeight: '600'},
  // Audio player styles
  audioRow: {flexDirection: 'row', alignItems: 'center', gap: 12},
  playBtn: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: '#3498db',
    justifyContent: 'center', alignItems: 'center',
  },
  playIcon: {color: '#fff', fontSize: 18},
  progressContainer: {flex: 1},
  progressBg: {
    height: 6, backgroundColor: '#2a2a4a', borderRadius: 3, overflow: 'hidden',
  },
  progressFill: {height: '100%', backgroundColor: '#3498db', borderRadius: 3},
  timeText: {color: '#888', fontSize: 12, marginTop: 4},
});
