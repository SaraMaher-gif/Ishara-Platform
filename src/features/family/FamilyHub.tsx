// FR13 Parent Monitoring + FR14 Parent-Teacher Messaging + FR15 Family Guidance & Community
import React, { useEffect, useState } from 'react';
import { Flag, Send } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { FeedbackBanner, ProgressBar, SafeImage, StatusLabel } from '../../components/ui/Primitives.tsx';
import { UserRole, type UserProfileDto } from '../../shared/dto.ts';

interface ChildProgress {
  id: number;
  displayName: string;
  relationship: string;
  completedLessons: number;
  totalLessons: number;
  progressPercentage: number;
  coins: number;
  streak: number;
  weakAreas: string[];
}

interface CommunityPost {
  id: number;
  category: string;
  title: string;
  body: string;
  mediaUrl: string | null;
  authorName: string;
  authorRole: string;
  createdAt: string;
  comments: Array<{ id: number; body: string; authorName: string; createdAt: string }>;
}

export const FamilyHub: React.FC<{ profile: UserProfileDto | null }> = ({ profile }) => {
  const [tab, setTab] = useState<'community' | 'monitoring' | 'messages'>('community');
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [children, setChildren] = useState<ChildProgress[]>([]);
  const [teacherStudents, setTeacherStudents] = useState<Array<{ id: number; displayName: string; cohortName: string; completedLessons: number; streak: number; latestScore: number | null }>>([]);
  const [messages, setMessages] = useState<Array<{ id: number; senderName: string; recipientName: string; body: string; isFeedback: boolean; recommendation: string | null; createdAt: string }>>([]);
  const [contacts, setContacts] = useState<Array<{ id: number; displayName: string; role: string }>>([]);

  const [newPost, setNewPost] = useState({ category: 'Family Tips', title: '', body: '' });
  const [commentDraft, setCommentDraft] = useState<Record<number, string>>({});
  const [msgDraft, setMsgDraft] = useState({ recipientId: 0, body: '', isFeedback: false, recommendation: '' });
  const [msgSearch, setMsgSearch] = useState('');
  const [banner, setBanner] = useState<{ tone: 'success' | 'error' | 'info'; msg: string } | null>(null);

  const loadAll = async () => {
    try {
      const c = await api.get<{ posts: CommunityPost[] }>('/api/community');
      setPosts(c.posts);
      if (profile) {
        const p = await api.get<{ children: ChildProgress[] }>('/api/family/parent-dashboard');
        setChildren(p.children);
        const m = await api.get<{ messages: typeof messages; contacts: typeof contacts }>(`/api/messages?q=${encodeURIComponent(msgSearch)}`);
        setMessages(m.messages);
        setContacts(m.contacts);
        if (m.contacts.length && msgDraft.recipientId === 0) {
          setMsgDraft((prev) => ({ ...prev, recipientId: m.contacts[0].id }));
        }
        if (profile.role === UserRole.Teacher || profile.role === UserRole.Admin) {
          const ts = await api.get<{ students: typeof teacherStudents }>('/api/teacher/students');
          setTeacherStudents(ts.students);
        }
      }
    } catch {
      // handled cleanly
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      setBanner({ tone: 'info', msg: 'Please sign in to share a community post.' });
      return;
    }
    try {
      await api.post('/api/community/posts', newPost);
      setNewPost({ category: 'Family Tips', title: '', body: '' });
      setBanner({ tone: 'success', msg: 'Post published to the community.' });
      loadAll();
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Post failed.' });
    }
  };

  const handleComment = async (postId: number) => {
    if (!profile) {
      setBanner({ tone: 'info', msg: 'Please sign in to comment.' });
      return;
    }
    const text = (commentDraft[postId] || '').trim();
    if (!text) return;
    try {
      await api.post(`/api/community/posts/${postId}/comments`, { body: text });
      setCommentDraft({ ...commentDraft, [postId]: '' });
      loadAll();
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Comment failed.' });
    }
  };

  const handleReportPost = async (postId: number) => {
    if (!profile) {
      setBanner({ tone: 'info', msg: 'Please sign in to report content.' });
      return;
    }
    try {
      await api.post('/api/reports', { targetType: 'post', targetId: postId, reason: 'Flagged by community member for moderation review.', isConfidential: false });
      setBanner({ tone: 'success', msg: 'Post reported to moderators for safety review.' });
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Report failed.' });
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !msgDraft.recipientId) return;
    try {
      await api.post('/api/messages', {
        recipientId: msgDraft.recipientId,
        body: msgDraft.body,
        isFeedback: msgDraft.isFeedback,
        recommendation: msgDraft.recommendation || null,
      });
      setMsgDraft({ ...msgDraft, body: '', recommendation: '' });
      setBanner({ tone: 'success', msg: 'Message sent.' });
      loadAll();
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Failed to send message.' });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#193653]">Family Support, Monitoring & Community</h1>
        <p className="text-sm text-[#4C627A] mt-1">
          Parent progress tracking, teacher-assigned student lists, secure messaging, and moderated guidance stories.
        </p>
      </div>

      {banner && <FeedbackBanner tone={banner.tone} message={banner.msg} onDismiss={() => setBanner(null)} />}

      <div className="flex items-center gap-1 p-1 bg-[#E8F1F7] rounded-xl w-fit">
        {[
          { id: 'community', label: 'Family Guidance & Community' },
          { id: 'monitoring', label: 'Parent / Teacher Progress' },
          { id: 'messages', label: 'Messages & Feedback' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
              tab === item.id ? 'bg-white text-[#193653] shadow-sm' : 'text-[#4C627A]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'community' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-4">
            {posts.map((post) => (
              <article key={post.id} className="rounded-xl border border-[#D5DFEA] bg-white overflow-hidden">
                {post.mediaUrl && <SafeImage src={post.mediaUrl} alt={post.title} className="w-full h-48 object-cover" />}
                <div className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#4C627A]">{post.category} · {post.authorName} ({post.authorRole}) · {new Date(post.createdAt).toLocaleDateString()}</p>
                      <h2 className="font-display text-lg font-bold text-[#193653] mt-0.5">{post.title}</h2>
                    </div>
                    <button type="button" onClick={() => handleReportPost(post.id)} aria-label="Report post" className="p-1.5 text-[#4C627A] hover:text-[#B91C1C] cursor-pointer">
                      <Flag className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-sm text-[#193653] leading-relaxed">{post.body}</p>
                  <div className="border-t border-[#E8F1F7] pt-3 space-y-2">
                    {post.comments.map((cm) => (
                      <p key={cm.id} className="text-xs text-[#4C627A]">
                        <strong className="text-[#193653]">{cm.authorName}:</strong> {cm.body}
                      </p>
                    ))}
                    <div className="flex gap-2 pt-1">
                      <input
                        value={commentDraft[post.id] ?? ''}
                        onChange={(e) => setCommentDraft({ ...commentDraft, [post.id]: e.target.value })}
                        placeholder="Add a supportive comment..."
                        className="flex-1 rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-xs"
                      />
                      <button type="button" onClick={() => handleComment(post.id)} className="rounded-lg bg-[#193653] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">
                        Post
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <form onSubmit={handleCreatePost} className="lg:col-span-4 rounded-xl border border-[#D5DFEA] bg-white p-5 space-y-3 h-fit">
            <h3 className="font-display text-base font-bold text-[#193653]">Share Guidance or Story</h3>
            <label className="block text-xs">
              <span className="font-semibold text-[#193653]">Category</span>
              <select value={newPost.category} onChange={(e) => setNewPost({ ...newPost, category: e.target.value })} className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white">
                {['Family Tips', 'School Inclusion', 'ESL Practice', 'Success Stories', 'Events'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-[#193653]">Title</span>
              <input required minLength={4} value={newPost.title} onChange={(e) => setNewPost({ ...newPost, title: e.target.value })} className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-[#193653]">Message</span>
              <textarea required rows={4} minLength={10} value={newPost.body} onChange={(e) => setNewPost({ ...newPost, body: e.target.value })} className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
            </label>
            <button type="submit" className="w-full rounded-lg bg-[#218C83] py-2 text-sm font-semibold text-white cursor-pointer">
              Publish Post
            </button>
          </form>
        </div>
      )}

      {tab === 'monitoring' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-[#D5DFEA] bg-white p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#193653]">Linked Children Progress (Parent Scope)</h2>
            {children.length === 0 ? (
              <p className="text-sm text-[#4C627A]">
                No linked child accounts are assigned to your profile yet. Parents only see data for verified linked children.
              </p>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {children.map((c) => (
                  <div key={c.id} className="rounded-xl border border-[#D5DFEA] p-4 space-y-2">
                    <p className="text-xs text-[#4C627A]">{c.relationship} · {c.streak}d streak · {c.coins} coins</p>
                    <h3 className="font-display font-bold text-[#193653]">{c.displayName}</h3>
                    <ProgressBar value={c.progressPercentage} label={`${c.completedLessons}/${c.totalLessons} lessons`} />
                    <p className="text-xs text-[#4C627A]">
                      Weak areas: {c.weakAreas.length > 0 ? c.weakAreas.join(', ') : 'No weak topics flagged yet'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {(profile?.role === UserRole.Teacher || profile?.role === UserRole.Admin) && (
            <section className="rounded-xl border border-[#D5DFEA] bg-white p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#193653]">Assigned Students (Teacher Scope)</h2>
              {teacherStudents.length === 0 ? (
                <p className="text-sm text-[#4C627A]">No students assigned to your cohort yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-start">
                    <thead className="border-b border-[#D5DFEA] text-xs text-[#4C627A]">
                      <tr>
                        <th className="py-2 text-start font-semibold">Student</th>
                        <th className="py-2 text-start font-semibold">Cohort</th>
                        <th className="py-2 text-end font-semibold">Lessons</th>
                        <th className="py-2 text-end font-semibold">Streak</th>
                        <th className="py-2 text-end font-semibold">Latest Quiz</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8F1F7]">
                      {teacherStudents.map((s) => (
                        <tr key={s.id}>
                          <td className="py-2.5 font-semibold text-[#193653]">{s.displayName}</td>
                          <td className="py-2.5 text-[#4C627A]">{s.cohortName}</td>
                          <td className="py-2.5 text-end font-mono-num">{s.completedLessons}</td>
                          <td className="py-2.5 text-end font-mono-num">{s.streak}d</td>
                          <td className="py-2.5 text-end font-mono-num">{s.latestScore !== null ? `${s.latestScore}%` : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {tab === 'messages' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-xl border border-[#D5DFEA] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#193653]">Conversation History</h2>
              <input
                value={msgSearch}
                onChange={(e) => setMsgSearch(e.target.value)}
                placeholder="Filter messages..."
                className="rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-xs"
              />
            </div>
            <div className="divide-y divide-[#E8F1F7]">
              {messages.length === 0 ? (
                <p className="text-sm text-[#4C627A] py-4">No messages yet. Start a conversation with a teacher, parent, or mentor.</p>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className="py-3 space-y-1 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#193653]">{m.senderName} → {m.recipientName}</span>
                      {m.isFeedback && <StatusLabel tone="info" label="Teacher Feedback" />}
                    </div>
                    <p className="text-[#193653]">{m.body}</p>
                    {m.recommendation && <p className="text-xs text-[#218C83]">Recommendation: {m.recommendation}</p>}
                  </div>
                ))
              )}
            </div>
          </div>

          <form onSubmit={handleSendMessage} className="lg:col-span-5 rounded-xl border border-[#D5DFEA] bg-white p-5 space-y-3 h-fit">
            <h3 className="font-display text-base font-bold text-[#193653]">Send Message / Feedback</h3>
            <label className="block text-xs">
              <span className="font-semibold text-[#193653]">Recipient</span>
              <select
                value={msgDraft.recipientId}
                onChange={(e) => setMsgDraft({ ...msgDraft, recipientId: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white"
              >
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>{c.displayName} ({c.role})</option>
                ))}
              </select>
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-[#193653]">Message</span>
              <textarea required rows={3} value={msgDraft.body} onChange={(e) => setMsgDraft({ ...msgDraft, body: e.target.value })} className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
            </label>
            <label className="flex items-center gap-2 text-xs text-[#193653] cursor-pointer">
              <input type="checkbox" checked={msgDraft.isFeedback} onChange={(e) => setMsgDraft({ ...msgDraft, isFeedback: e.target.checked })} className="accent-[#218C83]" />
              Mark as structured Teacher Feedback
            </label>
            {msgDraft.isFeedback && (
              <input
                value={msgDraft.recommendation}
                onChange={(e) => setMsgDraft({ ...msgDraft, recommendation: e.target.value })}
                placeholder="Recommended next practice..."
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            )}
            <button type="submit" disabled={!profile} className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#218C83] disabled:opacity-50 py-2 text-sm font-semibold text-white cursor-pointer">
              <Send className="w-4 h-4" /> Send Message
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
