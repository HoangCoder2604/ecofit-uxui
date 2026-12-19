import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AppState,
  BackHandler,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useFonts } from "expo-font";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { DemoProvider, useDemo } from "./src/state/DemoStore";
import {
  registerUser, loginUser, logoutUser, resetPassword,
  observeAuth, getUserProfile, resendVerificationWithCredentials, resendForCurrentAccount,
  saveHealthProfile, changeDisplayName, ensureUserProfile,
} from "./src/services/authService";
import type { User } from "firebase/auth";
import { addMeal, updateMeal, deleteMeal, copyMealDay, saveDiaryOrganization, subscribeMeals, localDateKey, mealTotals, type MealEntry, type MealInput, type MealType } from "./src/services/nutritionService";
import { vietnamDateLabel, vietnamKeyLabel, shiftVietnamDateKey } from "./src/services/vietnamDate";
import { addWater, deleteWater, subscribeWater, totalWater, type WaterEntry } from "./src/services/waterService";
import { calculateBmi, calculateHealth, parseBirthday, formatBirthday, type BiologicalSex, isHealthGoal, GOAL_LABELS } from "./src/services/healthCalculations";
import { allergySelection, profileToFields, profileChoices, profileChoicesFromFields, type ProfileValues } from "./src/services/profileModel";
import { isPublicScreen, isCurrentSession, profileLoadMessage } from "./src/services/sessionState";
import NetInfo from '@react-native-community/netinfo';
import {restoreProfile} from './src/services/profileCache';
import {deviceProfile} from './src/services/deviceProfile';
import { subscribeMeasurements, type Measurement } from "./src/services/progressService";
import { watchLoad, loadErrorMessage } from './src/services/loadState';
import { watchJournalDay } from './src/services/journalLoad';
import {useAutoLoadRetry} from './src/services/useAutoLoadRetry';
import { WeightGoalSelect } from "./src/components/WeightGoalSelect";
import { ProgressDashboard } from "./src/components/ProgressDashboard";
import {AddMealScreen} from "./src/components/AddMealScreen";
import type {OrganizeAction} from "./src/components/DiaryOrganizeScreen";
import { MealEditor } from "./src/components/MealEditor";
import { V3Explorer, V3EntryCard } from "./src/v3/Explorer";
import { NativeScene, SceneActions, SceneNavigation } from "./src/components/NativeScene";
import {HomeMacroProgress,HomeEnergyProgress} from "./src/components/MacroProgress";
import {MealDiaryScreen} from "./src/components/MealDiaryScreen";
import {NutritionAddMealCard} from "./src/components/NutritionAddMealCard";
import {HomeMealJournal} from "./src/components/HomeMealJournal";
import { BudgetPlanner } from "./src/components/BudgetPlanner";
import { FoodPicker, Vision, type FoodSelection } from "./src/components/FoodPicker";
import { isMvpScreen, isMvpOverlay, initialMvpScreen } from "./src/design/mvpScope";
import { SplashMotion } from "./src/components/SplashMotion";
import type { DesignNode, DesignScreen } from "./src/design/types";
import { initialChoice } from "./src/design/sceneState";
import { ThemeProvider, useTheme } from "./src/design/theme";
import screenData from "./src/design/screens.json";
import overlayData from "./src/design/overlays.json";
import navigationData from "./src/design/navigation.json";

const screens = screenData as DesignScreen[];
const overlays = overlayData as DesignScreen[];
const nav = navigationData as Record<string, string[]>;
const byId = new Map(screens.map((s) => [s.id, s]));
const overlayById = new Map(overlays.map((s) => [s.id, s]));
const titleFont = "Manrope_800ExtraBold",
  bodyFont = "Manrope_500Medium";

function visit(node: DesignNode, fn: (n: DesignNode) => void) {
  fn(node);
  for (const c of node.children) if (typeof c !== "string") visit(c, fn);
}
function content(node: DesignNode): string {
  return node.children
    .map((c) => (typeof c === "string" ? c : content(c)))
    .join(" ");
}
function textNodes(node: DesignNode) {
  const out: DesignNode[] = [];
  visit(node, (n) => {
    if (n.tag === "p") out.push(n);
  });
  return out;
}
function readInitialScreen() {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    const n = Number(new URLSearchParams(window.location.search).get("screen"));
    if (Number.isInteger(n) && n >= 1 && n <= screens.length) return initialMvpScreen(n);
  }
  return 6;
}
function withUnit(value: string, unit: string) {
  return value.trim().endsWith(unit) ? value.trim() : value.trim() + " " + unit;
}
function measurement(value: string) {
  const normalized = value.trim().replace(",", ".");

  if(!/^\d+(\.\d+)?$/.test(normalized)) {
    return Number.NaN;
  }
  return Number(normalized);
}

function formatGrams(value: number) {
  return value.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
}

const fonts = {
  Manrope_400Regular: require("./assets/fonts/Manrope_400Regular.ttf"),
  Manrope_500Medium: require("./assets/fonts/Manrope_500Medium.ttf"),
  Manrope_600SemiBold: require("./assets/fonts/Manrope_600SemiBold.ttf"),
  Manrope_700Bold: require("./assets/fonts/Manrope_700Bold.ttf"),
  Manrope_800ExtraBold: require("./assets/fonts/Manrope_800ExtraBold.ttf"),
  Inter_400Regular: require("./assets/fonts/Inter_400Regular.ttf"),
};

function Frontend() {
  const { data, patch, setField, setChoice, clearAccount, reset, loaded } = useDemo();
  const { isDark, colors } = useTheme();
  const [fontsLoaded, fontError] = useFonts(fonts);
  const [history, setHistory] = useState([readInitialScreen()]);
  const current = history[history.length - 1],
    screen = screens[current - 1];
  const [overlay, setOverlay] = useState<string | null>(null);
  const [directory, setDirectory] = useState(false);
  const [v3Route,setV3Route] = useState<string|null>(null);
  const [toast, setToast] = useState("");
  const [authUser, setAuthUser] = useState<User | null>(null);
  const sessionUid = useRef<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [verified, setVerified] = useState(false);
  const [visionOnly,setVisionOnly]=useState<'scan'|'lookup'|null>(null);
  const [verificationOpen, setVerificationOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const profileSaveRequest=useRef<object|null>(null);
  const [profileSaveError,setProfileSaveError]=useState('');
  const [authReady,setAuthReady] = useState(false);
  const [profileStatus,setProfileStatus] = useState<'idle'|'loading'|'ready'|'error'>('idle');
  const [profileError,setProfileError] = useState('');
  const [profileRetry,setProfileRetry] = useState(0);
  const [cachedProfile,setCachedProfile]=useState(false);
  const [offlineLookup,setOfflineLookup]=useState(false);
  const [disconnected,setDisconnected]=useState(false);
  const readOnly=disconnected||cachedProfile;
  const retryDelay=useRef(3000);
  useEffect(()=>{
    if(disconnected || !cachedProfile || profileStatus!=='ready'){
      retryDelay.current=3000;
      return;
    }
    // The first request can still fail while Android is acquiring a route.
    const timer=setTimeout(()=>{
      retryDelay.current=Math.min(60000,retryDelay.current*2);
      setProfileRetry(n=>n+1);
    },retryDelay.current);
    return ()=>clearTimeout(timer);
  },[disconnected,cachedProfile,profileStatus,profileRetry]);
  useEffect(()=>{
    let lost=false;
    return NetInfo.addEventListener(state=>{
      if(state.isConnected===null)return;
      const offline=!state.isConnected||state.isInternetReachable===false;
      setDisconnected(offline);
      if(lost&&!offline)setProfileRetry(n=>n+1);
      lost=offline;
    });
  },[]);
  const [measurements,setMeasurements] = useState<Measurement[]>([]);
  const [measurementsLoaded,setMeasurementsLoaded] = useState(false);
  const [measurementsError,setMeasurementsError] = useState('');
  const [measurementsRetry,setMeasurementsRetry] = useState(0);
  const [dateKey, setDateKey] = useState(localDateKey());
  const [meals, setMeals] = useState<MealEntry[]>([]);
  // Meal chosen from the Firestore-backed daily journal, not the Figma sample.
  const [selectedMeal, setSelectedMeal] = useState<MealEntry | null>(null);
  const [waterEntries, setWaterEntries] = useState<WaterEntry[]>([]);
  const [journalLoaded, setJournalLoaded] = useState(false);
  const [journalReadError,setJournalReadError]=useState('');
  const [journalRetry,setJournalRetry]=useState(0);
  useAutoLoadRetry({scope:authUser?.uid ?? '',failed:profileStatus==='error',succeeded:profileStatus==='ready',
    enabled:!readOnly && !!authUser?.emailVerified,retry:()=>setProfileRetry(n=>n+1)});
  useAutoLoadRetry({scope:authUser?.uid ? `${authUser.uid}:${dateKey}` : '',failed:!!journalReadError,
    succeeded:journalLoaded && !journalReadError,enabled:!readOnly && !!authUser?.emailVerified && profileStatus==='ready',
    retry:()=>setJournalRetry(n=>n+1)});
  const [historyRetry,setHistoryRetry]=useState(0);
  const [journalBusy, setJournalBusy] = useState(false);
  const journalWriteRequest=useRef<object|null>(null);
  const [historyWriteError,setHistoryWriteError]=useState('');
  const [suggestedMeal,setSuggestedMeal]=useState<(FoodSelection & {mealType:MealType}) | null>(null);
  const [mealEditorDate,setMealEditorDate]=useState(localDateKey());
  const [newMealType,setNewMealType]=useState<MealType>('breakfast');
  const [mealEditor, setMealEditor] = useState(false);
  const [waterEditor, setWaterEditor] = useState(false);
  const [journalListOpen, setJournalListOpen] = useState<"meal"|"water"|null>(null);
  // A separate calendar selection: today's Home totals never change while browsing history.
  const [historyDateKey, setHistoryDateKey] = useState(localDateKey());
  const [historyMeals, setHistoryMeals] = useState<MealEntry[]>([]);
  const [historyWater, setHistoryWater] = useState<WaterEntry[]>([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [journalError, setJournalError] = useState("");
  const [waterAmount, setWaterAmount] = useState("250");
  const [editingMeal, setEditingMeal] = useState<MealEntry | null>(null);
  const totals = useMemo(() => mealTotals(meals), [meals]);
  const drankMl = useMemo(() => totalWater(waterEntries), [waterEntries]);
  const waterGoalMl = 2000;
  const [editor, setEditor] = useState<{
    label: string;
    key: string;
    value: string;
  } | null>(null);
  const [timer, setTimer] = useState(30),
    [timerPaused, setTimerPaused] = useState(false);
  const [challengeDays, setChallengeDays] = useState(0);
  const scrollPositions = useRef<Record<string, number>>({});
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();
  const dimensions = useWindowDimensions();
  const showToast = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  }, []);
  useEffect(() => {
    return observeAuth((user) => {
      const nextUid=user?.uid ?? null;
      if(!user?.emailVerified || (sessionUid.current && sessionUid.current!==nextUid))void deviceProfile.clear();
      if(sessionUid.current!==nextUid || nextUid===null) {
        setVisionOnly(null);
        sessionUid.current=nextUid;
        setCachedProfile(false);
        setOfflineLookup(false);
        clearAccount();
        setMeals([]);setWaterEntries([]);setSelectedMeal(null);setEditingMeal(null);setSuggestedMeal(null);
        setHistoryMeals([]);setHistoryWater([]);setMeasurements([]);
        setJournalLoaded(false);setMeasurementsLoaded(false);setJournalBusy(false);
        setMealEditor(false);setWaterEditor(false);setJournalListOpen(null);
        setOverlay(null);setEditor(null);setDirectory(false);setV3Route(null);setProfileLoading(false);
        setProfileStatus('idle');setProfileError('');setJournalError('');setHistoryError('');
        setProfileSaveError('');profileSaveRequest.current=null;setJournalReadError('');journalWriteRequest.current=null;setHistoryWriteError('');
        scrollPositions.current={};
        if(pending.current)clearTimeout(pending.current);
        if(!nextUid)setHistory(h=>isPublicScreen(h[h.length-1])?h:[9]);
      }
      if(user && !user.emailVerified){setVerificationOpen(true);setHistory([9]);}
      if(user?.emailVerified)setVerificationOpen(false);
      setAuthUser(user);setVerified(Boolean(user?.emailVerified));setAuthReady(true);
      setDisplayName(user?.displayName || user?.email?.split('@')[0] || '');
    });
  }, []);
  useEffect(()=>{
    if(!loaded || !authUser || !verified)return;
    const uid=authUser.uid;let active=true;
    const refreshing=profileStatus==='ready';
    if(!refreshing)setProfileStatus('loading');
    setProfileError('');
    const currentSession=()=>isCurrentSession(uid,sessionUid.current,active);
    const read=async()=>{
      const existing=await getUserProfile(uid);
      if(existing || !currentSession())return existing;
      await ensureUserProfile(authUser);
      return getUserProfile(uid);
    };
    void NetInfo.fetch().catch(()=>null).then(state=>
      restoreProfile(uid,read,deviceProfile,currentSession,state?.isConnected===false||state?.isInternetReachable===false))
      .then(result=>{
        if(!result||!currentSession())return;
        const {profile,cached}=result;
        setCachedProfile(cached);
        if(refreshing && cached)return;
        patch({fields:profileToFields(profile),choices:profileChoices(profile),setupComplete:profile.setupComplete});
        setDisplayName(profile.name || authUser.displayName || 'Bạn');setProfileStatus('ready');
        setHistory(h=>{
          const n=h[h.length-1];
          if(refreshing && !isPublicScreen(n))return h;
          if(!profile.setupComplete && ![13,14,15,16,17,18,19,20,62,63].includes(n))return [13];
          return isPublicScreen(n)||n===12?[profile.setupComplete?1:13]:h;
        });
      }).catch(err=>{if(currentSession()){setProfileError(profileLoadMessage(err));setProfileStatus('error');}});
    return()=>{active=false;};
  },[loaded,authUser?.uid,verified,profileRetry]);
  useEffect(()=>{
    setMeasurements([]);setMeasurementsLoaded(false);setMeasurementsError('');
    if(!authUser?.emailVerified || profileStatus!=='ready')return;
    if(readOnly){setMeasurementsError('Cần kết nối mạng để tải tiến độ.');setMeasurementsLoaded(true);return;}
    const uid=authUser.uid;
    return watchLoad<Measurement[]>((data,error)=>subscribeMeasurements(uid,data,error),
      rows=>{setMeasurements(rows);setMeasurementsLoaded(true);},
      error=>{setMeasurements([]);setMeasurementsError(loadErrorMessage(error,'số đo'));setMeasurementsLoaded(true);},
      ()=>sessionUid.current===uid);
  },[authUser?.uid,authUser?.emailVerified,profileStatus,measurementsRetry,readOnly]);

  // Keep both journals per authenticated user, never from global demo storage.
  useEffect(() => {
    const refresh = () => { const today = localDateKey(); setDateKey(old => old === today ? old : today); };
    const sub = AppState.addEventListener("change", status => { if (status === "active") refresh(); });
    const interval = setInterval(refresh, 60 * 1000);
    return () => { sub.remove(); clearInterval(interval); };
  }, []);
  useEffect(() => {
    setMeals([]); setWaterEntries([]); setJournalLoaded(false);setJournalReadError('');
    if (!authUser?.emailVerified || profileStatus!=='ready' || readOnly) return;
    const uid=authUser.uid;
    return watchJournalDay(uid,dateKey,day=>{
      setMeals(day.meals);setWaterEntries(day.water);setJournalReadError('');setJournalLoaded(true);
    },error=>{
      setMeals([]);setWaterEntries([]);setJournalLoaded(false);
      setJournalReadError(loadErrorMessage(error,'nhật ký hôm nay'));
    },()=>sessionUid.current===uid);
  }, [authUser?.uid, authUser?.emailVerified, profileStatus, dateKey, journalRetry, readOnly]);

  // Read only the selected calendar day inside the history dialog.
  // Unsubscribe whenever the dialog closes, the day changes, or the account changes.
  useEffect(() => {
    setHistoryMeals([]);
    setHistoryWater([]);
    setHistoryLoaded(false);
    setHistoryError("");
    if (!journalListOpen || !authUser?.emailVerified) return;
    if(readOnly){setHistoryError('Cần kết nối mạng để tải nhật ký.');setHistoryLoaded(true);return;}
    const uid=authUser.uid;
    return watchLoad<MealEntry[]|WaterEntry[]>((data,error)=>journalListOpen==='meal'
      ? subscribeMeals(uid,historyDateKey,data,error)
      : subscribeWater(uid,historyDateKey,data,error),entries=>{
        if(journalListOpen==='meal')setHistoryMeals(entries as MealEntry[]);
        else setHistoryWater(entries as WaterEntry[]);
        setHistoryError('');setHistoryLoaded(true);
      },error=>{setHistoryMeals([]);setHistoryWater([]);setHistoryError(loadErrorMessage(error,'nhật ký ngày này'));setHistoryLoaded(true);},
      ()=>sessionUid.current===uid);
  }, [journalListOpen, historyDateKey, authUser?.uid, authUser?.emailVerified, historyRetry,readOnly]);

  const openJournalHistory = (kind: "meal"|"water") => {
    setHistoryDateKey(localDateKey());setHistoryWriteError('');
    setJournalListOpen(kind);
  };
  const historyDayMealsTotal = useMemo(() => mealTotals(historyMeals), [historyMeals]);
  const historyDayWaterTotal = useMemo(() => totalWater(historyWater), [historyWater]);
  const historyIsToday = historyDateKey === dateKey;
  const historyQuickDays = useMemo(() =>
    Array.from({length:7}, (_,idx) => shiftVietnamDateKey(dateKey, idx-6)), [dateKey]);

  const openMealEditor = (meal: MealEntry | null = null,type:MealType='breakfast',targetDate:string=localDateKey()) => {
    setMealEditorDate(meal?.dateKey??targetDate);setNewMealType(meal?.mealType??type);setHistoryWriteError('');
    setSuggestedMeal(null);setEditingMeal(meal); setJournalError(""); setJournalListOpen(null); setMealEditor(true);
  };
  const recordMeal = async (input: MealInput) => {
    if (journalBusy || journalWriteRequest.current) return;
    if(readOnly){setJournalError('Cần kết nối mạng để lưu bữa ăn.');return;}
    if (!authUser?.emailVerified) { showToast("Hãy đăng nhập và xác minh email trước."); return; }
    const uid = authUser.uid;
    if(sessionUid.current!==uid)return;
    const request={};journalWriteRequest.current=request;
    setJournalError("");setJournalBusy(true);
    try {
      if (editingMeal) await updateMeal(editingMeal.id,input,uid);
      else await addMeal(input,uid,mealEditorDate);
      if (sessionUid.current !== uid || journalWriteRequest.current!==request) return;
      if (editingMeal && selectedMeal?.id === editingMeal.id) {
        const {basis,quantityGrams,items,...entry}=editingMeal;
        setSelectedMeal({...entry,...input});
      }
      setMealEditor(false); setEditingMeal(null);
      showToast(editingMeal ? "Đã cập nhật bữa ăn!" : "Đã thêm bữa ăn vào nhật ký!");
    } catch (err) {
      if (sessionUid.current === uid && journalWriteRequest.current===request) setJournalError((err as {code?:string}).code==='permission-denied'
          ? "Không có quyền lưu bữa ăn. Hãy kiểm tra phiên đăng nhập và Firestore Rules."
          : err instanceof Error ? err.message : "Không lưu được bữa ăn. Vui lòng thử lại.");
    } finally { if(journalWriteRequest.current===request){journalWriteRequest.current=null;if(sessionUid.current===uid)setJournalBusy(false);} }
  };
  const recordWater = async (ml: number) => {
    if (journalBusy || journalWriteRequest.current) return;
    if(readOnly){setJournalError('Cần kết nối mạng để lưu lượng nước.');return;}
    if (!authUser?.emailVerified) { showToast("Hãy đăng nhập và xác minh email trước."); return; }
    const uid=authUser.uid;
    if(sessionUid.current!==uid)return;
    const request={};journalWriteRequest.current=request;
    setJournalError("");setJournalBusy(true);
    try { await addWater(ml,uid); if(sessionUid.current!==uid||journalWriteRequest.current!==request)return; setWaterEditor(false); showToast(`Đã ghi ${ml} ml nước!`); }
    catch (_err) { if(sessionUid.current===uid&&journalWriteRequest.current===request)setJournalError("Không lưu được lượng nước. Vui lòng thử lại."); }
    finally {if(journalWriteRequest.current===request){journalWriteRequest.current=null;if(sessionUid.current===uid)setJournalBusy(false);}}
  };
  const removeJournalEntry=async(kind:'meal'|'water',id:string)=>{
    if(readOnly){setHistoryWriteError('Cần kết nối mạng để xóa.');return;}
    const uid=authUser?.uid;
    if(!uid||!authUser?.emailVerified||sessionUid.current!==uid||journalWriteRequest.current)return;
    const request={};journalWriteRequest.current=request;setJournalBusy(true);setHistoryWriteError('');
    try{if(kind==='meal')await deleteMeal(id,uid);else await deleteWater(id,uid);return sessionUid.current===uid&&journalWriteRequest.current===request;}
    catch{if(sessionUid.current===uid&&journalWriteRequest.current===request)setHistoryWriteError('Không xóa được bản ghi. Dữ liệu vẫn được giữ; hãy thử lại.');}
    finally{if(journalWriteRequest.current===request){journalWriteRequest.current=null;if(sessionUid.current===uid)setJournalBusy(false);}}
  };
  const copyDiaryDay=async(source:string,target:string,entries:MealEntry[],operationId:string)=>{
    if(readOnly)throw Error('Cần kết nối mạng để sao chép bữa ăn.');
    const uid=authUser?.uid;
    if(!uid||!authUser?.emailVerified||sessionUid.current!==uid)throw Error('Phiên đăng nhập đã thay đổi.');
    if(journalWriteRequest.current)throw Error('Đang có thao tác lưu. Hãy chờ hoàn tất.');
    const request={};journalWriteRequest.current=request;setJournalBusy(true);
    try{
      await copyMealDay(source,target,uid,operationId,entries);
      if(sessionUid.current!==uid||journalWriteRequest.current!==request)throw Error('Phiên đăng nhập đã thay đổi.');
      showToast('Đã sao chép bữa ăn sang ngày đã chọn.');
    }finally{if(journalWriteRequest.current===request){journalWriteRequest.current=null;if(sessionUid.current===uid)setJournalBusy(false);}}
  };
  const organizeDiaryDay:OrganizeAction=async(day,entries,rows,operationId)=>{
    if(readOnly)throw Error('Cần kết nối mạng để lưu chỉnh sửa nhật ký.');
    const uid=authUser?.uid;
    if(!uid||!authUser?.emailVerified||sessionUid.current!==uid)throw Error('Phiên đăng nhập đã thay đổi.');
    if(journalWriteRequest.current)throw Error('Đang có thao tác lưu. Hãy chờ hoàn tất.');
    const request={};journalWriteRequest.current=request;setJournalBusy(true);
    try{
      await saveDiaryOrganization(day,uid,entries,rows,operationId);
      if(sessionUid.current!==uid||journalWriteRequest.current!==request)throw Error('Phiên đăng nhập đã thay đổi.');
      showToast('Đã lưu chỉnh sửa bữa ăn.');
    }catch(error){
      if((error as {code?:string}).code==='permission-denied')throw Error('Chưa có quyền lưu chỉnh sửa. Hãy kiểm tra phiên đăng nhập hoặc liên hệ quản trị.');
      throw error;
    }finally{if(journalWriteRequest.current===request){journalWriteRequest.current=null;if(sessionUid.current===uid)setJournalBusy(false);}}
  };
  const firebaseErrorMessage = (error: unknown) => {
    const code = (error as { code?: string })?.code;
    if (code === "auth/email-already-in-use") return "Email này đã có tài khoản.";
    if (code === "auth/email-not-verified") return "Email chưa được xác minh. Hãy kiểm tra hộp thư trước khi đăng nhập.";
    if (code === "auth/too-many-requests") return "Gửi quá nhiều yêu cầu, hãy thử lại sau.";
    if (code === "auth/invalid-email") return "Email không hợp lệ.";
    if (code === "auth/weak-password") return "Mật khẩu chưa đủ mạnh.";
    if (code === "auth/invalid-credential" || code === "auth/wrong-password")
      return "Email hoặc mật khẩu không đúng.";

    if (code === "auth/network-request-failed") return "Không kết nối được Firebase. Kiểm tra mạng.";
    if (code === "permission-denied") return "Firestore từ chối truy cập. Kiểm tra Rules.";
    return error instanceof Error ? error.message : "Có lỗi, vui lòng thử lại.";
  };
  const doLogin = async () => {
    if (authBusy) return;
    const email = (data.fields.email || "").trim();
    const password = data.fields.password || "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password) {
      showToast("Nhập email hợp lệ và mật khẩu.");
      return;
    }
    setAuthBusy(true);
    try {
      const user = await loginUser(email, password, Vision ? 'vision-only' : 'full');
      setField("password", "");
      if (sessionUid.current !== user.uid) return;
      setVisionOnly(null);
      setVerificationOpen(!user.emailVerified);
      setVerified(user.emailVerified);
      setAuthUser(user);
      // The auth observer loads the profile and routes once, including new accounts.
    } catch (error) {
      if ((error as { code?: string })?.code === "auth/email-not-verified") {
        setVerificationOpen(true);
      }
      showToast(firebaseErrorMessage(error));
    } finally {
      setAuthBusy(false);
    }
  };
  const doRegister = async () => {
    if (authBusy) return;
    const email = (data.fields.email || "").trim();
    const password = data.fields.password || "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 6) {
      showToast("Nhập email hợp lệ và mật khẩu ít nhất 6 ký tự.");
      return;
    }
    // Figma registration screen has no name input: use email prefix for now.
    const name = email.split("@")[0];
    setAuthBusy(true);
    try {
      await registerUser(email, password, name);
      setVerificationOpen(true);
      setHistory([9]); // Verification required before the first login.
      setOverlay(null);
      showToast("Đã gửi liên kết xác minh đến email. Hãy kiểm tra cả thư Spam.");
    } catch (error) {
      showToast(firebaseErrorMessage(error));
    } finally {
      setAuthBusy(false);
    }
  };
  const doResetPassword = async () => {
    if (authBusy) return;
    const email = (data.fields.email || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showToast("Nhập email tài khoản hợp lệ.");
      return;
    }
    setAuthBusy(true);
    try {
      await resetPassword(email);
      showToast("Nếu email đã đăng ký, hãy kiểm tra thư để đặt lại mật khẩu.");
      go(9);
    } catch (error) {
      showToast(firebaseErrorMessage(error));
    } finally {
      setAuthBusy(false);
    }
  };
  const doLogout = async () => {
    if (authBusy) return;
    setAuthBusy(true);
    try {
      await logoutUser();
      setVerified(false);
      setVerificationOpen(false);
      setV3Route(null);
      setDisplayName("");
      setMealEditor(false); setWaterEditor(false); setMeals([]); setWaterEntries([]);
      await reset(); // Avoid sharing demo data between successive users.
      setHistory([9]);
      setOverlay(null);
      showToast("Đã đăng xuất.");
    } catch (error) {
      showToast(firebaseErrorMessage(error));
    } finally {
      setAuthBusy(false);
    }
  };
  // The verification link is opened in the user's inbox. Afterwards,
  // the user returns to the login screen and signs in normally.
  const scanAccount=Vision && authUser && !authUser.isAnonymous && !authUser.emailVerified && !authBusy ? authUser : null;
  const leaveVerification=async()=>{
    if(authBusy)return;
    setVisionOnly(null);
    if(scanAccount){
      setAuthBusy(true);
      try{await logoutUser();}
      catch(error){showToast(firebaseErrorMessage(error));return;}
      finally{setAuthBusy(false);}
    }
    setVerificationOpen(false);
  };
  const doVerify = () => {
    void leaveVerification();
    setHistory([9]);
    setOverlay(null);
    showToast("Nếu đã xác minh email, hãy đăng nhập để tiếp tục.");
  };
  const doResend = async () => {
    if (authBusy) return;
    const email = (data.fields.email || "").trim();
    const password = data.fields.password || "";
    if (!scanAccount && (!email || !password)) {
      showToast("Nhập email và mật khẩu trên màn hình đăng nhập để gửi lại liên kết.");
      return;
    }
    setAuthBusy(true);
    try {
      if(scanAccount)await resendForCurrentAccount(scanAccount);
      else await resendVerificationWithCredentials(email, password);
      showToast("Đã gửi lại liên kết. Kiểm tra hộp thư và Spam.");
    } catch (error) { showToast(firebaseErrorMessage(error)); }
    finally { setAuthBusy(false); }
  };
  const getMetrics = () => {
    const goal = data.fields.goal;

    if (!isHealthGoal(goal)) return null;

    return calculateHealth({
      goal,
      sex:
        data.fields.sex === "female"
          ? "female"
          : data.fields.sex === "male"
            ? "male"
            : null,
      birthDate: data.fields.birthDate || "",
      heightCm: measurement(data.fields.height || ""),
      weightKg: measurement(data.fields.weight || ""),
      activityFactor: data.fields.activityFactor
        ? measurement(data.fields.activityFactor)
        : data.choices["148:3610"]
          ? 1.55
          : data.choices["148:3595"]
            ? 1.375
            : 1.2,
    });
  };
  const health = getMetrics();
  const energyTarget = health?.targetKcal ?? 0;
  const macroTargetP = health?.macroTargets.proteinGrams ?? 0;
  const macroTargetC = health?.macroTargets.carbsGrams ?? 0;
  const macroTargetF = health?.macroTargets.fatGrams ?? 0;
  const saveHealth = async (complete = false) => {
    if (!authUser?.emailVerified) { setVerificationOpen(true); return false; }
    if(profileSaveRequest.current)return false;
    const goal = data.fields.goal;

    if (!isHealthGoal(goal)) {
      showToast("Hãy chọn mục tiêu trước khi lưu");
      return false;
    }
    const metrics = getMetrics();
    if (!metrics) {
      const maintainCheck = goal === "lose_weight"
        ? calculateHealth({
            goal: "maintain",
            sex: data.fields.sex === "female" ? "female" : data.fields.sex === "male" ? "male" : null,
            birthDate: data.fields.birthDate || "",
            heightCm: measurement(data.fields.height || ""),
            weightKg: measurement(data.fields.weight || ""),
            activityFactor: data.fields.activityFactor
              ? measurement(data.fields.activityFactor)
              : data.choices["148:3610"] ? 1.55 : data.choices["148:3595"] ? 1.375 : 1.2,
          })
        : null;
      showToast(maintainCheck ? "Hồ sơ chưa đạt ngưỡng an toàn để giảm cân (BMI thấp hoặc chạm sàn năng lượng tối thiểu)." : "Nhập giới tính, ngày sinh (DD/MM/YYYY), chiều cao và cân nặng hợp lệ.");
      return false;
    }
    if(profileStatus!=='ready'){showToast("Hãy chờ tải hồ sơ hoặc thử tải lại.");return false;}
    if(readOnly){showToast('Cần kết nối mạng để lưu hồ sơ.');return false;}
    const uid=authUser.uid;
    const request={};profileSaveRequest.current=request;
    setProfileLoading(true);setProfileSaveError('');
    try {
      const saved=await saveHealthProfile(uid, {
        goal,
        sex: data.fields.sex as BiologicalSex,
        birthDate: data.fields.birthDate,
        heightCm: metrics.heightCm,
        weightKg: metrics.weightKg,
        activityFactor: metrics.activityFactor,
        dailyBudgetVnd:data.fields.dailyBudgetVnd ? measurement(data.fields.dailyBudgetVnd) : null,
        allergyStatus:(data.fields.allergyStatus || 'unspecified') as ProfileValues['allergyStatus'],
        avoidedFoods:(data.fields.avoidedFoods?.split(',').filter(Boolean) ?? []) as ProfileValues['avoidedFoods'],
        // Body fat estimate is derived, never stored as a measured result.
        bodyFatMeasuredPercent: data.fields.bodyFat?.trim() ? measurement(data.fields.bodyFat) : null,
        ...(complete ? {setupComplete: true} : {}),
      });
      if (sessionUid.current !== uid) return false;
      void deviceProfile.save(saved);
      if (complete) patch({setupComplete:true});
      showToast("Đã lưu thông tin thành công!");
      return true;
    } catch (error) {
      if(sessionUid.current===uid){const message=firebaseErrorMessage(error);setProfileSaveError(message);showToast(message);}
      return false;
    } finally {
      if(profileSaveRequest.current===request){profileSaveRequest.current=null;if(sessionUid.current===uid)setProfileLoading(false);}
    }
  };
  const saveName = async (name:string) => {
    if(readOnly){showToast('Cần kết nối mạng để lưu tên.');return false;}
    if (!authUser?.emailVerified) {setVerificationOpen(true);return false;}
    if(profileSaveRequest.current)return false;
    const uid=authUser.uid,request={};profileSaveRequest.current=request;
    setProfileLoading(true);setProfileSaveError('');
    try {
      await changeDisplayName(uid,name);
      if(sessionUid.current!==uid)return false;
      const cached=await deviceProfile.read(uid);
      if(sessionUid.current!==uid)return false;
      if(cached)void deviceProfile.save({...cached,name:name.trim()});
      setDisplayName(name.trim());showToast("Đã lưu tên thành công!");return true;
    }
    catch (error) {if(sessionUid.current===uid){const message=firebaseErrorMessage(error);setProfileSaveError(message);showToast(message);}return false;}
    finally{if(profileSaveRequest.current===request){profileSaveRequest.current=null;if(sessionUid.current===uid)setProfileLoading(false);}}
  };
  const cancelPending = useCallback(() => {
    if (pending.current) clearTimeout(pending.current);
    pending.current = null;
  }, []);
  const closeOverlay = useCallback(() => {
    cancelPending();
    setOverlay(null);
  }, [cancelPending]);
  const go = useCallback((n: number) => {
    if (!isMvpScreen(n)) return;
    cancelPending();
    setOverlay(null);
    setEditor(null);
    setHistory((h) => (h[h.length - 1] === n ? h : [...h, n]));
    if (n === 47) {
      setTimer(30);
      setTimerPaused(false);
    }
  }, [cancelPending]);
  useEffect(()=>{
    if(current===27 && !selectedMeal)go(21);
  },[current,selectedMeal,go]);
  const back = useCallback(() => {
    cancelPending();
    if(profileLoading)return;
    if (directory) {
      setDirectory(false);
      return;
    }
    if (editor) {
      setEditor(null);
      return;
    }
    if (overlay) {
      setOverlay(null);
      return;
    }
    setHistory((h) => (h.length > 1 ? h.slice(0, -1) : [1]));
  }, [overlay, editor, directory, cancelPending, profileLoading]);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!directory && !editor && !overlay && history.length === 1) return false;
      back();
      return true;
    });
    return () => sub.remove();
  }, [back, directory, editor, overlay, history.length]);
  useEffect(() => {
    const apply = (url: string | null | undefined) => {
      if (!url) return;
      const match = url.match(/[?&]screen=(\d+)(?:&|#|$)/);
      const n = Number(match?.[1]);
      if (Number.isInteger(n) && n >= 1 && n <= screens.length) go(n);
    };
    void Linking.getInitialURL().then(apply);
    const listener = Linking.addEventListener("url", (e) => apply(e.url));
    return () => listener.remove();
  }, [go]);
  useEffect(() => {
    if (current !== 47 || timerPaused || timer === 0) return;
    const id = setTimeout(() => setTimer((n) => Math.max(0, n - 1)), 1000);
    return () => clearTimeout(id);
  }, [current, timer, timerPaused]);
  useEffect(() => {
    if (current === 47 && timer === 0) {
      go(46);
      showToast("Đã hoàn thành 30 giây.");
    }
  }, [timer, current, go, showToast]);
  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      if (pending.current) clearTimeout(pending.current);
    },
    [],
  );

  const bindings = useMemo(() => {
    const inputs: SceneActions["inputBindings"] = {},
      roots: Record<string, boolean> = {},
      values: Record<string, string> = {};
    const assign = (
      root: DesignNode,
      key: string,
      valueNode: DesignNode,
      initial?: string,
      password = false,
      numeric = false,
    ) => {
      if (!valueNode.id) return;
      inputs[valueNode.id] = {
        key,
        initial,
        password,
        numeric,
        placeholder: initial ? undefined : content(valueNode),
      };
      if (root.id) roots[root.id] = true;
    };
    for (const sc of screens)
      visit(sc.tree, (n) => {
        const label = n.name || "";
        const texts = textNodes(n);
        if (!texts.length) return;
        if (
          sc.number === 62 &&
          n.id &&
          nav[n.id]?.includes("240:4474") &&
          texts[1]?.id
        ) {
          values[texts[1].id] = /Chiều cao/.test(content(texts[0]))
            ? "height"
            : "weight";
        }
        if (/^Open \/ (Email|Mật khẩu)/.test(label))
          assign(
            n,
            label.includes("Mật khẩu") ? "password" : "email",
            texts[1] || texts[0],
            undefined,
            label.includes("Mật khẩu"),
          );
        else if (
          /^Metric \/ /.test(label) &&
          !label.includes("Calculated") &&
          !label.includes("Macro")
        ) {
          const field = label.includes("Chiều cao")
            ? "height"
            : label.includes("Cân nặng")
              ? "weight"
              : label.includes("Tỉ lệ mỡ")
                ? "bodyFat"
                : null;
          if (field && texts[1] && field !== "bodyFat")
            assign(n, field, texts[1], undefined, false, true);
        } else if (label === "V4 / Input / Field") {
          const target = texts.find((t) => /Viết câu hỏi/.test(content(t)));
          if (target) assign(n, "chat", target);
        }
      });
    return { inputs, roots, values };
  }, []);

  const press = (node: DesignNode) => {
    if(profileLoading)return;
    cancelPending();
    const name = node.name || "",
      text = content(node).trim(),
      targets = nav[node.id || ""] || [];
    const known = targets.map((id) => byId.get(id)).find(Boolean);
    if (!overlay && ((current === 20 && /Khám phá thực đơn/i.test(text)) || (current === 2 && /Theo ngân sách|Tạo thực đơn bằng AI/i.test(text)) ||
        (current === 16 && /Xem gợi ý theo ngân sách/i.test(text)))) {
      go(32);
      return;
    }
    if(!overlay && current===2 && node.id==='244:4616'){
      openMealEditor();return;
    }
    if(!overlay && current===62 && node.id==='244:5071'){
      setOverlay('501:8422');return;
    }
    const mealTypeLabels: Record<MealType,string> = {breakfast:"Bữa sáng", lunch:"Bữa trưa", dinner:"Bữa tối", snack:"Bữa phụ"};
    // The three visual meal cards keep old Figma links. Select the actual logged
    // meal instead, so no card can open sample oatmeal/recipe information.
    if (current === 21 && ["152:3490", "152:3494", "152:3498"].includes(node.id || "")) {
      const cardIndex = ["152:3490", "152:3494", "152:3498"].indexOf(node.id || "");
      const sortedMeals = [...meals].sort((a,b) => ((b.createdAt as any)?.seconds || 0) - ((a.createdAt as any)?.seconds || 0));
      const pickedMeal = sortedMeals[cardIndex];
      if (!pickedMeal) {
        showToast("Bạn chưa thêm món ăn ở mục này.");
        return;
      }
      setSelectedMeal(pickedMeal);
      go(27);
      return;
    }
    // The detail and nutrition popup must use the selected meal, never the
    // static Figma recommendation. Do not duplicate the meal on save.
    if (current === 27 && selectedMeal && !overlay && node.id === "209:4192") {
      showToast("Món ăn này đã có trong nhật ký hôm nay.");
      return;
    }
    if (overlay === "195:4419" && selectedMeal && node.id === "195:4424") {
      closeOverlay();
      return;
    }
    const followPrototype = () => {
      if (targets.includes("@back")) {
        back();
        return true;
      }
      if (known) {
        go(known.number);
        return true;
      }
      const target = targets.find((id) => overlayById.has(id) && isMvpOverlay(id));
      if (target) {
        setOverlay(target);
        return true;
      }
      if (targets.includes("@close")) {
        closeOverlay();
        return true;
      }
      return false;
    };
    if (current === 96 && node.id === "202:4005") {
      go(13); return;
    }
    if (current === 13 && node.id === "501:8427") {
      setEditor({label:"Tỷ lệ mỡ đã đo (%) — tùy chọn",key:"bodyFat",value:data.fields.bodyFat || ""});
      return;
    }
    if (current === 13 && (node.id === "148:3548" || node.id === "148:3550")) {
      setEditor({label:"Giới tính (Nam hoặc Nữ)",key:"sex",value:data.fields.sex === "female" ? "Nữ" : "Nam"});
      return;
    }
    if (current === 13 && (node.id === "148:3551" || node.id === "148:3553")) {
      setEditor({label:"Ngày sinh (DD/MM/YYYY)",key:"birthDate",value:data.fields.birthDate ? formatBirthday(data.fields.birthDate) : ""});
      return;
    }
    if (current === 96 && (node.id === "202:4002" || node.id === "202:4003")) {
      setEditor({label:"Tên hiển thị",key:"displayName",value:displayName});
      return;
    }
    if (overlay === "202:3784" && (node.id === "202:3787" || node.id === "202:3790")) {
      patch({ appearance: node.id === "202:3790" ? "dark" : "light" });
      closeOverlay();
      return;
    }
    if(current===17 && name.startsWith('Choose') && node.id) {
      const selection=allergySelection({...data.choices,...profileChoicesFromFields(data.fields)},node.id);
      patch({fields:{...data.fields,allergyStatus:selection.allergyStatus,avoidedFoods:selection.avoidedFoods.join(',')},
        choices:{...data.choices,'148:3772':selection.allergyStatus==='none','148:3787':selection.avoidedFoods.includes('peanut'),'148:3802':selection.avoidedFoods.includes('milk')}});
      return;
    }
    const choiceIds: string[] = [];
    if (name.startsWith("Choose")) {
      const choiceScreen = overlay ? overlayById.get(overlay) : screen;
      visit((choiceScreen || screen).tree, (n) => {
        if (n.name?.startsWith("Choose") && n.id) choiceIds.push(n.id);
      });
      const multi =
        !overlay &&
        [15, 17, 26, 37, 40, 51, 52, 58, 74, 84, 93, 99].includes(current);
      setChoice(
        node.id!,
        multi ? !(data.choices[node.id!] ?? initialChoice(node)) : true,
        multi ? [] : choiceIds,
      );
      if (current === 16) {
        setField('dailyBudgetVnd',node.id==='148:3711'?'50000':node.id==='148:3726'?'70000':'100000');
      }
      if (current === 14) {
        setField("activityFactor", node.id === "148:3610" ? "1.55" : node.id === "148:3595" ? "1.375" : "1.2");
      }
      if (overlay) {
        setField("setting:" + overlay, text);
        if (targets.includes("@close")) closeOverlay();
      }
      return;
    }
    if (name.startsWith("Reminder switch")) {
      patch({
        reminders: {
          ...data.reminders,
          [node.id!]: !(data.reminders[node.id!] ?? true),
        },
      });
      return;
    }
    if (overlay) {
      if (followPrototype()) return;
      if (!/Đóng|Hiểu rồi|Tiếp tục|Xong|Đã hiểu/.test(text)) {
        setField("setting:" + overlay, text);
        showToast("Đã chọn " + text + ".");
      }
      closeOverlay();
      return;
    }
    if (authUser && !verified && ![9,10,11,12].includes(current)) {
      setVerificationOpen(true);
      return;
    }
    if (current === 9 && /Đăng nhập/.test(text)) {
      void doLogin();
      return;
    }
    if (current === 10 && /Tạo tài khoản|Đăng ký/.test(text)) {
      void doRegister();
      return;
    }
    if (current === 11 && /Gửi mã xác thực/.test(text)) {
      // Actual Firebase reset-password email replaces the mock 6-digit OTP flow.
      void doResetPassword();
      return;
    }
    if (current === 12 && /Điền mã/.test(text)) {
      setEditor({
        label: "Mã xác thực gồm 6 chữ số",
        key: "otp",
        value: data.fields.otp || "",
      });
      return;
    }
    if (current === 12 && /Xác nhận mã/.test(text)) {
      if (!/^\d{6}$/.test(data.fields.otp || "")) {
        showToast("Bạn điền đủ 6 chữ số nhé.");
        return;
      }
      go(13);
      return;
    }
    if (current === 12 && /Gửi lại mã/.test(text)) {
      showToast("Đã làm mới mã mẫu. Dùng 123456 để thử.");
      return;
    }
    if (current === 8 && /Tiếp tục/.test(text)) {
      let selected = false;
      visit(screen.tree, (n) => {
        if (n.name?.startsWith("Choose /") && data.choices[n.id!])
          selected = true;
      });
      if (!selected) {
        setOverlay("146:3233");
        return;
      }
      go(9);
      return;
    }
    if (current === 15 && /tiếp tục/i.test(text)) {
      let selected = false;
      visit(screen.tree, (n) => {
        if (
          n.name?.startsWith("Choose day") &&
          (data.choices[n.id!] ?? initialChoice(n))
        )
          selected = true;
      });
      if (!selected) {
        setOverlay("148:3690");
        return;
      }
      go(16);
      return;
    }
    if (current === 13 && /Lưu và tiếp tục/i.test(text)) {
      void (async()=>{if(await saveHealth()) go(14);})();
      return;
    }
    if (current >= 14 && current <= 18 && /tiếp tục|Xem lại kế hoạch/i.test(text)) {
      void (async()=>{if([14,16,17].includes(current) && !await saveHealth())return;go(current+1);})();
      return;
    }
    if (current === 17 && /Tính nhu cầu/.test(text)) {
      void (async()=>{if(await saveHealth())go(18);})();
      return;
    }
    if (current === 19 && /Lưu kế hoạch/.test(text)) {
      void (async()=>{ if(await saveHealth(true)) go(20); })();
      return;
    }
    if (current === 36 && /Ghi 250 ml/.test(text)) {
      void recordWater(250);
      return;
    }
    if (current === 21 && /Thêm món ăn/.test(text)) {
      openMealEditor();
      return;
    }
    if (current === 49 && /Giảm/.test(text)) {
      patch({ repetitions: Math.max(1, (data.repetitions ?? 12) - 1) });
      return;
    }
    if (current === 49 && /Tăng/.test(text)) {
      patch({ repetitions: Math.min(30, (data.repetitions ?? 12) + 1) });
      return;
    }
    if (current === 47 && /Tạm dừng|Tiếp tục/.test(text)) {
      setTimerPaused((p) => !p);
      return;
    }
    if (/Lưu món/.test(text)) {
      patch({ savedMeal: !data.savedMeal });
      setOverlay("146:3278");
      return;
    }
    if (/Thêm vào nhật ký/.test(text)) {
      showToast("Chưa có kết quả nhận diện. Hãy nhập món và dinh dưỡng đã kiểm tra.");
      openMealEditor();
      return;
    }
    if (current === 88 && /Đánh dấu hoàn thành/.test(text)) {
      setChallengeDays((n) => Math.min(7, n + 1));
      showToast("Đã ghi nhận hôm nay.");
      return;
    }
    if (current === 65 && /^Edit \/ /.test(name)) {
      const key = name.includes("đi ngủ") ? "bedtime" : "wakeTime";
      setEditor({
        label: name.replace("Edit / ", ""),
        key,
        value: data.fields[key] || (key === "bedtime" ? "23:15" : "06:45"),
      });
      return;
    }
    if (targets.includes("240:4474")) {
      if (name.includes("Calculated") || name.includes("Macro")) {
        showToast("Chỉ số được tính tự động từ hồ sơ cơ thể.");
        return;
      }
      if (current === 62) {
        const key = /Chiều cao/.test(text) ? "height" : "weight";
        setEditor({
          label: key === "height" ? "Chiều cao (cm)" : "Cân nặng (kg)",
          key,
          value: data.fields[key] || "",
        });
        return;
      }
      setEditor({
        label: "Bạn muốn EcoFit giúp gì?",
        key: "chat",
        value: data.fields.chat || "",
      });
      return;
    }
    if (followPrototype()) return;
    if (name.startsWith("Tab /")) {
      const map: Record<string, number> = {
        home: 1,
        meal: 2,
        workout: 3,
        chart: 5,
        user: 96,
      };
      go(map[name.slice(6)] || 1);
      return;
    }
    if (name === "Frame" && /^\d+ ngày$/.test(text)) {
      setField("challengeLength", text);
      showToast("Đã chọn " + text + ".");
      return;
    }
    if (current === 62 && /Lưu|Cập nhật/.test(text)) {
      void saveHealth(); return;
    }
    if (/Lưu|Cập nhật|Áp dụng|Hoàn thành/.test(text)) {
      showToast("Đã cập nhật thay đổi.");
      return;
    }
    if (node.id) {
      setChoice(node.id, !data.choices[node.id]);
      showToast("Đã cập nhật lựa chọn.");
    }
  };
  const submit = (key: string) => {
    if (key === "chat" && (data.fields.chat || "").trim()) {
      patch({ chat: data.fields.chat });
      setField("chat", "");
      go(77);
      showToast("Đã tạo gợi ý mẫu cho bạn.");
    }
  };
  const actions: SceneActions = {
    onPress: press,
    busy: profileLoading,
    onDirectory: () => {},
    extensionSlot: authUser?.emailVerified && profileStatus==='ready' && data.setupComplete ?
      current===1 || current===96 ? <V3EntryCard title="Khám phá EcoFit" subtitle="Tập luyện, nước uống, giấc ngủ và nhiều công cụ khác" onPress={()=>setV3Route('v3_hub')}/> :
      current===2 ? <V3EntryCard title="Dinh dưỡng nâng cao" subtitle="Kho thực phẩm, món cá nhân và công thức" onPress={()=>setV3Route('v3_nutri')}/> : undefined : undefined,
    nutritionAddMeal: current===2 ? <NutritionAddMealCard onPress={()=>openMealEditor()} disabled={profileLoading}/> : undefined,
    homeMealJournal: current===1 ? <HomeMealJournal meals={meals} dateKey={dateKey} loaded={journalLoaded}
      error={readOnly?'Ngoại tuyến':journalReadError} onOpen={()=>go(21)}/> : undefined,
    homeMacroProgress: current===1 ? <HomeMacroProgress totals={totals} targets={health?.macroTargets??null}
      loaded={journalLoaded} error={readOnly?'Ngoại tuyến':journalReadError}/> : undefined,
    homeEnergyRing: current===1 ? <HomeEnergyProgress calories={totals.calories} targetKcal={health?.targetKcal??null}
      loaded={journalLoaded} error={readOnly?'Ngoại tuyến':journalReadError}/> : undefined,
    waterProgress: journalLoaded ? Math.min(1,drankMl / waterGoalMl) : 0,
    onField: setField,
    weightGoal: current===13 ? <WeightGoalSelect value={data.fields.goal} disabled={profileLoading} onChange={goal=>setField("goal",goal)}/> : null,
    onSubmit: submit,
    fields: data.fields,
    choices: {
      ...data.choices,
      ...profileChoicesFromFields(data.fields),
      "202:3787": data.appearance === "light",
      "202:3790": data.appearance === "dark",
    },
    reminders: data.reminders,
    inputBindings: bindings.inputs,
    inputRoots: bindings.roots,
    scrollPositions: scrollPositions.current,
    topInset: insets.top,
    bottomInset: insets.bottom,
    text: (node, text) => {
      const metrics = getMetrics();
      const copy:Record<string,string>={
        '205:4012':'Nhập email để nhận liên kết đặt lại mật khẩu.',
        '205:4016':'Khôi phục qua email',
        '205:4017':'Mở liên kết trong email để đặt mật khẩu mới, rồi quay lại đăng nhập.',
        'I205:4035;143:3230':'Gửi liên kết đặt lại mật khẩu',
        '151:3482':'Theo dõi dinh dưỡng và cân nặng theo mục tiêu vừa thiết lập.',
        'I151:3492;143:3232':'Khám phá gợi ý theo ngân sách',
        'I244:4616;143:3232':'Thêm bữa ăn',
        '244:4653':'Gợi ý theo mục tiêu và ngân sách',
        '244:4654':'Ghép ba bữa từ kho thực phẩm, giá tham khảo và mục tiêu năng lượng.',
        'I244:4655;143:3230':'Gợi ý thực đơn hôm nay',
        'I202:4020;121:2603':'Chọn giao diện sáng hoặc tối',
      };
      if(copy[node.id||''])return copy[node.id||''];
      if ([22,23,24,25].includes(current) && /Thêm vào nhật ký/.test(text)) return "Nhập món đã kiểm tra";
      if (current === 62) {
        const height = measurement(data.fields.height || "");
        const weight = measurement(data.fields.weight || "");
        const bmi = calculateBmi(height, weight);
        if (node.id === "244:5057") {
          return bmi === null
            ? "Chưa đủ số đo"
            : bmi.toLocaleString("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
        }
        if (node.id === "244:5058") {
          return bmi === null
            ? "Nhập chiều cao và cân nặng hợp lệ"
            : `${formatGrams(weight)} kg · ${formatGrams(height)} cm`;
        }
        if (node.id === "244:5062") return data.fields.height?.trim() ? withUnit(data.fields.height, "cm") : "Chưa nhập";
        if (node.id === "244:5067") return data.fields.weight?.trim() ? withUnit(data.fields.weight, "kg") : "Chưa nhập";
      }
      if (current === 63) {
        if (node.id === "207:4640") return metrics ? `${metrics.targetKcal.toLocaleString("vi-VN")} kcal` : "Chưa thể tính";
        if (node.id === "207:4641") return isHealthGoal(data.fields.goal) ? GOAL_LABELS[data.fields.goal] : "Chưa chọn mục tiêu";
        if (node.id === "207:4644") return metrics ? `BMR ước tính: ${metrics.bmrKcal.toLocaleString("vi-VN")} kcal/ngày.` : "Cần hồ sơ và mục tiêu hợp lệ để tính chỉ số.";
        if (node.id === "207:4647") return metrics ? `TDEE ước tính: ${metrics.tdeeKcal.toLocaleString("vi-VN")} kcal/ngày, đã gồm hệ số vận động.` : "Cần hồ sơ và mục tiêu hợp lệ để tính chỉ số.";
      }

      if (current === 2 && node.id === "244:4654") return "Ghép 3 bữa theo giá Đà Nẵng và mục tiêu năng lượng.";
      if (current === 2 && node.id === "I244:4655;143:3230") return "Gợi ý thực đơn hôm nay";
      if (current === 20 && node.id === "151:3487") {
        const goal = data.fields.goal;
        return metrics && isHealthGoal(goal)
          ? GOAL_LABELS[goal] + " · " + energyTarget.toLocaleString("vi-VN") + " kcal/ngày"
          : "Chưa có mục tiêu";
      }
      if (current === 2 && node.id === "I244:4658;121:2603") {
        return journalLoaded ? Math.round(totals.calories).toLocaleString("vi-VN") + " / " +
          (energyTarget ? energyTarget.toLocaleString("vi-VN") : "—") + " kcal" : journalReadError ? "Chưa tải được" : "Đang tải...";
      }
      if (current === 19 && node.id === "151:3452") {
        let days = 0;
        visit(screens[14].tree, n => {
          if (n.name?.startsWith("Choose day") && n.id && (data.choices[n.id] ?? initialChoice(n))) days++;
        });
        return days + " buổi / tuần";
      }
      if (current === 19 && node.id === "151:3456") {
        const {dailyBudgetVnd, allergyStatus, avoidedFoods} = data.fields;
        const budget = dailyBudgetVnd ? Number(dailyBudgetVnd).toLocaleString("vi-VN") + "đ/ngày" : "Chưa chọn ngân sách";
        const allergy = allergyStatus === "none" ? "Không dị ứng" : allergyStatus === "avoid"
          ? "Tránh " + avoidedFoods.split(",").map(food => food === "milk" ? "sữa" : "đậu phộng").join(", ")
          : "Chưa rõ dị ứng";
        return budget + " · " + allergy;
      }
      if (current === 19 && node.id === "151:3448") {
        const goal = data.fields.goal;

        const activityLabel =
          data.fields.activityFactor === "1.55"
            ? "Hoạt động vừa"
            : data.fields.activityFactor === "1.375"
              ? "Hoạt động nhẹ"
              : "Ít vận động";

        return isHealthGoal(goal)
          ? `${GOAL_LABELS[goal]} · ${activityLabel}`
          : "Chưa chọn mục tiêu";
      }
      const targetDependentNodes = [
        "I493:8425;143:3249", "I501:8442;143:3249", "I501:8445;143:3249",
        "244:4494", "244:4495", "244:4499",
        "I152:3487;143:3249",
        "I207:3953;143:3249",
        "207:3959", "207:3964", "207:3969",
        "207:3960", "207:3965", "207:3970",
        "I157:3535;143:3249", "157:3542", "157:3580",
        "I493:8416;143:3249",
        "I493:8419;143:3249",
        "I493:8422;143:3249",
        "151:3460", "I151:3463;143:3249",
        "I151:3466;143:3249", "151:3444",
      ];

      if (!metrics && targetDependentNodes.includes(node.id || "")) {
        return "Chưa thể tính";
      }
      if (selectedMeal && current === 27) {
        const meal = selectedMeal;
        const labels: Record<MealType,string> = {breakfast:"Bữa sáng",lunch:"Bữa trưa",dinner:"Bữa tối",snack:"Bữa phụ"};
        const n = (v:number) => v.toLocaleString("vi-VN",{maximumFractionDigits:2});
        // Nutrition popup content uses the saved Firestore entry. Ingredients
        // are shown only when the entry contains recorded ingredients.
        if (overlay === "195:4419") {
          if (node.id === "195:4420") return meal.name;
          if (node.id === "195:4421") return `${labels[meal.mealType]} · Các chỉ số bạn đã nhập`;
          if (text === "310 kcal · 18 g đạm") return `${n(meal.calories)} kcal · ${n(meal.proteinGrams)} g protein`;
          if (text === "Yến mạch, trái cây và sữa.") return `Carb: ${n(meal.carbsGrams)} g · Fat: ${n(meal.fatGrams)} g`;
          if (text === "Thay sữa phù hợp với sở thích của bạn.") return meal.items?.length ? meal.items.map(item=>`${item.name}: ${formatGrams(item.quantityGrams)} g`).join(" · ") : "Bản ghi này chưa có danh sách thực phẩm.";
          if (text === "Xem gợi ý bữa sáng") return "Xem món ăn";
          if (text === "Quay lại kết quả") return "Đóng chi tiết";
        }
        // Keep the saved meal visible behind its ingredients popup too.
        if (node.id === "209:4166") return labels[meal.mealType].toUpperCase();
        if (node.id === "209:4168") return `${labels[meal.mealType]} của bạn`;
        if (node.id === "209:4169") return `Thông tin dinh dưỡng đã lưu ngày ${vietnamKeyLabel(meal.dateKey)}.`;
        if (node.id === "209:4176") return meal.name;
        if (node.id === "209:4177") return `${n(meal.calories)} kcal · P ${n(meal.proteinGrams)} g · C ${n(meal.carbsGrams)} g · F ${n(meal.fatGrams)} g`;
        if (node.id === "I209:4178;121:2603") return `Protein ${n(meal.proteinGrams)} g · Carb ${n(meal.carbsGrams)} g · Fat ${n(meal.fatGrams)} g`;
        if (node.id === "I209:4192;143:3230") return "Đã có trong nhật ký";
      }
      const journalValueIds=[
        '244:4493','244:4495','244:4499','244:4551','I244:4658;121:2603',
        'I152:3484;143:3249','I152:3487;143:3249','152:3491','152:3492','152:3495','152:3496','152:3499','152:3500',
        'I207:3950;143:3249','207:3959','207:3964','207:3969','207:3960','207:3965','207:3970',
        'I157:3532;143:3249','157:3542','157:3580','192:3390','I192:3395;143:3249','I192:3398;143:3249',
      ];
      if(readOnly && journalValueIds.includes(node.id||''))return 'Ngoại tuyến';
      if(!journalLoaded && journalValueIds.includes(node.id||''))return journalReadError?'Chưa tải được':'Đang tải...';
      if (current === 1) {
        if (node.id === "244:4492") return "CALORIES HÔM NAY";
        const remaining = Math.max(0, energyTarget - totals.calories);
        if (node.id === "244:4493") return journalLoaded ? Math.round(totals.calories).toLocaleString("vi-VN") : "—";
        if (node.id === "244:4494") return `/ ${Math.round(energyTarget).toLocaleString("vi-VN")} kcal`;
        if (node.id === "244:4495") return journalLoaded ? `Còn lại ${Math.round(remaining).toLocaleString("vi-VN")} kcal` : readOnly?"Nhật ký ngoại tuyến":"Đang tải nhật ký...";
        if (node.id === "244:4499") return journalLoaded && energyTarget>0 ? `${Math.round(100 * totals.calories/energyTarget)}%` : "—";
        if (node.id === "244:4551") return journalLoaded ? `${(drankMl/1000).toLocaleString("vi-VN",{maximumFractionDigits:2})} L` : "—";
        if (node.id === "244:4466") return `Chào ${displayName || authUser?.email?.split("@")[0] || "bạn"}`;

      }
      if (current === 21) {
        const labels: Record<MealType,string> = {breakfast:"Bữa sáng",lunch:"Bữa trưa",dinner:"Bữa tối",snack:"Bữa phụ"};
        const amount = Math.round(totals.calories).toLocaleString("vi-VN");
        const remaining = Math.round(Math.max(0,energyTarget-totals.calories)).toLocaleString("vi-VN");
        if (node.id === "152:3482") return vietnamDateLabel().toUpperCase();
        if (node.id === "I152:3484;143:3249") return journalLoaded ? `${amount} kcal` : readOnly?"—":"Đang tải...";
        if (node.id === "I152:3487;143:3249") return journalLoaded ? `${remaining} kcal` : "—";
        const idx = ["152:3491", "152:3495", "152:3499"].indexOf(node.id || "");
        const idx2 = ["152:3492", "152:3496", "152:3500"].indexOf(node.id || "");
        if(readOnly&&idx>=0)return 'Nhật ký ngoại tuyến';
        if(readOnly&&idx2>=0)return 'Kết nối mạng để xem bữa ăn';
        const sorted = meals.slice().sort((a,b) => ((b.createdAt as any)?.seconds || 0)-((a.createdAt as any)?.seconds || 0));
        if (idx >= 0) return sorted[idx] ? labels[sorted[idx].mealType] : "Chưa có bữa ăn";
        if (idx2 >= 0) return sorted[idx2] ? `${sorted[idx2].name} · ${formatGrams(sorted[idx2].calories)} kcal · P${formatGrams(sorted[idx2].proteinGrams)}` : "Nhấn + Thêm món ăn để ghi nhật ký";
      }
      if (current === 34) {
        if (node.id === "I207:3950;143:3249") {
          return journalLoaded
            ? `${Math.round(totals.calories).toLocaleString("vi-VN")} kcal`
            : "Đang tải...";
        }
        if (node.id === "I207:3953;143:3249") {
          return `${energyTarget.toLocaleString("vi-VN")} kcal`;
        }
        const values: Record<string, string> = {
          "207:3959": `${formatGrams(totals.proteinGrams)} / ${formatGrams(macroTargetP)} g`,
          "207:3964": `${formatGrams(totals.carbsGrams)} / ${formatGrams(macroTargetC)} g`,
          "207:3969": `${formatGrams(totals.fatGrams)} / ${formatGrams(macroTargetF)} g`,
          "207:3960": `4 kcal / g · còn khoảng ${formatGrams(Math.max(0, macroTargetP - totals.proteinGrams))} g`,
          "207:3965": `4 kcal / g · còn khoảng ${formatGrams(Math.max(0, macroTargetC - totals.carbsGrams))} g`,
          "207:3970": `9 kcal / g · còn khoảng ${formatGrams(Math.max(0, macroTargetF - totals.fatGrams))} g`,
        };
        if (node.id && values[node.id]) return journalLoaded ? values[node.id] : "Đang tải...";
      }
      if (current === 35) {
        if (node.id === "I157:3532;143:3249") return `${Math.round(totals.calories).toLocaleString("vi-VN")} kcal`;
        if (node.id === "I157:3535;143:3249") return `${Math.round(energyTarget).toLocaleString("vi-VN")} kcal`;
        if (node.id === "157:3542") return `${Math.round(energyTarget > 0 ? totals.calories / energyTarget * 100 : 0)}%`;
        if (node.id === "157:3580") return `Còn lại ${Math.round(Math.max(0, energyTarget - totals.calories)).toLocaleString("vi-VN")} kcal`;
      }
      if (current === 36) {
        if (node.id === "192:3390") return journalLoaded ? `${drankMl.toLocaleString("vi-VN")} ml` : "Đang tải...";
        if (node.id === "I192:3395;143:3249") return `${Math.max(0, waterGoalMl - drankMl).toLocaleString("vi-VN")} ml`;
        if (node.id === "I192:3398;143:3249") return `${waterEntries.length} lần`;
      }
      if (current === 13) {
        if (node.id === "148:3550") return data.fields.sex === "female" ? "Nữ" : data.fields.sex === "male" ? "Nam" : "Chọn giới tính";
        if (node.id === "148:3553") return data.fields.birthDate ? formatBirthday(data.fields.birthDate) : "Chọn ngày sinh";
        if (node.id === "I501:8427;143:3249") return data.fields.bodyFat ? `${data.fields.bodyFat}% (đã đo)` : metrics?.bodyFatEstimatePercent != null ? `~${metrics.bodyFatEstimatePercent}%` : "Chưa có";
      }
      if (current === 18 && metrics) {
        const values: Record<string, string> = {
          "I493:8416;143:3249": `${metrics.bmrKcal.toLocaleString("vi-VN")} kcal`,
          "I493:8419;143:3249": `${metrics.tdeeKcal.toLocaleString("vi-VN")} kcal`,
          "I493:8422;143:3249": `${metrics.targetKcal.toLocaleString("vi-VN")} kcal`,
          "I493:8425;143:3249": `${formatGrams(metrics.macroTargets.proteinGrams)} g`,
          "I501:8442;143:3249": `${formatGrams(metrics.macroTargets.carbsGrams)} g`,
          "I501:8445;143:3249": `${formatGrams(metrics.macroTargets.fatGrams)} g`,
        };
        if (node.id && values[node.id]) return values[node.id];
      }
      if (current === 19 && metrics) {
        if (node.id === "151:3444") return `${metrics.sexLabel} · ${metrics.age} tuổi · ${metrics.heightCm} cm · ${metrics.weightKg} kg`;
        if (node.id === "151:3460") return `${metrics.targetKcal.toLocaleString("vi-VN")} kcal / ngày`;
        if (node.id === "I151:3463;143:3249") return `${metrics.tdeeKcal.toLocaleString("vi-VN")} kcal`;
        if (node.id === "I151:3466;143:3249") return String(metrics.bmi);
      }
      if (current === 96 && node.id === "202:4003") return displayName || authUser?.email?.split("@")[0] || "Bạn";
      if (text.includes("Hương Giang")) return text.replace(/Hương Giang/g, displayName || authUser?.email?.split("@")[0] || "bạn");
      if (node.id === "I202:3823;121:2603")
        return data.appearance === "dark" ? "Tối" : "Sáng";
    if (overlay === "202:3784") {
        if (node.id === "I202:3787;143:3232" && data.appearance === "light")
          return "Sáng · Đang dùng";
        if (node.id === "I202:3790;143:3232" && data.appearance === "dark")
          return "Tối · Đang dùng";
      }
      const field = node.id && bindings.values[node.id];
      if (field && data.fields[field]?.trim()) {
        const unit = text.match(/\s(kcal|g)$/)?.[1];
        return field === "height"
          ? withUnit(data.fields[field], "cm")
          : field === "weight"
            ? withUnit(data.fields[field], "kg")
            : unit
              ? withUnit(data.fields[field], unit)
              : data.fields[field];
      }
      if (current === 47 && text === "30") return String(timer);
      if (current === 47 && /Tạm dừng đồng hồ/.test(text))
        return timerPaused ? "Tiếp tục đồng hồ" : text;
      if (current === 49 && text === "12" && data.repetitions !== null)
        return String(data.repetitions);
      if (current === 12 && text === "— — — — — —" && data.fields.otp)
        return data.fields.otp.split("").join(" ");
      if (current === 88 && text === "0 / 7 ngày" && challengeDays)
        return challengeDays + " / 7 ngày";
      if (current === 65) {
        if (text === "23:15" && data.fields.bedtime) return data.fields.bedtime;
        if (text === "06:45" && data.fields.wakeTime)
          return data.fields.wakeTime;
      }
      return text;
    },
  };
  if (!loaded || !fontsLoaded) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text style={{ fontSize: 24, color: colors.accent }}>
          {fontError
            ? "Không tải được font. Mở lại ứng dụng để thử lại."
            : "EcoFit."}
        </Text>
      </View>
    );
  }
  if((!isPublicScreen(current) && (!authReady || !authUser || !verified)) || (authUser && verified && profileStatus!=='ready')) {
    const waiting=!authReady || (!!authUser && verified && profileStatus!=='error');
    return <View style={{flex:1,backgroundColor:colors.background,justifyContent:'center',padding:28,gap:18}}>
      <Text style={{fontSize:23,color:colors.text,fontFamily:titleFont}}>{waiting?'Đang tải hồ sơ...':profileError?'Không tải được hồ sơ':'Đăng nhập để tiếp tục'}</Text>
      <Text style={{color:colors.muted}}>{profileError || (waiting?'Đang khôi phục dữ liệu của tài khoản.':'Bạn cần đăng nhập bằng email đã xác minh để sử dụng tính năng này.')}</Text>
      {profileStatus==='error' && <Pressable onPress={()=>setProfileRetry(n=>n+1)} style={{padding:15,borderRadius:12,backgroundColor:colors.primary}}><Text style={{color:colors.onAccent}}>Thử tải lại</Text></Pressable>}
      <Pressable onPress={()=>{if(authUser)void doLogout();else setHistory([9]);}} style={{padding:15,borderRadius:12,backgroundColor:colors.input}}><Text style={{color:colors.text}}>{authUser?'Đăng xuất':'Đến đăng nhập'}</Text></Pressable>
    </View>;
  }
  const activeOverlay = overlay && isMvpOverlay(overlay) ? overlayById.get(overlay) : null;
  const bodyFatInfo = activeOverlay?.id === "501:8397" ? textNodes(activeOverlay.tree).map(content) : null;
  const frameWidth =
    Platform.OS === "web" ? Math.min(390, dimensions.width) : dimensions.width;
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas, alignItems: "center" }}>
      <StatusBar barStyle={isDark || [6, 46, 47].includes(current) ? "light-content" : "dark-content"} />
      <KeyboardAvoidingView
        accessibilityElementsHidden={Boolean(activeOverlay)}
        importantForAccessibility={activeOverlay?'no-hide-descendants':'auto'}
        aria-hidden={Boolean(activeOverlay)}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          width: frameWidth,
          maxWidth: Platform.OS === "web" ? 390 : undefined,
          overflow: "hidden",
        }}
      >
        {readOnly && verified && <View style={{paddingTop:insets.top,flexDirection:'row',alignItems:'center',justifyContent:'space-around',backgroundColor:colors.surface}}>
          <Pressable onPress={()=>setProfileRetry(n=>n+1)} style={{paddingVertical:12}}>
            <Text style={{color:colors.text}}>Ngoại tuyến · Thử lại</Text>
          </Pressable>
          <Pressable onPress={()=>setOfflineLookup(true)} style={{paddingVertical:12}}>
            <Text style={{color:colors.accent}}>Tra cứu thực phẩm</Text>
          </Pressable>
        </View>}
        {offlineLookup&&verified&&<Modal visible animationType="slide" onRequestClose={()=>setOfflineLookup(false)}>
          <View style={{flex:1,paddingTop:insets.top,paddingBottom:insets.bottom,backgroundColor:colors.background}}>
            <FoodPicker uid={authUser?.uid} onCancel={()=>setOfflineLookup(false)}/>
          </View>
        </Modal>}
        <View style={{flex:1}}>
        <SplashMotion active={current === 6}>
          {current===21 ? <MealDiaryScreen key={authUser?.uid} uid={authUser?.emailVerified?authUser.uid:undefined}
            today={dateKey} todayEntries={meals} todayLoaded={journalLoaded} todayError={readOnly?'Ngoại tuyến':journalReadError}
            readOnly={readOnly} busy={journalBusy} targets={health?.macroTargets??null} targetKcal={health?.targetKcal??null}
            navigation={<SceneNavigation screen={screen} actions={actions}/>} onBack={back} onRetryToday={()=>setJournalRetry(n=>n+1)}
            onAdd={(type,day)=>openMealEditor(null,type,day)} onCopy={copyDiaryDay} onOrganize={organizeDiaryDay}/>
            : current===32 ? <BudgetPlanner key={authUser?.uid} uid={authUser?.uid} fields={data.fields}
            target={energyTarget} paused={mealEditor} back={back} onProfile={()=>go(13)}
            onPick={authUser?.emailVerified && !journalBusy ? (selection,index)=>{
              openMealEditor();
              setSuggestedMeal({...selection,mealType:(['breakfast','lunch','dinner'] as const)[index]});
            } : undefined}/>
            : current===5 || current===61 ? <ProgressDashboard entries={measurements} loading={!measurementsLoaded} error={measurementsError}
            navigation={<SceneNavigation screen={screen} actions={actions}/>}
            onRetry={()=>setMeasurementsRetry(n=>n+1)} onUpdate={()=>setEditor({key:'weight',label:'Cân nặng hôm nay (kg)',value:data.fields.weight || ''})}
            onNavigate={go} detail={current===61} extensionSlot={current===5 && data.setupComplete ? <V3EntryCard title="Báo cáo sức khỏe" subtitle="Phân tích dinh dưỡng và các số đo" onPress={()=>setV3Route('v3_report_hub')}/> : undefined} calories={totals.calories} waterMl={drankMl} journalLoaded={journalLoaded} journalError={readOnly?'Ngoại tuyến':journalReadError} targetKcal={health?.targetKcal ?? null}/>
            : <NativeScene screen={screen} actions={actions} />}
        </SplashMotion>
        {!readOnly && [1,2,5,27,34,35,36,61].includes(current) && (!journalLoaded || !!journalReadError) && authUser?.emailVerified &&
          <View accessibilityLiveRegion="polite" style={{position:'absolute',top:Math.max(insets.top+45,88),left:16,right:16,zIndex:17,padding:12,gap:8,borderRadius:12,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border}}>
            <Text accessibilityRole={journalReadError?'alert':undefined} style={{color:colors.text}}>{journalReadError || 'Đang tải nhật ký hôm nay...'}</Text>
            {!!journalReadError && <Pressable accessibilityRole="button" accessibilityLabel="Thử tải lại nhật ký hôm nay" onPress={()=>setJournalRetry(n=>n+1)}><Text style={{color:colors.accent}}>Thử tải lại</Text></Pressable>}
          </View>}
        {(profileLoading || !!profileSaveError) && [13,14,15,16,17,18,19,20,62,63].includes(current) &&
          <View accessibilityLiveRegion="polite" style={{position:'absolute',top:Math.max(insets.top+45,88),left:16,right:16,zIndex:18,padding:12,borderRadius:12,backgroundColor:colors.surface}}>
            <Text accessibilityRole={profileSaveError?'alert':undefined} style={{color:colors.text}}>{profileLoading?'Đang lưu hồ sơ...':`${profileSaveError} Thông tin đang nhập vẫn được giữ; hãy bấm lưu lại.`}</Text>
          </View>}
        </View>
        {[1,18,19,34,63].includes(current) && !health && <Pressable onPress={()=>go(13)}
          style={{position:'absolute',top:Math.max(insets.top+8,48),alignSelf:'center',zIndex:16,backgroundColor:colors.surface,padding:12,borderRadius:12,borderWidth:1,borderColor:colors.border}}>
          <Text style={{color:colors.text}}>Hoàn thiện hồ sơ để tính mục tiêu</Text></Pressable>}
        {current === 96 && authUser && (
          <Pressable
            onPress={() => void doLogout()}
            disabled={authBusy}
            accessibilityLabel="Đăng xuất tài khoản Firebase"
            style={{ position: "absolute", right: 16, top: Math.max(insets.top + 8, 48),
              zIndex: 15, backgroundColor: colors.surface, borderColor: colors.border,
              borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 }}
          >
            <Text style={{ color: colors.text, fontFamily: bodyFont, fontSize: 12 }}>
              {authBusy ? "Đang xử lý..." : "Đăng xuất"}
            </Text>
          </Pressable>
        )}
        {current === 27 && selectedMeal && authUser?.emailVerified && <Pressable
          onPress={()=>openMealEditor(selectedMeal)} style={{position:"absolute",right:16,bottom:110,zIndex:11,padding:12,borderRadius:12,backgroundColor:colors.primary}}>
          <Text style={{color:colors.onAccent}}>Sửa bữa ăn</Text></Pressable>}
        {current === 36 && authUser?.emailVerified && (
          <Pressable onPress={() => setWaterEditor(true)} accessibilityLabel="Nhập lượng nước khác"
            style={{position:"absolute",right:16,bottom:115,zIndex:11,padding:12,borderRadius:14,backgroundColor:colors.primary}}>
            <Text style={{fontFamily:bodyFont,color:colors.onAccent}}>+ Lượng khác</Text>
          </Pressable>
        )}
        {current === 36 && authUser?.emailVerified && (
          <Pressable
            onPress={() => openJournalHistory("water")}
            style={{
              position:"absolute",
              alignSelf:"center",
              bottom: 182,
              zIndex:11,
              paddingHorizontal:16,
              paddingVertical:10,
              borderRadius:14,
              backgroundColor:colors.surface,
              borderWidth:1,
              borderColor:colors.border,
            }}
          >
            <Text style={{color:colors.text,fontFamily:bodyFont}}>Xem lịch sử uống nước</Text>
          </Pressable>
        )}
        {toast !== "" && (
          <View
            pointerEvents="none"
            accessibilityLiveRegion="polite"
            style={{
              position: "absolute",
              left: 20,
              right: 20,
              bottom: 110,
              borderRadius: 16,
              padding: 16,
              backgroundColor: colors.toast,
              zIndex: 20,
            }}
          >
            <Text
              style={{ fontFamily: bodyFont, color: colors.onToast, fontSize: 14 }}
            >
              {toast}
            </Text>
          </View>
        )}
      </KeyboardAvoidingView>
      <Modal visible={journalListOpen !== null && !mealEditor} transparent animationType="slide" onRequestClose={()=>setJournalListOpen(null)}>
        <View style={{flex:1,backgroundColor:colors.scrim,justifyContent:"center",padding:16}}>
          <View style={{backgroundColor:colors.surface,borderRadius:22,padding:18,maxHeight:"82%",gap:12}}>
            <Text style={{fontFamily:titleFont,fontSize:20,color:colors.text}}>{journalListOpen==="meal"?"Nhật ký ăn uống":"Lịch sử uống nước"}</Text>
            <Text style={{fontFamily:bodyFont,color:colors.muted,fontSize:12}}>Chọn ngày để xem lại dữ liệu đã lưu (giờ Việt Nam).</Text>
            <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8}}>
              <Pressable accessibilityLabel="Xem ngày trước" onPress={()=>setHistoryDateKey(day=>shiftVietnamDateKey(day,-1))}
                style={{paddingVertical:10,paddingHorizontal:14,borderRadius:12,backgroundColor:colors.input}}>
                <Text style={{color:colors.text,fontSize:18}}>‹</Text>
              </Pressable>
              <View style={{flex:1,alignItems:"center"}}>
                <Text style={{fontFamily:bodyFont,color:colors.text,fontSize:14,textAlign:"center"}}>{vietnamKeyLabel(historyDateKey)}</Text>
                <Text style={{color:colors.muted,fontSize:11}}>{historyIsToday?"Hôm nay":"Ngày đã chọn"}</Text>
              </View>
              <Pressable accessibilityLabel="Xem ngày sau" disabled={historyDateKey >= dateKey}
                onPress={()=>setHistoryDateKey(day=>shiftVietnamDateKey(day,1))}
                style={{paddingVertical:10,paddingHorizontal:14,borderRadius:12,backgroundColor:colors.input,opacity:historyDateKey>=dateKey?0.3:1}}>
                <Text style={{color:colors.text,fontSize:18}}>›</Text>
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:6,paddingVertical:2}}>
              {historyQuickDays.map(day=>(
                <Pressable key={day} accessibilityLabel={`Xem nhật ký ngày ${day}`}
                  onPress={()=>setHistoryDateKey(day)}
                  style={{backgroundColor:historyDateKey===day?colors.primary:colors.input,paddingVertical:8,paddingHorizontal:10,borderRadius:10}}>
                  <Text style={{color:historyDateKey===day?colors.onAccent:colors.text,fontSize:12}}>{day.slice(8,10)}/{day.slice(5,7)}</Text>
                </Pressable>
              ))}
            </ScrollView>
            {!historyIsToday && (
              <Pressable accessibilityLabel="Quay lại ngày hôm nay" onPress={()=>setHistoryDateKey(dateKey)}
                style={{padding:9,alignItems:"center",borderRadius:10,borderWidth:1,borderColor:colors.border}}>
                <Text style={{color:colors.text}}>Về hôm nay</Text>
              </Pressable>
            )}
            {!historyLoaded ? <Text style={{color:colors.muted}}>Đang tải dữ liệu ngày đã chọn...</Text> :
              historyError ? <View style={{gap:8}}><Text accessibilityRole="alert" style={{color:colors.text}}>{historyError}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Thử tải lại nhật ký ngày đã chọn" onPress={()=>setHistoryRetry(n=>n+1)} style={{padding:10,backgroundColor:colors.input,borderRadius:10}}><Text style={{color:colors.accent}}>Thử tải lại</Text></Pressable></View> :
              <View style={{backgroundColor:colors.input,padding:12,borderRadius:12}}>
                <Text style={{fontFamily:bodyFont,color:colors.text}}>{journalListOpen==="meal"
                  ? `${historyDayMealsTotal.count} bữa · ${Math.round(historyDayMealsTotal.calories).toLocaleString("vi-VN")} kcal`
                  : `${historyWater.length} lần uống · ${historyDayWaterTotal.toLocaleString("vi-VN")} ml`}</Text>
                {journalListOpen==="meal" && <Text style={{color:colors.muted,fontSize:12,marginTop:4}}>{`Protein ${formatGrams(historyDayMealsTotal.proteinGrams)} g · Carb ${formatGrams(historyDayMealsTotal.carbsGrams)} g · Fat ${formatGrams(historyDayMealsTotal.fatGrams)} g`}</Text>}
              </View>
            }
            {!!historyWriteError && <Text accessibilityRole="alert" style={{color:colors.text}}>{historyWriteError}</Text>}
            <ScrollView style={{maxHeight:280}} nestedScrollEnabled>
              {historyLoaded && !historyError && journalListOpen==="meal" && historyMeals.map(m=>(
                <View key={m.id} style={{paddingVertical:12,borderBottomWidth:1,borderColor:colors.border,flexDirection:"row",alignItems:"center",gap:8}}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Xem chi tiết ${m.name}`}
                    onPress={()=>{setJournalListOpen(null);setSelectedMeal(m);go(27);}} style={{flex:1}}>
                    <Text style={{color:colors.text,fontFamily:bodyFont}}>{m.name}</Text>
                    <Text style={{color:colors.muted,fontSize:12}}>{({breakfast:"Bữa sáng",lunch:"Bữa trưa",dinner:"Bữa tối",snack:"Bữa phụ"} as Record<MealType,string>)[m.mealType]} · {formatGrams(m.calories)} kcal</Text>
                    <Text style={{color:colors.muted,fontSize:11}}>P {formatGrams(m.proteinGrams)} g · C {formatGrams(m.carbsGrams)} g · F {formatGrams(m.fatGrams)} g</Text>
                    {!!m.items?.length && <Text style={{color:colors.muted,fontSize:11}}>{m.items.map(item=>`${item.name} (${formatGrams(item.quantityGrams)} g)`).join(' · ')}</Text>}
                  </Pressable>
                  <Pressable accessibilityLabel={`Sửa món ${m.name}`} disabled={journalBusy} onPress={()=>openMealEditor(m)} style={{padding:8}}><Text style={{color:colors.accent}}>Sửa</Text></Pressable>
                  <Pressable accessibilityLabel={`Xóa món ${m.name}`} disabled={journalBusy}
                    onPress={()=>void removeJournalEntry('meal',m.id)}
                    style={{padding:8}}><Text style={{color:"#ff8d88"}}>Xóa</Text></Pressable>
                </View>
              ))}
              {historyLoaded && !historyError && journalListOpen==="water" && historyWater.map(w=>(
                <View key={w.id} style={{paddingVertical:12,borderBottomWidth:1,borderColor:colors.border,flexDirection:"row",alignItems:"center"}}>
                  <Text style={{flex:1,color:colors.text}}>{w.amountMl} ml</Text>
                  <Pressable accessibilityLabel={`Xóa lần uống ${w.amountMl} ml`} disabled={journalBusy}
                    onPress={()=>void removeJournalEntry('water',w.id)}
                    style={{padding:8}}><Text style={{color:"#ff8d88"}}>Xóa</Text></Pressable>
                </View>
              ))}
              {historyLoaded && !historyError && journalListOpen==="meal" && historyMeals.length===0 &&
                <Text style={{color:colors.muted,paddingVertical:12}}>Chưa có bữa ăn nào trong ngày này.</Text>}
              {historyLoaded && !historyError && journalListOpen==="water" && historyWater.length===0 &&
                <Text style={{color:colors.muted,paddingVertical:12}}>Chưa ghi nước uống trong ngày này.</Text>}
            </ScrollView>
            <Pressable onPress={()=>setJournalListOpen(null)} style={{padding:12,alignItems:"center",borderRadius:12,backgroundColor:colors.input}}>
              <Text style={{color:colors.text}}>Đóng</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      {mealEditor && !editingMeal && <AddMealScreen key={authUser?.uid} uid={authUser?.uid} today={dateKey} dateKey={mealEditorDate}
        initialMealType={newMealType} suggestion={suggestedMeal??undefined} busy={journalBusy} readOnly={readOnly} error={journalError}
        onSave={input=>void recordMeal(input)} onClose={()=>setMealEditor(false)}
        onOpenV3={data.setupComplete ? route=>{setMealEditor(false);setV3Route(route);} : undefined}/>}
      {mealEditor && !!editingMeal && <MealEditor key={editingMeal?.id ?? "new-meal"} uid={authUser?.uid} initial={editingMeal ?? undefined} suggestion={suggestedMeal ?? undefined}
        initialMealType={newMealType} dateKey={mealEditorDate} onDelete={editingMeal?()=>void(async()=>{
          if(await removeJournalEntry('meal',editingMeal.id)){setMealEditor(false);setEditingMeal(null);}
        })():undefined}
        busy={journalBusy} error={journalError||historyWriteError} onSave={input=>void recordMeal(input)} onClose={()=>setMealEditor(false)}/>}
      {v3Route && authUser?.emailVerified && profileStatus==='ready' && data.setupComplete && <V3Explorer
        key={authUser.uid+':'+v3Route} uid={authUser.uid} email={authUser.email??''} initialRoute={v3Route}
        today={dateKey} meals={meals} totals={totals} water={waterEntries} measurements={measurements}
        journalReady={journalLoaded} journalError={readOnly?'Ngoại tuyến':journalReadError}
        measurementsReady={measurementsLoaded} measurementsError={measurementsError}
        targetKcal={health?.targetKcal??null} targets={health?.macroTargets??null} fields={{height:data.fields.height??'',weight:data.fields.weight??'',dailyBudgetVnd:data.fields.dailyBudgetVnd??''}} readOnly={readOnly}
        onClose={()=>setV3Route(null)} onCore={key=>{
          const core:Record<string,number>={home:1,eat_home:2,progress:5,profile:96,settings:97,body:13,allergies:17,planner:32,diary:21,diary_saved:21,progress_history:61};
          const n=core[key];if(n){setV3Route(null);go(n);}
        }}/>}
      <Modal visible={waterEditor} transparent animationType="fade" onRequestClose={()=>setWaterEditor(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios"?"padding":undefined} style={{flex:1,justifyContent:"center",backgroundColor:colors.scrim,padding:24}}>
          <View style={{padding:24,borderRadius:20,backgroundColor:colors.surface,gap:16}}>
            <Text style={{fontSize:20,fontFamily:titleFont,color:colors.text}}>Ghi lượng nước uống (ml)</Text>
            <TextInput value={waterAmount} onChangeText={setWaterAmount} keyboardType="number-pad"
              style={{padding:14,borderRadius:12,backgroundColor:colors.input,color:colors.text,fontSize:18}} />
            {journalError ? <Text style={{color:"#ff8d88",fontSize:13}}>{journalError}</Text> : null}
            <Pressable disabled={journalBusy} onPress={()=>{
              const ml = Number(waterAmount.trim());
              if (!Number.isInteger(ml)||ml<1||ml>5000) {setJournalError("Nhập lượng nước từ 1 đến 5000 ml.");return;}
              void recordWater(ml);
            }} style={{padding:14,borderRadius:12,alignItems:"center",backgroundColor:colors.primary}}>
              <Text style={{color:colors.onAccent}}>{journalBusy?"Đang lưu...":"Lưu lượng nước"}</Text>
            </Pressable>
            <Pressable onPress={()=>setWaterEditor(false)} style={{alignItems:"center",padding:8}}><Text style={{color:colors.text}}>Hủy</Text></Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      <Modal visible={verificationOpen} transparent animationType="fade" onRequestClose={()=>visionOnly?setVisionOnly(null):void leaveVerification()}>
        <View style={{flex:1,justifyContent:"center",padding:24,backgroundColor:colors.scrim}}>
          {scanAccount && Vision && visionOnly==='scan' ?
            <Vision key={scanAccount.uid} uid={scanAccount.uid} onClose={()=>setVisionOnly(null)} onManual={()=>setVisionOnly('lookup')}/> :
           scanAccount && visionOnly==='lookup' ?
            <View style={{flex:1,backgroundColor:colors.surface}}><FoodPicker uid={scanAccount.uid} onCancel={()=>setVisionOnly('scan')}/></View> :
          <View style={{backgroundColor:colors.surface,borderRadius:22,padding:24,gap:16}}>
            <Text style={{fontSize:22,fontFamily:titleFont,color:colors.text}}>Xác minh email</Text>
            <Text style={{fontFamily:bodyFont,color:colors.text,lineHeight:24}}>
              {scanAccount ? 'Bạn có thể dùng AI ngay. Hãy xác minh email và đăng nhập lại để mở hồ sơ và lưu nhật ký.' :
                'Hãy mở hộp thư '+(data.fields.email || authUser?.email || '')+', bấm liên kết xác minh rồi đăng nhập lại.'+(Vision?' Bạn có thể đăng nhập để quét món trước khi xác minh.':'')}
            </Text>
            {scanAccount&&<Pressable accessibilityRole="button" onPress={()=>setVisionOnly('scan')} style={{padding:16,borderRadius:14,backgroundColor:colors.primary,alignItems:'center'}}>
              <Text style={{fontFamily:bodyFont,color:colors.onAccent}}>Nhận diện món ăn · 18+</Text>
            </Pressable>}
            {!scanAccount&&<Pressable disabled={authBusy} onPress={()=>void doVerify()} style={{padding:16,borderRadius:14,backgroundColor:colors.primary,alignItems:"center"}}>
              <Text style={{fontFamily:bodyFont,color:colors.onAccent}}>Đến màn hình đăng nhập</Text>
            </Pressable>}
            <Pressable disabled={authBusy} onPress={()=>void doResend()} style={{padding:12,alignItems:"center"}}>
              <Text style={{fontFamily:bodyFont,color:colors.text}}>{scanAccount?'Gửi lại liên kết xác minh':'Gửi lại liên kết (cần email và mật khẩu)'}</Text>
            </Pressable>
            <Pressable disabled={authBusy} onPress={()=>void leaveVerification()} style={{padding:8,alignItems:"center"}}><Text style={{color:colors.muted}}>{scanAccount?'Đăng xuất':'Đóng'}</Text></Pressable>
          </View>}
        </View>
      </Modal>
      <Modal
        visible={Boolean(activeOverlay)}
        transparent
        animationType="fade"
        onRequestClose={closeOverlay}
      >
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.scrim,
          }}
        >
          {bodyFatInfo ? (
            <View accessibilityViewIsModal style={{
              width: Math.min(350, dimensions.width - 40), maxHeight: "85%",
              backgroundColor: colors.surface, borderRadius: 24, overflow: "hidden",
            }}>
              <View style={{position:"absolute",left:0,top:22,bottom:22,width:4,borderRadius:2,backgroundColor:colors.accent}}/>
              <Text accessibilityRole="header" style={{fontFamily:titleFont,color:colors.text,fontSize:20,lineHeight:28,
                paddingLeft:22,paddingRight:62,paddingTop:20,paddingBottom:14}}>
                {bodyFatInfo[0]}
              </Text>
              <ScrollView contentContainerStyle={{paddingHorizontal:22,paddingBottom:24}}>
                <Text style={{fontFamily:bodyFont,color:colors.text,fontSize:15,lineHeight:23}}>
                  {bodyFatInfo[1]}
                </Text>
              </ScrollView>
              <Pressable accessibilityRole="button" accessibilityLabel="Đóng giải thích tỉ lệ mỡ"
                onPress={closeOverlay} style={({pressed})=>({
                  position:"absolute",top:10,right:8,width:48,height:48,alignItems:"center",justifyContent:"center",
                  borderRadius:24,backgroundColor:pressed?colors.secondary:colors.surface,
                })}>
                <Text style={{fontSize:28,lineHeight:32,color:colors.text}}>×</Text>
              </Pressable>
            </View>
          ) : (
          <>
          <Pressable
            accessibilityLabel="Đóng hộp thoại"
            onPress={closeOverlay}
            style={{ position: "absolute", inset: 0 }}
          />
          {activeOverlay && (
            <View
              style={{
                width: Math.min(activeOverlay.width, dimensions.width - 40),
                height: Math.min(activeOverlay.height, dimensions.height - 80),
                borderRadius: 28,
                overflow: "hidden",
              }}
            >
              <NativeScene screen={activeOverlay} actions={actions} />
            </View>
          )}
          </>
          )}
        </View>
      </Modal>
      <Modal
        visible={editor !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setEditor(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{
            flex: 1,
            justifyContent: "flex-end",
            backgroundColor: colors.scrim,
          }}
        >
          <Pressable
            onPress={() => setEditor(null)}
            accessibilityLabel="Đóng nhập liệu"
            style={{ position: "absolute", inset: 0 }}
          />
          <View
            style={{
              backgroundColor: colors.surface,
              padding: 24,
              paddingBottom: Math.max(24, insets.bottom),
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              gap: 16,
            }}
          >
            <Text
              style={{ fontFamily: titleFont, fontSize: 20, color: colors.text }}
            >
              {editor?.label}
            </Text>
            <TextInput
              autoFocus
              keyboardAppearance={isDark ? "dark" : "light"}
              accessibilityLabel={editor?.label}
              placeholderTextColor={colors.muted}
              selectionColor={colors.accent}
              editable={!profileLoading} value={editor?.value || ""}
              keyboardType={editor?.key === 'height' || editor?.key === 'weight' || editor?.key === 'bodyFat' ? 'decimal-pad' : 'default'}
              onChangeText={(value) =>
                setEditor((e) => (e ? { ...e, value: ['height','weight','bodyFat'].includes(e.key) ? value.replace(/[^0-9.,]/g,'') : value } : e))
              }
              style={{
                padding: 16,
                backgroundColor: colors.input,
                color: colors.text,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 16,
                fontFamily: bodyFont,
                fontSize: 18,
              }}
            />
            {!!profileSaveError && <Text accessibilityRole="alert" style={{color:colors.text}}>{profileSaveError}</Text>}
            <Pressable
              disabled={profileLoading}
              onPress={() => {
                if (!editor || profileSaveRequest.current) return;
                const { key, value } = editor;
                if (key === "displayName") {
                  if (!value.trim()) { showToast("Tên không được để trống."); return; }
                  void (async () => { if (await saveName(value)) setEditor(null); })();
                  return;
                }

                // Save personal metrics only after Firestore confirms success.
                // This prevents showing a success toast if the network write fails.
                const updates: Parameters<typeof saveHealthProfile>[1] = {};
                let normalizedValue = value;
                if (key === "sex") {
                  const normalized = value.trim().toLowerCase();
                  if (!["nam", "nữ", "nu", "male", "female"].includes(normalized)) {
                    showToast("Vui lòng nhập Nam hoặc Nữ."); return;
                  }
                  normalizedValue = ["nam", "male"].includes(normalized) ? "male" : "female";
                  updates.sex = normalizedValue as BiologicalSex;
                } else if (key === "birthDate") {
                  const iso = parseBirthday(value);
                  if (!iso) { showToast("Ngày sinh phải hợp lệ, theo DD/MM/YYYY."); return; }
                  normalizedValue = iso;
                  updates.birthDate = iso;
                } else if (key === "height" || key === "weight") {
                  const n = measurement(value);
                  if (!Number.isFinite(n) || n <= 0 ||
                    (key === "height" && (n < 80 || n > 250)) ||
                    (key === "weight" && (n < 20 || n > 350))) {
                    showToast("Chiều cao/cân nặng không hợp lệ."); return;
                  }
                  normalizedValue = String(n);
                  if (key === "height") updates.heightCm = n;
                  else updates.weightKg = n;
                } else if (key === "bodyFat") {
                  const n = value.trim() ? measurement(value) : null;
                  if (n!==null && (!Number.isFinite(n) || n < 2 || n > 75)) {
                    showToast("Tỷ lệ mỡ phải trong khoảng 2–75% hoặc để trống."); return;
                  }
                  normalizedValue = n===null ? "" : String(n);
                  updates.bodyFatMeasuredPercent = n;
                } else {
                  setField(key, value);
                  if (key === "chat") { patch({ chat: value }); go(77); }
                  setEditor(null);
                  return;
                }

                if (!authUser?.emailVerified) {
                  showToast("Vui lòng đăng nhập và xác minh email để lưu thay đổi.");
                  return;
                }
                const uid=authUser.uid,request={};profileSaveRequest.current=request;
                setProfileLoading(true);setProfileSaveError('');
                void (async () => {
                  try {
                    if(readOnly)return showToast('Cần kết nối mạng để lưu hồ sơ.');
                    const saved=await saveHealthProfile(uid, updates);
                    if(sessionUid.current!==uid)return;
                    void deviceProfile.save(saved);
                    setField(key, normalizedValue);
                    setEditor(null);
                    showToast("Đã lưu thay đổi thành công!");
                  } catch (_error) {
                    if(sessionUid.current!==uid)return;
                    const message="Không thể lưu thay đổi. Thông tin nhập vẫn được giữ, hãy thử lại.";
                    setProfileSaveError(message);showToast(message);
                  } finally {
                    if(profileSaveRequest.current===request){profileSaveRequest.current=null;if(sessionUid.current===uid)setProfileLoading(false);}
                  }
                })();
              }}
              style={{
                backgroundColor: colors.primary,
                padding: 16,
                borderRadius: 16,
                alignItems: "center",
              }}
            >
              <Text style={{ fontFamily: "Manrope_700Bold", color: colors.onAccent }}>
                {profileLoading?'Đang lưu...':'Lưu'}
              </Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

    </View>
  );
}
function ThemedFrontend() {
  const { data } = useDemo();
  return <ThemeProvider preference={data.appearance}><Frontend /></ThemeProvider>;
}
export default function App() {
  return (
    <SafeAreaProvider>
      <DemoProvider>
        <ThemedFrontend />
      </DemoProvider>
    </SafeAreaProvider>
  );
}
