import React, {useEffect, useRef} from 'react';
import {NativeModules, NativeEventEmitter, AppState} from 'react-native';
import {NavigationContainer, NavigationContainerRef} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';

import SetupScreen from './src/screens/SetupScreen';
import AlarmScreen from './src/screens/AlarmScreen';
import AlarmEditScreen from './src/screens/AlarmEditScreen';
import DreamScreen from './src/screens/DreamScreen';
import AwakeScreen from './src/screens/AwakeScreen';
import CheckInScreen from './src/screens/CheckInScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import DreamJournalScreen from './src/screens/DreamJournalScreen';
import {ALARM_IDS} from './src/services/alarmService';
import {getConfigByNumId} from './src/services/alarmConfigService';
import * as api from './src/services/api';

const Stack = createNativeStackNavigator();

const STANDARD_REQUEST_CODE_BASE = 8000;

const screenOptions = {
  headerStyle: {backgroundColor: '#0f0f1a'},
  headerTintColor: '#fff',
  headerTitleStyle: {fontWeight: '700' as const},
  contentStyle: {backgroundColor: '#0f0f1a'},
};

export default function App() {
  const navRef = useRef<NavigationContainerRef<any>>(null);
  const handledAlarmRef = useRef<number | null>(null);

  const navigateToAlarm = async (alarmId: number) => {
    if (handledAlarmRef.current === alarmId) return;
    handledAlarmRef.current = alarmId;

    // Standard alarm: alarmId >= STANDARD_REQUEST_CODE_BASE
    if (alarmId >= STANDARD_REQUEST_CODE_BASE) {
      const numId = alarmId - STANDARD_REQUEST_CODE_BASE;
      const config = await getConfigByNumId(numId);
      if (config) {
        const params: any = {
          alarmType: 'standard',
          dismissType: config.dismissType || 'simple',
          alarmConfig: config,
          goals: [],
        };
        navRef.current?.reset({index: 0, routes: [{name: 'Alarm', params}]});
      }
      return;
    }

    // Upright alarm flow (existing)
    let goals: string[] = [];
    try {
      const status = await api.getStatus();
      goals = status.goals || [];
    } catch {}
    if (!goals.length) goals = ['Check your goals on PC'];

    if (alarmId === ALARM_IDS.WAKE) {
      await api.updatePhase('alarm1_fired').catch(() => {});
      navRef.current?.reset({index: 0, routes: [{name: 'Alarm', params: {goals, alarmType: 'upright'}}]});
    } else if (alarmId === ALARM_IDS.CHECKIN_1) {
      await api.updatePhase('alarm2_fired').catch(() => {});
      navRef.current?.reset({index: 0, routes: [{name: 'CheckIn', params: {goals, alarmNum: 2}}]});
    } else if (alarmId === ALARM_IDS.CHECKIN_2) {
      await api.updatePhase('alarm3_fired').catch(() => {});
      navRef.current?.reset({index: 0, routes: [{name: 'CheckIn', params: {goals, alarmNum: 3}}]});
    }
  };

  const checkForAlarm = async () => {
    try {
      const alarmInfo = await NativeModules.AlarmModule.getLastAlarmIntent();
      if (!alarmInfo || !alarmInfo.alarmFired) return;
      await navigateToAlarm(alarmInfo.alarmId);
    } catch {}
  };

  useEffect(() => {
    const timers = [500, 1500, 3000, 5000].map(ms =>
      setTimeout(checkForAlarm, ms),
    );

    const emitter = new NativeEventEmitter(NativeModules.AlarmModule);
    const alarmSub = emitter.addListener('alarmFired', (alarmId: number) => {
      navigateToAlarm(alarmId);
    });

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        handledAlarmRef.current = null;
        checkForAlarm();
      }
    });
    return () => { timers.forEach(clearTimeout); alarmSub.remove(); sub.remove(); };
  }, []);

  return (
    <NavigationContainer ref={navRef}>
      <Stack.Navigator screenOptions={screenOptions}>
        <Stack.Screen name="Setup" component={SetupScreen} options={{title: 'Upright'}} />
        <Stack.Screen name="AlarmEdit" component={AlarmEditScreen} options={{title: 'Edit Alarm'}} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="DreamJournal" component={DreamJournalScreen} options={{title: 'Dream Journal'}} />
        <Stack.Screen name="Alarm" component={AlarmScreen} options={{headerShown: false, gestureEnabled: false}} />
        <Stack.Screen name="Dream" component={DreamScreen} options={{headerShown: false, gestureEnabled: false}} />
        <Stack.Screen name="Awake" component={AwakeScreen} options={{headerShown: false}} />
        <Stack.Screen name="CheckIn" component={CheckInScreen} options={{headerShown: false, gestureEnabled: false}} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
