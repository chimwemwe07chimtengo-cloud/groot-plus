import { useMemo, useState } from "react";
import { supabase } from "./lib/supabase";
import {
  ArrowUpRight, BadgeCheck, Bell, Bookmark, BriefcaseBusiness, CalendarDays,
  Check, ChevronDown, ChevronRight, Crown, Gift, Globe2, Home, Megaphone,
  Menu, MessageCircle, Moon, MoreHorizontal, Play, Search, Send, Settings, LogOut,
  ShieldCheck, Sparkles, Sun, ThumbsUp, Users, Video, Wallet, X, UserRound, Image as ImageIcon
} from "lucide-react";

type Section = "Home" | "Videos" | "People" | "Messages" | "Jobs" | "Communities" | "Events" | "Opportunities" | "Saved" | "Notifications" | "Profile" | "Monetisation" | "Settings" | "Help";
type DemoAccount = { id: string; name: string; handle: string; initials: string; role: string; color: string; bio: string; region: string; verification: "none" | "premium" | "business" };
type Post = { id: number; author: string; handle: string; initials: string; role: string; body: string; tag: string; likes: number; comments: number; color: string; featured?: boolean; verification?: "none" | "premium" | "business" };
type GiftItem = { name: string; emoji: string; price: number };

const demoAccounts: DemoAccount[] = [
  { id: "horizon", name: "Groot Horizon", handle: "@groothorizon", initials: "GH", role: "Creative founder", color: "blue", verification: "premium", bio: "Growing ideas into possibilities. Exploring technology, creativity and community.", region: "Malawi" },
  { id: "sprout", name: "Groot Sprout", handle: "@grootsprout", initials: "GS", role: "Learning creator", color: "mint", verification: "none", bio: "Sharing small lessons, experiments and the joy of learning something new.", region: "Malawi" },
  { id: "branch", name: "Groot Branch", handle: "@grootbranch", initials: "GB", role: "Community builder", color: "peach", verification: "business", bio: "Connecting people, local ideas and opportunities to grow together.", region: "South Africa" },
  { id: "canopy", name: "Groot Canopy", handle: "@grootcanopy", initials: "GC", role: "Visual storyteller", color: "lavender", verification: "premium", bio: "Photography, visual stories and creative inspiration from everyday life.", region: "United States" }
];

const initialPosts: Post[] = [
  { id: 1, author: "Groot Canopy", handle: "@grootcanopy", initials: "GC", role: "Visual storyteller · Malawi", body: "A good photograph can make us pause and notice something we would otherwise walk past. What small details have inspired you lately?", tag: "Photography", likes: 128, comments: 18, color: "lavender", featured: true, verification: "premium" },
  { id: 2, author: "Groot Branch", handle: "@grootbranch", initials: "GB", role: "Community builder · Blantyre", body: "Communities become stronger when people share what they know. This week, I am collecting practical ideas for helping young people learn digital skills together.", tag: "Community", likes: 94, comments: 12, color: "peach", featured: true, verification: "business" },
  { id: 3, author: "Groot Sprout", handle: "@grootsprout", initials: "GS", role: "Learning creator · Lilongwe", body: "A reminder to keep your first version simple. Learn from people, improve one thing at a time and let progress compound.", tag: "Learning", likes: 76, comments: 9, color: "mint", verification: "none" },
  { id: 4, author: "Groot Horizon", handle: "@groothorizon", initials: "GH", role: "Creative founder · Malawi", body: "The best digital products start with listening. Technology matters most when it helps people do something meaningful, safely and simply.", tag: "Technology", likes: 63, comments: 7, color: "blue", verification: "premium" },
  { id: 5, author: "Groot Canopy", handle: "@grootcanopy", initials: "GC", role: "Visual storyteller · Malawi", body: "A little collection of colours, textures and patterns from a creative walk. Inspiration is often closer than we think.", tag: "Design", likes: 51, comments: 6, color: "lavender", verification: "premium" },
  { id: 6, author: "Groot Branch", handle: "@grootbranch", initials: "GB", role: "Community builder · Blantyre", body: "What would make online communities more welcoming, useful and respectful? I would love to hear thoughtful ideas.", tag: "Ideas", likes: 42, comments: 5, color: "peach", verification: "business" }
];

const demoJobs = [
  { title: "Junior Web Design Assistant", company: "Groot Canopy Studio", location: "Blantyre · Hybrid", type: "Part-time", pay: "MK 180,000–250,000 / month", category: "Creative & Technology", verification: "business" as const },
  { title: "Community Outreach Coordinator", company: "Groot Branch Foundation", location: "Lilongwe · On-site", type: "Full-time", pay: "MK 300,000–420,000 / month", category: "Community", verification: "business" as const },
  { title: "Video Editing Intern", company: "Groot Sprout Media", location: "Remote · Malawi", type: "Internship", pay: "Stipend discussed", category: "Media", verification: "none" as const }
];

const boostPackages = [{ name: "Starter", days: 3, price: 2500 }, { name: "Growth", days: 7, price: 6000 }, { name: "Spotlight", days: 14, price: 12000 }];

const videos = [
  { title: "Ideas worth sharing", creator: "Groot Sprout", category: "Learning", duration: "0:42", tone: "video-blue" },
  { title: "A creative day in Malawi", creator: "Groot Canopy", category: "Stories", duration: "1:18", tone: "video-green" },
  { title: "Building together", creator: "Groot Branch", category: "Community", duration: "0:56", tone: "video-violet" }
];

const suggestedPeople = demoAccounts.filter(account => account.id !== "horizon");
const giftRegionalPrices: Record<string, number[]> = { Malawi: [200, 500, 1000, 2000, 5000, 10000], "South Africa": [2, 5, 10, 20, 50, 100], "United States": [0.2, 0.5, 1, 2, 5, 10], "United Kingdom": [0.2, 0.5, 1, 2, 5, 10] };

const giftItems: GiftItem[] = [
  { name: "Star", emoji: "⭐", price: 200 },
  { name: "Heart", emoji: "❤️", price: 500 },
  { name: "Gift", emoji: "🎁", price: 1000 },
  { name: "Rose", emoji: "🌹", price: 2000 },
  { name: "Trophy", emoji: "🏆", price: 5000 },
  { name: "Diamond", emoji: "💎", price: 10000 }
];

const regionalPrices: Record<string, { currency: string; symbol: string; entry: number; supporter: number; premium: number }> = {
  Malawi: { currency: "MWK", symbol: "MK", entry: 1500, supporter: 3000, premium: 5000 },
  "South Africa": { currency: "ZAR", symbol: "R", entry: 29, supporter: 59, premium: 99 },
  "United States": { currency: "USD", symbol: "$", entry: 1.99, supporter: 3.99, premium: 6.99 },
  "United Kingdom": { currency: "GBP", symbol: "£", entry: 1.49, supporter: 2.99, premium: 4.99 }
};

function AccountTick({ level }: { level: "none" | "premium" | "business" }) { if (level === "none") return null; return <span className={"account-tick " + level} title={level === "business" ? "Verified business" : "Verified premium creator"}><BadgeCheck size={13} fill="currentColor"/></span>; }

function Avatar({ initials, color = "blue", small = false }: { initials: string; color?: string; small?: boolean }) {
  return <div className={"avatar " + color + (small ? " avatar-small" : "")}>{initials}</div>;
}

function App() {
  const [section, setSection] = useState<Section>("Home");
  const [activeAccountId, setActiveAccountId] = useState("horizon");
  const [accountMenu, setAccountMenu] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [posts, setPosts] = useState(initialPosts);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [liked, setLiked] = useState<number[]>([]);
  const [saved, setSaved] = useState<number[]>([]);
  const [followed, setFollowed] = useState<string[]>([]);
  const [joined, setJoined] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [openComments, setOpenComments] = useState<number | null>(null);
  const [giftTarget, setGiftTarget] = useState<{ postId: number; recipient: string } | null>(null);
  const [giftHistory, setGiftHistory] = useState<string[]>([]);
  const [subscriptions, setSubscriptions] = useState<string[]>([]);
  const [commissionedPairs, setCommissionedPairs] = useState<string[]>([]);
  const [region, setRegion] = useState("Malawi");
  const [priceTier, setPriceTier] = useState<"entry" | "supporter" | "premium">("supporter");
  const [annual, setAnnual] = useState(false);
  const [ownSubscriptionEnabled, setOwnSubscriptionEnabled] = useState(true);
  const [verificationRequested, setVerificationRequested] = useState(false);
  const [boostedPosts, setBoostedPosts] = useState<number[]>([]);
  const [boostedJobs, setBoostedJobs] = useState<string[]>([]);
  const [boostedEvents, setBoostedEvents] = useState<string[]>([]);
  const [showAdTools, setShowAdTools] = useState(false);
  const [messageDraft, setMessageDraft] = useState("");
  const [profileTab, setProfileTab] = useState("Posts");
  const [selectedProfileId, setSelectedProfileId] = useState("horizon");
  const [settingsTab, setSettingsTab] = useState("Account");
  const [jobDraft, setJobDraft] = useState({ title: "", company: "", location: "Blantyre", type: "Full-time", description: "" });
  const [postedJobs, setPostedJobs] = useState<typeof demoJobs>([]);
  const [jobBoost, setJobBoost] = useState("Growth");
  const [paymentMethod, setPaymentMethod] = useState("TNM Mpamba");

  const account = demoAccounts.find(item => item.id === activeAccountId) || demoAccounts[0];
  const profileAccount = demoAccounts.find(item => item.id === selectedProfileId) || account;
  const prices = regionalPrices[region];
  const suggestedPrice = prices[priceTier];
  const displayedPrice = annual ? Number((Number(suggestedPrice) * 10).toFixed(2)) : suggestedPrice;
  const currencyDecimals = region === "United States" || region === "United Kingdom" ? 2 : 0;
  function formatPrice(value: number) { return region === "Malawi" ? "MK " + value.toLocaleString() : prices.symbol + value.toLocaleString(undefined, { minimumFractionDigits: currencyDecimals, maximumFractionDigits: 2 }); }
  function giftPriceLabel(item: GiftItem) { const amount = giftRegionalPrices[region][giftItems.findIndex(gift => gift.name === item.name)]; return formatPrice(amount); }
  const filteredPosts = useMemo(() => posts.filter(post => [post.author, post.body, post.tag].join(" ").toLowerCase().includes(query.toLowerCase())), [posts, query]);
  const savedPosts = posts.filter(post => saved.includes(post.id));

  function choose(next: Section) { setSection(next); setMobileMenu(false); setNotice(""); }
  function publish() {
    if (!draft.trim()) return;
    setPosts(current => [{ id: Date.now(), author: account.name, handle: account.handle, initials: account.initials, role: account.role + " · Demo account", verification: account.verification, body: draft.trim(), tag: "Community", likes: 0, comments: 0, color: account.color }, ...current]);
    setDraft("");
    setNotice("Demo post published in this browser only. It is not shared with other visitors.");
  }
  function toggleFollow(handle: string) {
    setFollowed(current => current.includes(handle) ? current.filter(item => item !== handle) : [...current, handle]);
  }
  function subscribeTo(handle: string) {
    if (subscriptions.includes(handle)) {
      setSubscriptions(current => current.filter(item => item !== handle));
      setNotice("Demo subscription cancelled locally. No payment was taken.");
    } else {
      const relationship = activeAccountId + ":" + handle;
      setSubscriptions(current => [...current, handle]);
      if (commissionedPairs.includes(relationship)) {
        setNotice("Demo subscription reactivated. No second 5% commission is applied to this account relationship.");
      } else {
        setCommissionedPairs(current => [...current, relationship]);
        setNotice("Demo first subscription: 5% commission recorded once for Grootplus; 95% for the creator before provider fees and taxes. No money moved.");
      }
    }
  }
  function sendGift(item: GiftItem) {
    if (!giftTarget) return;
    setGiftHistory(current => [item.emoji + " " + item.name + " (" + giftPriceLabel(item) + ") to " + giftTarget.recipient, ...current]);
    setNotice("Demo gift sent. No money was collected; gifts carry 0% Grootplus commission in the proposed model.");
    setGiftTarget(null);
  }
  function boostPost(id: number) {
    setBoostedPosts(current => current.includes(id) ? current : [...current, id]);
    setNotice("Boost preview saved locally. Advertising checkout and delivery are not connected.");
  }

  const navGroups = [
    { title: "YOUR SPACE", items: [{ label: "Home" as Section, icon: Home }, { label: "Messages" as Section, icon: MessageCircle }] },
    { title: "BUILD TOGETHER", items: [{ label: "Communities" as Section, icon: Users }, { label: "Events" as Section, icon: CalendarDays }, { label: "Jobs" as Section, icon: BriefcaseBusiness }, { label: "Opportunities" as Section, icon: Globe2 }] },
    { title: "YOUR ACTIVITY", items: [{ label: "Videos" as Section, icon: Video }, { label: "People" as Section, icon: UserRound }, { label: "Saved" as Section, icon: Bookmark }, { label: "Notifications" as Section, icon: Bell }] },
    { title: "EARN & GROW", items: [{ label: "Monetisation" as Section, icon: Wallet }] },
    { title: "ACCOUNT", items: [{ label: "Profile" as Section, icon: UserRound }, { label: "Settings" as Section, icon: Settings }, { label: "Help" as Section, icon: ShieldCheck }] }
  ];

  const title: Record<Section, string> = {
    Home: "Your space to grow.", Videos: "Ideas in motion.", People: "Meet your community.", Messages: "Your conversations.", Jobs: "Find work. Build futures.",
    Communities: "Find your people.", Events: "Make moments matter.", Opportunities: "Open doors to what's next.",
    Saved: "Your saved collection.", Notifications: "Stay in the loop.", Profile: "Your profile.",
    Monetisation: "Your creator economy.", Settings: "Make it yours.", Help: "How can we help?"
  };

  return (
    <div className={"app-shell" + (darkMode ? " dark-mode" : "")}>
      <header className="topbar"><div className="topbar-inner">
        <button className="mobile-menu icon-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Open menu"><Menu size={21}/></button>
        <button className="brand" onClick={() => choose("Home")} aria-label="Grootplus home"><span className="brand-mark"><b>G</b><i>✦</i></span><span className="brand-name">Groot<span>plus</span></span></button>
        <div className={"searchbox" + (showSearch ? " search-open" : "")}>{showSearch ? <><Search size={18}/><input autoFocus value={query} onChange={event => { setQuery(event.target.value); if (event.target.value) setSection("Home"); }} onKeyDown={event => { if (event.key === "Escape") { setShowSearch(false); setQuery(""); } }} placeholder="Search posts, people and ideas"/><button className="search-close" onClick={() => { setShowSearch(false); setQuery(""); }} aria-label="Close search"><X size={16}/></button></> : <button className="search-trigger" onClick={() => setShowSearch(true)} aria-label="Open search"><Search size={20}/></button>}</div>
        <div className="top-actions">
          <button className="icon-button notification-button" onClick={() => choose("Notifications")} aria-label="Notifications"><Bell size={19}/></button>
          <div className="account-switcher">
            <button className="top-profile" onClick={() => setAccountMenu(!accountMenu)}><Avatar initials={account.initials} color={account.color} small/><span>{account.name}</span><ChevronDown size={15}/></button>
            {accountMenu && <div className="account-menu"><strong>Demo accounts</strong><small>Fictional profiles · local preview</small>{demoAccounts.map(item => <button key={item.id} onClick={() => { setActiveAccountId(item.id); setAccountMenu(false); setNotice("Switched to " + item.name + " demo account."); }}><Avatar initials={item.initials} color={item.color} small/><span><b>{item.name}</b><small>{item.handle}</small></span>{item.id === activeAccountId && <Check size={15}/>}</button>)}
              <button className="account-logout" onClick={async () => { setAccountMenu(false); if (!supabase) { setNotice("Account services are unavailable. Please try again."); return; } const { error } = await supabase.auth.signOut(); if (error) setNotice("Could not log out: " + error.message); }}><LogOut size={16}/><span><b>Log out</b><small>Sign out of your Grootplus account</small></span></button></div>}
          </div>
        </div>
      </div></header>

      {notice && <div className="toast"><Sparkles size={16}/><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss"><X size={15}/></button></div>}

      <div className="layout">
        <aside className={"sidebar" + (mobileMenu ? " sidebar-open" : "")}><div className="sidebar-overlay-head"><strong>Grootplus menu</strong><button className="sidebar-close" onClick={() => setMobileMenu(false)} aria-label="Close menu"><X size={22}/></button></div>
          <button className="sidebar-profile" onClick={() => choose("Profile")}><Avatar initials={account.initials} color={account.color}/><span className="sidebar-profile-copy"><strong>{account.name} <AccountTick level={account.verification}/></strong><small>{account.handle} · Demo account</small><small>{account.role}</small></span><ChevronRight size={16}/></button>
          {navGroups.map(group => <div className="nav-group" key={group.title}><div className="sidebar-label">{group.title}</div><nav className="main-nav">{group.items.map(({ label, icon: Icon }) => <button key={label} className={section === label ? "nav-item active" : "nav-item"} onClick={() => choose(label)}><Icon size={18}/><span>{label}</span></button>)}</nav></div>)}
          <div className="sidebar-divider"/>
          <button className="theme-toggle" onClick={() => setDarkMode(!darkMode)}><span className="theme-toggle-icon">{darkMode ? <Sun size={16}/> : <Moon size={16}/>}</span><span>{darkMode ? "Light mode" : "Dark mode"}</span><span className={"theme-switch" + (darkMode ? " on" : "")}><i/></span></button>
          <div className="sidebar-bottom"><div className="upgrade-card"><div className="upgrade-icon"><Crown size={17}/></div><strong>Support the people you follow.</strong><p>Subscribe, send gifts and help good ideas grow.</p><button onClick={() => choose("Monetisation")}>Explore earning tools <ArrowUpRight size={14}/></button></div><div className="sidebar-foot">About · Community guidelines · Privacy<br/>© 2026 Grootplus</div></div>
        </aside>

        <main className="feed-column">
          <div className="page-heading"><div><div className="eyebrow">YOUR WORLD, OPEN</div><h1>{title[section]}</h1><p>{section === "Home" ? "A place for ideas, stories, videos and people." : section === "Monetisation" ? "Support creators and explore your own earning tools." : "Explore the Grootplus community preview."}</p></div><button className="round-action" onClick={() => choose("Settings")} aria-label="Preferences"><Globe2 size={18}/></button></div>

          {section === "Home" && <>
            <div className="welcome-banner"><div className="banner-copy"><span className="banner-kicker"><Sparkles size={14}/> A PLACE FOR WHAT'S NEXT</span><h2>Big things begin<br/>with <span>connections.</span></h2><p>Share what you’re creating, find your community and open the door to new possibilities.</p><button onClick={() => document.getElementById("composer")?.focus()}>Share an update <ArrowUpRight size={16}/></button></div><div className="orbit-art" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orbit-core"><span className="brand-mark"><b>G</b><i>✦</i></span></div></div></div>
            
            <section className="composer-card"><div className="composer-top"><Avatar initials={account.initials} color={account.color}/><textarea id="composer" value={draft} onChange={event => setDraft(event.target.value)} placeholder="What would you like to share with your community?" rows={2}/></div><div className="composer-bottom"><span><Globe2 size={14}/> Public demo post · Local preview</span><button className="primary-button" onClick={publish} disabled={!draft.trim()}><Send size={15}/> Publish</button></div></section>
            <div className="feed-toolbar"><div className="feed-tabs"><button className="selected">For you</button><button onClick={() => setNotice("Following feed is demonstrated with sample accounts.")}>Following</button><button onClick={() => setNotice("Trending will be ranked using real activity after backend launch.")}>Trending</button></div><button className="filter-button" onClick={() => setQuery("")}>Clear search</button></div>
            <div className="home-stream"><div className="stream-label">BOOSTED FOR YOU <span>Sponsored highlights</span></div>
              {filteredPosts.filter(post => boostedPosts.includes(post.id)).map(post => <PostCard key={"boosted-"+post.id} post={post} liked={liked} setLiked={setLiked} saved={saved} setSaved={setSaved} openComments={openComments} setOpenComments={setOpenComments} setGiftTarget={setGiftTarget} setNotice={setNotice} isOwn={post.handle === account.handle} boostPost={boostPost} boostedPosts={boostedPosts}/>)}
              {[...postedJobs,...demoJobs].filter(job => boostedJobs.includes(job.title)).map(job => <article className="job-listing job-boosted home-boost-card" key={"home-job-"+job.title}><div className="job-listing-top"><span>BOOSTED JOB · DEMO</span><span className="demo-label">SPONSORED</span></div><h3>{job.title}</h3><strong>{job.company}</strong><div className="job-meta"><span>{job.location}</span><span>{job.type}</span><span>{job.pay}</span></div><button className="outline-button compact" onClick={() => choose("Jobs")}>Explore job</button></article>)}
              {["Groot Creative Meetup","Groot Build Together Workshop","Groot Ideas Roundtable"].filter(name => boostedEvents.includes(name)).map(name => <article className="listing-card event-boosted home-boost-card" key={"home-event-"+name}><div className="listing-main"><span className="listing-kicker">BOOSTED EVENT · SPONSORED</span><h3>{name}</h3><p>Featured event preview on the Home feed.</p></div><button className="outline-button compact" onClick={() => choose("Events")}>Explore event</button></article>)}
              <div className="stream-label">HIGHLIGHTED POSTS <span>Community stories</span></div>
              {filteredPosts.filter(post => !boostedPosts.includes(post.id)).slice(0, 3).map(post => <PostCard key={post.id} post={post} liked={liked} setLiked={setLiked} saved={saved} setSaved={setSaved} openComments={openComments} setOpenComments={setOpenComments} setGiftTarget={setGiftTarget} setNotice={setNotice} isOwn={post.handle === account.handle} boostPost={boostPost} boostedPosts={boostedPosts}/>)}
              <div className="stream-label">VIDEOS <span>Short-form discovery</span></div><div className="video-row">{videos.slice(0,2).map(video => <article className="video-card" key={video.title}><div className={"video-art " + video.tone}><Play size={22} fill="currentColor"/><span>{video.duration}</span></div><strong>{video.title}</strong><small>{video.creator} · {video.category}</small><em>Demo video preview</em></article>)}</div>
              <div className="stream-label">PEOPLE TO FOLLOW <span>Discover creators</span></div><div className="suggested-people">{suggestedPeople.slice(0,2).map(person => <div className="person-row" key={person.id}><Avatar initials={person.initials} color={person.color}/><div><strong>{person.name} <AccountTick level={person.verification}/></strong><span>{person.role}</span></div><button className="outline-button compact" onClick={() => toggleFollow(person.handle)}>{followed.includes(person.handle) ? "Following" : "Follow"}</button></div>)}</div>
              <div className="sponsored-card"><div className="sponsored-top"><span><Megaphone size={14}/> SPONSORED</span><small>Advertisement preview</small></div><strong>Give your next idea room to grow.</strong><p>Grootplus advertising placements will be clearly labelled and introduced with advertiser controls.</p><button onClick={() => setNotice("Advertising is a preview. No advertiser checkout or tracking is active.")}>Learn about advertising <ArrowUpRight size={14}/></button></div>
              {filteredPosts.slice(3).map(post => <PostCard key={post.id} post={post} liked={liked} setLiked={setLiked} saved={saved} setSaved={setSaved} openComments={openComments} setOpenComments={setOpenComments} setGiftTarget={setGiftTarget} setNotice={setNotice} isOwn={post.handle === account.handle} boostPost={boostPost} boostedPosts={boostedPosts}/>)}
            </div>
          </>}

          {section === "Videos" && <><div className="section-intro"><div className="section-symbol"><Video/></div><div><strong>Videos</strong><p>Discover clips in a familiar, full-width vertical feed.</p></div></div><div className="video-stack">{videos.map((video,index) => <article className="video-feed-card" key={video.title}><div className={"video-feed-media " + video.tone}><div className="video-feed-play"><Play size={30} fill="currentColor"/></div><span className="video-duration">{video.duration}</span><span className="video-index">0{index+1}</span></div><div className="video-feed-copy"><div className="video-feed-creator"><Avatar initials={video.creator.split(" ").map(part=>part[0]).join("")} color={["mint","lavender","peach"][index]}/><div><strong>{video.creator}</strong><small>{video.category} · Sample clip</small></div><button className="outline-button compact" onClick={()=>setNotice("Follow action will be available with live accounts.")}>Follow</button></div><p>{video.title}. Discover ideas, stories and creativity from the Grootplus community.</p><div className="video-feed-actions"><button onClick={()=>setNotice("Likes will sync when the live community backend is connected.")}><ThumbsUp size={16}/> Like</button><button onClick={()=>setNotice("Comments will be available when the live backend is connected.")}><MessageCircle size={16}/> Comment</button><button onClick={()=>setNotice("Share link will be available for published videos.")}><ArrowUpRight size={16}/> Share</button></div></div></article>)}</div></>}

          {section === "People" && <><div className="section-intro"><div className="section-symbol"><Users/></div><div><strong>People make possibilities happen</strong><p>Fictional Groot-themed accounts for exploring follow interactions.</p></div></div><div className="people-list">{demoAccounts.map(person => <div className="person-row" key={person.id}><Avatar initials={person.initials} color={person.color}/><div><strong>{person.name}</strong><span>{person.role} · {person.region}</span></div><button className="outline-button compact" onClick={() => {setSelectedProfileId(person.id);setProfileTab("Posts");choose("Profile");}}>View profile</button><button className="outline-button compact" onClick={() => toggleFollow(person.handle)}>{followed.includes(person.handle) ? "Following" : "Follow"}</button></div>)}</div></>}

          {section === "Messages" && <div className="settings-card"><h2>Demo inbox</h2><p>Messages are local examples only. No message is delivered to another person.</p><div className="message-demo"><Avatar initials="GB" color="peach"/><div><strong>Groot Branch</strong><span>Let's share ideas for a community project.</span></div></div><div className="message-compose"><input value={messageDraft} onChange={event => setMessageDraft(event.target.value)} placeholder="Write a demo message"/><button className="primary-button" onClick={() => { if (messageDraft.trim()) { setNotice("Demo message saved locally only."); setMessageDraft(""); } }}><Send size={14}/></button></div></div>}

          {section === "Communities" && <div className="community-grid">{["Groot Creators Circle","Groot Learning Grove","Groot Builders Network"].map((name,index) => <article className="community-card" key={name}><div className="community-large-icon">{["✳","⌘","◎"][index]}</div><span className="community-card-type">Fictional demo community</span><h3>{name}</h3><p>A welcoming space to exchange ideas, learn together and support creative projects.</p><div className="community-card-foot"><span><Users size={13}/> Sample community</span><button className="outline-button compact" onClick={() => setJoined(current => current.includes(name) ? current.filter(item => item !== name) : [...current,name])}>{joined.includes(name) ? "Joined" : "Join"}</button></div></article>)}</div>}

          {section === "Events" && <div className="listing-list">{["Groot Creative Meetup","Groot Build Together Workshop","Groot Ideas Roundtable"].map((name,index) => <article className="listing-card" key={name}><div className="date-tile"><strong>{["18","09","22"][index]}</strong><span>{["DEC","JAN","JAN"][index]}</span></div><div className="listing-main"><span className="listing-kicker">Sample event · {["Lilongwe","Blantyre","Online"][index]}</span><h3>{name}</h3><p>A fictional event listing for testing the Grootplus experience.</p></div><button className="outline-button compact" onClick={() => {setBoostedEvents(current => current.includes(name) ? current : [...current,name]);setNotice("Event boost preview saved. It uses the same shared boost packages as posts and jobs; no payment is collected.");}}>Boost event</button><button className="outline-button compact" onClick={() => setNotice("Demo interest saved locally. No registration was sent.")}>Interested</button></article>)}</div>}

          {section === "Jobs" && <div className="jobs-page"><div className="preview-disclaimer"><strong><BriefcaseBusiness size={14}/> Grootplus Jobs · Demo</strong><p>Sample listings only. Verify employers independently. Never pay a recruiter to apply for a job.</p></div><section className="settings-card"><h2>Post a job</h2><p>Employers can publish a listing and optionally boost its visibility. No listing is submitted publicly in this preview.</p><div className="job-form"><label>Job title<input value={jobDraft.title} onChange={e => setJobDraft({...jobDraft,title:e.target.value})} placeholder="e.g. Graphic Designer"/></label><label>Company or organisation<input value={jobDraft.company} onChange={e => setJobDraft({...jobDraft,company:e.target.value})} placeholder="Organisation name"/></label><label>Location<input value={jobDraft.location} onChange={e => setJobDraft({...jobDraft,location:e.target.value})}/></label><label>Employment type<select value={jobDraft.type} onChange={e => setJobDraft({...jobDraft,type:e.target.value})}><option>Full-time</option><option>Part-time</option><option>Contract</option><option>Internship</option></select></label><label className="job-wide">Description<textarea value={jobDraft.description} onChange={e => setJobDraft({...jobDraft,description:e.target.value})} placeholder="Describe responsibilities and requirements"/></label><button className="primary-button" onClick={() => { if(!jobDraft.title.trim() || !jobDraft.company.trim() || !jobDraft.description.trim()){setNotice("Add a job title, organisation and description first.");return;} setPostedJobs(current => [{title:jobDraft.title,company:jobDraft.company,location:jobDraft.location+" · Malawi",type:jobDraft.type,pay:"Salary to be confirmed",category:"New listing",verification:"none"},...current]);setJobDraft({title:"",company:"",location:"Blantyre",type:"Full-time",description:""});setNotice("Your job listing is saved in this browser demo only.");}}>Preview job listing</button></div></section><section className="settings-card"><div className="card-title-row"><div><h2>Boost a job listing</h2><p>Optional visibility packages for employers.</p></div><Megaphone size={20}/></div><div className="boost-package-grid">{boostPackages.map(item => <button className={"boost-package "+(jobBoost===item.name?"selected":"")} key={item.name} onClick={() => setJobBoost(item.name)}><strong>{item.name}</strong><b>MK {item.price.toLocaleString()}</b><small>{item.days} days</small></button>)}</div><div className="revenue-rule"><span>Selected boost</span><b>{jobBoost} · {boostPackages.find(x=>x.name===jobBoost)?.days} days</b></div><div className="revenue-rule"><span>Maximum Grootplus fee (5%)</span><b>MK {Math.round((boostPackages.find(x=>x.name===jobBoost)?.price||0)*.05).toLocaleString()}</b></div><div className="revenue-rule"><span>Boost budget after fee</span><b>MK {Math.round((boostPackages.find(x=>x.name===jobBoost)?.price||0)*.95).toLocaleString()}</b></div><p className="muted-note">Illustrative suggested prices. Final rates and ad delivery rules need review before launch.</p></section><section className="settings-card"><h2>Available jobs</h2>{[...postedJobs,...demoJobs].map((job,index)=><article className={"job-listing"+(boostedJobs.includes(job.title)?" job-boosted":"")} key={job.title+index}><div className="job-listing-top"><span>{job.category}</span><span className="demo-label">DEMO</span></div><h3>{job.title}</h3><strong>{job.company} <AccountTick level={job.verification}/></strong><div className="job-meta"><span>{job.location}</span><span>{job.type}</span><span>{job.pay}</span></div><div className="job-actions"><button className="outline-button compact" onClick={() => setNotice("Demo application preview only. No CV or personal data is collected.")}>View details</button><button className="outline-button compact" onClick={() => {setBoostedJobs(current=>current.includes(job.title)?current:[...current,job.title]);setNotice("Job boost highlighted in this demo. Maximum proposed Grootplus fee is 5%; no payment is collected.");}}>{boostedJobs.includes(job.title)?"Boosted preview":"Boost listing"}</button></div></article>)}</section><section className="settings-card"><h2>Malawi payment options · Preview</h2><p>Methods shown for planning only. Select one to see the intended checkout route; no payment request is sent.</p><div className="payment-method-list">{["TNM Mpamba","Airtel Money","Instant bank transfer (participating banks)","USSD payment prompt (if supported)","Visa / Mastercard"].map(method=><button className={paymentMethod===method?"selected":""} key={method} onClick={()=>setPaymentMethod(method)}><span>{method}</span>{paymentMethod===method&&<Check size={15}/>}</button>)}</div><div className="revenue-rule"><span>Selected method</span><b>{paymentMethod}</b></div><div className="preview-disclaimer"><strong>International methods are additional</strong><p>International card and supported wallet options can be added after provider availability, currency settlement and compliance checks are confirmed.</p></div></section></div>}

          {section === "Opportunities" && <div className="listing-list">{["Groot Innovation Challenge","Groot Community Volunteer","Groot Creator Showcase"].map(name => <article className="opportunity-listing" key={name}><div className="opportunity-icon"><BriefcaseBusiness size={19}/></div><div className="listing-main"><span className="listing-kicker">Sample opportunity</span><h3>{name}</h3><p>Illustrative listing. Verify real opportunities independently before applying.</p></div><button className="outline-button compact" onClick={() => setNotice("This is a fictional demo opportunity.")}>Details</button></article>)}</div>}

          {section === "Saved" && <div className="post-list">{savedPosts.length ? savedPosts.map(post => <PostCard key={post.id} post={post} liked={liked} setLiked={setLiked} saved={saved} setSaved={setSaved} openComments={openComments} setOpenComments={setOpenComments} setGiftTarget={setGiftTarget} setNotice={setNotice} isOwn={post.handle === account.handle} boostPost={boostPost} boostedPosts={boostedPosts}/>) : <div className="empty-state"><Bookmark/><strong>No saved posts yet</strong><p>Save something from Home to find it here.</p></div>}</div>}

          {section === "Notifications" && <div className="notification-list">{["Groot Sprout appreciated your idea","Groot Branch posted in the Builders Network","A new demo video is ready to explore"].map((item,index) => <div className="notification-item" key={item}><div className="notification-icon"><Bell size={16}/></div><div><strong>{item}</strong><p>Sample notification · No live account activity.</p><small>{index + 1}h ago</small></div></div>)}</div>}

          {section === "Profile" && <><div className="profile-hero"><div className="profile-cover large-cover"/><div className="profile-hero-main"><Avatar initials={profileAccount.initials} color={profileAccount.color}/><div className="profile-identity"><h2>{profileAccount.name} <AccountTick level={profileAccount.verification}/></h2><span>{profileAccount.handle} </span><p>{profileAccount.bio}</p></div>{profileAccount.id === activeAccountId ? <button className="outline-button compact" onClick={() => choose("Settings")}>Edit profile</button> : <button className="outline-button compact" onClick={() => toggleFollow(profileAccount.handle)}>{followed.includes(profileAccount.handle) ? "Following" : "Follow"}</button>}</div><div className="profile-stat-row"><div><strong>{posts.filter(post => post.handle === profileAccount.handle).length}</strong><span>Posts</span></div><div><strong>{followed.length}</strong><span>Following</span></div><div><strong>{subscriptions.length}</strong><span>Subscriptions</span></div></div></div><div className="profile-tabs">{["Posts","About","Subscriptions"].map(tab => <button className={profileTab === tab ? "selected" : ""} key={tab} onClick={() => setProfileTab(tab)}>{tab}</button>)}</div>{profileTab === "Posts" ? posts.filter(post => post.handle === profileAccount.handle).map(post => <PostCard key={post.id} post={post} liked={liked} setLiked={setLiked} saved={saved} setSaved={setSaved} openComments={openComments} setOpenComments={setOpenComments} setGiftTarget={setGiftTarget} setNotice={setNotice} isOwn={profileAccount.id === activeAccountId} boostPost={boostPost} boostedPosts={boostedPosts}/>) : <div className="settings-card"><h3>{profileTab === "About" ? "About this demo profile" : "Creator subscriptions"}</h3><p>{profileTab === "About" ? profileAccount.bio + " This profile is fictional and exists for product testing." : "This demo account can preview subscription settings in Monetisation. No real memberships or payments are active."}</p><button className="primary-button" onClick={() => choose("Monetisation")}>Manage monetisation <ArrowUpRight size={14}/></button></div>}</>}

          {section === "Monetisation" && <div className="monetisation-page">
            <div className="preview-disclaimer"><strong><Sparkles size={14}/> Monetisation preview</strong><p>All balances, prices, gifts, subscriptions and boosts below are simulations. No payments or payouts are active.</p></div>
            <div className="earnings-grid"><div className="earnings-card"><span>Demo earnings balance</span><strong>{region === "Malawi" ? "MK 12,450" : prices.symbol + " 24.90"}</strong><small>Illustrative only</small></div><div className="earnings-card"><span>Supporters</span><strong>24</strong><small>Sample audience</small></div><div className="earnings-card"><span>Gifts received</span><strong>{giftHistory.length}</strong><small>Local demo actions</small></div></div>
            <section className="settings-card"><div className="card-title-row"><div><h2>Subscriptions on your profile</h2><p>Let people support your work through monthly or annual memberships.</p></div><span className="demo-pill">DEMO</span></div><div className="setting-toggle-row"><div><strong>Enable subscription offer</strong><span>Preview a paid membership on your profile.</span></div><button className={"theme-switch-button" + (ownSubscriptionEnabled ? " enabled" : "")} onClick={() => setOwnSubscriptionEnabled(!ownSubscriptionEnabled)}>{ownSubscriptionEnabled ? "On" : "Off"}</button></div><div className="pricing-controls"><label>Billing region<select value={region} onChange={event => setRegion(event.target.value)}>{Object.keys(regionalPrices).map(item => <option key={item}>{item}</option>)}</select></label><label>Suggested tier<select value={priceTier} onChange={event => setPriceTier(event.target.value as "entry" | "supporter" | "premium")}><option value="entry">Entry</option><option value="supporter">Supporter</option><option value="premium">Premium</option></select></label></div><div className="billing-switch"><button className={!annual ? "selected" : ""} onClick={() => setAnnual(false)}>Monthly</button><button className={annual ? "selected" : ""} onClick={() => setAnnual(true)}>Annual · suggested 2 months free</button></div><div className="price-preview"><div><span>Your suggested subscription price</span><strong>{formatPrice(displayedPrice)} <small>/{annual ? "year" : "month"}</small></strong></div><p>First payment split: {formatPrice(Number(displayedPrice) * 0.95)} to you and {formatPrice(Number(displayedPrice) * 0.05)} to Grootplus (5% once). Renewals: 0% Grootplus commission.</p></div></section>
            <section className="settings-card"><h2>Support other Groot creators</h2><p>Try subscribing to a fictional account. This is a local simulation with no payment.</p>{suggestedPeople.filter(person => person.id !== activeAccountId).map(person => <div className="creator-sub-row" key={person.id}><Avatar initials={person.initials} color={person.color} small/><div><strong>{person.name} <AccountTick level={person.verification}/></strong><small>{person.role}</small></div><button className="outline-button compact" onClick={() => subscribeTo(person.handle)}>{subscriptions.includes(person.handle) ? "Subscribed" : "Subscribe"}</button>{subscriptions.includes(person.handle) && <button className="text-action" onClick={() => setNotice("Demo renewal: 0% Grootplus commission; 100% creator share before provider costs and taxes. No payment was taken.")}>Renewal preview</button>}</div>)}</section>
            <section className="settings-card"><h2>Creator earnings rules</h2><div className="revenue-rule"><span>First subscription payment</span><b>95% you · 5% Grootplus</b></div><div className="revenue-rule"><span>Subscription renewals</span><b>100% you · 0% Grootplus</b></div><div className="revenue-rule"><span>Gifts through comments</span><b>100% recipient · 0% Grootplus</b></div><small className="muted-note">All shares are before payment provider costs, taxes, refunds and legally required deductions. Demo figures are not withdrawable.</small></section>
            <section className="settings-card"><div className="card-title-row"><div><h2>Verification tiers</h2><p>Ticks identify account category and completed checks. Buying a subscription alone does not guarantee verification.</p><div className="revenue-rule"><span><AccountTick level="premium"/> Premium creator</span><b>Blue tick · Entry premium tier</b></div><div className="revenue-rule"><span><AccountTick level="business"/> Verified business</span><b>Gold tick · Business verification</b></div><div className="revenue-rule"><span>Ordinary account</span><b>No tick</b></div><h2>Request verification</h2><p>Verification review is not connected in this demo.</p></div><BadgeCheck size={22}/></div><div className="revenue-rule"><span>Demo status</span><b>Not verified</b></div><button className="outline-button" onClick={() => { setVerificationRequested(true); setNotice("Demo verification interest recorded locally. Identity checks are not connected."); }}>{verificationRequested ? "Interest recorded in demo" : "Preview verification request"}</button></section>
            <section className="settings-card"><div className="card-title-row"><div><h2>Post promotion and advertising</h2><p>Promoted content must be clearly labelled and reviewed.</p></div><Megaphone size={22}/></div><button className="outline-button" onClick={() => setShowAdTools(!showAdTools)}>{showAdTools ? "Hide promotion preview" : "Open promotion preview"}</button>{showAdTools && <div className="promotion-preview"><strong>Boost a post</strong><p>Choose an eligible post, audience and campaign budget. This demo does not charge or deliver advertisements.</p>{posts.filter(post => post.handle === account.handle).map(post => <div className="revenue-rule" key={post.id}><span>{post.body.slice(0,54)}...</span><button className="outline-button compact" onClick={() => boostPost(post.id)}>{boostedPosts.includes(post.id) ? "Preview saved" : "Preview boost"}</button></div>)}</div>}</section>
            <section className="settings-card"><h2>Recent demo gifts</h2>{giftHistory.length ? giftHistory.slice(0,5).map((gift,index) => <div className="revenue-rule" key={index}><span>{gift}</span><b>0% commission</b></div>) : <p>No gifts in this demo session yet. Try sending one from a post's comments.</p>}</section>
          </div>}

          {section === "Settings" && <div className="settings-layout"><div className="settings-tabs">{["Account","Privacy","Appearance"].map(tab => <button className={settingsTab === tab ? "selected" : ""} key={tab} onClick={() => setSettingsTab(tab)}>{tab}</button>)}</div><div className="settings-card"><h2>{settingsTab} settings</h2><p>{settingsTab === "Account" ? "You are using a fictional local demo account. Authentication is not connected." : settingsTab === "Privacy" ? "Privacy, blocking and reporting controls must be completed before real member accounts launch." : "Choose your appearance for this browser."}</p>{settingsTab === "Account" && <><div className="revenue-rule"><span>Demo identity</span><b>{account.handle}</b></div><div className="revenue-rule"><span>Account region</span><b>{account.region}</b></div></>}{settingsTab === "Privacy" && <div className="preview-disclaimer"><strong>Safety before public accounts</strong><p>Real account privacy, age protections, reporting, blocking and moderation are required before opening registration.</p></div>}{settingsTab === "Appearance" && <button className="theme-switch-button enabled" onClick={() => setDarkMode(!darkMode)}>{darkMode ? "Switch to light" : "Switch to dark"}</button>}</div></div>}

          {section === "Help" && <div className="help-list"><div className="help-card"><ShieldCheck/><div><h3>Safety and privacy</h3><p>Demo profiles are fictional. Do not enter personal or payment information.</p></div></div><div className="help-card"><Wallet/><div><h3>Subscriptions and gifts</h3><p>Creator subscriptions and gifts are simulated. The agreed model is 5% Grootplus commission on the first subscription payment only, 0% on renewals and 0% on gifts.</p></div></div><div className="help-card"><ImageIcon/><div><h3>Original media quality</h3><p>The planned media system keeps original uploads untouched and creates optimised delivery copies. Upload storage and processing are not connected in this preview.</p></div></div><div className="help-card"><Wallet/><div><h3>Monetisation terms and safeguards</h3><p>Subscription owners set their own benefits and choose from suggested regional prices. Grootplus receives 5% only on the first successful subscription payment between the same two accounts; renewals and gifts carry 0% Grootplus commission. Provider fees, taxes, refunds and chargebacks are separate. Re-subscribing after cancellation does not trigger a second platform commission. Earnings remain pending until payment settlement and payout eligibility checks. Earnings are not guaranteed, and real monetisation requires age eligibility, identity, payment and legal checks. Ads and boosted posts must be labelled clearly; boosting does not guarantee reach.</p></div></div><div className="preview-disclaimer"><strong>About this release</strong><p>Grootplus is an interactive product preview. Posts, follows, gifts, subscriptions and messages are stored only in this browser session. No real accounts or shared content are available yet.</p></div></div>}
        </main>
      </div>

      <nav className="mobile-dock">{[{label:"Home" as Section,icon:Home},{label:"Videos" as Section,icon:Video},{label:"People" as Section,icon:Users},{label:"Jobs" as Section,icon:BriefcaseBusiness},{label:"Messages" as Section,icon:MessageCircle},{label:"Profile" as Section,icon:UserRound}].map(({label,icon:Icon}) => <button key={label} className={section === label ? "dock-active" : ""} onClick={() => choose(label)}><Icon size={19}/><span>{label}</span></button>)}</nav>

      {giftTarget && <div className="modal-backdrop" onClick={() => setGiftTarget(null)}><div className="gift-modal" onClick={event => event.stopPropagation()}><div className="card-title-row"><div><h2>Send a gift</h2><p>To {giftTarget.recipient} · demo only</p></div><button className="icon-button" onClick={() => setGiftTarget(null)}><X size={18}/></button></div><div className="gift-grid">{giftItems.map(item => <button className="gift-option" key={item.name} onClick={() => sendGift(item)}><strong>{item.emoji}</strong><span>{item.name}</span><small>{giftPriceLabel(item)}</small></button>)}</div><p className="muted-note">Grootplus gift commission: 0%. No payment is collected in this preview.</p></div></div>}
    </div>
  );
}

function PostCard({ post, liked, setLiked, saved, setSaved, openComments, setOpenComments, setGiftTarget, setNotice, isOwn, boostPost, boostedPosts }: {
  post: Post; liked: number[]; setLiked: (value: number[] | ((current: number[]) => number[])) => void;
  saved: number[]; setSaved: (value: number[] | ((current: number[]) => number[])) => void;
  openComments: number | null; setOpenComments: (value: number | null) => void;
  setGiftTarget: (value: { postId: number; recipient: string } | null) => void; setNotice: (value: string) => void;
  isOwn: boolean; boostPost: (id: number) => void; boostedPosts: number[];
}) {
  const isLiked = liked.includes(post.id);
  const isSaved = saved.includes(post.id);
  return <article className={"post-card"+(boostedPosts.includes(post.id)?" post-boosted":"")}><div className="post-header"><Avatar initials={post.initials} color={post.color}/><div className="post-author"><strong>{post.author} <AccountTick level={post.verification || "none"}/> <span className="demo-label">DEMO</span></strong><span>{post.role}</span></div><span className="post-time">{boostedPosts.includes(post.id) ? "BOOSTED · DEMO" : "Sample post"}</span><button className="more-button" aria-label="Post options" onClick={() => setNotice("This is a fictional demo post. Reporting tools will be added before real accounts launch.")}><MoreHorizontal size={19}/></button></div><p className="post-body">{post.body}</p><div className="post-tag"># {post.tag.toLowerCase()}</div><div className="post-actions"><button className={isLiked ? "post-action is-liked" : "post-action"} onClick={() => setLiked(current => isLiked ? current.filter(id => id !== post.id) : [...current, post.id])}><ThumbsUp size={16}/>{post.likes + (isLiked ? 1 : 0)} <span>Appreciate</span></button><button className="post-action" onClick={() => setOpenComments(openComments === post.id ? null : post.id)}><MessageCircle size={16}/>{post.comments} <span>Comments</span></button><button className={isSaved ? "post-action is-saved" : "post-action save-action"} onClick={() => setSaved(current => isSaved ? current.filter(id => id !== post.id) : [...current, post.id])}><Bookmark size={16}/><span>{isSaved ? "Saved" : "Save"}</span></button>{isOwn && <button className="post-action" onClick={() => boostPost(post.id)}><ArrowUpRight size={15}/><span>{boostedPosts.includes(post.id) ? "Boost preview" : "Boost"}</span></button>}</div>{openComments === post.id && <div className="comment-preview"><strong>Comments · Sample discussion</strong><div className="comment-line"><Avatar initials="GS" color="mint" small/><span><b>Groot Sprout</b> This is thoughtful. Thanks for sharing!</span><button onClick={() => setGiftTarget({ postId: post.id, recipient: "Groot Sprout" })}>Gift</button></div><div className="comment-line"><Avatar initials="GB" color="peach" small/><span><b>Groot Branch</b> Looking forward to seeing where this goes.</span><button onClick={() => setGiftTarget({ postId: post.id, recipient: "Groot Branch" })}>Gift</button></div><button className="comment-gift-link" onClick={() => setGiftTarget({ postId: post.id, recipient: post.author })}><Gift size={14}/> Send a gift to {post.author}</button><small className="muted-note">Fictional comments. Gifts are simulated and carry 0% Grootplus commission.</small></div>}</article>;
}

export default App;