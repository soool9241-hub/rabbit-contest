"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";

/* ════════════════════════════════════════
   상수
   ════════════════════════════════════════ */
const DEADLINE = new Date("2026-03-04T12:00:00+09:00"); // 3월 4일 오후 12시
const MAX_VOTES = 3;

/* ════════════════════════════════════════
   유틸
   ════════════════════════════════════════ */
function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "방금 전";
  if (m < 60) return `${m}분 전`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}시간 전`;
  const d = Math.floor(h / 24);
  return `${d}일 전`;
}

function formatPhone(raw) {
  if (!raw) return "";
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.length === 11) return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  return raw;
}

function getIsOpen() {
  return new Date() < DEADLINE;
}

function useCountdown() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const diff = DEADLINE.getTime() - now;
  if (diff <= 0) return { expired: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);
  return { expired: false, days, hours, minutes, seconds };
}

/* ════════════════════════════════════════
   토스트
   ════════════════════════════════════════ */
let toastId = 0;
function useToast() {
  const [toasts, setToasts] = useState([]);
  const show = useCallback((msg, type = "success") => {
    const id = ++toastId;
    setToasts((p) => [...p, { id, msg, type, leaving: false }]);
    setTimeout(() => {
      setToasts((p) => p.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
      setTimeout(() => setToasts((p) => p.filter((t) => t.id !== id)), 300);
    }, 2500);
  }, []);
  return { toasts, show };
}

function ToastContainer({ toasts }) {
  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-2 items-center pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`px-5 py-3 rounded-2xl text-sm font-medium shadow-lg pointer-events-auto ${
            t.leaving ? "animate-toast-out" : "animate-toast-in"
          } ${
            t.type === "success" ? "bg-emerald-500 text-white"
              : t.type === "error" ? "bg-red-500 text-white"
              : "bg-white/90 text-gray-800"
          }`}
        >
          {t.msg}
        </div>
      ))}
    </div>
  );
}

/* ════════════════════════════════════════
   별 배경
   ════════════════════════════════════════ */
function StarryBg() {
  const [stars] = useState(() =>
    Array.from({ length: 50 }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      top: `${Math.random() * 100}%`,
      duration: `${2 + Math.random() * 4}s`,
      delay: `${Math.random() * 3}s`,
      size: `${1 + Math.random() * 2}px`,
    }))
  );
  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
      {stars.map((s) => (
        <div key={s.id} className="star" style={{ left: s.left, top: s.top, width: s.size, height: s.size, "--duration": s.duration, "--delay": s.delay }} />
      ))}
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="glass rounded-2xl overflow-hidden">
      <div className="aspect-square skeleton" />
      <div className="p-3 space-y-2">
        <div className="h-4 skeleton rounded-full w-3/4" />
        <div className="h-3 skeleton rounded-full w-1/2" />
      </div>
    </div>
  );
}

/* ════════════════════════════════════════
   메인
   ════════════════════════════════════════ */
export default function Home() {
  const isOpen = getIsOpen();
  const countdown = useCountdown();

  /* ── state ── */
  const [user, setUser] = useState(null);
  const [section, setSection] = useState("home");
  const [entries, setEntries] = useState([]);
  const [votes, setVotes] = useState([]);
  const [voteCounts, setVoteCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [participantCount, setParticipantCount] = useState(0);
  const [heartAnimId, setHeartAnimId] = useState(null);
  const [justSubmitted, setJustSubmitted] = useState(false);

  /* 로그인 모달 */
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginPhone, setLoginPhone] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginCallback, setLoginCallback] = useState(null);

  /* 출품 폼 */
  const [entryTitle, setEntryTitle] = useState("");
  const [entryDesc, setEntryDesc] = useState("");
  const [entryImage, setEntryImage] = useState("");
  const [entryName, setEntryName] = useState("");
  const [entryPhone, setEntryPhone] = useState("");
  const [entrySubmitting, setEntrySubmitting] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  /* 관리자 */
  const [showAdminPrompt, setShowAdminPrompt] = useState(false);
  const [adminPw, setAdminPw] = useState("");

  /* 모달 */
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [sortBy, setSortBy] = useState("latest");

  const { toasts, show: showToast } = useToast();
  const fileRef = useRef(null);

  /* ── 유저가 출품자인지 ── */
  const userEntries = user ? entries.filter((e) => e.participant_id === user.id) : [];
  const isSubmitter = userEntries.length > 0;
  const remainingVotes = MAX_VOTES - votes.length;

  /* ── 데이터 로드 ── */
  const loadEntries = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("contest_entries")
      .select("*, contest_participants(name, phone)")
      .order("created_at", { ascending: false });
    if (data) setEntries(data);
    setLoading(false);
  }, []);

  const loadVotes = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("contest_votes")
      .select("entry_id")
      .eq("voter_id", user.id);
    if (data) setVotes(data.map((v) => v.entry_id));
  }, [user]);

  const loadVoteCounts = useCallback(async () => {
    const { data } = await supabase.from("contest_votes").select("entry_id");
    if (data) {
      const c = {};
      data.forEach((v) => (c[v.entry_id] = (c[v.entry_id] || 0) + 1));
      setVoteCounts(c);
    }
  }, []);

  const loadStats = useCallback(async () => {
    const { count } = await supabase
      .from("contest_participants")
      .select("*", { count: "exact", head: true });
    if (count !== null) setParticipantCount(count);
  }, []);

  useEffect(() => { loadEntries(); loadVoteCounts(); loadStats(); }, [loadEntries, loadVoteCounts, loadStats]);
  useEffect(() => { loadVotes(); }, [loadVotes]);

  /* 실시간 */
  useEffect(() => {
    const ch = supabase
      .channel("realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "contest_entries" }, () => loadEntries())
      .on("postgres_changes", { event: "*", schema: "public", table: "contest_votes" }, () => loadVoteCounts())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [loadEntries, loadVoteCounts]);

  /* ── 전화번호로 본인 확인 (투표용) ── */
  const handlePhoneLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    const phone = loginPhone.replace(/[^0-9]/g, "");
    if (!phone) { setLoginError("전화번호를 입력해주세요."); return; }
    setLoginLoading(true);

    const { data: found } = await supabase
      .from("contest_participants")
      .select("*")
      .eq("phone", phone)
      .single();

    if (!found) {
      setLoginError("등록된 전화번호가 아닙니다. 먼저 출품해주세요!");
      setLoginLoading(false);
      return;
    }

    // 출품작이 있는지 확인
    const { data: entryCheck } = await supabase
      .from("contest_entries")
      .select("id")
      .eq("participant_id", found.id)
      .limit(1);

    if (!entryCheck || entryCheck.length === 0) {
      setLoginError("출품자만 투표할 수 있습니다. 먼저 출품해주세요!");
      setLoginLoading(false);
      return;
    }

    setUser(found);
    setShowLoginModal(false);
    setLoginLoading(false);
    setLoginPhone("");
    showToast(`${found.name}님, 반갑습니다! 투표 ${MAX_VOTES}표 사용 가능`);
    if (loginCallback) loginCallback(found);
    setLoginCallback(null);
  };

  const requireLogin = (callback) => {
    if (user) { callback(user); return; }
    setLoginCallback(() => callback);
    setShowLoginModal(true);
  };

  /* ── 이미지 처리 ── */
  const processImage = (file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { showToast("이미지는 5MB 이하만 가능합니다.", "error"); return; }
    const reader = new FileReader();
    reader.onloadend = () => setEntryImage(reader.result);
    reader.readAsDataURL(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) processImage(file);
  };

  /* ── 출품 ── */
  const handleSubmitEntry = async (e) => {
    e.preventDefault();
    if (!entryImage) { showToast("사진을 업로드해주세요.", "error"); return; }
    if (!entryTitle.trim()) { showToast("작품 제목을 입력해주세요.", "error"); return; }
    if (!entryName.trim()) { showToast("출품자 이름을 입력해주세요.", "error"); return; }
    const phone = entryPhone.replace(/[^0-9]/g, "");
    if (!phone) { showToast("연락처를 입력해주세요.", "error"); return; }
    if (!isOpen) { showToast("마감되었습니다. (3월 4일 오후 12시 마감)", "error"); return; }

    setEntrySubmitting(true);

    // 참가자 등록 or 찾기
    let participant = null;
    const { data: existing } = await supabase
      .from("contest_participants")
      .select("*")
      .eq("phone", phone)
      .single();

    if (existing) {
      participant = existing;
    } else {
      const { data: newP, error: pErr } = await supabase
        .from("contest_participants")
        .insert({ name: entryName.trim(), phone, role: "both" })
        .select()
        .single();
      if (pErr) { showToast("등록 실패: " + pErr.message, "error"); setEntrySubmitting(false); return; }
      participant = newP;
    }

    // 출품작 등록
    const { error } = await supabase.from("contest_entries").insert({
      participant_id: participant.id,
      title: entryTitle.trim(),
      description: entryDesc.trim() || null,
      image_data: entryImage,
    });

    setEntrySubmitting(false);
    if (error) { showToast("출품 실패: " + error.message, "error"); return; }

    setUser(participant);
    setEntryTitle("");
    setEntryDesc("");
    setEntryImage("");
    setEntryName("");
    setEntryPhone("");
    setJustSubmitted(true);
    await loadEntries();
    await loadStats();

    try {
      const confetti = (await import("canvas-confetti")).default;
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 }, colors: ["#ffd700", "#ff9500", "#ff6b6b", "#a855f7"] });
    } catch {}

    showToast("출품 완료! 🎉");
  };

  /* ── 투표 ── */
  const doVote = async (entryId, currentUser) => {
    if (!isOpen) { showToast("투표가 마감되었습니다. (3월 4일 오후 12시 마감)", "error"); return; }

    // 본인 출품작 투표 방지
    const entry = entries.find((e) => e.id === entryId);
    if (entry && entry.participant_id === currentUser.id) {
      showToast("본인 작품에는 투표할 수 없습니다.", "error");
      return;
    }

    // 이미 투표한 경우 → 취소
    if (votes.includes(entryId)) {
      const { error } = await supabase
        .from("contest_votes")
        .delete()
        .eq("voter_id", currentUser.id)
        .eq("entry_id", entryId);
      if (error) { showToast("투표 취소 실패: " + error.message, "error"); return; }
      setVotes((p) => p.filter((id) => id !== entryId));
      setVoteCounts((p) => ({ ...p, [entryId]: Math.max((p[entryId] || 1) - 1, 0) }));
      showToast("투표를 취소했습니다.");
      return;
    }

    // 남은 투표 확인
    if (votes.length >= MAX_VOTES) {
      showToast(`투표는 ${MAX_VOTES}표까지만 가능합니다. 기존 투표를 취소하고 다시 시도하세요.`, "error");
      return;
    }

    // 출품자인지 확인
    const { data: entryCheck } = await supabase
      .from("contest_entries")
      .select("id")
      .eq("participant_id", currentUser.id)
      .limit(1);
    if (!entryCheck || entryCheck.length === 0) {
      showToast("출품자만 투표할 수 있습니다!", "error");
      return;
    }

    const { error } = await supabase
      .from("contest_votes")
      .insert({ voter_id: currentUser.id, entry_id: entryId });
    if (error) { showToast("투표 실패: " + error.message, "error"); return; }

    setVotes((p) => [...p, entryId]);
    setVoteCounts((p) => ({ ...p, [entryId]: (p[entryId] || 0) + 1 }));
    setHeartAnimId(entryId);
    setTimeout(() => setHeartAnimId(null), 500);
    showToast(`투표 완료! 남은 투표: ${MAX_VOTES - votes.length - 1}표 ❤️`);
  };

  const handleVote = (entryId) => {
    requireLogin((u) => doVote(entryId, u));
  };

  /* ── 삭제 ── */
  const handleDeleteEntry = async (entryId) => {
    if (!confirm("정말 삭제하시겠습니까?")) return;
    await supabase.from("contest_entries").delete().eq("id", entryId);
    setSelectedEntry(null);
    await loadEntries();
    await loadVoteCounts();
    showToast("삭제되었습니다.");
  };

  /* ── 로그아웃 ── */
  const handleLogout = () => { setUser(null); setVotes([]); };

  /* ── 정렬 ── */
  const sortedEntries = [...entries].sort((a, b) => {
    if (sortBy === "popular") return (voteCounts[b.id] || 0) - (voteCounts[a.id] || 0);
    return new Date(b.created_at) - new Date(a.created_at);
  });

  const rankedEntries = [...entries].sort((a, b) => (voteCounts[b.id] || 0) - (voteCounts[a.id] || 0));
  const totalVotes = Object.values(voteCounts).reduce((a, b) => a + b, 0);

  const NAV = [
    { id: "home", icon: "🌕", label: "소개" },
    { id: "gallery", icon: "🖼️", label: "출품작" },
    { id: "submit", icon: "📸", label: "출품" },
    { id: "vote", icon: "🏆", label: "투표결과" },
    { id: "workshop", icon: "🧩", label: "워크샵" },
  ];

  /* ════════════════════════════════════════
     렌더
     ════════════════════════════════════════ */
  return (
    <div className="min-h-screen relative pb-24">
      <StarryBg />
      <ToastContainer toasts={toasts} />

      {/* 헤더 */}
      <header className="sticky top-0 z-40 glass-light">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl animate-float-slow">🐰</span>
            <span className="font-bold text-gradient-moon text-sm">달토끼집 자랑 경진대회</span>
          </div>
          <div className="flex items-center gap-2">
            {user ? (
              <>
                <span className="text-xs text-white/60">{user.name}님</span>
                {isSubmitter && (
                  <span className="text-xs text-amber-400/80">❤️{remainingVotes}/{MAX_VOTES}</span>
                )}
                <button onClick={handleLogout} className="text-xs text-white/30 hover:text-white/60 transition">나가기</button>
              </>
            ) : (
              <button onClick={() => setShowLoginModal(true)} className="text-xs px-3 py-1.5 bg-amber-500/20 text-amber-300 rounded-lg hover:bg-amber-500/30 transition">
                본인확인
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-4 relative z-10">

        {/* ──── HOME ──── */}
        {section === "home" && (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center py-8">
              <div className="inline-block mb-4">
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-yellow-200 to-amber-400 mx-auto flex items-center justify-center animate-pulse-glow shadow-xl">
                  <span className="text-4xl">🏠</span>
                </div>
              </div>
              <h1 className="text-2xl font-bold text-gradient-moon mb-2">
                🌕 달토끼집 자랑<br />경진대회 🐰🏠
              </h1>
              <p className="text-white/60 text-sm leading-relaxed mt-4 max-w-sm mx-auto">
                각자의 개성이 담긴 달토끼집을 둘러보고<br />
                가장 창의적이고 재미있는 작품에 투표해주세요 ✨
              </p>
              <div className="mt-3 space-y-1 text-xs text-white/50 max-w-sm mx-auto">
                <p>🏅 최다 득표 작품에 원데이 워크샵 무료 초대!</p>
                <p>🎉 투표 참여자 추첨을 통해 선물 증정!</p>
              </div>
              {countdown.expired ? (
                <div className="mt-4 inline-block px-4 py-2 bg-red-500/20 text-red-300 rounded-xl text-sm font-medium">
                  콘테스트가 종료되었습니다
                </div>
              ) : (
                <div className="mt-5 glass rounded-2xl p-4 inline-block">
                  <p className="text-xs text-white/50 mb-2">마감까지 남은 시간</p>
                  <div className="flex gap-3 justify-center">
                    {[
                      { value: countdown.days, label: "일" },
                      { value: countdown.hours, label: "시" },
                      { value: countdown.minutes, label: "분" },
                      { value: countdown.seconds, label: "초" },
                    ].map((t) => (
                      <div key={t.label} className="text-center">
                        <div className="text-2xl font-bold text-gradient-moon tabular-nums">{String(t.value).padStart(2, "0")}</div>
                        <div className="text-[10px] text-white/40">{t.label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "참가자", value: participantCount, icon: "👥" },
                { label: "출품작", value: entries.length, icon: "🖼️" },
                { label: "총 투표", value: totalVotes, icon: "❤️" },
              ].map((s) => (
                <div key={s.label} className="glass rounded-2xl p-4 text-center">
                  <div className="text-2xl mb-1">{s.icon}</div>
                  <div className="text-xl font-bold text-white">{s.value}</div>
                  <div className="text-xs text-white/50">{s.label}</div>
                </div>
              ))}
            </div>

            <div className="glass rounded-2xl p-5">
              <h3 className="font-bold text-amber-300 mb-3">🐰 응모 일정</h3>
              <div className="space-y-3 text-sm">
                {[
                  { date: "~ 3월 4일(화) 오후 12시", text: "응모 & 투표 마감 (1인 3표)", highlight: isOpen },
                  { date: "3월 5일(수)", text: "투표 결과 발표 🎉", highlight: false },
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${item.highlight ? "bg-red-500/30" : "bg-amber-500/20"}`}>
                      <div className={`w-2 h-2 rounded-full ${item.highlight ? "bg-red-400" : "bg-amber-400"}`} />
                    </div>
                    <div>
                      <span className={`font-medium ${item.highlight ? "text-red-300" : "text-amber-300"}`}>{item.date}</span>
                      <p className="text-white/70">{item.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass rounded-2xl p-5">
              <h3 className="font-bold text-amber-300 mb-3">🏅 시상 내역</h3>
              <div className="space-y-2.5 text-sm">
                {[
                  { icon: "🥇", prize: "최다 득표자(1명)", desc: "원데이 워크샵 무료 초대" },
                  { icon: "🌟", prize: "인기상(1명)", desc: "원데이 워크샵 무료 초대" },
                  { icon: "🎁", prize: "투표 참여자 중 추첨(2명)", desc: "조립공간 미니어처 세트" },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3 glass rounded-xl p-3">
                    <span className="text-2xl">{item.icon}</span>
                    <div>
                      <p className="text-white font-medium">{item.prize}</p>
                      <p className="text-white/50 text-xs">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass rounded-2xl p-5">
              <h3 className="font-bold text-amber-300 mb-3">🌕 콘테스트 참여 방법</h3>
              <div className="space-y-2 text-sm text-white/70">
                {[
                  "달토끼집 완성 🏠",
                  "아이와 함께 사진 촬영 📸",
                  "본 게시판에 사진 업로드",
                  "마음에 드는 달토끼집 3곳 투표 🗳️",
                ].map((step, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center text-xs font-bold text-white shrink-0">{i + 1}</div>
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass rounded-xl p-4 text-center text-sm text-white/60 italic">
              과연 최고의 달토끼집은 누구의 작품일까요? 🐰✨
            </div>

            <div className="flex gap-3">
              <button onClick={() => setSection("gallery")} className="flex-1 py-3.5 glass rounded-xl text-white font-medium hover:bg-white/10 transition text-sm">
                🖼️ 출품작 보기
              </button>
              <button onClick={() => setSection("submit")} className="flex-1 py-3.5 bg-gradient-to-r from-amber-500 to-orange-500 rounded-xl text-white font-bold shadow-lg shadow-amber-500/20 transition-all hover:shadow-amber-500/40 active:scale-[0.98] text-sm">
                📸 출품하기
              </button>
            </div>

            <div className="text-center pt-3">
              <button onClick={() => setShowAdminPrompt(true)} className="text-[10px] text-white/15 hover:text-white/40 transition">
                관리자
              </button>
            </div>

          </div>
        )}

        {/* ──── GALLERY ──── */}
        {section === "gallery" && (
          <div className="animate-fade-in">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white">출품작 갤러리</h2>
              <div className="flex gap-1">
                {[{ key: "latest", label: "최신순" }, { key: "popular", label: "인기순" }].map((s) => (
                  <button key={s.key} onClick={() => setSortBy(s.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${sortBy === s.key ? "bg-amber-500/30 text-amber-300" : "text-white/40 hover:text-white/60"}`}>
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 투표 안내 배너 */}
            {isOpen && user && isSubmitter && (
              <div className="glass rounded-xl p-3 mb-4 flex items-center justify-between">
                <span className="text-xs text-white/70">작품을 눌러 투표하세요! (❤️ 다시 누르면 취소)</span>
                <span className="text-xs font-bold text-amber-300">남은 투표: {remainingVotes}/{MAX_VOTES}</span>
              </div>
            )}
            {!isOpen && (
              <div className="glass rounded-xl p-3 mb-4 text-center">
                <span className="text-xs text-white/50">응모 & 투표가 마감되었습니다 (3월 5일 중 결과 발표)</span>
              </div>
            )}

            {loading ? (
              <div className="grid grid-cols-2 gap-3">{[1, 2, 3, 4].map((i) => <SkeletonCard key={i} />)}</div>
            ) : entries.length === 0 ? (
              <div className="text-center py-20">
                <div className="text-5xl mb-4 animate-float">🐇</div>
                <p className="text-white/40">아직 출품작이 없습니다.</p>
                <button onClick={() => setSection("submit")} className="mt-4 px-6 py-2.5 bg-amber-500/20 text-amber-300 rounded-xl text-sm font-medium hover:bg-amber-500/30 transition">
                  첫 번째 출품자가 되어보세요!
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {sortedEntries.map((entry, i) => {
                  const isVoted = votes.includes(entry.id);
                  const isMine = user && entry.participant_id === user.id;
                  return (
                    <div key={entry.id} onClick={() => setSelectedEntry(entry)}
                      className={`glass rounded-2xl overflow-hidden cursor-pointer hover:bg-white/10 transition-all group animate-slide-up ${isVoted ? "ring-1 ring-pink-500/40" : ""}`}
                      style={{ animationDelay: `${i * 0.05}s` }}>
                      <div className="aspect-square overflow-hidden relative">
                        <img src={entry.image_data} alt={entry.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                        <div className="absolute top-2 right-2 glass rounded-full px-2.5 py-1 flex items-center gap-1">
                          <span className={`text-xs ${heartAnimId === entry.id ? "animate-heart-burst" : ""}`}>{isVoted ? "❤️" : "🤍"}</span>
                          <span className="text-xs font-bold text-white">{voteCounts[entry.id] || 0}</span>
                        </div>
                        {isMine && (
                          <div className="absolute top-2 left-2 glass rounded-full px-2 py-0.5 text-[10px] text-amber-300">내 작품</div>
                        )}
                      </div>
                      <div className="p-3">
                        <h3 className="font-semibold text-white text-sm truncate">{entry.title}</h3>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-xs text-white/40">{entry.contest_participants?.name}</span>
                          <span className="text-xs text-white/30">{timeAgo(entry.created_at)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ──── SUBMIT ──── */}
        {section === "submit" && (
          <div className="animate-fade-in">
            <h2 className="text-lg font-bold text-white mb-4">📸 출품하기</h2>

            {!isOpen ? (
              <div className="text-center py-20">
                <div className="text-5xl mb-4">⏰</div>
                <p className="text-white/60 text-lg font-medium">응모가 마감되었습니다</p>
                <p className="text-white/40 text-sm mt-2">응모 마감: 3월 4일(화) 오후 12시</p>
                <button onClick={() => setSection("gallery")} className="mt-6 px-6 py-3 glass rounded-xl text-white/70 hover:bg-white/10 transition text-sm">
                  출품작 둘러보기 →
                </button>
              </div>
            ) : justSubmitted ? (
              /* 출품 성공 후 투표 유도 */
              <div className="text-center py-12 animate-scale-in">
                <div className="text-6xl mb-4">🎉</div>
                <h3 className="text-xl font-bold text-white mb-2">출품 완료!</h3>
                <p className="text-white/60 text-sm mb-2">멋진 작품을 등록해주셨어요!</p>
                <div className="glass rounded-xl p-4 inline-block mb-6">
                  <p className="text-amber-300 text-sm font-medium">
                    출품자에게 투표 <span className="text-lg font-bold">{MAX_VOTES}</span>표가 주어집니다!
                  </p>
                  <p className="text-white/50 text-xs mt-1">다른 출품작에 투표해보세요 (본인 작품 제외)</p>
                </div>
                <div className="flex gap-3 max-w-xs mx-auto">
                  <button onClick={() => { setJustSubmitted(false); setSection("gallery"); }}
                    className="flex-1 py-3.5 bg-gradient-to-r from-pink-500 to-red-500 text-white font-bold rounded-xl shadow-lg transition-all active:scale-[0.98]">
                    투표하러 가기 ❤️
                  </button>
                </div>
                <button onClick={() => setJustSubmitted(false)} className="mt-4 text-white/30 text-sm hover:text-white/50 transition">
                  추가 출품하기
                </button>
              </div>
            ) : (
              <div>
                {/* 내 출품작 */}
                {userEntries.length > 0 && (
                  <div className="mb-6">
                    <h3 className="text-sm font-medium text-white/50 mb-2">내 출품작</h3>
                    <div className="space-y-2">
                      {userEntries.map((e) => (
                        <div key={e.id} className="glass rounded-xl p-3 flex items-center gap-3">
                          <img src={e.image_data} alt={e.title} className="w-14 h-14 rounded-lg object-cover" />
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-white text-sm truncate">{e.title}</p>
                            <p className="text-xs text-white/40">❤️ {voteCounts[e.id] || 0}표</p>
                          </div>
                          <button onClick={() => handleDeleteEntry(e.id)} className="text-xs text-red-400/60 hover:text-red-400 transition px-2 py-1">삭제</button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 출품 폼 */}
                <form onSubmit={handleSubmitEntry} className="glass rounded-2xl p-5 space-y-4">
                  {/* 1. 사진 */}
                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-1.5">1. 사진 업로드 <span className="text-red-400">*</span></label>
                    {entryImage ? (
                      <div className="relative rounded-xl overflow-hidden">
                        <img src={entryImage} alt="미리보기" className="w-full h-52 object-cover" />
                        <button type="button" onClick={() => setEntryImage("")}
                          className="absolute top-2 right-2 w-8 h-8 bg-black/60 hover:bg-black/80 text-white rounded-full flex items-center justify-center text-sm transition">✕</button>
                      </div>
                    ) : (
                      <div onDragOver={(e) => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)} onDrop={handleDrop}
                        onClick={() => fileRef.current?.click()}
                        className={`w-full h-44 border-2 border-dashed rounded-xl flex flex-col items-center justify-center cursor-pointer transition ${
                          dragOver ? "border-amber-400 bg-amber-500/10" : "border-white/20 hover:border-white/40 hover:bg-white/5"
                        }`}>
                        <span className="text-4xl mb-2">📷</span>
                        <span className="text-sm text-white/40">클릭하거나 드래그하여 사진 선택</span>
                        <span className="text-xs text-white/25 mt-1">최대 5MB</span>
                        <input ref={fileRef} type="file" accept="image/*" onChange={(e) => processImage(e.target.files?.[0])} className="hidden" />
                      </div>
                    )}
                  </div>

                  {/* 2. 제목 */}
                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-1.5">2. 작품 제목 <span className="text-red-400">*</span></label>
                    <input type="text" value={entryTitle} onChange={(e) => setEntryTitle(e.target.value)} placeholder="예: 우리 가족 달토끼집"
                      className="w-full px-4 py-3 bg-white/10 border border-white/15 rounded-xl text-white placeholder-white/30 focus:border-amber-400/50 outline-none transition" />
                  </div>

                  {/* 3. 설명 */}
                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-1.5">3. 작품 설명</label>
                    <textarea value={entryDesc} onChange={(e) => setEntryDesc(e.target.value)} placeholder="작품에 대한 한마디!" rows={2}
                      className="w-full px-4 py-3 bg-white/10 border border-white/15 rounded-xl text-white placeholder-white/30 focus:border-amber-400/50 outline-none transition resize-none" />
                  </div>

                  {/* 4. 이름 */}
                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-1.5">4. 출품자 이름 <span className="text-red-400">*</span></label>
                    <input type="text" value={entryName} onChange={(e) => setEntryName(e.target.value)} placeholder="이름"
                      className="w-full px-4 py-3 bg-white/10 border border-white/15 rounded-xl text-white placeholder-white/30 focus:border-amber-400/50 outline-none transition" />
                  </div>

                  {/* 5. 연락처 */}
                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-1.5">5. 연락처 <span className="text-red-400">*</span></label>
                    <input type="tel" value={entryPhone} onChange={(e) => setEntryPhone(e.target.value)} placeholder="010-1234-5678"
                      className="w-full px-4 py-3 bg-white/10 border border-white/15 rounded-xl text-white placeholder-white/30 focus:border-amber-400/50 outline-none transition" />
                  </div>

                  <div className="glass rounded-xl p-3 text-xs text-white/50 text-center">
                    <div>응모 마감: <span className="text-amber-300 font-medium">3월 4일(화) 오후 12시</span> · 출품 시 투표 {MAX_VOTES}표 제공</div>
                    {!countdown.expired && (
                      <div className="mt-1.5 text-amber-300/80 font-medium tabular-nums">
                        마감까지: {countdown.days}일 {String(countdown.hours).padStart(2,"0")}:{String(countdown.minutes).padStart(2,"0")}:{String(countdown.seconds).padStart(2,"0")}
                      </div>
                    )}
                  </div>

                  <button type="submit" disabled={entrySubmitting}
                    className="w-full py-3.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-40 text-white font-bold rounded-xl shadow-lg shadow-amber-500/20 transition-all active:scale-[0.98]">
                    {entrySubmitting ? "등록 중..." : "출품하기 🚀"}
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* ──── VOTE RESULTS ──── */}
        {section === "vote" && (
          <div className="animate-fade-in">
            <h2 className="text-lg font-bold text-white mb-4">🏆 투표 결과</h2>

            <div className="glass rounded-2xl p-4 mb-4 flex items-center justify-around text-center">
              <div>
                <div className="text-2xl font-bold text-gradient-moon">{entries.length}</div>
                <div className="text-xs text-white/40">출품작</div>
              </div>
              <div className="w-px h-8 bg-white/10" />
              <div>
                <div className="text-2xl font-bold text-gradient-moon">{totalVotes}</div>
                <div className="text-xs text-white/40">총 투표</div>
              </div>
              <div className="w-px h-8 bg-white/10" />
              <div>
                <div className="text-2xl font-bold text-gradient-moon">{participantCount}</div>
                <div className="text-xs text-white/40">참가자</div>
              </div>
            </div>

            {!isOpen && (
              <div className="glass rounded-xl p-3 mb-4 text-center text-sm text-red-300/80">
                투표가 마감되었습니다 — 3월 5일 중 결과 발표
              </div>
            )}

            {rankedEntries.length === 0 ? (
              <div className="text-center py-20 text-white/40"><p>아직 출품작이 없습니다.</p></div>
            ) : (
              <div className="space-y-3">
                {rankedEntries.map((entry, idx) => {
                  const count = voteCounts[entry.id] || 0;
                  const maxV = voteCounts[rankedEntries[0]?.id] || 1;
                  const medals = ["🥇", "🥈", "🥉"];
                  return (
                    <div key={entry.id} onClick={() => setSelectedEntry(entry)}
                      className={`glass rounded-2xl p-4 flex items-center gap-4 cursor-pointer hover:bg-white/10 transition animate-slide-up ${idx === 0 ? "ring-1 ring-yellow-500/30" : ""}`}
                      style={{ animationDelay: `${idx * 0.05}s` }}>
                      <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg shrink-0">
                        {idx < 3 ? <span className="text-2xl">{medals[idx]}</span> : <span className="text-white/40">{idx + 1}</span>}
                      </div>
                      <img src={entry.image_data} alt={entry.title} className="w-14 h-14 rounded-xl object-cover shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-white text-sm truncate">{entry.title}</p>
                        <p className="text-xs text-white/40">{entry.contest_participants?.name}</p>
                        <div className="mt-1.5 h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all duration-700 ${
                            idx === 0 ? "bg-gradient-to-r from-yellow-400 to-amber-500" : idx === 1 ? "bg-gradient-to-r from-gray-300 to-gray-400" : idx === 2 ? "bg-gradient-to-r from-amber-600 to-orange-500" : "bg-white/30"
                          }`} style={{ width: `${maxV > 0 ? (count / maxV) * 100 : 0}%` }} />
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className={`text-lg font-bold ${idx === 0 ? "text-gradient-moon" : "text-white/80"}`}>{count}</p>
                        <p className="text-xs text-white/30">표</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <button onClick={() => { loadEntries(); loadVoteCounts(); loadStats(); showToast("새로고침 완료!"); }}
              className="mt-6 w-full py-3 glass rounded-xl text-white/60 font-medium hover:bg-white/10 transition text-sm">🔄 새로고침</button>
          </div>
        )}

        {/* ──── WORKSHOP ──── */}
        {section === "workshop" && (
          <div className="animate-fade-in space-y-5">
            <div className="text-center py-6">
              <div className="text-5xl mb-3 animate-float">🧩</div>
              <h2 className="text-xl font-bold text-gradient-moon">조립공간</h2>
              <p className="text-lg font-semibold text-white/90 mt-1">원데이 워크샵 초대 이벤트</p>
            </div>

            <div className="glass rounded-2xl p-5 text-sm text-white/80 leading-relaxed space-y-3">
              <p>오늘 달토끼집 만들기 체험, 즐거우셨나요?</p>
              <p>짧은 시간이 아쉽진 않으셨나요?</p>
              <p className="text-white/50 italic">&ldquo;조금만 더 만들 수 있었으면...&rdquo;<br />&ldquo;다음엔 이렇게 만들어보고 싶다!&rdquo;</p>
              <p>이런 분들을 위해<br /><span className="text-amber-300 font-semibold">원데이 워크샵 초대 이벤트</span>를 준비했습니다.</p>
            </div>

            <div className="glass rounded-2xl p-5">
              <h3 className="font-bold text-amber-300 mb-3">🎁 원데이 워크샵 구성</h3>
              <div className="space-y-3 text-sm">
                {[
                  { icon: "🧩", text: "더 많은 조각(78pc)과 체험시간(90분)" },
                  { icon: "🍪", text: "건강하고 맛있는 영양 간식" },
                  { icon: "🎬", text: "만드는 과정 편집 영상 1분" },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <span className="text-lg">{item.icon}</span>
                    <span className="text-white/80">{item.text}</span>
                  </div>
                ))}
                <div className="glass rounded-xl p-3 mt-2">
                  <div className="flex items-center gap-2 text-amber-300 font-medium text-xs mb-1"><span>🎁</span> 후기 작성 선물</div>
                  <p className="text-white/70 text-xs">집에 돌아가서도 계속 조립해볼 수 있는<br /><span className="text-white font-medium">조립공간 미니어처 세트</span></p>
                </div>
              </div>
            </div>

            <div className="glass rounded-2xl p-5">
              <h3 className="font-bold text-amber-300 mb-3">💛 이벤트 신청 방법</h3>
              <div className="space-y-2 text-sm text-white/70">
                {["당근 모임 가입", '본 게시글에 "신청합니다" 댓글', "아래 링크에서 신청서 작성"].map((step, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center text-xs font-bold text-white shrink-0">{i + 1}</div>
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="glass rounded-2xl p-4 text-center">
                <div className="text-xs text-white/40 mb-1">신청 기간</div>
                <div className="text-sm font-bold text-amber-300">~3월 6일(금)</div>
              </div>
              <div className="glass rounded-2xl p-4 text-center">
                <div className="text-xs text-white/40 mb-1">워크샵 방문</div>
                <div className="text-sm font-bold text-amber-300">6월까지 가능</div>
              </div>
            </div>

            <div className="glass rounded-2xl p-4 text-center text-sm text-white/70">
              이벤트에 참여해주신 분들 중 추첨을 통해<br />
              <span className="text-amber-300 font-bold text-base">5분</span>께 무료로 초대드립니다.
            </div>

            <div className="glass rounded-2xl p-5 text-center">
              <p className="text-sm text-white/70 leading-relaxed">
                짧은 체험으로 아쉬워하는 아이들에게<br />마음껏 상상의 공간을 만들 수 있는<br />시간을 선물해보세요. 🌕
              </p>
            </div>

            <div className="relative group">
              <button disabled className="w-full py-4 bg-gradient-to-r from-amber-500/40 to-orange-500/40 text-white/60 font-bold rounded-xl cursor-not-allowed transition text-base">
                사전예약하기
              </button>
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-4 py-2 bg-black/90 text-white text-sm rounded-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
                신청이 마감되었습니다 😢
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ── 상세 모달 ── */}
      {selectedEntry && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-end sm:items-center justify-center animate-fade-in" onClick={() => setSelectedEntry(null)}>
          <div className="bg-[#1a1230] rounded-t-3xl sm:rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto animate-scale-in" onClick={(e) => e.stopPropagation()}>
            <img src={selectedEntry.image_data} alt={selectedEntry.title} className="w-full aspect-square object-cover rounded-t-3xl" />
            <div className="p-6 space-y-3">
              <div>
                <h2 className="text-xl font-bold text-white">{selectedEntry.title}</h2>
                <p className="text-sm text-white/50 mt-1">{selectedEntry.contest_participants?.name} · {timeAgo(selectedEntry.created_at)}</p>
              </div>
              {selectedEntry.description && <p className="text-white/70 text-sm">{selectedEntry.description}</p>}
              <div className="flex items-center gap-2">
                <span className={`text-lg ${heartAnimId === selectedEntry.id ? "animate-heart-burst" : ""}`}>
                  {votes.includes(selectedEntry.id) ? "❤️" : "🤍"}
                </span>
                <span className="font-bold text-white text-lg">{voteCounts[selectedEntry.id] || 0}</span>
                <span className="text-white/40 text-sm">표</span>
              </div>

              <div className="flex gap-3 pt-2">
                {isOpen && !(user && selectedEntry.participant_id === user.id) && (
                  <button onClick={() => handleVote(selectedEntry.id)}
                    className={`flex-1 py-3.5 font-bold rounded-xl shadow-lg transition-all active:scale-[0.98] ${
                      votes.includes(selectedEntry.id)
                        ? "glass text-pink-300 shadow-none"
                        : "bg-gradient-to-r from-pink-500 to-red-500 text-white shadow-pink-500/25 hover:shadow-pink-500/40"
                    }`}>
                    {votes.includes(selectedEntry.id) ? "투표 취소 ↩️" : "투표하기 ❤️"}
                  </button>
                )}
                {!isOpen && (
                  <div className="flex-1 py-3.5 glass rounded-xl text-center text-white/40 font-medium">투표 마감</div>
                )}
                {user && selectedEntry.participant_id === user.id && (
                  <button onClick={() => handleDeleteEntry(selectedEntry.id)} className="px-5 py-3.5 glass rounded-xl text-red-400 font-medium hover:bg-red-500/10 transition">삭제</button>
                )}
              </div>
              <button onClick={() => setSelectedEntry(null)} className="w-full py-3 text-white/30 hover:text-white/50 text-sm transition">닫기</button>
            </div>
          </div>
        </div>
      )}

      {/* ── 본인확인 모달 ── */}
      {showLoginModal && (
        <div className="fixed inset-0 bg-black/80 z-[60] flex items-center justify-center p-4 animate-fade-in"
          onClick={() => { setShowLoginModal(false); setLoginCallback(null); setLoginError(""); }}>
          <div className="glass rounded-3xl p-6 w-full max-w-sm animate-scale-in" onClick={(e) => e.stopPropagation()}>
            <div className="text-center mb-5">
              <div className="text-4xl mb-2">🐰</div>
              <h3 className="text-lg font-bold text-white">본인 확인</h3>
              <p className="text-white/50 text-xs mt-1">출품 시 입력한 전화번호를 입력해주세요</p>
            </div>
            <form onSubmit={handlePhoneLogin} className="space-y-3">
              <input type="tel" value={loginPhone} onChange={(e) => setLoginPhone(e.target.value)} placeholder="전화번호 (010-1234-5678)"
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:border-amber-400/60 outline-none transition" />
              {loginError && <p className="text-red-400 text-sm text-center">{loginError}</p>}
              <button type="submit" disabled={loginLoading}
                className="w-full py-3 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-50 text-white font-bold rounded-xl shadow-lg shadow-amber-500/25 transition-all active:scale-[0.98]">
                {loginLoading ? "확인 중..." : "확인 🌕"}
              </button>
            </form>
            <button onClick={() => { setShowLoginModal(false); setLoginCallback(null); setLoginError(""); }}
              className="w-full mt-2 py-2 text-white/30 hover:text-white/50 text-sm transition">닫기</button>
          </div>
        </div>
      )}

      {/* ── 관리자 비번 모달 ── */}
      {showAdminPrompt && (
        <div className="fixed inset-0 bg-black/80 z-[60] flex items-center justify-center p-4 animate-fade-in"
          onClick={() => { setShowAdminPrompt(false); setAdminPw(""); }}>
          <div className="glass rounded-3xl p-6 w-full max-w-xs animate-scale-in" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-bold text-white/70 mb-3 text-center">관리자 비밀번호</h3>
            <form onSubmit={(e) => { e.preventDefault(); if (adminPw === "9241") { window.location.href = "/admin"; } else { showToast("비밀번호가 틀렸습니다.", "error"); setAdminPw(""); } }}>
              <input type="password" value={adminPw} onChange={(e) => setAdminPw(e.target.value)} placeholder="비밀번호"
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:border-amber-400/60 outline-none transition mb-3" />
              <button type="submit" className="w-full py-2.5 bg-white/10 hover:bg-white/20 text-white/70 font-medium rounded-xl transition text-sm">확인</button>
            </form>
            <button onClick={() => { setShowAdminPrompt(false); setAdminPw(""); }}
              className="w-full mt-2 py-2 text-white/20 hover:text-white/40 text-sm transition">닫기</button>
          </div>
        </div>
      )}


      {/* 하단 네비게이션 */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 glass-light">
        <div className="max-w-2xl mx-auto flex">
          {NAV.map((item) => (
            <button key={item.id} onClick={() => { setSection(item.id); setJustSubmitted(false); }}
              className={`flex-1 py-3 flex flex-col items-center gap-0.5 transition ${section === item.id ? "text-amber-400" : "text-white/40 hover:text-white/60"}`}>
              <span className="text-lg">{item.icon}</span>
              <span className="text-[10px] font-medium">{item.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
