'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent, AIAgentResponse } from '@/lib/aiAgent'
import { uploadAndTrainDocument, getDocuments, deleteDocuments, crawlWebsite, RAGDocument } from '@/lib/ragKnowledgeBase'
import { cn } from '@/lib/utils'
import { HiOutlineMail, HiOutlineChat, HiOutlineExclamation, HiOutlineRefresh, HiOutlineUpload, HiOutlineTrash, HiOutlineSearch, HiOutlineCheck, HiOutlineClock, HiOutlineX, HiOutlineChevronRight, HiOutlineDocumentText, HiOutlineGlobe, HiOutlineFilter, HiOutlineSortDescending, HiOutlineUser, HiOutlineReply, HiOutlineFlag, HiOutlinePaperAirplane, HiOutlineInboxIn, HiOutlineBell, HiOutlineMenu, HiOutlineCog } from 'react-icons/hi'
import { FaTwitter } from 'react-icons/fa'

// ==================== CONSTANTS ====================

const EMAIL_AGENT_ID = '699c0e9233daa84f78f45b19'
const CHAT_AGENT_ID = '699c0e6e33daa84f78f45b16'
const TWITTER_AGENT_ID = '699c0e937f7b28da0b8f8113'
const RAG_ID = '699c0e3ee9e49857cb77c85d'

// ==================== TYPES ====================

interface EmailItem {
  sender: string
  subject: string
  category: string
  status: string
  reply_sent: string
  escalation_reason: string
}

interface TweetItem {
  author: string
  content: string
  category: string
  sentiment: string
  status: string
  drafted_reply: string
  escalation_reason: string
}

interface ChatMessage {
  id: string
  role: 'user' | 'agent'
  content: string
  timestamp: string
  category?: string
  isEscalated?: boolean
  escalationReason?: string
}

interface EscalationItem {
  id: string
  channel: 'email' | 'chat' | 'twitter'
  sender: string
  subject: string
  reason: string
  timestamp: string
  priority: 'high' | 'medium' | 'low'
  status: 'pending' | 'assigned' | 'resolved'
}

type TabType = 'email' | 'chat' | 'twitter' | 'escalations'

// ==================== SAMPLE DATA ====================

const SAMPLE_EMAILS: EmailItem[] = [
  { sender: 'maria.jones@gmail.com', subject: 'Order #4521 not received', category: 'Shipping', status: 'resolved', reply_sent: 'Hi Maria, your order was shipped on Feb 20 via UPS tracking #1Z999AA10012345678. According to the carrier, delivery is expected by Feb 24. You can track your package at ups.com.', escalation_reason: '' },
  { sender: 'tech.dave@outlook.com', subject: 'Cannot reset password', category: 'Account', status: 'resolved', reply_sent: 'Hi Dave, I have sent a password reset link to your registered email address. Please check your inbox and spam folder. The link expires in 24 hours.', escalation_reason: '' },
  { sender: 'angry.customer@yahoo.com', subject: 'Charged twice for subscription', category: 'Billing', status: 'escalated', reply_sent: '', escalation_reason: 'Double charge requires finance team review and manual refund processing' },
  { sender: 'new.user@gmail.com', subject: 'How to use premium features?', category: 'FAQ', status: 'resolved', reply_sent: 'Welcome! Here is our guide to premium features: 1) Go to Settings > Plan, 2) Click Activate Premium, 3) Explore dashboards, custom reports, and priority support.', escalation_reason: '' },
  { sender: 'enterprise@bigcorp.com', subject: 'SLA breach on API uptime', category: 'Technical', status: 'escalated', reply_sent: '', escalation_reason: 'Enterprise SLA violation requires VP-level response and incident report' },
]

const SAMPLE_TWEETS: TweetItem[] = [
  { author: '@happyuser42', content: 'Love the new update from @OmniServe! Dashboard is so much faster now.', category: 'Feedback', sentiment: 'positive', status: 'resolved', drafted_reply: 'Thank you so much! We are glad you are enjoying the speed improvements. More updates coming soon!', escalation_reason: '' },
  { author: '@frustrated_dev', content: '@OmniServe API keeps returning 500 errors for the past 2 hours. Anyone else?', category: 'Technical', sentiment: 'negative', status: 'escalated', drafted_reply: '', escalation_reason: 'Potential service outage affecting multiple users - needs engineering escalation' },
  { author: '@curious_cat', content: 'Does @OmniServe support SSO integration? Looking into it for our team.', category: 'Sales', sentiment: 'neutral', status: 'resolved', drafted_reply: 'Yes! We support SAML 2.0 and OAuth SSO. Check out our docs at docs.omniserve.com/sso or DM us for a demo!', escalation_reason: '' },
  { author: '@power_user99', content: '@OmniServe the mobile app crashes when uploading files larger than 50MB', category: 'Bug Report', sentiment: 'negative', status: 'escalated', drafted_reply: '', escalation_reason: 'Reproducible bug in mobile app - needs QA ticket creation' },
]

const SAMPLE_ESCALATIONS: EscalationItem[] = [
  { id: 'esc-s1', channel: 'email', sender: 'angry.customer@yahoo.com', subject: 'Charged twice for subscription', reason: 'Double charge requires finance team review and manual refund processing', timestamp: '2026-02-23T10:15:00Z', priority: 'high', status: 'pending' },
  { id: 'esc-s2', channel: 'twitter', sender: '@frustrated_dev', subject: 'API returning 500 errors for 2 hours', reason: 'Potential service outage affecting multiple users', timestamp: '2026-02-23T09:45:00Z', priority: 'high', status: 'pending' },
  { id: 'esc-s3', channel: 'email', sender: 'enterprise@bigcorp.com', subject: 'SLA breach on API uptime', reason: 'Enterprise SLA violation requires VP-level response and incident report', timestamp: '2026-02-23T08:30:00Z', priority: 'high', status: 'assigned' },
  { id: 'esc-s4', channel: 'twitter', sender: '@power_user99', subject: 'Mobile app crashes on file upload > 50MB', reason: 'Reproducible bug in mobile app needs QA ticket', timestamp: '2026-02-23T11:00:00Z', priority: 'medium', status: 'pending' },
  { id: 'esc-s5', channel: 'chat', sender: 'Chat Customer', subject: 'Request to speak to a manager about recurring delivery issues', reason: 'Customer requests manager - recurring delivery issues need supervisory attention', timestamp: '2026-02-23T10:02:00Z', priority: 'medium', status: 'pending' },
]

// ==================== HELPERS ====================

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm leading-relaxed">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function formatTime(isoString?: string): string {
  if (!isoString) return ''
  try {
    const d = new Date(isoString)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
}

// ==================== SUB-COMPONENTS ====================

function StatusPill({ status }: { status: string }) {
  const lower = (status ?? '').toLowerCase()
  let bgClass = 'bg-slate-100 text-slate-600'
  let icon = <HiOutlineClock className="w-3 h-3" />
  if (lower === 'resolved' || lower === 'complete' || lower === 'completed') {
    bgClass = 'bg-emerald-50 text-emerald-700'
    icon = <HiOutlineCheck className="w-3 h-3" />
  } else if (lower === 'escalated') {
    bgClass = 'bg-red-50 text-red-600'
    icon = <HiOutlineExclamation className="w-3 h-3" />
  } else if (lower === 'pending') {
    bgClass = 'bg-amber-50 text-amber-700'
    icon = <HiOutlineClock className="w-3 h-3" />
  } else if (lower === 'assigned') {
    bgClass = 'bg-blue-50 text-blue-700'
    icon = <HiOutlineUser className="w-3 h-3" />
  }
  return (
    <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium', bgClass)}>
      {icon} {status || 'Unknown'}
    </span>
  )
}

function SentimentBadge({ sentiment }: { sentiment: string }) {
  const lower = (sentiment ?? '').toLowerCase()
  let bgClass = 'bg-slate-100 text-slate-600'
  if (lower === 'positive') bgClass = 'bg-teal-50 text-teal-700'
  else if (lower === 'negative') bgClass = 'bg-red-50 text-red-600'
  else if (lower === 'neutral') bgClass = 'bg-slate-100 text-slate-600'
  return (
    <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium', bgClass)}>
      {sentiment || 'Unknown'}
    </span>
  )
}

function CategoryBadge({ category }: { category: string }) {
  const colors: Record<string, string> = {
    shipping: 'bg-blue-50 text-blue-700',
    account: 'bg-purple-50 text-purple-700',
    billing: 'bg-amber-50 text-amber-700',
    faq: 'bg-teal-50 text-teal-700',
    technical: 'bg-orange-50 text-orange-700',
    feedback: 'bg-emerald-50 text-emerald-700',
    sales: 'bg-indigo-50 text-indigo-700',
    'bug report': 'bg-red-50 text-red-600',
  }
  const lower = (category ?? '').toLowerCase()
  const colorClass = colors[lower] ?? 'bg-slate-100 text-slate-600'
  return (
    <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium', colorClass)}>
      {category || 'General'}
    </span>
  )
}

function ChannelIcon({ channel }: { channel: 'email' | 'chat' | 'twitter' }) {
  if (channel === 'email') return <HiOutlineMail className="w-4 h-4 text-blue-600" />
  if (channel === 'chat') return <HiOutlineChat className="w-4 h-4 text-emerald-600" />
  return <FaTwitter className="w-4 h-4 text-sky-500" />
}

function PriorityBadge({ priority }: { priority: string }) {
  const lower = (priority ?? '').toLowerCase()
  let bgClass = 'bg-slate-100 text-slate-600'
  if (lower === 'high') bgClass = 'bg-red-50 text-red-700 border border-red-200'
  else if (lower === 'medium') bgClass = 'bg-amber-50 text-amber-700 border border-amber-200'
  else if (lower === 'low') bgClass = 'bg-green-50 text-green-700 border border-green-200'
  return (
    <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium', bgClass)}>
      {priority || 'Normal'}
    </span>
  )
}

function GlassCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-xl', className)}>
      {children}
    </div>
  )
}

function SkeletonRow() {
  return (
    <div className="animate-pulse p-4 space-y-2">
      <div className="h-4 bg-slate-200 rounded w-3/4" />
      <div className="h-3 bg-slate-200 rounded w-1/2" />
    </div>
  )
}

function EmptyState({ icon, title, subtitle }: { icon: React.ReactNode; title: string; subtitle: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-4 text-slate-400">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-slate-700 mb-1">{title}</h3>
      <p className="text-xs text-slate-500 max-w-xs leading-relaxed">{subtitle}</p>
    </div>
  )
}

function InlineMessage({ type, message, onDismiss }: { type: 'success' | 'error' | 'info'; message: string; onDismiss?: () => void }) {
  const colors = {
    success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    error: 'bg-red-50 text-red-800 border-red-200',
    info: 'bg-blue-50 text-blue-800 border-blue-200',
  }
  const icons = {
    success: <HiOutlineCheck className="w-4 h-4 flex-shrink-0" />,
    error: <HiOutlineExclamation className="w-4 h-4 flex-shrink-0" />,
    info: <HiOutlineBell className="w-4 h-4 flex-shrink-0" />,
  }
  return (
    <div className={cn('flex items-center gap-2 px-3 py-2 rounded-lg border text-xs mb-2', colors[type])}>
      {icons[type]}
      <span className="flex-1">{message}</span>
      {onDismiss && (
        <button onClick={onDismiss} className="hover:opacity-70 flex-shrink-0">
          <HiOutlineX className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  )
}

// ==================== TAB: EMAIL DASHBOARD ====================

function EmailDashboard({
  emails,
  setEmails,
  emailLoading,
  setEmailLoading,
  selectedEmail,
  setSelectedEmail,
  setEmailSummary,
  emailStats,
  setEmailStats,
  addEscalations,
  setActiveAgentId,
  sampleMode,
}: {
  emails: EmailItem[]
  setEmails: React.Dispatch<React.SetStateAction<EmailItem[]>>
  emailLoading: boolean
  setEmailLoading: React.Dispatch<React.SetStateAction<boolean>>
  selectedEmail: EmailItem | null
  setSelectedEmail: React.Dispatch<React.SetStateAction<EmailItem | null>>
  setEmailSummary: React.Dispatch<React.SetStateAction<string>>
  emailStats: { total: number; resolved: number; escalated: number }
  setEmailStats: React.Dispatch<React.SetStateAction<{ total: number; resolved: number; escalated: number }>>
  addEscalations: (items: EscalationItem[]) => void
  setActiveAgentId: React.Dispatch<React.SetStateAction<string | null>>
  sampleMode: boolean
}) {
  const [emailFilter, setEmailFilter] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [emailSuccess, setEmailSuccess] = useState<string | null>(null)

  const displayEmails = sampleMode ? SAMPLE_EMAILS : emails
  const displayStats = sampleMode
    ? { total: 5, resolved: 3, escalated: 2 }
    : emailStats

  const handleProcessEmails = async () => {
    setEmailLoading(true)
    setEmailError(null)
    setEmailSuccess(null)
    setActiveAgentId(EMAIL_AGENT_ID)
    try {
      const message = emailFilter
        ? `Process my recent support emails. Filter: ${emailFilter}. Check for new emails, categorize them, resolve common issues, and flag complex ones for escalation.`
        : 'Process my recent support emails. Check for new emails, categorize them, resolve common issues, and flag complex ones for escalation.'
      const result = await callAIAgent(message, EMAIL_AGENT_ID)
      if (result.success) {
        const data = result?.response?.result
        const parsedEmails = Array.isArray(data?.emails) ? data.emails : []
        setEmails(parsedEmails)
        setEmailSummary(data?.summary ?? '')
        setEmailStats({
          total: typeof data?.total_processed === 'number' ? data.total_processed : parsedEmails.length,
          resolved: typeof data?.resolved_count === 'number' ? data.resolved_count : 0,
          escalated: typeof data?.escalated_count === 'number' ? data.escalated_count : 0,
        })
        const escalated = parsedEmails.filter((e: EmailItem) => (e?.status ?? '').toLowerCase() === 'escalated')
        if (escalated.length > 0) {
          addEscalations(escalated.map((e: EmailItem) => ({
            id: 'esc-email-' + generateId(),
            channel: 'email' as const,
            sender: e?.sender ?? 'Unknown',
            subject: e?.subject ?? 'No subject',
            reason: e?.escalation_reason ?? 'Escalated by agent',
            timestamp: new Date().toISOString(),
            priority: 'high' as const,
            status: 'pending' as const,
          })))
        }
        setEmailSuccess(`Successfully processed ${typeof data?.total_processed === 'number' ? data.total_processed : parsedEmails.length} emails`)
      } else {
        setEmailError(result?.error ?? 'Failed to process emails')
      }
    } catch {
      setEmailError('Network error. Please try again.')
    }
    setEmailLoading(false)
    setActiveAgentId(null)
  }

  return (
    <div className="flex flex-1 gap-4 overflow-hidden flex-col md:flex-row">
      {/* Left: Email list */}
      <div className="md:w-1/2 flex flex-col min-h-0">
        <div className="flex items-center gap-2 mb-3">
          <div className="relative flex-1">
            <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Optional Gmail filter query..."
              value={emailFilter}
              onChange={(e) => setEmailFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 transition-all"
            />
          </div>
          <button
            onClick={handleProcessEmails}
            disabled={emailLoading}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0"
          >
            {emailLoading ? (
              <HiOutlineRefresh className="w-4 h-4 animate-spin" />
            ) : (
              <HiOutlineInboxIn className="w-4 h-4" />
            )}
            Process Emails
          </button>
        </div>

        {emailError && <InlineMessage type="error" message={emailError} onDismiss={() => setEmailError(null)} />}
        {emailSuccess && <InlineMessage type="success" message={emailSuccess} onDismiss={() => setEmailSuccess(null)} />}

        {(displayEmails.length > 0 || sampleMode) && (
          <GlassCard className="p-3 mb-3">
            <div className="flex items-center gap-3 text-xs">
              <div className="flex items-center gap-1 text-slate-600">
                <span className="font-semibold text-slate-900">{displayStats.total}</span> Total
              </div>
              <div className="w-px h-4 bg-slate-200" />
              <div className="flex items-center gap-1 text-emerald-600">
                <HiOutlineCheck className="w-3 h-3" />
                <span className="font-semibold">{displayStats.resolved}</span> Resolved
              </div>
              <div className="w-px h-4 bg-slate-200" />
              <div className="flex items-center gap-1 text-red-600">
                <HiOutlineExclamation className="w-3 h-3" />
                <span className="font-semibold">{displayStats.escalated}</span> Escalated
              </div>
            </div>
          </GlassCard>
        )}

        <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
          {emailLoading ? (
            <>
              <GlassCard className=""><SkeletonRow /></GlassCard>
              <GlassCard className=""><SkeletonRow /></GlassCard>
              <GlassCard className=""><SkeletonRow /></GlassCard>
              <GlassCard className=""><SkeletonRow /></GlassCard>
            </>
          ) : displayEmails.length === 0 ? (
            <EmptyState
              icon={<HiOutlineInboxIn className="w-6 h-6" />}
              title="No new support emails"
              subtitle="Click Process Emails to fetch and handle incoming support requests from Gmail"
            />
          ) : (
            displayEmails.map((email, idx) => (
              <GlassCard
                key={idx}
                className={cn(
                  'p-3 cursor-pointer hover:bg-white/90 transition-all',
                  selectedEmail === email && 'ring-2 ring-slate-300 bg-white/90'
                )}
              >
                <button className="w-full text-left" onClick={() => setSelectedEmail(email)}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-slate-600 truncate max-w-[200px]">
                      {email?.sender ?? 'Unknown'}
                    </span>
                    <StatusPill status={email?.status ?? ''} />
                  </div>
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {email?.subject ?? 'No subject'}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <CategoryBadge category={email?.category ?? ''} />
                    {email?.reply_sent && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600">
                        <HiOutlineReply className="w-3 h-3" /> Reply sent
                      </span>
                    )}
                  </div>
                </button>
              </GlassCard>
            ))
          )}
        </div>
      </div>

      {/* Right: Email detail */}
      <div className="md:w-1/2 flex flex-col min-h-0">
        {selectedEmail ? (
          <GlassCard className="flex-1 p-5 overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-slate-900 pr-3">
                {selectedEmail?.subject ?? 'No subject'}
              </h3>
              <StatusPill status={selectedEmail?.status ?? ''} />
            </div>
            <div className="space-y-4 text-sm">
              <div className="flex items-center gap-2">
                <HiOutlineUser className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <span className="text-slate-500">From:</span>
                <span className="font-medium text-slate-800">{selectedEmail?.sender ?? 'Unknown'}</span>
              </div>
              <div className="flex items-center gap-2">
                <HiOutlineFilter className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <span className="text-slate-500">Category:</span>
                <CategoryBadge category={selectedEmail?.category ?? ''} />
              </div>

              {(selectedEmail?.status ?? '').toLowerCase() === 'escalated' && selectedEmail?.escalation_reason && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-1.5">
                    <HiOutlineFlag className="w-4 h-4 text-red-500" />
                    <span className="font-semibold text-red-700 text-xs uppercase tracking-wide">Escalation Reason</span>
                  </div>
                  <p className="text-sm text-red-800 leading-relaxed">{selectedEmail.escalation_reason}</p>
                </div>
              )}

              {selectedEmail?.reply_sent && (
                <div className="mt-2">
                  <div className="flex items-center gap-2 mb-2">
                    <HiOutlineReply className="w-4 h-4 text-emerald-500" />
                    <span className="font-semibold text-slate-700 text-xs uppercase tracking-wide">Agent Reply</span>
                  </div>
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                    {renderMarkdown(selectedEmail.reply_sent)}
                  </div>
                </div>
              )}
            </div>
          </GlassCard>
        ) : (
          <GlassCard className="flex-1 flex items-center justify-center">
            <EmptyState
              icon={<HiOutlineMail className="w-6 h-6" />}
              title="Select an email"
              subtitle="Choose an email from the list to view details and agent replies"
            />
          </GlassCard>
        )}
      </div>
    </div>
  )
}

// ==================== TAB: CHAT INTERFACE ====================

function ChatInterface({
  chatMessages,
  setChatMessages,
  chatLoading,
  setChatLoading,
  addEscalations,
  setActiveAgentId,
  sampleMode,
}: {
  chatMessages: ChatMessage[]
  setChatMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>
  chatLoading: boolean
  setChatLoading: React.Dispatch<React.SetStateAction<boolean>>
  addEscalations: (items: EscalationItem[]) => void
  setActiveAgentId: React.Dispatch<React.SetStateAction<string | null>>
  sampleMode: boolean
}) {
  const [chatInput, setChatInput] = useState('')
  const [chatError, setChatError] = useState<string | null>(null)
  const sessionIdRef = useRef(generateId())
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const sampleMessages: ChatMessage[] = [
    { id: 's1', role: 'user', content: 'Hi, I need help with my recent order. It shows delivered but I never received it.', timestamp: '2026-02-23T10:00:00Z' },
    { id: 's2', role: 'agent', content: 'I am sorry to hear about the delivery issue. I would be happy to help you with that. Could you please provide your order number so I can look into this for you?', timestamp: '2026-02-23T10:00:05Z', category: 'Shipping' },
    { id: 's3', role: 'user', content: 'Sure, it is order #78432.', timestamp: '2026-02-23T10:01:00Z' },
    { id: 's4', role: 'agent', content: 'Thank you! I can see order #78432 was marked as delivered on February 21. Since you have not received it, I recommend:\n\n- Check with neighbors or building management\n- Look for a delivery notice or photo\n- Check any safe spots the carrier might use\n\nIf you still cannot locate it, I can initiate a lost package claim. Would you like me to proceed?', timestamp: '2026-02-23T10:01:10Z', category: 'Shipping' },
    { id: 's5', role: 'user', content: 'Yes, please file a claim. Also, I want to speak to a manager about this recurring issue.', timestamp: '2026-02-23T10:02:00Z' },
    { id: 's6', role: 'agent', content: 'I have initiated the lost package claim for order #78432. You will receive a confirmation email shortly.\n\nRegarding speaking with a manager, I am escalating this conversation to our support team lead who can address your concerns about recurring delivery issues. They will reach out to you within 2 business hours.', timestamp: '2026-02-23T10:02:08Z', category: 'Shipping', isEscalated: true, escalationReason: 'Customer requests manager - recurring delivery issues need supervisory attention' },
  ]

  const displayMessages = sampleMode ? sampleMessages : chatMessages

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [displayMessages.length])

  const handleSendMessage = async () => {
    if (!chatInput.trim() || chatLoading) return
    const userMsg: ChatMessage = {
      id: generateId(),
      role: 'user',
      content: chatInput.trim(),
      timestamp: new Date().toISOString(),
    }
    setChatMessages(prev => [...prev, userMsg])
    const currentInput = chatInput.trim()
    setChatInput('')
    setChatLoading(true)
    setChatError(null)
    setActiveAgentId(CHAT_AGENT_ID)

    try {
      const result = await callAIAgent(currentInput, CHAT_AGENT_ID, { session_id: sessionIdRef.current })
      if (result.success) {
        const data = result?.response?.result
        const responseMessage = data?.message ?? result?.response?.message ?? 'I received your message. How can I help you further?'
        const agentMsg: ChatMessage = {
          id: generateId(),
          role: 'agent',
          content: typeof responseMessage === 'string' ? responseMessage : String(responseMessage),
          timestamp: new Date().toISOString(),
          category: typeof data?.category === 'string' ? data.category : undefined,
          isEscalated: data?.is_escalated === true,
          escalationReason: typeof data?.escalation_reason === 'string' ? data.escalation_reason : undefined,
        }
        setChatMessages(prev => [...prev, agentMsg])

        if (data?.is_escalated === true) {
          addEscalations([{
            id: 'esc-chat-' + generateId(),
            channel: 'chat',
            sender: 'Chat Customer',
            subject: currentInput.length > 80 ? currentInput.substring(0, 77) + '...' : currentInput,
            reason: typeof data?.escalation_reason === 'string' ? data.escalation_reason : 'Escalated by chat agent',
            timestamp: new Date().toISOString(),
            priority: 'high',
            status: 'pending',
          }])
        }
      } else {
        setChatError(result?.error ?? 'Failed to get response from agent')
      }
    } catch {
      setChatError('Network error. Please try again.')
    }
    setChatLoading(false)
    setActiveAgentId(null)
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden min-h-0">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {displayMessages.length === 0 ? (
          <EmptyState
            icon={<HiOutlineChat className="w-6 h-6" />}
            title="Start a conversation"
            subtitle="Ask anything about your orders, account, or products. The AI agent will assist you instantly using the knowledge base."
          />
        ) : (
          displayMessages.map((msg) => (
            <div key={msg.id} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
              <div className="max-w-[75%] space-y-1">
                {msg.isEscalated && (
                  <div className="flex items-center gap-1.5 text-xs text-red-600 mb-1 px-1">
                    <HiOutlineExclamation className="w-3.5 h-3.5 flex-shrink-0" />
                    <span className="font-medium">{msg.escalationReason ?? 'This conversation has been escalated for human review'}</span>
                  </div>
                )}
                <div className={cn(
                  'rounded-2xl px-4 py-3 text-sm leading-relaxed',
                  msg.role === 'user'
                    ? 'bg-slate-900 text-white rounded-br-md'
                    : 'bg-white border border-slate-200 text-slate-800 rounded-bl-md shadow-sm'
                )}>
                  {renderMarkdown(msg.content)}
                </div>
                <div className="flex items-center gap-2 px-1">
                  <span className="text-[10px] text-slate-400">{formatTime(msg.timestamp)}</span>
                  {msg.category && <CategoryBadge category={msg.category} />}
                </div>
              </div>
            </div>
          ))
        )}
        {chatLoading && (
          <div className="flex justify-start">
            <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-md px-4 py-3 shadow-sm">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {chatError && (
        <div className="px-4 pb-2">
          <InlineMessage type="error" message={chatError} onDismiss={() => setChatError(null)} />
        </div>
      )}

      {/* Input bar */}
      <div className="p-4 border-t border-slate-100">
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="Type your message..."
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                handleSendMessage()
              }
            }}
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 transition-all"
            disabled={chatLoading}
          />
          <button
            onClick={handleSendMessage}
            disabled={chatLoading || !chatInput.trim()}
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0"
          >
            <HiOutlinePaperAirplane className="w-4 h-4 rotate-90" />
          </button>
        </div>
      </div>
    </div>
  )
}

// ==================== TAB: TWITTER DASHBOARD ====================

function TwitterDashboard({
  tweets,
  setTweets,
  twitterLoading,
  setTwitterLoading,
  selectedTweet,
  setSelectedTweet,
  setTwitterSummary,
  twitterStats,
  setTwitterStats,
  addEscalations,
  setActiveAgentId,
  sampleMode,
}: {
  tweets: TweetItem[]
  setTweets: React.Dispatch<React.SetStateAction<TweetItem[]>>
  twitterLoading: boolean
  setTwitterLoading: React.Dispatch<React.SetStateAction<boolean>>
  selectedTweet: TweetItem | null
  setSelectedTweet: React.Dispatch<React.SetStateAction<TweetItem | null>>
  setTwitterSummary: React.Dispatch<React.SetStateAction<string>>
  twitterStats: { total: number; resolved: number; escalated: number }
  setTwitterStats: React.Dispatch<React.SetStateAction<{ total: number; resolved: number; escalated: number }>>
  addEscalations: (items: EscalationItem[]) => void
  setActiveAgentId: React.Dispatch<React.SetStateAction<string | null>>
  sampleMode: boolean
}) {
  const [twitterQuery, setTwitterQuery] = useState('')
  const [twitterError, setTwitterError] = useState<string | null>(null)
  const [twitterSuccess, setTwitterSuccess] = useState<string | null>(null)

  const displayTweets = sampleMode ? SAMPLE_TWEETS : tweets
  const displayStats = sampleMode
    ? { total: 4, resolved: 2, escalated: 2 }
    : twitterStats

  const handleScanTwitter = async () => {
    if (!twitterQuery.trim()) {
      setTwitterError('Please enter a Twitter handle or search keyword to scan.')
      return
    }
    setTwitterLoading(true)
    setTwitterError(null)
    setTwitterSuccess(null)
    setActiveAgentId(TWITTER_AGENT_ID)

    try {
      const message = `Scan Twitter for recent mentions of ${twitterQuery.trim()}. Categorize, draft replies for common issues, and flag complex tweets for escalation.`
      const result = await callAIAgent(message, TWITTER_AGENT_ID)
      if (result.success) {
        const data = result?.response?.result
        const parsedTweets = Array.isArray(data?.tweets) ? data.tweets : []
        setTweets(parsedTweets)
        setTwitterSummary(data?.summary ?? '')
        setTwitterStats({
          total: typeof data?.total_scanned === 'number' ? data.total_scanned : parsedTweets.length,
          resolved: typeof data?.resolved_count === 'number' ? data.resolved_count : 0,
          escalated: typeof data?.escalated_count === 'number' ? data.escalated_count : 0,
        })
        const escalated = parsedTweets.filter((t: TweetItem) => (t?.status ?? '').toLowerCase() === 'escalated')
        if (escalated.length > 0) {
          addEscalations(escalated.map((t: TweetItem) => ({
            id: 'esc-twitter-' + generateId(),
            channel: 'twitter' as const,
            sender: t?.author ?? 'Unknown',
            subject: (t?.content ?? '').length > 80 ? (t?.content ?? '').substring(0, 77) + '...' : (t?.content ?? ''),
            reason: t?.escalation_reason ?? 'Escalated by agent',
            timestamp: new Date().toISOString(),
            priority: (t?.sentiment ?? '').toLowerCase() === 'negative' ? 'high' as const : 'medium' as const,
            status: 'pending' as const,
          })))
        }
        setTwitterSuccess(`Scanned ${typeof data?.total_scanned === 'number' ? data.total_scanned : parsedTweets.length} tweets`)
      } else {
        setTwitterError(result?.error ?? 'Failed to scan Twitter')
      }
    } catch {
      setTwitterError('Network error. Please try again.')
    }
    setTwitterLoading(false)
    setActiveAgentId(null)
  }

  return (
    <div className="flex flex-1 gap-4 overflow-hidden flex-col md:flex-row">
      {/* Left: Tweet list */}
      <div className="md:w-1/2 flex flex-col min-h-0">
        <div className="flex items-center gap-2 mb-3">
          <div className="relative flex-1">
            <FaTwitter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-sky-400" />
            <input
              type="text"
              placeholder="@handle or keyword to monitor..."
              value={twitterQuery}
              onChange={(e) => setTwitterQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  handleScanTwitter()
                }
              }}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 transition-all"
            />
          </div>
          <button
            onClick={handleScanTwitter}
            disabled={twitterLoading}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0"
          >
            {twitterLoading ? (
              <HiOutlineRefresh className="w-4 h-4 animate-spin" />
            ) : (
              <HiOutlineSearch className="w-4 h-4" />
            )}
            Scan & Respond
          </button>
        </div>

        {twitterError && <InlineMessage type="error" message={twitterError} onDismiss={() => setTwitterError(null)} />}
        {twitterSuccess && <InlineMessage type="success" message={twitterSuccess} onDismiss={() => setTwitterSuccess(null)} />}

        {(displayTweets.length > 0 || sampleMode) && (
          <GlassCard className="p-3 mb-3">
            <div className="flex items-center gap-3 text-xs">
              <div className="flex items-center gap-1 text-slate-600">
                <span className="font-semibold text-slate-900">{displayStats.total}</span> Scanned
              </div>
              <div className="w-px h-4 bg-slate-200" />
              <div className="flex items-center gap-1 text-emerald-600">
                <HiOutlineCheck className="w-3 h-3" />
                <span className="font-semibold">{displayStats.resolved}</span> Resolved
              </div>
              <div className="w-px h-4 bg-slate-200" />
              <div className="flex items-center gap-1 text-red-600">
                <HiOutlineExclamation className="w-3 h-3" />
                <span className="font-semibold">{displayStats.escalated}</span> Escalated
              </div>
            </div>
          </GlassCard>
        )}

        <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
          {twitterLoading ? (
            <>
              <GlassCard className=""><SkeletonRow /></GlassCard>
              <GlassCard className=""><SkeletonRow /></GlassCard>
              <GlassCard className=""><SkeletonRow /></GlassCard>
            </>
          ) : displayTweets.length === 0 ? (
            <EmptyState
              icon={<FaTwitter className="w-6 h-6" />}
              title="No tweets scanned yet"
              subtitle="Enter a handle or keyword and click Scan & Respond to monitor Twitter mentions"
            />
          ) : (
            displayTweets.map((tweet, idx) => (
              <GlassCard
                key={idx}
                className={cn(
                  'p-3 cursor-pointer hover:bg-white/90 transition-all',
                  selectedTweet === tweet && 'ring-2 ring-slate-300 bg-white/90'
                )}
              >
                <button className="w-full text-left" onClick={() => setSelectedTweet(tweet)}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-sky-600">
                      {tweet?.author ?? 'Unknown'}
                    </span>
                    <StatusPill status={tweet?.status ?? ''} />
                  </div>
                  <p className="text-sm text-slate-800 line-clamp-2 leading-relaxed">
                    {tweet?.content ?? 'No content'}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <CategoryBadge category={tweet?.category ?? ''} />
                    <SentimentBadge sentiment={tweet?.sentiment ?? ''} />
                  </div>
                </button>
              </GlassCard>
            ))
          )}
        </div>
      </div>

      {/* Right: Tweet detail */}
      <div className="md:w-1/2 flex flex-col min-h-0">
        {selectedTweet ? (
          <GlassCard className="flex-1 p-5 overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <FaTwitter className="w-4 h-4 text-sky-500 flex-shrink-0" />
                <span className="text-sm font-semibold text-sky-600">{selectedTweet?.author ?? 'Unknown'}</span>
              </div>
              <div className="flex items-center gap-2">
                <SentimentBadge sentiment={selectedTweet?.sentiment ?? ''} />
                <StatusPill status={selectedTweet?.status ?? ''} />
              </div>
            </div>
            <div className="space-y-4 text-sm">
              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Tweet Content</span>
                <p className="mt-1.5 text-slate-800 leading-relaxed">{selectedTweet?.content ?? 'No content'}</p>
              </div>
              <div className="flex items-center gap-2">
                <HiOutlineFilter className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <span className="text-slate-500">Category:</span>
                <CategoryBadge category={selectedTweet?.category ?? ''} />
              </div>

              {(selectedTweet?.status ?? '').toLowerCase() === 'escalated' && selectedTweet?.escalation_reason && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-1.5">
                    <HiOutlineFlag className="w-4 h-4 text-red-500" />
                    <span className="font-semibold text-red-700 text-xs uppercase tracking-wide">Escalation Reason</span>
                  </div>
                  <p className="text-sm text-red-800 leading-relaxed">{selectedTweet.escalation_reason}</p>
                </div>
              )}

              {selectedTweet?.drafted_reply && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <HiOutlineReply className="w-4 h-4 text-sky-500" />
                    <span className="font-semibold text-slate-700 text-xs uppercase tracking-wide">Drafted Reply</span>
                  </div>
                  <div className="bg-sky-50 border border-sky-200 rounded-xl p-4">
                    {renderMarkdown(selectedTweet.drafted_reply)}
                  </div>
                  <div className="flex items-center gap-2 mt-3">
                    <button className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-sky-600 text-white text-xs font-medium rounded-lg hover:bg-sky-700 transition-colors">
                      <HiOutlineCheck className="w-3.5 h-3.5" />
                      Approve & Post
                    </button>
                    <button className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white text-slate-700 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors">
                      <HiOutlineCog className="w-3.5 h-3.5" />
                      Edit Reply
                    </button>
                  </div>
                </div>
              )}
            </div>
          </GlassCard>
        ) : (
          <GlassCard className="flex-1 flex items-center justify-center">
            <EmptyState
              icon={<FaTwitter className="w-6 h-6" />}
              title="Select a tweet"
              subtitle="Choose a tweet from the list to view details and drafted replies"
            />
          </GlassCard>
        )}
      </div>
    </div>
  )
}

// ==================== TAB: ESCALATIONS ====================

function EscalationsQueue({
  escalations,
  setEscalations,
  sampleMode,
}: {
  escalations: EscalationItem[]
  setEscalations: React.Dispatch<React.SetStateAction<EscalationItem[]>>
  sampleMode: boolean
}) {
  const [channelFilter, setChannelFilter] = useState<'all' | 'email' | 'chat' | 'twitter'>('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const displayEscalations = sampleMode ? SAMPLE_ESCALATIONS : escalations
  const filtered = channelFilter === 'all'
    ? displayEscalations
    : displayEscalations.filter(e => e.channel === channelFilter)

  const handleAssign = (id: string) => {
    if (sampleMode) return
    setEscalations(prev => prev.map(e => e.id === id ? { ...e, status: 'assigned' as const } : e))
  }

  const handleResolve = (id: string) => {
    if (sampleMode) return
    setEscalations(prev => prev.map(e => e.id === id ? { ...e, status: 'resolved' as const } : e))
  }

  const channelCounts = {
    all: displayEscalations.length,
    email: displayEscalations.filter(e => e.channel === 'email').length,
    chat: displayEscalations.filter(e => e.channel === 'chat').length,
    twitter: displayEscalations.filter(e => e.channel === 'twitter').length,
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Filter bar */}
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        {(['all', 'email', 'chat', 'twitter'] as const).map((ch) => (
          <button
            key={ch}
            onClick={() => setChannelFilter(ch)}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
              channelFilter === ch
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            )}
          >
            {ch === 'all' && <HiOutlineFilter className="w-3.5 h-3.5" />}
            {ch === 'email' && <HiOutlineMail className="w-3.5 h-3.5" />}
            {ch === 'chat' && <HiOutlineChat className="w-3.5 h-3.5" />}
            {ch === 'twitter' && <FaTwitter className="w-3.5 h-3.5" />}
            {ch.charAt(0).toUpperCase() + ch.slice(1)}
            <span className={cn(
              'inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded-full text-[10px] font-bold',
              channelFilter === ch ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
            )}>
              {channelCounts[ch]}
            </span>
          </button>
        ))}
      </div>

      {/* Escalation list */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<HiOutlineCheck className="w-6 h-6" />}
            title="No escalations pending"
            subtitle="All customer issues are being handled by AI agents. Escalations will appear here when they need human attention."
          />
        ) : (
          filtered.map((esc) => (
            <GlassCard key={esc.id} className="overflow-hidden">
              <button
                className="w-full text-left p-4 hover:bg-white/90 transition-all"
                onClick={() => setExpandedId(expandedId === esc.id ? null : esc.id)}
              >
                <div className="flex items-center gap-3">
                  <ChannelIcon channel={esc.channel} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                      <span className="text-sm font-medium text-slate-900 truncate">{esc?.sender ?? 'Unknown'}</span>
                      <PriorityBadge priority={esc?.priority ?? ''} />
                      <StatusPill status={esc?.status ?? ''} />
                    </div>
                    <p className="text-xs text-slate-600 truncate">{esc?.subject ?? 'No details'}</p>
                  </div>
                  <span className="text-[10px] text-slate-400 whitespace-nowrap flex-shrink-0">{formatTime(esc?.timestamp)}</span>
                  <HiOutlineChevronRight className={cn('w-4 h-4 text-slate-400 transition-transform flex-shrink-0', expandedId === esc.id && 'rotate-90')} />
                </div>
              </button>
              {expandedId === esc.id && (
                <div className="px-4 pb-4 border-t border-slate-100 pt-3">
                  <div className="space-y-3 text-sm">
                    <div>
                      <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Escalation Reason</span>
                      <p className="mt-1 text-slate-800 leading-relaxed">{esc?.reason ?? 'No reason provided'}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-slate-500">Channel:</span>
                        <span className="text-xs font-medium text-slate-700 capitalize">{esc?.channel ?? 'Unknown'}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-slate-500">Priority:</span>
                        <PriorityBadge priority={esc?.priority ?? ''} />
                      </div>
                    </div>
                    {(esc?.status ?? '') !== 'resolved' && (
                      <div className="flex items-center gap-2 pt-1">
                        {(esc?.status ?? '') === 'pending' && (
                          <button
                            onClick={(e) => { e.stopPropagation(); handleAssign(esc.id) }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors"
                          >
                            <HiOutlineUser className="w-3.5 h-3.5" />
                            Assign
                          </button>
                        )}
                        <button
                          onClick={(e) => { e.stopPropagation(); handleResolve(esc.id) }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white text-xs font-medium rounded-lg hover:bg-emerald-700 transition-colors"
                        >
                          <HiOutlineCheck className="w-3.5 h-3.5" />
                          Resolve
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </GlassCard>
          ))
        )}
      </div>
    </div>
  )
}

// ==================== KNOWLEDGE BASE MODAL ====================

function KnowledgeBaseModal({
  show,
  onClose,
}: {
  show: boolean
  onClose: () => void
}) {
  const [documents, setDocuments] = useState<RAGDocument[]>([])
  const [kbLoading, setKbLoading] = useState(false)
  const [kbError, setKbError] = useState<string | null>(null)
  const [kbSuccess, setKbSuccess] = useState<string | null>(null)
  const [crawlUrl, setCrawlUrl] = useState('')
  const [crawlLoading, setCrawlLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const fetchDocs = useCallback(async () => {
    setKbLoading(true)
    setKbError(null)
    try {
      const result = await getDocuments(RAG_ID)
      if (result.success) {
        setDocuments(Array.isArray(result.documents) ? result.documents : [])
      } else {
        setKbError(result?.error ?? 'Failed to load documents')
      }
    } catch {
      setKbError('Failed to load documents')
    }
    setKbLoading(false)
  }, [])

  useEffect(() => {
    if (show) {
      fetchDocs()
    }
  }, [show, fetchDocs])

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setKbLoading(true)
    setKbError(null)
    setKbSuccess(null)
    try {
      const result = await uploadAndTrainDocument(RAG_ID, file)
      if (result.success) {
        setKbSuccess(`Successfully uploaded "${file.name}"`)
        await fetchDocs()
      } else {
        setKbError(result?.error ?? 'Upload failed')
      }
    } catch {
      setKbError('Upload failed. Please try again.')
    }
    setKbLoading(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleDelete = async (fileName: string) => {
    setKbLoading(true)
    setKbError(null)
    setKbSuccess(null)
    try {
      const result = await deleteDocuments(RAG_ID, [fileName])
      if (result.success) {
        setKbSuccess(`Deleted "${fileName}"`)
        setDocuments(prev => prev.filter(d => d.fileName !== fileName))
      } else {
        setKbError(result?.error ?? 'Delete failed')
      }
    } catch {
      setKbError('Delete failed. Please try again.')
    }
    setKbLoading(false)
  }

  const handleCrawl = async () => {
    if (!crawlUrl.trim()) return
    setCrawlLoading(true)
    setKbError(null)
    setKbSuccess(null)
    try {
      const result = await crawlWebsite(RAG_ID, crawlUrl.trim())
      if (result.success) {
        setKbSuccess('Website crawled and content added successfully')
        setCrawlUrl('')
        await fetchDocs()
      } else {
        setKbError(result?.error ?? 'Crawl failed')
      }
    } catch {
      setKbError('Crawl failed. Please try again.')
    }
    setCrawlLoading(false)
  }

  if (!show) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <HiOutlineDocumentText className="w-5 h-5 text-slate-700" />
            <h2 className="text-base font-semibold text-slate-900 tracking-tight">Knowledge Base</h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 transition-colors"
          >
            <HiOutlineX className="w-4 h-4 text-slate-500" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[65vh] overflow-y-auto">
          {kbError && <InlineMessage type="error" message={kbError} onDismiss={() => setKbError(null)} />}
          {kbSuccess && <InlineMessage type="success" message={kbSuccess} onDismiss={() => setKbSuccess(null)} />}

          {/* Upload section */}
          <div>
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Upload Document</label>
            <p className="text-xs text-slate-400 mt-0.5 mb-2">Add FAQs, policies, or product docs (PDF, DOCX, TXT)</p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={handleUpload}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={kbLoading}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-slate-300 rounded-xl text-sm text-slate-600 font-medium hover:border-slate-400 hover:bg-slate-50 transition-all disabled:opacity-50"
            >
              {kbLoading ? (
                <HiOutlineRefresh className="w-4 h-4 animate-spin" />
              ) : (
                <HiOutlineUpload className="w-4 h-4" />
              )}
              Choose File to Upload
            </button>
          </div>

          {/* Crawl website */}
          <div>
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Crawl Website</label>
            <p className="text-xs text-slate-400 mt-0.5 mb-2">Add content from a website URL to the knowledge base</p>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <HiOutlineGlobe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="url"
                  placeholder="https://example.com/docs"
                  value={crawlUrl}
                  onChange={(e) => setCrawlUrl(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 transition-all"
                />
              </div>
              <button
                onClick={handleCrawl}
                disabled={crawlLoading || !crawlUrl.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0"
              >
                {crawlLoading ? (
                  <HiOutlineRefresh className="w-4 h-4 animate-spin" />
                ) : (
                  <HiOutlineGlobe className="w-4 h-4" />
                )}
                Crawl
              </button>
            </div>
          </div>

          {/* Documents list */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Documents</label>
              <button
                onClick={fetchDocs}
                disabled={kbLoading}
                className="text-xs text-slate-400 hover:text-slate-600 transition-colors"
              >
                <HiOutlineRefresh className={cn('w-3.5 h-3.5', kbLoading && 'animate-spin')} />
              </button>
            </div>
            {kbLoading && documents.length === 0 ? (
              <div className="space-y-2">
                <div className="animate-pulse h-10 bg-slate-100 rounded-lg" />
                <div className="animate-pulse h-10 bg-slate-100 rounded-lg" />
              </div>
            ) : documents.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400">
                <HiOutlineDocumentText className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                No documents uploaded yet. Upload FAQs or product docs to train the agents.
              </div>
            ) : (
              <div className="space-y-1.5">
                {documents.map((doc, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg group">
                    <div className="flex items-center gap-2 min-w-0">
                      <HiOutlineDocumentText className="w-4 h-4 text-slate-400 flex-shrink-0" />
                      <span className="text-sm text-slate-700 truncate">{doc?.fileName ?? 'Unknown'}</span>
                      <span className="text-[10px] text-slate-400 uppercase flex-shrink-0">{doc?.fileType ?? ''}</span>
                    </div>
                    <button
                      onClick={() => {
                        if (doc?.fileName) handleDelete(doc.fileName)
                      }}
                      disabled={kbLoading}
                      className="flex-shrink-0 w-7 h-7 flex items-center justify-center rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors opacity-0 group-hover:opacity-100"
                    >
                      <HiOutlineTrash className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ==================== ERROR BOUNDARY ====================

class PageErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-white text-slate-900">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-slate-500 mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800 transition-colors"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ==================== MAIN PAGE ====================

export default function Page() {
  // Tab state
  const [activeTab, setActiveTab] = useState<TabType>('email')
  const [sampleMode, setSampleMode] = useState(false)

  // Email state
  const [emails, setEmails] = useState<EmailItem[]>([])
  const [emailLoading, setEmailLoading] = useState(false)
  const [selectedEmail, setSelectedEmail] = useState<EmailItem | null>(null)
  const [emailSummary, setEmailSummary] = useState('')
  const [emailStats, setEmailStats] = useState({ total: 0, resolved: 0, escalated: 0 })

  // Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatLoading, setChatLoading] = useState(false)

  // Twitter state
  const [tweets, setTweets] = useState<TweetItem[]>([])
  const [twitterLoading, setTwitterLoading] = useState(false)
  const [selectedTweet, setSelectedTweet] = useState<TweetItem | null>(null)
  const [twitterSummary, setTwitterSummary] = useState('')
  const [twitterStats, setTwitterStats] = useState({ total: 0, resolved: 0, escalated: 0 })

  // Escalations state
  const [escalations, setEscalations] = useState<EscalationItem[]>([])

  // KB modal
  const [showKBModal, setShowKBModal] = useState(false)

  // Agent activity
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Mobile sidebar
  const [showSidebar, setShowSidebar] = useState(false)

  // Derived stats
  const displayEscalations = sampleMode ? SAMPLE_ESCALATIONS : escalations
  const pendingCount = displayEscalations.filter(e => e.status === 'pending').length
  const resolvedCount = sampleMode
    ? (SAMPLE_EMAILS.filter(e => e.status === 'resolved').length + SAMPLE_TWEETS.filter(t => t.status === 'resolved').length)
    : (emailStats.resolved + twitterStats.resolved)
  const escalatedCount = displayEscalations.length

  const addEscalations = useCallback((items: EscalationItem[]) => {
    setEscalations(prev => {
      const existingIds = new Set(prev.map(e => e.id))
      const newItems = items.filter(i => !existingIds.has(i.id))
      return [...prev, ...newItems]
    })
  }, [])

  const agentInfo = [
    { id: EMAIL_AGENT_ID, name: 'Email Support', desc: 'Gmail fetch, categorize, reply', icon: <HiOutlineMail className="w-3.5 h-3.5" /> },
    { id: CHAT_AGENT_ID, name: 'Chat Support', desc: 'Real-time chat with KB', icon: <HiOutlineChat className="w-3.5 h-3.5" /> },
    { id: TWITTER_AGENT_ID, name: 'Twitter Support', desc: 'Scan mentions, draft replies', icon: <FaTwitter className="w-3.5 h-3.5" /> },
  ]

  const tabs: { key: TabType; label: string; icon: React.ReactNode; count?: number }[] = [
    { key: 'email', label: 'Email', icon: <HiOutlineMail className="w-4 h-4" /> },
    { key: 'chat', label: 'Chat', icon: <HiOutlineChat className="w-4 h-4" /> },
    { key: 'twitter', label: 'Twitter', icon: <FaTwitter className="w-4 h-4" /> },
    { key: 'escalations', label: 'Escalations', icon: <HiOutlineExclamation className="w-4 h-4" />, count: pendingCount },
  ]

  return (
    <PageErrorBoundary>
      <div
        className="min-h-screen flex flex-col font-sans"
        style={{ background: 'linear-gradient(135deg, hsl(210, 20%, 97%) 0%, hsl(220, 25%, 95%) 35%, hsl(200, 20%, 96%) 70%, hsl(230, 15%, 97%) 100%)' }}
      >
        {/* =============== TOP NAV =============== */}
        <header className="sticky top-0 z-40 backdrop-blur-[16px] bg-white/80 border-b border-slate-200/60">
          <div className="flex items-center justify-between px-4 lg:px-6 h-14">
            {/* Left: Logo */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowSidebar(!showSidebar)}
                className="lg:hidden w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 transition-colors"
              >
                <HiOutlineMenu className="w-5 h-5 text-slate-600" />
              </button>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-slate-900 flex items-center justify-center">
                  <HiOutlineChat className="w-4 h-4 text-white" />
                </div>
                <span className="text-base font-semibold text-slate-900 tracking-tight">OmniServe</span>
              </div>
            </div>

            {/* Center: Tab bar */}
            <nav className="hidden md:flex items-center gap-1 bg-slate-100/70 rounded-xl p-1">
              {tabs.map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all',
                    activeTab === tab.key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  )}
                >
                  {tab.icon}
                  <span className="hidden lg:inline">{tab.label}</span>
                  {(tab.count ?? 0) > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold">
                      {tab.count}
                    </span>
                  )}
                </button>
              ))}
            </nav>

            {/* Right: Actions */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 hidden sm:inline">Sample Data</span>
                <button
                  onClick={() => setSampleMode(!sampleMode)}
                  className={cn(
                    'relative inline-flex h-5 w-9 items-center rounded-full transition-colors',
                    sampleMode ? 'bg-slate-900' : 'bg-slate-300'
                  )}
                  role="switch"
                  aria-checked={sampleMode}
                >
                  <span className={cn(
                    'inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform shadow-sm',
                    sampleMode ? 'translate-x-[18px]' : 'translate-x-[3px]'
                  )} />
                </button>
              </div>
              <button
                onClick={() => setShowKBModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <HiOutlineDocumentText className="w-4 h-4" />
                <span className="hidden sm:inline">Knowledge Base</span>
              </button>
            </div>
          </div>

          {/* Mobile tab bar */}
          <div className="md:hidden flex items-center gap-1 px-4 pb-2 overflow-x-auto">
            {tabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all flex-shrink-0',
                  activeTab === tab.key
                    ? 'bg-slate-900 text-white'
                    : 'bg-white/70 text-slate-500 border border-slate-200'
                )}
              >
                {tab.icon}
                {tab.label}
                {(tab.count ?? 0) > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-bold">
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </header>

        {/* =============== BODY =============== */}
        <div className="flex flex-1 overflow-hidden">
          {/* Sidebar */}
          <aside className={cn(
            'w-56 flex-shrink-0 border-r border-slate-200/60 bg-white/50 backdrop-blur-sm p-4 flex-col gap-4 overflow-y-auto',
            'hidden lg:flex',
          )}>
            <div>
              <h3 className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-3">Quick Stats</h3>
              <div className="space-y-2">
                <GlassCard className="p-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center flex-shrink-0">
                      <HiOutlineCheck className="w-4 h-4 text-emerald-600" />
                    </div>
                    <div>
                      <p className="text-lg font-semibold text-slate-900 leading-none">{resolvedCount}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">Resolved Today</p>
                    </div>
                  </div>
                </GlassCard>
                <GlassCard className="p-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center flex-shrink-0">
                      <HiOutlineClock className="w-4 h-4 text-amber-600" />
                    </div>
                    <div>
                      <p className="text-lg font-semibold text-slate-900 leading-none">{pendingCount}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">Pending</p>
                    </div>
                  </div>
                </GlassCard>
                <GlassCard className="p-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center flex-shrink-0">
                      <HiOutlineExclamation className="w-4 h-4 text-red-500" />
                    </div>
                    <div>
                      <p className="text-lg font-semibold text-slate-900 leading-none">{escalatedCount}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">Escalated</p>
                    </div>
                  </div>
                </GlassCard>
              </div>
            </div>

            {/* Agent status */}
            <div className="mt-auto pt-4">
              <h3 className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Agents</h3>
              <div className="space-y-1">
                {agentInfo.map(agent => (
                  <div key={agent.id} className="flex items-start gap-2 p-2 rounded-lg hover:bg-white/60 transition-colors">
                    <div className={cn(
                      'w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5',
                      activeAgentId === agent.id ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
                    )} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {agent.icon}
                        <span className="text-xs font-medium text-slate-700 truncate">{agent.name}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 truncate mt-0.5">{agent.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          {/* Mobile sidebar overlay */}
          {showSidebar && (
            <>
              <div className="fixed inset-0 z-20 bg-black/20 lg:hidden" onClick={() => setShowSidebar(false)} />
              <aside className="fixed inset-y-14 left-0 z-30 w-56 bg-white border-r border-slate-200 p-4 flex flex-col gap-4 overflow-y-auto lg:hidden shadow-xl">
                <div>
                  <h3 className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-3">Quick Stats</h3>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 p-2 bg-emerald-50 rounded-lg">
                      <HiOutlineCheck className="w-4 h-4 text-emerald-600" />
                      <span className="text-sm font-semibold text-slate-900">{resolvedCount}</span>
                      <span className="text-xs text-slate-500">Resolved</span>
                    </div>
                    <div className="flex items-center gap-2 p-2 bg-amber-50 rounded-lg">
                      <HiOutlineClock className="w-4 h-4 text-amber-600" />
                      <span className="text-sm font-semibold text-slate-900">{pendingCount}</span>
                      <span className="text-xs text-slate-500">Pending</span>
                    </div>
                    <div className="flex items-center gap-2 p-2 bg-red-50 rounded-lg">
                      <HiOutlineExclamation className="w-4 h-4 text-red-500" />
                      <span className="text-sm font-semibold text-slate-900">{escalatedCount}</span>
                      <span className="text-xs text-slate-500">Escalated</span>
                    </div>
                  </div>
                </div>
                <div className="mt-auto">
                  <h3 className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Agents</h3>
                  {agentInfo.map(agent => (
                    <div key={agent.id} className="flex items-center gap-2 p-1.5 text-xs">
                      <div className={cn('w-1.5 h-1.5 rounded-full', activeAgentId === agent.id ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300')} />
                      {agent.icon}
                      <span className="text-slate-600 truncate">{agent.name}</span>
                    </div>
                  ))}
                </div>
              </aside>
            </>
          )}

          {/* Main content */}
          <main className="flex-1 flex flex-col p-4 lg:p-6 overflow-hidden min-h-0">
            {/* Tab header */}
            <div className="mb-4">
              <h1 className="text-lg font-semibold text-slate-900 tracking-tight">
                {activeTab === 'email' && 'Email Support'}
                {activeTab === 'chat' && 'Live Chat'}
                {activeTab === 'twitter' && 'Twitter Support'}
                {activeTab === 'escalations' && 'Escalation Queue'}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                {activeTab === 'email' && 'Process incoming support emails with AI-powered categorization and responses'}
                {activeTab === 'chat' && 'Real-time customer conversations powered by your knowledge base'}
                {activeTab === 'twitter' && 'Monitor, respond to, and manage Twitter mentions and support queries'}
                {activeTab === 'escalations' && 'Review and manage issues flagged for human attention across all channels'}
              </p>
            </div>

            {/* Tab content */}
            {activeTab === 'email' && (
              <EmailDashboard
                emails={emails}
                setEmails={setEmails}
                emailLoading={emailLoading}
                setEmailLoading={setEmailLoading}
                selectedEmail={selectedEmail}
                setSelectedEmail={setSelectedEmail}
                setEmailSummary={setEmailSummary}
                emailStats={emailStats}
                setEmailStats={setEmailStats}
                addEscalations={addEscalations}
                setActiveAgentId={setActiveAgentId}
                sampleMode={sampleMode}
              />
            )}

            {activeTab === 'chat' && (
              <GlassCard className="flex-1 flex flex-col overflow-hidden min-h-0">
                <ChatInterface
                  chatMessages={chatMessages}
                  setChatMessages={setChatMessages}
                  chatLoading={chatLoading}
                  setChatLoading={setChatLoading}
                  addEscalations={addEscalations}
                  setActiveAgentId={setActiveAgentId}
                  sampleMode={sampleMode}
                />
              </GlassCard>
            )}

            {activeTab === 'twitter' && (
              <TwitterDashboard
                tweets={tweets}
                setTweets={setTweets}
                twitterLoading={twitterLoading}
                setTwitterLoading={setTwitterLoading}
                selectedTweet={selectedTweet}
                setSelectedTweet={setSelectedTweet}
                setTwitterSummary={setTwitterSummary}
                twitterStats={twitterStats}
                setTwitterStats={setTwitterStats}
                addEscalations={addEscalations}
                setActiveAgentId={setActiveAgentId}
                sampleMode={sampleMode}
              />
            )}

            {activeTab === 'escalations' && (
              <EscalationsQueue
                escalations={escalations}
                setEscalations={setEscalations}
                sampleMode={sampleMode}
              />
            )}
          </main>
        </div>

        {/* =============== KB MODAL =============== */}
        <KnowledgeBaseModal show={showKBModal} onClose={() => setShowKBModal(false)} />
      </div>
    </PageErrorBoundary>
  )
}
