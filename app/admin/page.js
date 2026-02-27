"use client";

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

const ADMIN_PW = "9241";

function formatPhone(raw) {
  if (!raw) return "";
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.length === 11) return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  return raw;
}

export default function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [pw, setPw] = useState("");
  const [pwError, setPwError] = useState(false);

  const [entries, setEntries] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [votes, setVotes] = useState([]);
  const [tab, setTab] = useState("entries");

  const load = useCallback(async () => {
    const [e, p, v] = await Promise.all([
      supabase.from("contest_entries").select("*, contest_participants(name, phone)").order("created_at", { ascending: false }),
      supabase.from("contest_participants").select("*").order("created_at", { ascending: false }),
      supabase.from("contest_votes").select("*, contest_participants(name), contest_entries(title)"),
    ]);
    if (e.data) setEntries(e.data);
    if (p.data) setParticipants(p.data);
    if (v.data) setVotes(v.data);
  }, []);

  useEffect(() => { if (authed) load(); }, [authed, load]);

  const handleLogin = (e) => {
    e.preventDefault();
    if (pw === ADMIN_PW) { setAuthed(true); setPwError(false); }
    else { setPwError(true); setPw(""); }
  };

  const deleteEntry = async (id) => {
    if (!confirm("이 출품작을 삭제하시겠습니까?")) return;
    await supabase.from("contest_entries").delete().eq("id", id);
    load();
  };

  const deleteParticipant = async (id) => {
    if (!confirm("이 참가자와 관련된 모든 데이터가 삭제됩니다. 계속하시겠습니까?")) return;
    await supabase.from("contest_participants").delete().eq("id", id);
    load();
  };

  // 출품작별 투표 수 계산
  const voteCounts = {};
  votes.forEach((v) => { voteCounts[v.entry_id] = (voteCounts[v.entry_id] || 0) + 1; });

  // 참가자별 출품 수
  const entryCounts = {};
  entries.forEach((e) => { entryCounts[e.participant_id] = (entryCounts[e.participant_id] || 0) + 1; });

  // 참가자별 투표 수
  const voterCounts = {};
  votes.forEach((v) => { voterCounts[v.voter_id] = (voterCounts[v.voter_id] || 0) + 1; });

  if (!authed) {
    return (
      <div className="min-h-screen bg-[#0f0a1e] flex items-center justify-center p-4">
        <div className="w-full max-w-xs">
          <h1 className="text-center text-white/70 text-lg font-bold mb-6">관리자 로그인</h1>
          <form onSubmit={handleLogin} className="space-y-3">
            <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="비밀번호"
              className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:border-amber-400/60 outline-none transition" autoFocus />
            {pwError && <p className="text-red-400 text-sm text-center">비밀번호가 틀렸습니다</p>}
            <button type="submit" className="w-full py-3 bg-white/10 hover:bg-white/20 text-white/70 rounded-xl transition font-medium">로그인</button>
          </form>
          <a href="/" className="block text-center mt-4 text-white/20 text-sm hover:text-white/40 transition">← 돌아가기</a>
        </div>
      </div>
    );
  }

  const TABS = [
    { id: "entries", label: `출품작 (${entries.length})` },
    { id: "participants", label: `참가자 (${participants.length})` },
    { id: "votes", label: `투표 (${votes.length})` },
  ];

  return (
    <div className="min-h-screen bg-[#0f0a1e] text-white">
      {/* 헤더 */}
      <header className="border-b border-white/10 px-4 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="font-bold text-lg">🐰 관리자 대시보드</h1>
            <p className="text-xs text-white/40">달토끼집 자랑 경진대회</p>
          </div>
          <div className="flex gap-3 items-center">
            <button onClick={load} className="text-xs px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg transition">🔄 새로고침</button>
            <a href="/" className="text-xs text-white/40 hover:text-white/60 transition">← 메인</a>
          </div>
        </div>
      </header>

      {/* 통계 */}
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="grid grid-cols-4 gap-3 mb-6">
          {[
            { label: "참가자", value: participants.length, color: "bg-blue-500/20 text-blue-300" },
            { label: "출품작", value: entries.length, color: "bg-amber-500/20 text-amber-300" },
            { label: "총 투표", value: votes.length, color: "bg-pink-500/20 text-pink-300" },
            { label: "출품자 수", value: new Set(entries.map((e) => e.participant_id)).size, color: "bg-green-500/20 text-green-300" },
          ].map((s) => (
            <div key={s.label} className={`rounded-xl p-4 text-center ${s.color}`}>
              <div className="text-2xl font-bold">{s.value}</div>
              <div className="text-xs opacity-70">{s.label}</div>
            </div>
          ))}
        </div>

        {/* 탭 */}
        <div className="flex gap-1 bg-white/5 rounded-xl p-1 mb-6">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition ${tab === t.id ? "bg-white/15 text-white" : "text-white/40 hover:text-white/60"}`}>
              {t.label}
            </button>
          ))}
        </div>

        {/* 출품작 */}
        {tab === "entries" && (
          <div className="space-y-3">
            {entries.map((entry, idx) => (
              <div key={entry.id} className="bg-white/5 rounded-xl p-4 flex gap-4 items-start">
                <div className="text-white/30 font-bold w-6 text-center shrink-0">{idx + 1}</div>
                <img src={entry.image_data} alt={entry.title} className="w-20 h-20 rounded-lg object-cover shrink-0" />
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-white truncate">{entry.title}</h3>
                  {entry.description && <p className="text-white/50 text-xs mt-0.5 truncate">{entry.description}</p>}
                  <div className="flex gap-4 mt-2 text-xs text-white/50">
                    <span>👤 {entry.contest_participants?.name}</span>
                    <span>📞 {formatPhone(entry.contest_participants?.phone)}</span>
                    <span>❤️ {voteCounts[entry.id] || 0}표</span>
                    <span>🕐 {new Date(entry.created_at).toLocaleDateString("ko-KR")}</span>
                  </div>
                </div>
                <button onClick={() => deleteEntry(entry.id)} className="text-xs text-red-400/60 hover:text-red-400 transition px-2 py-1 shrink-0">삭제</button>
              </div>
            ))}
            {entries.length === 0 && <p className="text-center text-white/30 py-10">출품작이 없습니다</p>}
          </div>
        )}

        {/* 참가자 */}
        {tab === "participants" && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-white/40 text-xs border-b border-white/10">
                  <th className="text-left py-3 px-2">#</th>
                  <th className="text-left py-3 px-2">이름</th>
                  <th className="text-left py-3 px-2">전화번호</th>
                  <th className="text-center py-3 px-2">출품</th>
                  <th className="text-center py-3 px-2">투표</th>
                  <th className="text-left py-3 px-2">가입일</th>
                  <th className="py-3 px-2"></th>
                </tr>
              </thead>
              <tbody>
                {participants.map((p, i) => (
                  <tr key={p.id} className="border-b border-white/5 hover:bg-white/5 transition">
                    <td className="py-3 px-2 text-white/30">{i + 1}</td>
                    <td className="py-3 px-2 text-white font-medium">{p.name}</td>
                    <td className="py-3 px-2 text-white/60">{formatPhone(p.phone)}</td>
                    <td className="py-3 px-2 text-center">{entryCounts[p.id] || 0}</td>
                    <td className="py-3 px-2 text-center">{voterCounts[p.id] || 0}/3</td>
                    <td className="py-3 px-2 text-white/40">{new Date(p.created_at).toLocaleDateString("ko-KR")}</td>
                    <td className="py-3 px-2">
                      <button onClick={() => deleteParticipant(p.id)} className="text-xs text-red-400/40 hover:text-red-400 transition">삭제</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {participants.length === 0 && <p className="text-center text-white/30 py-10">참가자가 없습니다</p>}
          </div>
        )}

        {/* 투표 내역 */}
        {tab === "votes" && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-white/40 text-xs border-b border-white/10">
                  <th className="text-left py-3 px-2">#</th>
                  <th className="text-left py-3 px-2">투표자</th>
                  <th className="text-left py-3 px-2">투표 작품</th>
                  <th className="text-left py-3 px-2">시간</th>
                </tr>
              </thead>
              <tbody>
                {votes.map((v, i) => (
                  <tr key={v.id} className="border-b border-white/5 hover:bg-white/5 transition">
                    <td className="py-3 px-2 text-white/30">{i + 1}</td>
                    <td className="py-3 px-2 text-white/70">{v.contest_participants?.name || "?"}</td>
                    <td className="py-3 px-2 text-white/70">{v.contest_entries?.title || "?"}</td>
                    <td className="py-3 px-2 text-white/40">{new Date(v.created_at).toLocaleString("ko-KR")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {votes.length === 0 && <p className="text-center text-white/30 py-10">투표 내역이 없습니다</p>}
          </div>
        )}
      </div>
    </div>
  );
}
