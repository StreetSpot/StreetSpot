"use client"

import { useMemo, useState } from "react"
import { Bot, ChevronDown, LifeBuoy, Mail, MessageCircle, Send, X } from "lucide-react"

type Message = { role: "bot" | "user"; text: string }

const quickQuestions = [
  "How do I claim my business?",
  "Why is my location not showing?",
  "I need payment or subscription help",
  "How do I delete my account?",
  "How do private events work?",
]

function getAnswer(question: string) {
  const q = question.toLowerCase().trim()
  if (/^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(q)) {
    return "Hello! I can help with vendor listings, claiming a business, live map visibility, events, private invites, themes, account access, and billing. What are you trying to do?"
  }
  if (/delete|remove my account|privacy|personal data|erase my data/.test(q)) {
    return "For account deletion, start at https://streetspotapp.com/delete-account. Browser cleanup does not automatically delete server-side account data. For help with a server-side request, email support@streetspotapp.com. Never send passwords, card numbers, or verification codes."
  }
  if (/stripe|payment|paid|billing|subscription|charge|receipt|refund|checkout|invoice|renewal|cancel.{0,20}(plan|subscription)|(?:plan|subscription).{0,20}cancel/.test(q)) {
    return "For a payment, refund, or subscription issue, keep your Stripe or Google Play receipt and email support@streetspotapp.com with the product name, purchase date, and the email used on your StreetSpot account. StreetSpot must verify the provider transaction before changing paid access. Manage Google Play subscriptions in Google Play; contact support for website Stripe subscriptions. This chat cannot view card details or confirm a charge. Do not email card numbers or security codes."
  }
  if (/theme|branding|brand studio|creator theme|street style|logo|colors|font/.test(q)) {
    return "Theme Studio is available at https://streetspotapp.com/themes. It contains optional branding offers. Choose an offer to see its current details and secure checkout. Website purchases are verified through Stripe; Android Play Store app purchases are verified through Google Play. If a purchased theme is missing, email support@streetspotapp.com with the receipt date and product name."
  }
  if (/claim|claiming|vendor|business listing|my listing|ownership/.test(q)) {
    return "To claim a business, open its StreetSpot listing and use the claim option when available. Complete the requested ownership details and submit it for review. If you cannot find the listing or the claim option, email support@streetspotapp.com with the business name and city. Vendor plans are shown at https://streetspotapp.com/vendors."
  }
  if (/live|go live|online status|not showing|not visible|visibility|map pin|pin on map|location|gps|coordinates|address|hours/.test(q)) {
    return "StreetSpot uses the listing's saved location and the vendor's live-status controls to show where a business is operating. Check that the listing has the correct address or map pin, current hours, and that live status is enabled. Also check browser location permission if you are using a location-based feature. If the pin is still wrong, email support@streetspotapp.com with the listing name and city."
  }
  if (/private event|private invite|invitation|guest list|invite.{0,15}guest|guest.{0,15}invite/.test(q)) {
    return "Private events are intended for invited guests. Share the event invitation only with the people you want to attend. Guests should use the invitation details to access the event. If an invite or guest-only map pin is missing, email support@streetspotapp.com with the event name and date."
  }
  if (/event|host|hosting|yard sale|garage sale|wedding|flea market|market booth/.test(q)) {
    return "StreetSpot supports local event discovery and paid event-hosting options. Open the event or hosting page to review the current package details before checkout. For a missing event or hosting purchase, email support@streetspotapp.com with the event name, product name, and checkout date."
  }
  if (/login|log in|sign in|sign-in|password|account access|can't access|cannot access|verification code/.test(q)) {
    return "If you cannot sign in, confirm you are using the same email address registered with StreetSpot and retry the sign-in method you originally used. Check your inbox and spam folder for authentication messages. Never share a password or verification code. If access is still blocked, email support@streetspotapp.com with the account email and the error text."
  }
  if (/message|messaging|chat with|contact a vendor|spam|abuse|report user/.test(q)) {
    return "StreetSpot messaging is intended to help people communicate about local listings and activities. Do not share passwords, payment details, or verification codes. If a conversation is missing or you need to report abuse, email support@streetspotapp.com with the relevant listing or conversation details."
  }
  if (/favorite|favourite|saved|bookmark|save a vendor/.test(q)) {
    return "Use the save or favorite control on a listing when it is available. Your saved items help you return to places and vendors you want to follow. If a saved listing disappears, email support@streetspotapp.com with the listing name and the account email."
  }
  if (/parking|parking saver|parked|remember where/.test(q)) {
    return "Parking Saver is designed to help you keep track of a saved parking location. Open the Parking Saver feature, save the location when you park, and return to it when you need to find your vehicle. Check location permission if the saved position is inaccurate."
  }
  if (/find|discover|search|near me|nearby|food near|food truck|food-truck|what is streetspot|how does streetspot work/.test(q)) {
    return "StreetSpot helps people discover local vendors, food trucks, pop-ups, events, and businesses. Browse the map and listings, check the location and hours, and open a listing for its available details. Vendor owners can review claiming and paid visibility options at https://streetspotapp.com/vendors."
  }
  if (/error|bug|broken|not working|doesn't work|does not work|stuck|crash|blank screen/.test(q)) {
    return "I can help route a technical issue. Please note the page or feature, what you expected to happen, what actually happened, and any error text. Email those details to support@streetspotapp.com. Do not include passwords, card numbers, or verification codes."
  }
  if (/help|support|question/.test(q)) {
    return "Tell me which part of StreetSpot you need help with: finding a place, claiming a vendor listing, live map visibility, events and invitations, themes, account access, or billing. I can give general steps; account-specific changes must be handled by support@streetspotapp.com."
  }
  return "I don't have a verified answer for that question yet, and I don't want to guess. Try rephrasing it with the StreetSpot feature or page name, or email support@streetspotapp.com with your question. Never send passwords, card numbers, or verification codes."
}

export function SupportChatWidget() {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState("")
  const [messages, setMessages] = useState<Message[]>([{ role: "bot", text: "Hi! I’m StreetSpot’s automated support assistant. I’m available 24/7 for common questions. Choose a topic or type what you need help with." }])
  const suggested = useMemo(() => quickQuestions, [])

  function send(text = draft) {
    const clean = text.trim()
    if (!clean) return
    setMessages((current) => [...current, { role: "user", text: clean }, { role: "bot", text: getAnswer(clean) }])
    setDraft("")
  }

  return <div className="fixed bottom-4 right-4 z-[1000] flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
    {open && <section aria-label="StreetSpot support chat" className="flex h-[min(580px,75dvh)] w-[min(370px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl">
      <header className="flex items-center gap-3 bg-primary px-4 py-3 text-primary-foreground">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15"><Bot className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1"><p className="font-bold">StreetSpot Support</p><p className="text-xs opacity-90">Automated help · available 24/7</p></div>
        <button type="button" onClick={() => setOpen(false)} aria-label="Minimize support chat" className="rounded-lg p-2 hover:bg-white/15"><ChevronDown className="h-5 w-5" /></button>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close support chat" className="rounded-lg p-2 hover:bg-white/15"><X className="h-4 w-4" /></button>
      </header>
      <div aria-live="polite" className="flex-1 space-y-3 overflow-y-auto p-3">
        {messages.map((message, index) => <div key={`${index}-${message.role}`} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}><p className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-5 ${message.role === "user" ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-muted text-foreground"}`}>{message.text}</p></div>)}
        {messages.length === 1 && <div className="flex flex-wrap gap-2">{suggested.map((question) => <button key={question} type="button" onClick={() => send(question)} className="rounded-full border border-border px-3 py-2 text-left text-xs hover:bg-muted">{question}</button>)}</div>}
      </div>
      <div className="border-t border-border p-3">
        <form onSubmit={(event) => { event.preventDefault(); send() }} className="flex gap-2">
          <label htmlFor="streetspot-support-message" className="sr-only">Message StreetSpot Support</label>
          <input id="streetspot-support-message" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Type your question..." maxLength={1000} className="min-w-0 flex-1 rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" />
          <button type="submit" disabled={!draft.trim()} aria-label="Send message" className="rounded-xl bg-primary px-3 text-primary-foreground disabled:opacity-40"><Send className="h-4 w-4" /></button>
        </form>
        <a href="mailto:support@streetspotapp.com?subject=StreetSpot%20Support%20Request" className="mt-3 flex items-center justify-center gap-2 text-xs text-muted-foreground underline underline-offset-4"><Mail className="h-3.5 w-3.5" /> Email support for account-specific help</a>
        <p className="mt-2 text-center text-[10px] text-muted-foreground">Automated guidance, not live human chat. Never send passwords or card details.</p>
      </div>
    </section>}
    <button type="button" onClick={() => setOpen((value) => !value)} aria-label={open ? "Close support chat" : "Open 24/7 support chat"} aria-expanded={open} className="flex items-center gap-2 rounded-full bg-primary px-4 py-3 font-semibold text-primary-foreground shadow-lg transition-transform hover:scale-[1.02]">
      {open ? <X className="h-5 w-5" /> : <><MessageCircle className="h-5 w-5" /><span>24/7 Support</span><LifeBuoy className="h-4 w-4 opacity-80" /></>}
    </button>
  </div>
}