import { useEffect, useMemo, useState } from "react";
import {
  Bell, Bookmark, BriefcaseBusiness, CalendarDays, ChevronDown,
  Home, MessageCircle, MoreHorizontal, Plus, Search, Send, Sparkles,
  ThumbsUp, Users, X, Menu, ArrowUpRight, Hash, Globe2, Moon, Sun,
  Settings, UserRound, Inbox, ShieldCheck, HelpCircle, Paperclip,
  Smile, Clock3, MapPin, Filter, ChevronRight,
  Mail, AtSign, Lock, Eye, CalendarCheck, BookmarkCheck, Video
} from "lucide-react";

type Section = "Home" | "Discover" | "Videos" | "People" | "Messages" | "Communities" | "Events" | "Opportunities" | "Saved" | "Notifications" | "Profile" | "Settings" | "Help";
type Post = {
  id: number; name: string; handle: string; initials: string; role: string;
  time: string; body: string; tag: string; likes: number; comments: number; color: string;
};
type Chat = { id: number; name: string; initials: string; color: string; preview: string; time: string; unread: number; messages: { from: "them" | "you"; text: string; time: string }[] };

const initialPosts: Post[] = [
  { id: 1, name: "Tadala Banda", handle: "@tadalab", initials: "TB", role: "Product designer · Lilongwe", time: "24 min ago", body: "Good ideas become meaningful when we build them together. I’m exploring how local communities can use technology to solve everyday problems. What are you working on this week?", tag: "Technology", likes: 28, comments: 8, color: "lavender" },
  { id: 2, name: "Mphatso Nkhoma", handle: "@mphatso.n", initials: "MN", role: "Community builder · Blantyre", time: "1 hr ago", body: "We’re putting together a small creative meetup for designers, developers and curious minds. The goal is simple: share what you know, meet new people and leave with fresh ideas.", tag: "Community", likes: 46, comments: 12, color: "peach" },
  { id: 3, name: "Chisomo Phiri", handle: "@chisomop", initials: "CP", role: "Founder · Zomba", time: "3 hrs ago", body: "A reminder for anyone building something: start with the problem, listen to the people experiencing it, then keep improving. Progress is built one thoughtful step at a time.", tag: "Ideas", likes: 19, comments: 4, color: "mint" }
];

const initialChats: Chat[] = [
  { id: 1, name: "Tadala Banda", initials: "TB", color: "lavender", preview: "That sounds like a great direction!", time: "9:42 AM", unread: 2, messages: [{ from: "them", text: "Hey! I saw your update about building community tools.", time: "9:31 AM" }, { from: "you", text: "Thanks, I'm exploring how we can make useful connections easier.", time: "9:35 AM" }, { from: "them", text: "That sounds like a great direction!", time: "9:42 AM" }] },
  { id: 2, name: "Mphatso Nkhoma", initials: "MN", color: "peach", preview: "I'll share the meetup details soon.", time: "Yesterday", unread: 0, messages: [{ from: "them", text: "I'll share the meetup details soon.", time: "Yesterday" }] },
  { id: 3, name: "Chisomo Phiri", initials: "CP", color: "mint", preview: "Appreciate the encouragement.", time: "Mon", unread: 0, messages: [{ from: "you", text: "Keep building. Small steps matter.", time: "Mon" }, { from: "them", text: "Appreciate the encouragement.", time: "Mon" }] }
];

const navGroups: { title: string; items: { label: Section; icon: typeof Home }[] }[] = [
  { title: "YOUR SPACE", items: [{ label: "Home", icon: Home }, { label: "Messages", icon: MessageCircle }] },
  { title: "BUILD TOGETHER", items: [{ label: "Communities", icon: Users }, { label: "Events", icon: CalendarDays }, { label: "Opportunities", icon: BriefcaseBusiness }] },
  { title: "YOUR ACTIVITY", items: [{ label: "Saved", icon: Bookmark }, { label: "Notifications", icon: Bell }] },
  { title: "ACCOUNT", items: [{ label: "Profile", icon: UserRound }, { label: "Settings", icon: Settings }, { label: "Help", icon: HelpCircle }] }
];

const events = [
  { title: "Creative Connect Malawi", type: "Community meetup", date: "18 Dec 2026", place: "Lilongwe", detail: "A relaxed space for designers, developers and creative thinkers to exchange ideas.", tag: "Community" },
  { title: "Build for Good Workshop", type: "Workshop", date: "09 Jan 2027", place: "Blantyre", detail: "Explore practical ways to design digital tools around everyday community needs.", tag: "Technology" },
  { title: "Founders & Ideas Roundtable", type: "Networking", date: "22 Jan 2027", place: "Online", detail: "An open conversation about starting small, learning fast and building sustainably.", tag: "Business" }
];
const opportunities = [
  { title: "Junior Product Design Challenge", org: "Open Creative Network", kind: "Challenge", deadline: "20 Dec 2026", place: "Remote", detail: "Build a simple concept that makes a local service easier to access." },
  { title: "Community Tech Volunteer", org: "Digital Skills Circle", kind: "Volunteering", deadline: "05 Jan 2027", place: "Malawi", detail: "Help plan beginner-friendly digital learning sessions in your community." },
  { title: "Youth Innovation Showcase", org: "Ideas Lab", kind: "Showcase", deadline: "15 Jan 2027", place: "Online", detail: "Present an early-stage idea and receive constructive feedback." }
];
const communities = [
  { name: "Creative minds", category: "Design · Art · Ideas", members: "1.2k", icon: "✳", color: "violet", description: "A welcoming place for people who make, imagine and experiment." },
  { name: "Tech & innovation", category: "Technology · Startups", members: "860", icon: "⌘", color: "green", description: "Explore technology, share what you learn and solve problems together." },
  { name: "Founders circle", category: "Business · Growth", members: "540", icon: "◎", color: "amber", description: "A peer space for early ideas, lessons and thoughtful collaboration." }
];

function Mark() { return <div className="brand-mark" aria-label="Groot Plus mark"><span>G</span><i>✦</i></div>; }
function Avatar({ initials, color = "blue", small = false }: { initials: string; color?: string; small?: boolean }) {
  return <div className={"avatar " + color + (small ? " avatar-small" : "")}>{initials}</div>;
}
function App() {
  const [section, setSection] = useState<Section>("Home");
  const [posts, setPosts] = useState(initialPosts);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [liked, setLiked] = useState<number[]>([]);
  const [saved, setSaved] = useState<number[]>([]);
  const [notice, setNotice] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("groot-plus-theme") === "dark");
  const [chats, setChats] = useState(initialChats);
  const [activeChat, setActiveChat] = useState(1);
  const [messageDraft, setMessageDraft] = useState("");
  const [chatSearch, setChatSearch] = useState("");
  const [joined, setJoined] = useState<string[]>([]);
  const [going, setGoing] = useState<string[]>([]);
  const [followed, setFollowed] = useState<string[]>([]);
  const [settingsTab, setSettingsTab] = useState("Account");
  const [profileTab, setProfileTab] = useState("Posts");

  useEffect(() => { localStorage.setItem("groot-plus-theme", darkMode ? "dark" : "light"); }, [darkMode]);

  const visiblePosts = useMemo(() => posts.filter((post) =>
    [post.name, post.body, post.tag, post.role].join(" ").toLowerCase().includes(query.toLowerCase())
  ), [posts, query]);
  const activeConversation = chats.find(chat => chat.id === activeChat) || chats[0];
  const filteredChats = chats.filter(chat => chat.name.toLowerCase().includes(chatSearch.toLowerCase()));
  const savedPosts = posts.filter(post => saved.includes(post.id));

  function choose(next: Section) { setSection(next); setMobileMenu(false); setNotice(""); }
  function publish() {
    if (!draft.trim()) return;
    setPosts([{ id: Date.now(), name: "Chimwemwe Chimtengo", handle: "@chimwemwe", initials: "CC", role: "Your profile · Demo", time: "Just now", body: draft.trim(), tag: "Community", likes: 0, comments: 0, color: "blue" }, ...posts]);
    setDraft(""); setSection("Home"); setNotice("Your update has been added to this browser preview.");
  }
  function sendMessage() {
    if (!messageDraft.trim()) return;
    setChats(current => current.map(chat => chat.id === activeChat ? { ...chat, preview: messageDraft.trim(), time: "Now", messages: [...chat.messages, { from: "you", text: messageDraft.trim(), time: "Now" }] } : chat));
    setMessageDraft("");
    setNotice("Demo message added locally. It has not been sent to another person.");
  }
  function toggleSaved(id: number) { setSaved(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]); }
  function pageTitle() {
    const titles: Record<Section, string> = { Home: "Your space to grow.", Discover: "Discover what’s possible.", Videos: "Ideas in motion.", People: "Meet your community.", Messages: "Your conversations.", Communities: "Find your people.", Events: "Make moments matter.", Opportunities: "Open doors to what’s next.", Saved: "Your saved collection.", Notifications: "Stay in the loop.", Profile: "Your profile.", Settings: "Make it yours.", Help: "How can we help?" };
    return titles[section];
  }
  function pageSubtitle() {
    const subtitles: Record<Section, string> = { Home: "Ideas, people and possibilities — all in one place.", Discover: "Explore people, ideas and spaces worth knowing.", Videos: "Watch stories, ideas and creative moments.", People: "Find people, follow their work and make meaningful connections.", Messages: "Keep meaningful conversations in one place.", Communities: "Find your people. Build something together.", Events: "Discover gatherings, workshops and shared experiences.", Opportunities: "Find challenges, learning and ways to contribute.", Saved: "Keep useful posts and ideas close at hand.", Notifications: "A quick view of what’s happening around you.", Profile: "A snapshot of what you’re building and sharing.", Settings: "Control your preferences and account experience.", Help: "Guidance for using Groot Plus." };
    return subtitles[section];
  }

  return (
    <div className={"app-shell" + (darkMode ? " dark-mode" : "")}>
      <header className="topbar"><div className="topbar-inner">
        <button className="mobile-menu icon-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle navigation"><Menu size={21}/></button>
        <button className="brand" onClick={() => choose("Home")} aria-label="Groot Plus home"><Mark/><span className="brand-name">Groot<span>plus</span></span></button>
        <label className="searchbox"><Search size={17}/><input value={query} onChange={e => { setQuery(e.target.value); if (e.target.value) setSection("Home"); }} placeholder="Search people, ideas and communities"/><kbd>⌘ K</kbd></label>
        <div className="top-actions">
          <button className="icon-button notification-button" aria-label="Notifications" onClick={() => choose("Notifications")}><Bell size={19}/><b/></button>
          <button className="top-profile" onClick={() => choose("Profile")}><Avatar initials="CC" small/><span>Chimwemwe</span><ChevronDown size={15}/></button>
        </div>
      </div></header>

      {notice && <div className="toast"><Sparkles size={16}/><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss"><X size={15}/></button></div>}

      <div className="layout">
        <aside className={"sidebar" + (mobileMenu ? " sidebar-open" : "")}>
          <button className="sidebar-profile" onClick={() => choose("Profile")}><Avatar initials="CC" color="blue"/><span className="sidebar-profile-copy"><strong>Chimwemwe Chimtengo</strong><small>@chimwemwe · Creative mind</small><small>Building ideas and possibilities</small></span><ChevronRight size={16}/></button>
          {navGroups.map(group => <div className="nav-group" key={group.title}><div className="sidebar-label">{group.title}</div><nav className="main-nav">
            {group.items.map(({ label, icon: Icon }) => <button key={label} className={section === label ? "nav-item active" : "nav-item"} onClick={() => choose(label)}><Icon size={18}/><span>{label}</span>{label === "Messages" && <em>2</em>}</button>)}
          </nav></div>)}
          <div className="sidebar-divider"/>
          <button className="theme-toggle" onClick={() => setDarkMode(!darkMode)} aria-pressed={darkMode}><span className="theme-toggle-icon">{darkMode ? <Sun size={16}/> : <Moon size={16}/>}</span><span>{darkMode ? "Light mode" : "Dark mode"}</span><span className={"theme-switch" + (darkMode ? " on" : "")}><i/></span></button>
          <div className="sidebar-bottom"><div className="upgrade-card"><div className="upgrade-icon"><Sparkles size={17}/></div><strong>Make more happen.</strong><p>Your next opportunity could start with a connection.</p><button onClick={() => choose("Opportunities")}>Explore opportunities <ArrowUpRight size={14}/></button></div><div className="sidebar-foot">About · Guidelines · Privacy<br/>© 2026 Groot Plus</div></div>
        </aside>

        <main className="feed-column">
          <div className="page-heading"><div><div className="eyebrow">YOUR WORLD, OPEN</div><h1>{pageTitle()}</h1><p>{pageSubtitle()}</p></div><button className="round-action" onClick={() => choose("Settings")} aria-label="Preferences"><Globe2 size={18}/></button></div>

          {section === "Home" && <>
            <div className="welcome-banner"><div className="banner-copy"><span className="banner-kicker"><Sparkles size={14}/> A PLACE FOR WHAT'S NEXT</span><h2>Big things begin<br/>with <span>connections.</span></h2><p>Share what you’re creating, find your community and open the door to new possibilities.</p><button onClick={() => document.getElementById("composer")?.focus()}>Share an update <ArrowUpRight size={16}/></button></div><div className="orbit-art" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orbit-core"><Mark/></div><span className="orbit-dot dot-a"/><span className="orbit-dot dot-b"/><span className="orbit-dot dot-c"/></div></div>
            <section className="composer-card"><div className="composer-top"><Avatar initials="CC"/><textarea id="composer" value={draft} onChange={e => setDraft(e.target.value)} placeholder="What would you like to share with your community?" rows={2}/></div><div className="composer-bottom"><span><Globe2 size={14}/> Share with the community · Demo</span><button className="primary-button" onClick={publish} disabled={!draft.trim()}><Send size={15}/> Publish</button></div></section>
            <div className="feed-toolbar"><div className="feed-tabs"><button className="selected">For you</button><button onClick={() => setNotice("A personalised following feed will be enabled with member accounts.")}>Following</button><button onClick={() => setNotice("Trending topics will appear when live community activity is available.")}>Trending</button></div><button className="filter-button" onClick={() => setQuery("")}><Filter size={13}/> Clear search</button></div>
            <PostList posts={visiblePosts} liked={liked} setLiked={setLiked} saved={saved} toggleSaved={toggleSaved} setNotice={setNotice}/>
          </>}

          {section === "Discover" && <><div className="discover-search"><Search size={18}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search posts, topics and people"/><button onClick={() => setQuery("")}>Clear</button></div><div className="section-heading-row"><h2>Explore ideas</h2><span>Curated demo content</span></div><div className="topic-grid">{["Technology","Creative work","Entrepreneurship","Learning","Community","Design"].map((topic,i) => <button key={topic} className="topic-card" onClick={() => setQuery(topic)}><span className={"topic-mark topic-" + i}><Hash size={17}/></span><strong>{topic}</strong><small>Explore conversations <ChevronRight size={12}/></small></button>)}</div><div className="section-heading-row"><h2>People to discover</h2><span>Sample profiles</span></div><div className="people-list">{initialPosts.map(person => <div className="person-row" key={person.id}><Avatar initials={person.initials} color={person.color}/><div><strong>{person.name}</strong><span>{person.role}</span></div><button className="outline-button compact" onClick={() => setFollowed(current => current.includes(person.handle) ? current.filter(x => x !== person.handle) : [...current,person.handle])}>{followed.includes(person.handle) ? "Following" : "Follow"}</button></div>)}</div><div className="section-heading-row"><h2>Recent conversations</h2><span>{visiblePosts.length} posts</span></div><PostList posts={visiblePosts} liked={liked} setLiked={setLiked} saved={saved} toggleSaved={toggleSaved} setNotice={setNotice}/></>}

          {section === "Videos" && <><div className="section-intro"><div className="section-symbol"><Video/></div><div><strong>Watch and get inspired</strong><p>Video discovery is being prepared. These are preview topics, not playable community uploads.</p></div></div><div className="video-preview-grid"><article className="video-preview-card"><div className="video-placeholder"><Video size={28}/><span>CREATIVE SPOTLIGHT</span></div><strong>Ideas worth sharing</strong><small>Short stories from creative minds · Preview</small></article><article className="video-preview-card"><div className="video-placeholder video-placeholder-alt"><Sparkles size={28}/><span>LEARN TOGETHER</span></div><strong>Learning in motion</strong><small>Skills, experiments and useful lessons · Preview</small></article></div></>}

          {section === "People" && <><div className="section-intro"><div className="section-symbol"><Users/></div><div><strong>People make possibilities happen</strong><p>Explore sample profiles and discover people by their interests.</p></div></div><div className="people-list">{initialPosts.map(person => <div className="person-row" key={person.id}><Avatar initials={person.initials} color={person.color}/><div><strong>{person.name}</strong><span>{person.role}</span></div><button className="outline-button compact" onClick={() => setFollowed(current => current.includes(person.handle) ? current.filter(x => x !== person.handle) : [...current,person.handle])}>{followed.includes(person.handle) ? "Following" : "Follow"}</button></div>)}</div></>}

          {section === "Messages" && <div className="messages-panel"><div className="chat-list"><div className="chat-list-head"><h2>Inbox</h2><button className="round-action small-round" onClick={() => setNotice("New conversations will be available after secure accounts and messaging are connected.")}><Plus size={16}/></button></div><label className="chat-search"><Search size={15}/><input value={chatSearch} onChange={e => setChatSearch(e.target.value)} placeholder="Search messages"/></label>{filteredChats.map(chat => <button key={chat.id} className={"chat-preview" + (activeChat === chat.id ? " chat-active" : "")} onClick={() => setActiveChat(chat.id)}><Avatar initials={chat.initials} color={chat.color}/><span className="chat-preview-copy"><strong>{chat.name}</strong><small>{chat.preview}</small></span><span className="chat-meta"><small>{chat.time}</small>{chat.unread > 0 && <b>{chat.unread}</b>}</span></button>)}</div><div className="chat-thread"><div className="thread-head"><Avatar initials={activeConversation.initials} color={activeConversation.color}/><div><strong>{activeConversation.name}</strong><span><i/> Demo conversation</span></div><button className="more-button" onClick={() => setNotice("Conversation details and safety controls will be available with the messaging service.")}><MoreHorizontal/></button></div><div className="thread-safety"><ShieldCheck size={14}/> Sample conversation. Messages stay in this browser preview and are not delivered.</div><div className="message-history">{activeConversation.messages.map((message,index) => <div key={index} className={"message-row " + message.from}><div className="message-bubble">{message.text}<small>{message.time}</small></div></div>)}</div><div className="message-compose"><button className="icon-button" onClick={() => setNotice("Attachments are not enabled in this preview.")} aria-label="Attach file"><Paperclip size={17}/></button><input value={messageDraft} onChange={e => setMessageDraft(e.target.value)} onKeyDown={e => { if(e.key === "Enter") sendMessage(); }} placeholder="Write a demo message..."/><button className="icon-button" onClick={() => setNotice("Emoji picker will be available in a later release.")} aria-label="Emoji"><Smile size={17}/></button><button className="primary-button send-button" onClick={sendMessage} disabled={!messageDraft.trim()}><Send size={15}/></button></div></div></div>}

          {section === "Communities" && <><div className="section-intro"><div className="section-symbol"><Users/></div><div><strong>Spaces for shared interests</strong><p>Explore sample communities. Joining is a local preview action until accounts and moderation are connected.</p></div><button className="primary-button intro-action" onClick={() => setNotice("Community creation needs member accounts, moderation and reporting tools.")}><Plus size={14}/> Create</button></div><div className="community-grid">{communities.map(community => <article className="community-card" key={community.name}><div className={"community-large-icon " + community.color}>{community.icon}</div><div className="community-card-type">{community.category}</div><h3>{community.name}</h3><p>{community.description}</p><div className="community-card-foot"><span><Users size={13}/> {community.members} members</span><button className="outline-button compact" onClick={() => setJoined(current => current.includes(community.name) ? current.filter(x => x !== community.name) : [...current,community.name])}>{joined.includes(community.name) ? "Joined" : "Join"}</button></div></article>)}</div></>}

          {section === "Events" && <><div className="section-intro"><div className="section-symbol"><CalendarDays/></div><div><strong>Meet, learn and share</strong><p>Example event listings for the product preview. Dates and organisers are sample content.</p></div></div><div className="listing-list">{events.map(event => <article className="listing-card" key={event.title}><div className="date-tile"><strong>{event.date.split(" ")[0]}</strong><span>{event.date.split(" ")[1]?.slice(0,3)}</span></div><div className="listing-main"><span className="listing-kicker">{event.type} · {event.tag}</span><h3>{event.title}</h3><p>{event.detail}</p><div className="listing-meta"><span><CalendarCheck size={13}/> {event.date}</span><span><MapPin size={13}/> {event.place}</span></div></div><button className="outline-button compact" onClick={() => setGoing(current => current.includes(event.title) ? current.filter(x => x !== event.title) : [...current,event.title])}>{going.includes(event.title) ? "Interested" : "I'm interested"}</button></article>)}</div></>}

          {section === "Opportunities" && <><div className="section-intro"><div className="section-symbol"><BriefcaseBusiness/></div><div><strong>Make your next move</strong><p>Discover sample challenges, volunteer roles and showcases. Verify real opportunities before applying.</p></div></div><div className="listing-list">{opportunities.map(item => <article className="opportunity-listing" key={item.title}><div className="opportunity-icon"><BriefcaseBusiness size={19}/></div><div className="listing-main"><span className="listing-kicker">{item.kind} · {item.org}</span><h3>{item.title}</h3><p>{item.detail}</p><div className="listing-meta"><span><Clock3 size={13}/> Deadline: {item.deadline}</span><span><MapPin size={13}/> {item.place}</span></div></div><button className="outline-button compact" onClick={() => setNotice("This is a sample listing. Applications will be enabled after verification and backend setup.")}>View details</button></article>)}</div></>}

          {section === "Saved" && <>{savedPosts.length ? <PostList posts={savedPosts} liked={liked} setLiked={setLiked} saved={saved} toggleSaved={toggleSaved} setNotice={setNotice}/> : <EmptyState icon={<BookmarkCheck/>} title="Nothing saved yet" text="Save posts from your feed and they’ll be collected here." action={() => choose("Home")} actionLabel="Explore the feed"/>}</>}

          {section === "Notifications" && <div className="notification-list"><div className="notification-toolbar"><span>Recent activity · Sample notifications</span><button onClick={() => setNotice("Notifications are sample data in this preview.")}>Mark all as read</button></div>{[{icon:<ThumbsUp/>,title:"Tadala Banda appreciated your idea",detail:"Your community technology update received a reaction.",time:"24 min ago"},{icon:<Users/>,title:"Creative minds is growing",detail:"There are new discussions in this suggested community.",time:"2 hrs ago"},{icon:<CalendarDays/>,title:"Creative Connect Malawi",detail:"A sample event is coming up on 18 December.",time:"Yesterday"},{icon:<BriefcaseBusiness/>,title:"A new opportunity was added",detail:"Explore the Youth Innovation Showcase sample listing.",time:"2 days ago"}].map((item,index) => <div className="notification-item" key={index}><div className="notification-icon">{item.icon}</div><div><strong>{item.title}</strong><p>{item.detail}</p><small>{item.time}</small></div><span className="unread-dot"/></div>)}</div>}

          {section === "Profile" && <><div className="profile-hero"><div className="profile-cover large-cover"/><div className="profile-hero-main"><Avatar initials="CC" color="blue"/><div className="profile-identity"><h2>Chimwemwe Chimtengo</h2><span>@chimwemwe · Creative mind</span><p>Building ideas at the intersection of creativity, technology and possibility.</p></div><button className="outline-button compact" onClick={() => choose("Settings")}>Edit profile</button></div><div className="profile-stat-row"><div><strong>{posts.filter(p => p.name === "Chimwemwe Chimtengo").length}</strong><span>Posts in preview</span></div><div><strong>{joined.length}</strong><span>Communities joined</span></div><div><strong>{saved.length}</strong><span>Saved items</span></div></div></div><div className="profile-tabs">{["Posts","About","Activity"].map(tab => <button className={profileTab === tab ? "selected" : ""} key={tab} onClick={() => setProfileTab(tab)}>{tab}</button>)}</div>{profileTab === "Posts" ? <PostList posts={posts.filter(p => p.name === "Chimwemwe Chimtengo")} liked={liked} setLiked={setLiked} saved={saved} toggleSaved={toggleSaved} setNotice={setNotice}/> : <div className="settings-card"><h3>{profileTab === "About" ? "About this profile" : "Recent activity"}</h3><p>{profileTab === "About" ? "This is a preview profile. Add a bio, interests and links after secure account setup is available." : "Your likes, saves and community activity are stored only in this browser preview."}</p></div>}</>}

          {section === "Settings" && <div className="settings-layout"><div className="settings-tabs">{["Account","Privacy","Appearance","Notifications"].map(tab => <button className={settingsTab === tab ? "selected" : ""} key={tab} onClick={() => setSettingsTab(tab)}>{tab === "Account" ? <UserRound/> : tab === "Privacy" ? <Lock/> : tab === "Appearance" ? <Eye/> : <Bell/>}{tab}</button>)}</div><div className="settings-card"><h2>{settingsTab} settings</h2><p>{settingsTab === "Account" ? "Manage the profile details connected to your account." : settingsTab === "Privacy" ? "Privacy controls will be available before real member accounts launch." : settingsTab === "Appearance" ? "Choose how Groot Plus looks on this device." : "Choose which updates you would like to receive."}</p>{settingsTab === "Account" && <><SettingRow icon={<Mail/>} title="Email address" detail="Not connected in preview"/><SettingRow icon={<AtSign/>} title="Username" detail="@chimwemwe · Preview only"/><SettingRow icon={<Lock/>} title="Password and security" detail="Secure sign-in will be configured with authentication"/></>}{settingsTab === "Privacy" && <><SettingRow icon={<Eye/>} title="Profile visibility" detail="Privacy settings are not active in this demo"/><SettingRow icon={<ShieldCheck/>} title="Blocked accounts and reports" detail="Safety tools must be enabled before public messaging"/></>}{settingsTab === "Appearance" && <div className="setting-toggle-row"><div><strong>Dark appearance</strong><span>Use a darker colour theme on this device.</span></div><button className={"theme-switch-button" + (darkMode ? " enabled" : "")} onClick={() => setDarkMode(!darkMode)}>{darkMode ? "On" : "Off"}</button></div>}{settingsTab === "Notifications" && <><SettingRow icon={<Bell/>} title="Activity updates" detail="Notification preferences are preview-only"/><SettingRow icon={<Mail/>} title="Email updates" detail="Email delivery is not connected"/></>}</div></div>}

          {section === "Help" && <div className="help-list"><div className="help-card"><HelpCircle/><div><h3>Getting started</h3><p>Explore the feed, discover communities and browse sample events and opportunities.</p></div></div><div className="help-card"><ShieldCheck/><div><h3>Safety and privacy</h3><p>Do not share sensitive personal information in this public preview. Reporting, blocking and moderation need to be completed before launch.</p></div></div><div className="help-card"><Mail/><div><h3>Contact and feedback</h3><p>Support channels will be published when the service is ready for public use.</p></div></div><div className="preview-disclaimer"><strong>About this release</strong><p>Groot Plus is currently a frontend prototype. Sample profiles, conversations, events and opportunities are illustrative only. There are no live member accounts, remote messages or shared posts yet.</p></div></div>}
        </main>

        <aside className="right-column"><section className="side-card profile-card"><div className="profile-cover"><div className="cover-shape"/></div><Avatar initials="CC" color="blue"/><div className="profile-info"><strong>Chimwemwe Chimtengo</strong><span>Creative mind · Building possibilities</span></div><div className="profile-stats"><div><strong>{posts.length}</strong><span>Updates</span></div><div><strong>{joined.length}</strong><span>Communities</span></div><div><strong>{saved.length}</strong><span>Saved</span></div></div><button className="outline-button" onClick={() => choose("Profile")}>View your profile</button></section><section className="side-card"><div className="side-card-heading"><h3>Suggested communities</h3><button onClick={() => choose("Communities")}>See all</button></div>{communities.slice(0,2).map(c => <div className="suggestion" key={c.name}><div className={"suggestion-icon " + c.color}>{c.icon}</div><div><strong>{c.name}</strong><span>{c.category}</span><small>{c.members} members</small></div><button className="join-button" onClick={() => setJoined(current => current.includes(c.name) ? current.filter(x => x !== c.name) : [...current,c.name])}>{joined.includes(c.name) ? "Joined" : "Join"}</button></div>)}</section><section className="side-card opportunity-card"><div className="opportunity-icon"><BriefcaseBusiness size={18}/></div><div className="side-card-heading"><h3>Open doors</h3><span className="live-dot">Preview</span></div><p>Opportunities, events and collaborations designed to help good ideas move forward.</p><button onClick={() => choose("Opportunities")}>Explore opportunities <ArrowUpRight size={15}/></button></section><div className="right-footer">Made for possibility. <span>Groot Plus</span></div></aside>
      </div>
      <nav className="mobile-dock">{[{label:"Home" as Section,icon:Home},{label:"Videos" as Section,icon:Video},{label:"People" as Section,icon:Users},{label:"Messages" as Section,icon:MessageCircle},{label:"Profile" as Section,icon:UserRound}].map(({label,icon:Icon}) => <button key={label} className={section === label ? "dock-active" : ""} onClick={() => choose(label)}><Icon size={19}/><span>{label}</span></button>)}</nav>
    </div>
  );
}

function PostList({ posts, liked, setLiked, saved, toggleSaved, setNotice }: { posts: Post[]; liked: number[]; setLiked: (value: number[] | ((current: number[]) => number[])) => void; saved: number[]; toggleSaved: (id: number) => void; setNotice: (message: string) => void }) {
  if (!posts.length) return <EmptyState icon={<Inbox/>} title="Nothing here yet" text="When you share an update, it will appear here."/>;
  return <div className="post-list">{posts.map(post => <article className="post-card" key={post.id}><div className="post-header"><Avatar initials={post.initials} color={post.color}/><div className="post-author"><strong>{post.name}</strong><span>{post.role}</span></div><span className="post-time">{post.time}</span><button className="more-button" aria-label="Post options" onClick={() => setNotice("Post reporting and moderation controls will be available before public launch.")}><MoreHorizontal size={20}/></button></div><p className="post-body">{post.body}</p><div className="post-tag"><Hash size={13}/>{post.tag.toLowerCase()}</div><div className="post-actions"><button className={liked.includes(post.id) ? "post-action is-liked" : "post-action"} onClick={() => setLiked(current => current.includes(post.id) ? current.filter(id => id !== post.id) : [...current,post.id])}><ThumbsUp size={16}/>{post.likes + (liked.includes(post.id) ? 1 : 0)} <span>Appreciate</span></button><button className="post-action" onClick={() => setNotice("Comments will be enabled with the secure community backend.")}><MessageCircle size={16}/>{post.comments} <span>Comments</span></button><button className={saved.includes(post.id) ? "post-action is-saved" : "post-action save-action"} onClick={() => toggleSaved(post.id)}><Bookmark size={16}/><span>{saved.includes(post.id) ? "Saved" : "Save"}</span></button></div></article>)}</div>;
}
function EmptyState({ icon, title, text, action, actionLabel }: { icon: React.ReactNode; title: string; text: string; action?: () => void; actionLabel?: string }) {
  return <div className="empty-state">{icon}<strong>{title}</strong><p>{text}</p>{action && <button className="outline-button compact" onClick={action}>{actionLabel}</button>}</div>;
}
function SettingRow({ icon, title, detail }: { icon: React.ReactNode; title: string; detail: string }) {
  return <div className="setting-row"><span>{icon}</span><div><strong>{title}</strong><small>{detail}</small></div><ChevronRight size={16}/></div>;
}
export default App;