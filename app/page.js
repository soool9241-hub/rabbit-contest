"use client";

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";


/* ───────── 상수 ───────── */
const TABS = ["출품작 보기", "출품하기", "결과 보기"];

/* ───────── 메인 컴포넌트 ───────── */
export default function Home() {
  /* ── state ── */
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState(0);
  const [entries, setEntries] = useState([]);
  const [votes, setVotes] = useState([]);
  const [voteCounts, setVoteCounts] = useState({});

  /* 로그인 폼 */
  const [loginName, setLoginName] = useState("");
  const [loginPhone, setLoginPhone] = useState("");
  const [loginRole, setLoginRole] = useState("voter");
  const [loginError, setLoginError] = useState("");

  /* 출품 폼 */
  const [entryTitle, setEntryTitle] = useState("");
  const [entryDesc, setEntryDesc] = useState("");
  const [entryImage, setEntryImage] = useState("");
  const [entrySubmitting, setEntrySubmitting] = useState(false);

  /* 모달 */
  const [selectedEntry, setSelectedEntry] = useState(null);

  /* ── 데이터 로드 ── */
  const loadEntries = useCallback(async () => {
    const { data } = await supabase
      .from("contest_entries")
      .select("*, contest_participants(name)")
      .order("created_at", { ascending: false });
    if (data) setEntries(data);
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
      const counts = {};
      data.forEach((v) => {
        counts[v.entry_id] = (counts[v.entry_id] || 0) + 1;
      });
      setVoteCounts(counts);
    }
  }, []);

  useEffect(() => {
    loadEntries();
    loadVoteCounts();
  }, [loadEntries, loadVoteCounts]);

  useEffect(() => {
    loadVotes();
  }, [loadVotes]);

  /* ── 로그인/회원가입 ── */
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    const phone = loginPhone.replace(/[^0-9]/g, "");
    if (!loginName.trim() || !phone) {
      setLoginError("이름과 전화번호를 입력해주세요.");
      return;
    }

    const { data: existing } = await supabase
      .from("contest_participants")
      .select("*")
      .eq("phone", phone)
      .single();

    if (existing) {
      if (existing.role !== "both" && existing.role !== loginRole && loginRole !== existing.role) {
        await supabase
          .from("contest_participants")
          .update({ role: "both" })
          .eq("id", existing.id);
        existing.role = "both";
      }
      setUser(existing);
    } else {
      const { data: newUser, error } = await supabase
        .from("contest_participants")
        .insert({ name: loginName.trim(), phone, role: loginRole })
        .select()
        .single();
      if (error) {
        setLoginError("등록 실패: " + error.message);
        return;
      }
      setUser(newUser);
    }
  };

  /* ── 출품 ── */
  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert("이미지는 5MB 이하만 가능합니다.");
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => setEntryImage(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSubmitEntry = async (e) => {
    e.preventDefault();
    if (!entryTitle.trim() || !entryImage) {
      alert("제목과 이미지를 입력해주세요.");
      return;
    }
    setEntrySubmitting(true);

    if (user.role === "voter") {
      await supabase
        .from("contest_participants")
        .update({ role: "both" })
        .eq("id", user.id);
      setUser((prev) => ({ ...prev, role: "both" }));
    }

    const { error } = await supabase.from("contest_entries").insert({
      participant_id: user.id,
      title: entryTitle.trim(),
      description: entryDesc.trim() || null,
      image_data: entryImage,
    });

    setEntrySubmitting(false);
    if (error) {
      alert("출품 실패: " + error.message);
      return;
    }
    setEntryTitle("");
    setEntryDesc("");
    setEntryImage("");
    await loadEntries();
    setTab(0);
  };

  /* ── 투표 ── */
  const handleVote = async (entryId) => {
    if (!user) return;
    if (votes.includes(entryId)) return;

    const { error } = await supabase
      .from("contest_votes")
      .insert({ voter_id: user.id, entry_id: entryId });

    if (error) {
      alert("투표 실패: " + error.message);
      return;
    }
    setVotes((prev) => [...prev, entryId]);
    setVoteCounts((prev) => ({
      ...prev,
      [entryId]: (prev[entryId] || 0) + 1,
    }));
  };

  /* ── 내 출품작 삭제 ── */
  const handleDeleteEntry = async (entryId) => {
    if (!confirm("정말 삭제하시겠습니까?")) return;
    await supabase.from("contest_entries").delete().eq("id", entryId);
    setSelectedEntry(null);
    await loadEntries();
    await loadVoteCounts();
  };

  /* ── 로그아웃 ── */
  const handleLogout = () => {
    setUser(null);
    setVotes([]);
    setLoginName("");
    setLoginPhone("");
    setLoginError("");
  };

  /* ───────── 로그인 화면 ───────── */
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-lg p-8">
          <div className="text-center mb-8">
            <div className="text-6xl mb-3">🐰</div>
            <h1 className="text-3xl font-bold text-gray-800">Rabbit Contest</h1>
            <p className="text-gray-500 mt-2">토끼 콘테스트에 참여하세요!</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">이름</label>
              <input
                type="text"
                value={loginName}
                onChange={(e) => setLoginName(e.target.value)}
                placeholder="이름을 입력하세요"
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-orange-400 focus:border-transparent outline-none transition text-gray-900"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">전화번호</label>
              <input
                type="tel"
                value={loginPhone}
                onChange={(e) => setLoginPhone(e.target.value)}
                placeholder="010-1234-5678"
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-orange-400 focus:border-transparent outline-none transition text-gray-900"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">참여 유형</label>
              <div className="flex gap-3">
                {[
                  { value: "voter", label: "투표만" },
                  { value: "entry", label: "출품만" },
                  { value: "both", label: "출품+투표" },
                ].map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setLoginRole(value)}
                    className={`flex-1 py-2 rounded-xl text-sm font-medium transition ${
                      loginRole === value
                        ? "bg-orange-500 text-white shadow"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {loginError && (
              <p className="text-red-500 text-sm text-center">{loginError}</p>
            )}
            <button
              type="submit"
              className="w-full py-3 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-xl shadow transition"
            >
              참여하기
            </button>
          </form>
        </div>
      </div>
    );
  }

  /* ───────── 메인 앱 화면 ───────── */
  const canEntry = user.role === "entry" || user.role === "both";
  const canVote = user.role === "voter" || user.role === "both";
  const myEntries = entries.filter((e) => e.participant_id === user.id);

  const rankedEntries = [...entries].sort(
    (a, b) => (voteCounts[b.id] || 0) - (voteCounts[a.id] || 0)
  );

  return (
    <div className="min-h-screen max-w-2xl mx-auto p-4 pb-24">
      {/* 헤더 */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <span className="text-3xl">🐰</span>
          <h1 className="text-xl font-bold text-gray-800">Rabbit Contest</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-600">
            {user.name}님
            <span className="ml-1 px-2 py-0.5 bg-orange-100 text-orange-700 rounded-full text-xs">
              {user.role === "voter" ? "투표" : user.role === "entry" ? "출품" : "출품+투표"}
            </span>
          </span>
          <button
            onClick={handleLogout}
            className="text-sm text-gray-400 hover:text-gray-600 transition"
          >
            로그아웃
          </button>
        </div>
      </div>

      {/* 탭 */}
      <div className="flex gap-1 bg-white rounded-xl p-1 shadow-sm mb-6">
        {TABS.map((t, i) => (
          <button
            key={t}
            onClick={() => setTab(i)}
            className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition ${
              tab === i
                ? "bg-orange-500 text-white shadow"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* ── 탭0: 출품작 갤러리 ── */}
      {tab === 0 && (
        <div>
          {entries.length === 0 ? (
            <div className="text-center py-20 text-gray-400">
              <div className="text-5xl mb-4">🐇</div>
              <p>아직 출품작이 없습니다.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              {entries.map((entry) => (
                <div
                  key={entry.id}
                  onClick={() => setSelectedEntry(entry)}
                  className="bg-white rounded-2xl shadow-sm overflow-hidden cursor-pointer hover:shadow-md transition group"
                >
                  <div className="aspect-square overflow-hidden">
                    <img
                      src={entry.image_data}
                      alt={entry.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  </div>
                  <div className="p-3">
                    <h3 className="font-semibold text-gray-800 truncate">{entry.title}</h3>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-xs text-gray-500">
                        {entry.contest_participants?.name}
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="text-sm">❤️</span>
                        <span className="text-sm font-medium text-gray-700">
                          {voteCounts[entry.id] || 0}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── 탭1: 출품하기 ── */}
      {tab === 1 && (
        <div>
          {!canEntry && user.role === "voter" ? (
            <div className="text-center py-20 text-gray-400">
              <p>투표 전용 계정입니다.</p>
              <p className="text-sm mt-2">출품하려면 역할을 변경해주세요.</p>
              <button
                onClick={async () => {
                  await supabase
                    .from("contest_participants")
                    .update({ role: "both" })
                    .eq("id", user.id);
                  setUser((prev) => ({ ...prev, role: "both" }));
                }}
                className="mt-4 px-6 py-2 bg-orange-500 text-white rounded-xl text-sm font-medium hover:bg-orange-600 transition"
              >
                출품+투표로 변경
              </button>
            </div>
          ) : (
            <div>
              {myEntries.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-semibold text-gray-500 mb-3">내 출품작</h3>
                  <div className="space-y-2">
                    {myEntries.map((e) => (
                      <div
                        key={e.id}
                        className="flex items-center gap-3 bg-white rounded-xl p-3 shadow-sm"
                      >
                        <img
                          src={e.image_data}
                          alt={e.title}
                          className="w-14 h-14 rounded-lg object-cover"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-800 truncate">{e.title}</p>
                          <p className="text-xs text-gray-400">
                            ❤️ {voteCounts[e.id] || 0}표
                          </p>
                        </div>
                        <button
                          onClick={() => handleDeleteEntry(e.id)}
                          className="text-xs text-red-400 hover:text-red-600 transition"
                        >
                          삭제
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmitEntry} className="bg-white rounded-2xl shadow-sm p-6">
                <h3 className="font-semibold text-gray-800 mb-4">새 출품작 등록</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">제목</label>
                    <input
                      type="text"
                      value={entryTitle}
                      onChange={(e) => setEntryTitle(e.target.value)}
                      placeholder="출품작 제목"
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-orange-400 focus:border-transparent outline-none transition text-gray-900"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">설명 (선택)</label>
                    <textarea
                      value={entryDesc}
                      onChange={(e) => setEntryDesc(e.target.value)}
                      placeholder="출품작에 대한 설명"
                      rows={3}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-orange-400 focus:border-transparent outline-none transition resize-none text-gray-900"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">이미지</label>
                    {entryImage ? (
                      <div className="relative">
                        <img
                          src={entryImage}
                          alt="미리보기"
                          className="w-full h-48 object-cover rounded-xl"
                        />
                        <button
                          type="button"
                          onClick={() => setEntryImage("")}
                          className="absolute top-2 right-2 w-8 h-8 bg-black/50 text-white rounded-full flex items-center justify-center text-sm hover:bg-black/70 transition"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <label className="block w-full h-48 border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-orange-400 transition">
                        <span className="text-4xl text-gray-300 mb-2">📷</span>
                        <span className="text-sm text-gray-400">클릭하여 이미지 선택</span>
                        <span className="text-xs text-gray-300 mt-1">최대 5MB</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageChange}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={entrySubmitting}
                    className="w-full py-3 bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white font-semibold rounded-xl shadow transition"
                  >
                    {entrySubmitting ? "등록 중..." : "출품하기"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* ── 탭2: 결과 보기 ── */}
      {tab === 2 && (
        <div>
          {rankedEntries.length === 0 ? (
            <div className="text-center py-20 text-gray-400">
              <p>아직 출품작이 없습니다.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {rankedEntries.map((entry, idx) => {
                const count = voteCounts[entry.id] || 0;
                const maxVotes = voteCounts[rankedEntries[0]?.id] || 1;
                return (
                  <div
                    key={entry.id}
                    className="bg-white rounded-2xl shadow-sm p-4 flex items-center gap-4"
                  >
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg shrink-0 ${
                        idx === 0
                          ? "bg-yellow-400 text-white"
                          : idx === 1
                          ? "bg-gray-300 text-white"
                          : idx === 2
                          ? "bg-orange-400 text-white"
                          : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {idx + 1}
                    </div>
                    <img
                      src={entry.image_data}
                      alt={entry.title}
                      className="w-16 h-16 rounded-xl object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-800 truncate">{entry.title}</p>
                      <p className="text-xs text-gray-500">
                        {entry.contest_participants?.name}
                      </p>
                      <div className="mt-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-orange-400 rounded-full transition-all duration-500"
                          style={{ width: `${(count / maxVotes) * 100}%` }}
                        />
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-lg font-bold text-orange-500">{count}</p>
                      <p className="text-xs text-gray-400">표</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <button
            onClick={() => {
              loadEntries();
              loadVoteCounts();
            }}
            className="mt-6 w-full py-3 bg-white text-gray-600 font-medium rounded-xl shadow-sm hover:bg-gray-50 transition"
          >
            새로고침
          </button>
        </div>
      )}

      {/* ── 상세 모달 ── */}
      {selectedEntry && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
          onClick={() => setSelectedEntry(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={selectedEntry.image_data}
              alt={selectedEntry.title}
              className="w-full aspect-square object-cover rounded-t-2xl"
            />
            <div className="p-6">
              <h2 className="text-xl font-bold text-gray-800">{selectedEntry.title}</h2>
              <p className="text-sm text-gray-500 mt-1">
                {selectedEntry.contest_participants?.name}
              </p>
              {selectedEntry.description && (
                <p className="text-gray-600 mt-3">{selectedEntry.description}</p>
              )}
              <div className="flex items-center gap-2 mt-4">
                <span className="text-lg">❤️</span>
                <span className="font-bold text-gray-700">
                  {voteCounts[selectedEntry.id] || 0}표
                </span>
              </div>

              <div className="flex gap-3 mt-6">
                {canVote && (
                  <button
                    onClick={() => handleVote(selectedEntry.id)}
                    disabled={votes.includes(selectedEntry.id)}
                    className={`flex-1 py-3 rounded-xl font-semibold transition ${
                      votes.includes(selectedEntry.id)
                        ? "bg-gray-100 text-gray-400 cursor-default"
                        : "bg-orange-500 hover:bg-orange-600 text-white shadow"
                    }`}
                  >
                    {votes.includes(selectedEntry.id) ? "투표 완료" : "투표하기 ❤️"}
                  </button>
                )}
                {selectedEntry.participant_id === user.id && (
                  <button
                    onClick={() => handleDeleteEntry(selectedEntry.id)}
                    className="px-6 py-3 bg-red-50 text-red-500 rounded-xl font-semibold hover:bg-red-100 transition"
                  >
                    삭제
                  </button>
                )}
              </div>

              <button
                onClick={() => setSelectedEntry(null)}
                className="w-full mt-3 py-3 text-gray-400 hover:text-gray-600 text-sm transition"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
