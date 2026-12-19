"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  BarChart3,
  Check,
  Moon,
  Plus,
  Settings,
  ShoppingBag,
  Sun,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

const STORAGE_KEY = "study_buddy_state_v1";

const DEFAULT_ANIMAL_POSITIONS: Record<AnimalType, { x: number; y: number }> = {
  dog: { x: 0, y: 0 },
  cat: { x: -120, y: 0 },
  rabbit: { x: 120, y: 0 },
};

const CHEER_MESSAGES = [
  "오늘도 화이팅!",
  "조금만 더 힘내!",
  "넌 할 수 있어!",
  "집중하는 모습이 멋져!",
  "물 한 잔 마시고 계속하자!",
  "한 걸음씩 나아가고 있어!",
];

const CANDY_IMAGES = [
  "/image/candywhite.png",
  "/image/candypink.png",
  "/image/candyblue.png",
  "/image/candyyellow.png",
];

type AnimalType = "dog" | "cat" | "rabbit";
type BgThemeType = "forest" | "cabin";

const ANIMAL_INFO: Record<
  AnimalType,
  { name: string; src: string; cost: number }
> = {
  dog: { name: "강아지", src: "/image/dog.png", cost: 0 },
  cat: { name: "고양이", src: "/image/cat.png", cost: 3 },
  rabbit: { name: "토끼", src: "/image/rabbit.png", cost: 3 },
};

const BG_INFO: Record<
  BgThemeType,
  { name: string; daySrc: string; nightSrc: string; cost: number }
> = {
  forest: {
    name: "숲속",
    daySrc: "/image/forestday.png",
    nightSrc: "/image/forestnight.png",
    cost: 0,
  },
  cabin: {
    name: "오두막",
    daySrc: "/image/cabinday.png",
    nightSrc: "/image/cabinnight.png",
    cost: 5,
  },
};

interface DroppedCandy {
  id: number;
  src: string;
  offsetX: number;
  offsetY: number;
  stackY: number;
  rotate: number;
}

interface TodoItem {
  id: number;
  text: string;
  completed: boolean;
  rewarded?: boolean;
}

interface DailyRecord {
  studySeconds: number;
  completedTodos: number;
  earnedCandies: number;
}

const getDateKey = (date: Date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export default function Home() {
  const [isNight, setIsNight] = useState(false);

  // 현재 날짜 및 시간 상태 (Hydration mismatch 방지를 위해 초기값 null)
  const [now, setNow] = useState<Date | null>(null);

  // 보유 별사탕 개수 및 밥그릇 위 별사탕 목록
  const [starCandyCount, setStarCandyCount] = useState(0);
  const [bowlCandies, setBowlCandies] = useState<DroppedCandy[]>([]);

  // 스톱워치 / 뽀모도로 상태
  const [timerMode, setTimerMode] = useState<"stopwatch" | "pomodoro">(
    "stopwatch"
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);

  // 뽀모도로 상태 (기본 집중 25분, 휴식 5분)
  const [pomodoroPhase, setPomodoroPhase] = useState<"focus" | "break">("focus");
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [breakMinutes, setBreakMinutes] = useState(5);
  const [pomodoroSecondsLeft, setPomodoroSecondsLeft] = useState(25 * 60);
  const [isPomodoroSettingsOpen, setIsPomodoroSettingsOpen] = useState(false);

  // 체크리스트 상태
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [todoInput, setTodoInput] = useState("");

  // 캐릭터들 & 밥그릇 드래그 위치 상태
  const [animalPositions, setAnimalPositions] = useState<
    Record<AnimalType, { x: number; y: number }>
  >(DEFAULT_ANIMAL_POSITIONS);
  const [bowlPos, setBowlPos] = useState({ x: 0, y: 0 });
  const [draggingTarget, setDraggingTarget] = useState<
    AnimalType | "bowl" | null
  >(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // 캐릭터 말풍선 상태
  const [speechBubbles, setSpeechBubbles] = useState<
    Partial<Record<AnimalType, string>>
  >({});
  const [pointerDownPos, setPointerDownPos] = useState<{
    x: number;
    y: number;
  } | null>(null);

  // 상점 및 선택된 동물/배경 상태
  const [isShopOpen, setIsShopOpen] = useState(false);
  const [isRecordOpen, setIsRecordOpen] = useState(false);
  const [dailyRecords, setDailyRecords] = useState<Record<string, DailyRecord>>(
    {}
  );
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [activeAnimals, setActiveAnimals] = useState<AnimalType[]>(["dog"]);
  const [unlockedAnimals, setUnlockedAnimals] = useState<AnimalType[]>(["dog"]);
  const [confirmAnimal, setConfirmAnimal] = useState<AnimalType | null>(null);
  const [selectedBg, setSelectedBg] = useState<BgThemeType>("forest");
  const [unlockedBgs, setUnlockedBgs] = useState<BgThemeType[]>(["forest"]);
  const [isHydrated, setIsHydrated] = useState(false);
  const bgAudioRef = useRef<HTMLAudioElement | null>(null);
  const [bgVolume, setBgVolume] = useState(0.5);
  const [isMuted, setIsMuted] = useState(false);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [draggedTodoId, setDraggedTodoId] = useState<number | null>(null);

  // drop.mp3 효과음 재생
  const playClinkSound = useCallback(() => {
    try {
      const audio = new Audio("/drop.mp3");
      audio.play().catch(() => {});
    } catch {
      // 오디오 재생 제한 시 무시
    }
  }, []);

  // 별사탕 랜덤 드롭 (밥그릇 안쪽 타원 면적 내 랜덤 위치 + 기존 사탕 위 적층)
  const dropRandomCandy = useCallback(() => {
    const src = CANDY_IMAGES[Math.floor(Math.random() * CANDY_IMAGES.length)];
    // 밥그릇 안쪽 타원 영역(가로 반경 42px, 세로 반경 13px) 내 균일 랜덤 좌표
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.sqrt(Math.random());
    const offsetX = Math.round(Math.cos(angle) * 42 * radius);
    const offsetY = Math.round(Math.sin(angle) * 13 * radius) - 6;

    setBowlCandies((prev) => {
      // 볼에 사탕이 8개 이상 쌓이면 기존 사탕을 비우고 새로 1개부터 다시 쌓음
      const baseList = prev.length >= 8 ? [] : prev;

      // 근처(반경 22px 이내)에 이미 사탕이 있으면 그 사탕 위에 쌓음
      const overlapping = baseList.filter(
        (c) => Math.hypot(c.offsetX - offsetX, c.offsetY - offsetY) < 22
      );
      const maxStackY =
        overlapping.length > 0
          ? Math.min(...overlapping.map((c) => c.stackY)) - 10
          : 0;

      const newCandy: DroppedCandy = {
        id: Date.now() + Math.random(),
        src,
        offsetX,
        offsetY,
        stackY: maxStackY,
        rotate: Math.round((Math.random() - 0.5) * 40),
      };
      return [...baseList, newCandy];
    });
    setStarCandyCount((prev) => prev + 1);
    const today = getDateKey();
    setDailyRecords((prev) => {
      const cur = prev[today] || {
        studySeconds: 0,
        completedTodos: 0,
        earnedCandies: 0,
      };
      return {
        ...prev,
        [today]: { ...cur, earnedCandies: cur.earnedCandies + 1 },
      };
    });
    playClinkSound();
  }, [playClinkSound]);

  // localStorage에서 상태 복원 및 실시간 시계 업데이트
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (typeof saved.isNight === "boolean") setIsNight(saved.isNight);
        if (typeof saved.starCandyCount === "number")
          setStarCandyCount(saved.starCandyCount);
        if (Array.isArray(saved.bowlCandies)) setBowlCandies(saved.bowlCandies);
        if (Array.isArray(saved.todos)) setTodos(saved.todos);
        if (Array.isArray(saved.activeAnimals))
          setActiveAnimals(saved.activeAnimals);
        if (Array.isArray(saved.unlockedAnimals))
          setUnlockedAnimals(saved.unlockedAnimals);
        if (saved.selectedBg) setSelectedBg(saved.selectedBg);
        if (Array.isArray(saved.unlockedBgs)) setUnlockedBgs(saved.unlockedBgs);
        if (saved.animalPositions)
          setAnimalPositions({
            ...DEFAULT_ANIMAL_POSITIONS,
            ...saved.animalPositions,
          });
        if (saved.bowlPos) setBowlPos(saved.bowlPos);
        if (saved.dailyRecords && typeof saved.dailyRecords === "object") {
          setDailyRecords(saved.dailyRecords);
        }
        if (typeof saved.bgVolume === "number") setBgVolume(saved.bgVolume);
        if (typeof saved.isMuted === "boolean") setIsMuted(saved.isMuted);

        if (typeof saved.elapsedSeconds === "number") {
          let restoredSeconds = saved.elapsedSeconds;
          if (saved.isRunning && typeof saved.lastSavedAt === "number") {
            const diffSec = Math.max(
              0,
              Math.floor((Date.now() - saved.lastSavedAt) / 1000)
            );
            restoredSeconds += diffSec;
          }
          setElapsedSeconds(restoredSeconds);
        }
        if (typeof saved.isRunning === "boolean") setIsRunning(saved.isRunning);
      }
    } catch {
      // 파싱 오류 시 기본값 유지
    } finally {
      setIsHydrated(true);
    }

    setNow(new Date());
    const clockInterval = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(clockInterval);
  }, []);

  // 배경(낮/밤, 숲/오두막)에 따른 환경음 mp3 자동 재생
  useEffect(() => {
    if (!isHydrated) return;

    const targetSrc = !isNight
      ? "/dayforest.mp3"
      : selectedBg === "cabin"
      ? "/fire.mp3"
      : "/nightforest.mp3";

    if (bgAudioRef.current) {
      bgAudioRef.current.pause();
      bgAudioRef.current = null;
    }

    const audio = new Audio(targetSrc);
    audio.loop = true;
    audio.volume = isMuted ? 0 : bgVolume;
    bgAudioRef.current = audio;

    const tryPlay = () => {
      audio.play().catch(() => {
        // 브라우저 자동재생 제한 시 첫 클릭 후 재생
        const resumeOnInteract = () => {
          audio.play().catch(() => {});
          window.removeEventListener("pointerdown", resumeOnInteract);
        };
        window.addEventListener("pointerdown", resumeOnInteract, { once: true });
      });
    };

    tryPlay();

    return () => {
      audio.pause();
      if (bgAudioRef.current === audio) {
        bgAudioRef.current = null;
      }
    };
  }, [isHydrated, isNight, selectedBg]);

  // 볼륨 / 음소거 실시간 반영
  useEffect(() => {
    if (bgAudioRef.current) {
      bgAudioRef.current.volume = isMuted ? 0 : bgVolume;
    }
  }, [bgVolume, isMuted]);

  // 'F' 키로 전체 화면 집중 모드 토글
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        setIsFocusMode((prev) => {
          const next = !prev;
          if (next) {
            document.documentElement.requestFullscreen?.().catch(() => {});
          } else if (document.fullscreenElement) {
            document.exitFullscreen?.().catch(() => {});
          }
          return next;
        });
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // 상태 변경 시 localStorage에 자동 저장
  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          isNight,
          starCandyCount,
          bowlCandies,
          todos,
          activeAnimals,
          unlockedAnimals,
          selectedBg,
          unlockedBgs,
          animalPositions,
          bowlPos,
          dailyRecords,
          bgVolume,
          isMuted,
          elapsedSeconds,
          isRunning,
          lastSavedAt: Date.now(),
        })
      );
    } catch {
      // 저장 공간 부족 등 무시
    }
  }, [
    isHydrated,
    isNight,
    starCandyCount,
    bowlCandies,
    todos,
    activeAnimals,
    unlockedAnimals,
    selectedBg,
    unlockedBgs,
    animalPositions,
    bowlPos,
    dailyRecords,
    bgVolume,
    isMuted,
    elapsedSeconds,
    isRunning,
  ]);

  // 드래그 이동 처리
  useEffect(() => {
    if (!draggingTarget) return;

    const handlePointerMove = (e: PointerEvent) => {
      const nextPos = {
        x: e.clientX - dragOffset.x,
        y: e.clientY - dragOffset.y,
      };
      if (draggingTarget === "bowl") {
        setBowlPos(nextPos);
      } else {
        setAnimalPositions((prev) => ({
          ...prev,
          [draggingTarget]: nextPos,
        }));
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      // 드래그 이동 거리가 5px 미만이면 클릭으로 간주하여 응원 말풍선 표시
      if (
        draggingTarget !== "bowl" &&
        pointerDownPos &&
        Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) <
          5
      ) {
        const msg =
          CHEER_MESSAGES[Math.floor(Math.random() * CHEER_MESSAGES.length)];
        const targetAnimal = draggingTarget;
        setSpeechBubbles((prev) => ({ ...prev, [targetAnimal]: msg }));
        setTimeout(() => {
          setSpeechBubbles((prev) => {
            if (prev[targetAnimal] !== msg) return prev;
            const next = { ...prev };
            delete next[targetAnimal];
            return next;
          });
        }, 3500);
      }
      setDraggingTarget(null);
      setPointerDownPos(null);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [draggingTarget, dragOffset, pointerDownPos]);

  const startDrag = (
    target: AnimalType | "bowl",
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    e.preventDefault();
    const currentPos =
      target === "bowl" ? bowlPos : animalPositions[target];
    setPointerDownPos({ x: e.clientX, y: e.clientY });
    setDragOffset({
      x: e.clientX - currentPos.x,
      y: e.clientY - currentPos.y,
    });
    setDraggingTarget(target);
  };

  // 스톱워치가 멈춘 채로 10분(600초)이 지나면 말풍선 표시
  useEffect(() => {
    if (isRunning || activeAnimals.length === 0) return;
    const idleTimer = setTimeout(() => {
      const firstAnimal = activeAnimals[0];
      setSpeechBubbles((prev) => ({
        ...prev,
        [firstAnimal]: "공부 다시 시작할까?",
      }));
    }, 600 * 1000);
    return () => clearTimeout(idleTimer);
  }, [isRunning, activeAnimals]);

  // 스톱워치 & 뽀모도로 타이머 동작
  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      if (timerMode === "stopwatch" || pomodoroPhase === "focus") {
        const today = getDateKey();
        setDailyRecords((prev) => {
          const cur = prev[today] || {
            studySeconds: 0,
            completedTodos: 0,
            earnedCandies: 0,
          };
          return {
            ...prev,
            [today]: { ...cur, studySeconds: cur.studySeconds + 1 },
          };
        });
      }

      if (timerMode === "stopwatch") {
        setElapsedSeconds((prev) => {
          const next = prev + 1;
          if (next > 0 && next % 1800 === 0) {
            dropRandomCandy();
          }
          return next;
        });
      } else {
        setPomodoroSecondsLeft((prev) => {
          if (prev <= 1) {
            if (pomodoroPhase === "focus") {
              dropRandomCandy();
              setPomodoroPhase("break");
              return breakMinutes * 60;
            } else {
              setPomodoroPhase("focus");
              return focusMinutes * 60;
            }
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [
    isRunning,
    timerMode,
    pomodoroPhase,
    focusMinutes,
    breakMinutes,
    dropRandomCandy,
  ]);

  const handleReset = () => {
    setIsRunning(false);
    if (timerMode === "stopwatch") {
      setElapsedSeconds(0);
    } else {
      setPomodoroPhase("focus");
      setPomodoroSecondsLeft(focusMinutes * 60);
    }
  };

  const handleSwitchTimerMode = (mode: "stopwatch" | "pomodoro") => {
    if (mode === timerMode) return;
    setIsRunning(false);
    setTimerMode(mode);
    if (mode === "pomodoro") {
      setPomodoroPhase("focus");
      setPomodoroSecondsLeft(focusMinutes * 60);
    }
  };

  // 체크리스트 추가
  const handleAddTodo = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = todoInput.trim();
    if (!trimmed) return;
    setTodos((prev) => [
      ...prev,
      { id: Date.now(), text: trimmed, completed: false },
    ]);
    setTodoInput("");
  };

  // 체크리스트 완료 토글 (항목당 1번만 보상, 완료 항목은 아래로 정렬)
  const handleToggleTodo = (id: number) => {
    const target = todos.find((todo) => todo.id === id);
    if (!target) return;
    const nextCompleted = !target.completed;
    const shouldReward = nextCompleted && !target.rewarded;

    setTodos((prev) => {
      const updated = prev.map((todo) =>
        todo.id === id
          ? {
              ...todo,
              completed: nextCompleted,
              rewarded: todo.rewarded || nextCompleted,
            }
          : todo
      );
      const incomplete = updated.filter((t) => !t.completed);
      const completed = updated.filter((t) => t.completed);
      return [...incomplete, ...completed];
    });

    if (shouldReward) {
      const today = getDateKey();
      setDailyRecords((prev) => {
        const cur = prev[today] || {
          studySeconds: 0,
          completedTodos: 0,
          earnedCandies: 0,
        };
        return {
          ...prev,
          [today]: { ...cur, completedTodos: cur.completedTodos + 1 },
        };
      });
      dropRandomCandy();
    }
  };

  // 체크리스트 드래그 순서 변경
  const handleDropTodo = (targetId: number) => {
    if (draggedTodoId === null || draggedTodoId === targetId) return;
    setTodos((prev) => {
      const fromIndex = prev.findIndex((t) => t.id === draggedTodoId);
      const toIndex = prev.findIndex((t) => t.id === targetId);
      if (fromIndex === -1 || toIndex === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
    setDraggedTodoId(null);
  };

  const handleDeleteTodo = (id: number) => {
    setTodos((prev) => prev.filter((todo) => todo.id !== id));
  };

  // 상점: 동물 클릭 (미보유 시 구매 확인 팝업, 보유 시 화면에 추가)
  const handleClickAnimal = (animal: AnimalType) => {
    if (unlockedAnimals.includes(animal)) {
      if (!activeAnimals.includes(animal)) {
        setActiveAnimals((prev) => [...prev, animal]);
      }
      return;
    }
    if (starCandyCount < ANIMAL_INFO[animal].cost) return;
    setConfirmAnimal(animal);
  };

  // 구매 확인 팝업에서 최종 구매 확정
  const handleConfirmPurchaseAnimal = () => {
    if (!confirmAnimal) return;
    const cost = ANIMAL_INFO[confirmAnimal].cost;
    if (starCandyCount < cost) {
      setConfirmAnimal(null);
      return;
    }
    setStarCandyCount((prev) => prev - cost);
    setUnlockedAnimals((prev) => [...prev, confirmAnimal]);
    setActiveAnimals((prev) =>
      prev.includes(confirmAnimal) ? prev : [...prev, confirmAnimal]
    );
    setConfirmAnimal(null);
  };

  // 화면 속 캐릭터 삭제
  const handleRemoveAnimalFromScreen = (animal: AnimalType) => {
    setActiveAnimals((prev) => prev.filter((a) => a !== animal));
  };

  // 전체 초기화 실행
  const handleFullReset = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // 무시
    }
    setIsNight(false);
    setStarCandyCount(0);
    setBowlCandies([]);
    setTodos([]);
    setActiveAnimals(["dog"]);
    setUnlockedAnimals(["dog"]);
    setSelectedBg("forest");
    setUnlockedBgs(["forest"]);
    setAnimalPositions(DEFAULT_ANIMAL_POSITIONS);
    setBowlPos({ x: 0, y: 0 });
    setDailyRecords({});
    setElapsedSeconds(0);
    setIsRunning(false);
    setIsResetConfirmOpen(false);
    setIsShopOpen(false);
  };

  // 상점: 배경 선택/구매
  const handleSelectBg = (bg: BgThemeType) => {
    if (unlockedBgs.includes(bg)) {
      setSelectedBg(bg);
      return;
    }
    const cost = BG_INFO[bg].cost;
    if (starCandyCount < cost) return;
    setStarCandyCount((prev) => prev - cost);
    setUnlockedBgs((prev) => [...prev, bg]);
    setSelectedBg(bg);
  };

  const formatStopwatch = (totalSeconds: number) => {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  const dateText = now
    ? now.toLocaleDateString("ko-KR", {
        year: "numeric",
        month: "long",
        day: "numeric",
        weekday: "short",
      })
    : "";

  const timeText = now
    ? now.toLocaleTimeString("ko-KR", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  const currentBgSrc = isNight
    ? BG_INFO[selectedBg].nightSrc
    : BG_INFO[selectedBg].daySrc;

  // 코지 다이어리 테마 클래스 (낮: 크림 아이보리 + 다크 브라운, 밤: 코코아 브라운 + 베이지)
  const cardTheme = isNight
    ? "bg-[#3A2D28]/95 text-[#F5EBDD] border-2 border-[#8C6D56] shadow-[0_4px_0_#241B18]"
    : "bg-[#FFFDF7]/95 text-[#4A3728] border-2 border-[#6B4E3D] shadow-[0_4px_0_#D8C7B4]";

  const subTextTheme = isNight ? "text-[#D7C6B3]" : "text-[#8A6D57]";
  const innerBoxTheme = isNight
    ? "bg-[#4A3A33] border border-[#7A5E4B]"
    : "bg-[#FAF4E6] border border-[#E6D8C5]";

  return (
    <main className="relative h-screen w-screen overflow-hidden select-none">
      <style>{`
        @keyframes candyDrop {
          0% {
            transform: translateY(-90px) scale(0.7);
            opacity: 0;
          }
          65% {
            transform: translateY(4px) scale(1.06);
            opacity: 1;
          }
          82% {
            transform: translateY(-6px) scale(0.98);
          }
          100% {
            transform: translateY(0) scale(1);
            opacity: 1;
          }
        }
        @keyframes breathe {
          0%, 100% {
            transform: translateY(0px) scaleY(1);
          }
          50% {
            transform: translateY(-5px) scaleY(1.02);
          }
        }
        @keyframes floatZzz {
          0% {
            transform: translateY(0px) scale(0.85);
            opacity: 0;
          }
          35% {
            opacity: 1;
          }
          100% {
            transform: translateY(-18px) scale(1.1);
            opacity: 0;
          }
        }
      `}</style>

      {/* 배경 이미지 (낮 / 밤) */}
      <img
        src={currentBgSrc}
        alt={`${BG_INFO[selectedBg].name} ${isNight ? "밤" : "낮"} 배경`}
        className="absolute inset-0 h-full w-full object-cover transition-opacity duration-700"
      />

      {/* 왼쪽 상단: 현재 날짜/시간, 보유 별사탕 개수 및 배경음 조절 */}
      {!isFocusMode && (
        <div className="absolute top-5 left-5 z-20 flex flex-wrap items-center gap-2.5">
          <div className={`rounded-2xl px-4 py-2 ${cardTheme}`}>
            <div className={`text-[11px] font-bold ${subTextTheme}`}>
              {dateText || "날짜 불러오는 중..."}
            </div>
            <div className="text-base font-bold tracking-tight tabular-nums">
              {timeText || "--:--"}
            </div>
          </div>

          {/* 별사탕 개수 표시 */}
          <div
            className={`flex items-center gap-2 rounded-full px-4 py-2.5 ${cardTheme}`}
          >
            <img
              src="/image/candywhite.png"
              alt="별사탕"
              className="h-6 w-6 object-contain drop-shadow-sm"
            />
            <span className="text-base font-bold tabular-nums">
              {starCandyCount}
            </span>
          </div>

          {/* 배경음 볼륨/음소거 컨트롤 */}
          <div
            className={`flex items-center gap-2.5 rounded-full px-4 py-2.5 ${cardTheme}`}
          >
            <button
              type="button"
              onClick={() => setIsMuted((prev) => !prev)}
              className="flex items-center justify-center cursor-pointer transition hover:scale-110"
              title={isMuted ? "음소거 해제" : "음소거"}
            >
              {isMuted || bgVolume === 0 ? (
                <VolumeX className="h-4 w-4" strokeWidth={2.5} />
              ) : (
                <Volume2 className="h-4 w-4" strokeWidth={2.5} />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={isMuted ? 0 : bgVolume}
              onChange={(e) => {
                const val = Number(e.target.value);
                setBgVolume(val);
                if (val > 0 && isMuted) setIsMuted(false);
              }}
              className="cozy-slider w-16"
              aria-label="배경음 볼륨"
            />
          </div>
        </div>
      )}

      {/* 우측 상단: 기록 버튼, 상점 버튼 & 낮/밤 전환 버튼 */}
      {!isFocusMode && (
        <div className="absolute top-5 right-5 z-20 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsRecordOpen(true)}
            className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold transition active:translate-y-0.5 cursor-pointer ${
              isNight
                ? "bg-[#523B33] text-[#F5EBDD] border-2 border-[#8C6D56] shadow-[0_4px_0_#241B18] hover:bg-[#5E443B]"
                : "bg-[#FFE8DC] text-[#4A3728] border-2 border-[#6B4E3D] shadow-[0_4px_0_#D8C7B4] hover:bg-[#FFDFCE]"
            }`}
          >
            <BarChart3 className="h-4 w-4" strokeWidth={2.5} />
            <span>기록</span>
          </button>

          <button
            type="button"
            onClick={() => setIsShopOpen(true)}
            className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold transition active:translate-y-0.5 cursor-pointer ${
              isNight
                ? "bg-[#33434E] text-[#F5EBDD] border-2 border-[#8C6D56] shadow-[0_4px_0_#241B18] hover:bg-[#3D4F5C]"
                : "bg-[#E3F2FD] text-[#4A3728] border-2 border-[#6B4E3D] shadow-[0_4px_0_#D8C7B4] hover:bg-[#D5ECFC]"
            }`}
          >
            <ShoppingBag className="h-4 w-4" strokeWidth={2.5} />
            <span>상점</span>
          </button>

          <button
            type="button"
            onClick={() => setIsNight((prev) => !prev)}
            className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold transition active:translate-y-0.5 cursor-pointer ${
              isNight
                ? "bg-[#4E442F] text-[#F5EBDD] border-2 border-[#8C6D56] shadow-[0_4px_0_#241B18] hover:bg-[#5B5038]"
                : "bg-[#FFF4CC] text-[#4A3728] border-2 border-[#6B4E3D] shadow-[0_4px_0_#D8C7B4] hover:bg-[#FFEDB3]"
            }`}
          >
            {isNight ? (
              <Moon className="h-4 w-4" strokeWidth={2.5} />
            ) : (
              <Sun className="h-4 w-4" strokeWidth={2.5} />
            )}
            <span>{isNight ? "밤" : "낮"}</span>
          </button>
        </div>
      )}

      {/* 중앙 캐릭터 및 하단 밥그릇 (잔디 평지 위 배치) */}
      <div className="relative z-10 flex h-full w-full flex-col items-center justify-end pb-14 sm:pb-16 md:pb-20">
        {/* 캐릭터들 (드래그 가능, 다중 배치) */}
        <div className="relative flex items-end justify-center gap-4">
          {activeAnimals.map((animal) => (
            <div
              key={animal}
              onPointerDown={(e) => startDrag(animal, e)}
              style={{
                transform: `translate(${animalPositions[animal].x}px, ${animalPositions[animal].y}px)`,
              }}
              className="relative flex flex-col items-center justify-center cursor-grab active:cursor-grabbing touch-none"
            >
              {/* 말풍선 */}
              {speechBubbles[animal] && (
                <div className="pointer-events-none absolute -top-12 z-30 whitespace-nowrap rounded-2xl bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-800 shadow-lg">
                  {speechBubbles[animal]}
                  <div className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-white" />
                </div>
              )}

              {/* 뽀모도로 휴식 시간 잠자는 Zzz 효과 */}
              {timerMode === "pomodoro" && pomodoroPhase === "break" && (
                <div
                  style={{ animation: "floatZzz 2.2s ease-in-out infinite" }}
                  className={`pointer-events-none absolute -top-6 right-2 z-30 text-base font-bold drop-shadow ${
                    isNight ? "text-white" : "text-zinc-900"
                  }`}
                >
                  Zzz
                </div>
              )}

              <img
                src={ANIMAL_INFO[animal].src}
                alt={`${ANIMAL_INFO[animal].name} 캐릭터`}
                draggable={false}
                style={{
                  animation: "breathe 3.2s ease-in-out infinite",
                }}
                className={`h-48 w-auto object-contain drop-shadow-xl sm:h-52 md:h-60 pointer-events-none transition-opacity duration-500 ${
                  timerMode === "pomodoro" && pomodoroPhase === "break"
                    ? "opacity-85"
                    : "opacity-100"
                }`}
              />
            </div>
          ))}
        </div>

        {/* 밥그릇 및 떨어지는 별사탕 (드래그 가능) */}
        <div
          onPointerDown={(e) => startDrag("bowl", e)}
          style={{
            transform: `translate(${bowlPos.x}px, ${bowlPos.y}px)`,
          }}
          className="relative -mt-4 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none"
        >
          <img
            src="/image/bowl.png"
            alt="밥그릇"
            draggable={false}
            className="h-28 w-auto object-contain drop-shadow-lg sm:h-32 md:h-36 pointer-events-none"
          />
          {/* 밥그릇 위에 떨어진 별사탕들 */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {bowlCandies.map((candy) => (
              <div
                key={candy.id}
                style={{
                  transform: `translate(${candy.offsetX}px, ${candy.offsetY + candy.stackY}px) rotate(${candy.rotate}deg)`,
                }}
                className="absolute"
              >
                <img
                  src={candy.src}
                  alt="별사탕"
                  style={{ animation: "candyDrop 0.45s ease-out forwards" }}
                  className="h-8 w-8 object-contain drop-shadow"
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 왼쪽 하단: 체크리스트 */}
      {!isFocusMode && (
        <div
          className={`absolute bottom-5 left-5 z-20 flex w-76 flex-col gap-3 rounded-3xl p-4 ${cardTheme}`}
        >
          <div className="text-xs font-bold tracking-wide">체크리스트</div>

          <form onSubmit={handleAddTodo} className="flex gap-1.5">
            <input
              type="text"
              value={todoInput}
              onChange={(e) => setTodoInput(e.target.value)}
              placeholder="할 일을 입력하세요..."
              className={`min-w-0 flex-1 rounded-xl px-3 py-1.5 text-xs font-medium focus:outline-none ${innerBoxTheme} ${
                isNight
                  ? "placeholder:text-[#A8927E]"
                  : "placeholder:text-[#A68B73]"
              }`}
            />
            <button
              type="submit"
              className="flex items-center gap-1 rounded-xl bg-[#E88D67] px-3 py-1.5 text-xs font-bold text-white border-2 border-[#6B4E3D] shadow-[0_2px_0_#6B4E3D] transition hover:bg-[#DF7E56] active:translate-y-0.5 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={3} />
              <span>추가</span>
            </button>
          </form>

          {todos.length > 0 && (
            <ul className="cozy-scroll flex max-h-36 flex-col gap-1.5 overflow-y-auto pr-1">
              {[
                ...todos.filter((t) => !t.completed),
                ...todos.filter((t) => t.completed),
              ].map((todo) => (
                <li
                  key={todo.id}
                  draggable
                  onDragStart={() => setDraggedTodoId(todo.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropTodo(todo.id)}
                  className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs cursor-grab active:cursor-grabbing ${innerBoxTheme}`}
                >
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleTodo(todo.id)}
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-md border-2 transition cursor-pointer ${
                        todo.completed
                          ? "bg-[#E88D67] border-[#6B4E3D] text-white"
                          : isNight
                          ? "bg-[#3A2D28] border-[#8C6D56]"
                          : "bg-white border-[#6B4E3D]"
                      }`}
                      aria-label="완료 체크"
                    >
                      {todo.completed && (
                        <Check className="h-3 w-3" strokeWidth={3} />
                      )}
                    </button>
                    <span
                      className={`truncate font-medium transition ${
                        todo.completed
                          ? `line-through ${subTextTheme}`
                          : ""
                      }`}
                    >
                      {todo.text}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleDeleteTodo(todo.id)}
                    className={`transition hover:text-[#E88D67] cursor-pointer ${subTextTheme}`}
                    aria-label="삭제"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* 오른쪽 하단: 스톱워치 / 뽀모도로 */}
      <div
        className={`absolute right-5 bottom-5 z-20 flex flex-col items-center gap-2.5 rounded-3xl p-4 ${cardTheme}`}
      >
        {/* 모드 전환 세그먼트 컨트롤 */}
        <div
          className={`flex items-center gap-1 rounded-full p-1 ${innerBoxTheme}`}
        >
          <button
            type="button"
            onClick={() => handleSwitchTimerMode("stopwatch")}
            className={`rounded-full px-3.5 py-1 text-xs font-bold transition cursor-pointer ${
              timerMode === "stopwatch"
                ? "bg-[#6B4E3D] text-white shadow-sm"
                : `${subTextTheme} hover:opacity-80`
            }`}
          >
            스톱워치
          </button>
          <button
            type="button"
            onClick={() => handleSwitchTimerMode("pomodoro")}
            className={`rounded-full px-3.5 py-1 text-xs font-bold transition cursor-pointer ${
              timerMode === "pomodoro"
                ? "bg-[#6B4E3D] text-white shadow-sm"
                : `${subTextTheme} hover:opacity-80`
            }`}
          >
            뽀모도로
          </button>
        </div>

        {/* 뽀모도로 상태 표시 및 설정 버튼 */}
        {timerMode === "pomodoro" && (
          <div className="flex w-full items-center justify-between px-1 text-xs">
            <span className="font-bold">
              {pomodoroPhase === "focus" ? "집중 시간" : "휴식 시간"}
            </span>
            <button
              type="button"
              onClick={() => setIsPomodoroSettingsOpen((prev) => !prev)}
              className={`flex items-center gap-1 font-bold hover:opacity-80 cursor-pointer ${subTextTheme}`}
            >
              <Settings className="h-3.5 w-3.5" strokeWidth={2.5} />
              <span>설정</span>
            </button>
          </div>
        )}

        {/* 뽀모도로 시간 설정 패널 */}
        {timerMode === "pomodoro" && isPomodoroSettingsOpen && (
          <div
            className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-bold ${innerBoxTheme}`}
          >
            <label className="flex items-center gap-1">
              <span>집중</span>
              <input
                type="number"
                min={1}
                max={120}
                value={focusMinutes}
                onChange={(e) => {
                  const val = Math.max(1, Number(e.target.value) || 1);
                  setFocusMinutes(val);
                  if (!isRunning && pomodoroPhase === "focus") {
                    setPomodoroSecondsLeft(val * 60);
                  }
                }}
                className={`w-11 rounded-lg px-1.5 py-0.5 text-center focus:outline-none ${
                  isNight
                    ? "bg-[#3A2D28] text-[#F5EBDD] border border-[#8C6D56]"
                    : "bg-white text-[#4A3728] border border-[#D8C7B4]"
                }`}
              />
              <span>분</span>
            </label>
            <label className="flex items-center gap-1">
              <span>휴식</span>
              <input
                type="number"
                min={1}
                max={60}
                value={breakMinutes}
                onChange={(e) => {
                  const val = Math.max(1, Number(e.target.value) || 1);
                  setBreakMinutes(val);
                  if (!isRunning && pomodoroPhase === "break") {
                    setPomodoroSecondsLeft(val * 60);
                  }
                }}
                className={`w-11 rounded-lg px-1.5 py-0.5 text-center focus:outline-none ${
                  isNight
                    ? "bg-[#3A2D28] text-[#F5EBDD] border border-[#8C6D56]"
                    : "bg-white text-[#4A3728] border border-[#D8C7B4]"
                }`}
              />
              <span>분</span>
            </label>
          </div>
        )}

        <div className="text-3xl font-bold tracking-wider tabular-nums">
          {timerMode === "stopwatch"
            ? formatStopwatch(elapsedSeconds)
            : `${String(Math.floor(pomodoroSecondsLeft / 60)).padStart(2, "0")}:${String(pomodoroSecondsLeft % 60).padStart(2, "0")}`}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsRunning((prev) => !prev)}
            className="rounded-full bg-[#F29F67] px-5 py-1.5 text-xs font-bold text-white border-2 border-[#6B4E3D] shadow-[0_3px_0_#6B4E3D] transition hover:bg-[#EA8F53] active:translate-y-0.5 cursor-pointer"
          >
            {isRunning ? "일시정지" : "시작"}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className={`rounded-full px-4 py-1.5 text-xs font-bold border-2 transition active:translate-y-0.5 cursor-pointer ${
              isNight
                ? "bg-[#4E3D36] text-[#F5EBDD] border-[#8C6D56] shadow-[0_3px_0_#241B18] hover:bg-[#5B4840]"
                : "bg-[#F3E8D8] text-[#4A3728] border-[#6B4E3D] shadow-[0_3px_0_#D8C7B4] hover:bg-[#EADBC5]"
            }`}
          >
            초기화
          </button>
        </div>
      </div>

      {/* 기록 팝업 모달 */}
      {isRecordOpen && (() => {
        // 최근 7일 데이터 생성
        const last7Days = Array.from({ length: 7 }, (_, i) => {
          const d = new Date();
          d.setDate(d.getDate() - (6 - i));
          const key = getDateKey(d);
          const label = `${d.getMonth() + 1}/${d.getDate()}`;
          const rec = dailyRecords[key] || {
            studySeconds: 0,
            completedTodos: 0,
            earnedCandies: 0,
          };
          return { key, label, ...rec };
        });
        const maxStudySec = Math.max(
          60,
          ...last7Days.map((d) => d.studySeconds)
        );

        // 연속 공부 일수(스트릭) 계산
        let streak = 0;
        const checkDate = new Date();
        const todayKey = getDateKey(checkDate);
        if ((dailyRecords[todayKey]?.studySeconds || 0) === 0) {
          checkDate.setDate(checkDate.getDate() - 1);
        }
        while (true) {
          const k = getDateKey(checkDate);
          if ((dailyRecords[k]?.studySeconds || 0) > 0) {
            streak += 1;
            checkDate.setDate(checkDate.getDate() - 1);
          } else {
            break;
          }
        }

        const formatStudyDuration = (sec: number) => {
          const h = Math.floor(sec / 3600);
          const m = Math.floor((sec % 3600) / 60);
          const s = sec % 60;
          if (h > 0) return `${h}시간 ${m}분`;
          if (m > 0) return `${m}분 ${s}초`;
          return `${s}초`;
        };

        const sortedKeys = Object.keys(dailyRecords).sort((a, b) =>
          b.localeCompare(a)
        );

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
            onClick={() => setIsRecordOpen(false)}
          >
            <div
              className="w-full max-w-md rounded-3xl bg-zinc-900/95 p-6 text-white shadow-2xl border border-white/15"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <div className="flex items-center gap-3">
                  <span className="text-lg font-bold">📊 공부 기록</span>
                  <span className="flex items-center gap-1 rounded-full bg-orange-500/20 px-3 py-1 text-xs font-semibold text-orange-300 border border-orange-500/30">
                    🔥 {streak}일 연속
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsRecordOpen(false)}
                  className="rounded-full bg-white/10 px-2.5 py-1 text-xs hover:bg-white/20 cursor-pointer"
                >
                  닫기
                </button>
              </div>

              {/* 최근 7일 공부 시간 막대그래프 */}
              <div className="mt-5">
                <h3 className="text-xs font-semibold text-white/70 mb-3">
                  최근 7일 공부 시간
                </h3>
                <div className="flex h-32 items-end justify-between gap-2 rounded-2xl bg-white/5 px-4 pt-5 pb-3">
                  {last7Days.map((day) => {
                    const heightPct = Math.max(
                      6,
                      Math.round((day.studySeconds / maxStudySec) * 100)
                    );
                    return (
                      <div
                        key={day.key}
                        className="flex flex-1 flex-col items-center gap-1.5 h-full justify-end"
                        title={`${day.key}: ${formatStudyDuration(day.studySeconds)}`}
                      >
                        <div className="flex w-full flex-1 items-end justify-center">
                          <div
                            style={{ height: `${day.studySeconds > 0 ? heightPct : 4}%` }}
                            className={`w-full max-w-[24px] rounded-t-md transition-all ${
                              day.studySeconds > 0
                                ? "bg-emerald-400"
                                : "bg-white/15"
                            }`}
                          />
                        </div>
                        <span className="text-[10px] text-white/70">
                          {day.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 날짜별 상세 기록 */}
              <div className="mt-5">
                <h3 className="text-xs font-semibold text-white/70 mb-2.5">
                  날짜별 기록
                </h3>
                <div className="flex max-h-44 flex-col gap-2 overflow-y-auto pr-1">
                  {sortedKeys.length === 0 ? (
                    <div className="py-4 text-center text-xs text-white/50">
                      아직 기록된 공부 내역이 없습니다.
                    </div>
                  ) : (
                    sortedKeys.map((key) => {
                      const rec = dailyRecords[key];
                      return (
                        <div
                          key={key}
                          className="flex items-center justify-between rounded-xl bg-white/5 px-3.5 py-2.5 text-xs"
                        >
                          <span className="font-semibold text-white/90">
                            {key}
                          </span>
                          <div className="flex items-center gap-3 text-white/80">
                            <span>⏱️ {formatStudyDuration(rec.studySeconds)}</span>
                            <span>✅ {rec.completedTodos}개</span>
                            <span className="flex items-center gap-1">
                              <img
                                src="/image/candywhite.png"
                                alt="별사탕"
                                className="h-3.5 w-3.5 object-contain"
                              />
                              {rec.earnedCandies}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 상점 팝업 모달 */}
      {isShopOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setIsShopOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-zinc-900/95 p-6 text-white shadow-2xl border border-white/15"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold">🛒 별사탕 상점</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-sm font-semibold">
                  <img
                    src="/image/candywhite.png"
                    alt="별사탕"
                    className="h-4 w-4 object-contain"
                  />
                  <span>{starCandyCount}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsShopOpen(false)}
                  className="rounded-full bg-white/10 px-2.5 py-1 text-xs hover:bg-white/20 cursor-pointer"
                >
                  닫기
                </button>
              </div>
            </div>

            {/* 동물 친구 섹션 */}
            <div className="mt-5">
              <h3 className="text-xs font-semibold text-white/70 mb-2.5">
                동물 친구 바꾸기 (별사탕 3개)
              </h3>
              <div className="grid grid-cols-3 gap-2.5">
                {(Object.keys(ANIMAL_INFO) as AnimalType[]).map((key) => {
                  const info = ANIMAL_INFO[key];
                  const unlocked = unlockedAnimals.includes(key);
                  const active = activeAnimals.includes(key);
                  const canAfford = starCandyCount >= info.cost;

                  return (
                    <div
                      key={key}
                      className={`flex flex-col items-center gap-1.5 rounded-2xl p-3 border transition ${
                        active
                          ? "border-white bg-white/20"
                          : "border-white/10 bg-white/5"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleClickAnimal(key)}
                        disabled={!unlocked && !canAfford}
                        className="flex w-full flex-col items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        <img
                          src={info.src}
                          alt={info.name}
                          className="h-14 w-14 object-contain"
                        />
                        <span className="text-xs font-semibold">{info.name}</span>
                        <span className="flex items-center gap-1 text-[11px] text-white/75">
                          {active ? (
                            "배치 중"
                          ) : unlocked ? (
                            "화면에 놓기"
                          ) : (
                            <>
                              <img
                                src="/image/candywhite.png"
                                alt="별사탕"
                                className="h-3.5 w-3.5 object-contain"
                              />
                              <span>{info.cost}개</span>
                            </>
                          )}
                        </span>
                      </button>

                      {active && (
                        <button
                          type="button"
                          onClick={() => handleRemoveAnimalFromScreen(key)}
                          className="mt-1 w-full rounded-lg bg-red-500/80 px-2 py-1 text-[10px] font-semibold text-white transition hover:bg-red-500 cursor-pointer"
                        >
                          화면 속 캐릭터 삭제
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 배경 테마 섹션 */}
            <div className="mt-5">
              <h3 className="text-xs font-semibold text-white/70 mb-2.5">
                배경 바꾸기 (별사탕 5개)
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                {(Object.keys(BG_INFO) as BgThemeType[]).map((key) => {
                  const info = BG_INFO[key];
                  const unlocked = unlockedBgs.includes(key);
                  const active = selectedBg === key;
                  const canAfford = starCandyCount >= info.cost;

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleSelectBg(key)}
                      disabled={!unlocked && !canAfford}
                      className={`flex flex-col items-center gap-2 rounded-2xl p-3 border transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        active
                          ? "border-white bg-white/20"
                          : "border-white/10 bg-white/5 hover:bg-white/10"
                      }`}
                    >
                      <img
                        src={isNight ? info.nightSrc : info.daySrc}
                        alt={info.name}
                        className="h-16 w-full rounded-xl object-cover"
                      />
                      <div className="flex w-full items-center justify-between px-1">
                        <span className="text-xs font-semibold">{info.name}</span>
                        <span className="flex items-center gap-1 text-[11px] text-white/75">
                          {active ? (
                            "적용 중"
                          ) : unlocked ? (
                            "보유함"
                          ) : (
                            <>
                              <img
                                src="/image/candywhite.png"
                                alt="별사탕"
                                className="h-3.5 w-3.5 object-contain"
                              />
                              <span>{info.cost}개</span>
                            </>
                          )}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
            {/* 상점 맨 아래: 전체 초기화 버튼 */}
            <div className="mt-6 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => setIsResetConfirmOpen(true)}
                className="w-full rounded-xl bg-red-500/20 py-2.5 text-xs font-semibold text-red-300 border border-red-500/30 transition hover:bg-red-500/35 cursor-pointer"
              >
                전체 초기화
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 전체 초기화 확인 팝업 */}
      {isResetConfirmOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setIsResetConfirmOpen(false)}
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-zinc-900 p-5 text-center text-white shadow-2xl border border-white/15"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-sm font-semibold">정말 초기화하시겠습니까?</p>
            <p className="mt-1.5 text-xs text-white/65">
              별사탕, 체크리스트, 구매한 캐릭터·배경, 위치 및 스톱워치가 모두
              초기화됩니다.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setIsResetConfirmOpen(false)}
                className="flex-1 rounded-xl bg-white/15 py-2 text-xs font-medium text-white hover:bg-white/25 cursor-pointer"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleFullReset}
                className="flex-1 rounded-xl bg-red-500 py-2 text-xs font-semibold text-white hover:bg-red-600 cursor-pointer"
              >
                초기화
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 캐릭터 구매 확인 팝업 */}
      {confirmAnimal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => setConfirmAnimal(null)}
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-zinc-900 p-5 text-center text-white shadow-2xl border border-white/15"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={ANIMAL_INFO[confirmAnimal].src}
              alt={ANIMAL_INFO[confirmAnimal].name}
              className="mx-auto h-16 w-16 object-contain"
            />
            <p className="mt-3 text-sm font-semibold">
              {ANIMAL_INFO[confirmAnimal].name} 캐릭터를 구매하시겠습니까?
            </p>
            <p className="mt-1 flex items-center justify-center gap-1 text-xs text-white/70">
              <img
                src="/image/candywhite.png"
                alt="별사탕"
                className="h-3.5 w-3.5 object-contain"
              />
              <span>{ANIMAL_INFO[confirmAnimal].cost}개 사용</span>
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmAnimal(null)}
                className="flex-1 rounded-xl bg-white/15 py-2 text-xs font-medium text-white hover:bg-white/25 cursor-pointer"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleConfirmPurchaseAnimal}
                className="flex-1 rounded-xl bg-white py-2 text-xs font-semibold text-black hover:bg-white/90 cursor-pointer"
              >
                구매하기
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
