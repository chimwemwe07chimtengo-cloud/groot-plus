import { useEffect, useMemo, useState } from "react";
import {
  Bell, Bookmark, BriefcaseBusiness, CalendarDays, ChevronDown, Compass,
  Home, MessageCircle, MoreHorizontal, Plus, Search, Send, Sparkles,
  ThumbsUp, Users, X, Menu, ArrowUpRight, Hash, Globe2, Moon, Sun
} from "lucide-react";

type Section = "Home" | "Discover" | "Communities" | "Events" | "Opportunities";
type Post = {
  id: number; name: string; handle: string; initials: string; role: string;
  time: string; body: string; tag: string; likes: number; comments: number;
  color: string;
};

const initialPosts: Post[] = [
  {
    id: 1, name: "Tadala Banda", handle: "@tadalab", initials: "TB",
    role: "Product designer · Lilongwe", time: "24 min ago",
    body: "Good ideas become meaningful when we build them together. I’m exploring how local communities can use technology to solve everyday problems. What are you working on this week?",
    tag: "Technology", likes: 28, comments: 8, color: "lavender"
  },
  {
    id: 2, name: "Mphatso Nkhoma", handle: "@mphatso.n", initials: "MN",
    role: "Community builder · Blantyre", time: "1 hr ago",
    body: "We’re putting together a small creative meetup for designers, developers and curious minds. The goal is simple: share what you know, meet new people and leave with fresh ideas.",
    tag: "Community", likes: 46, comments: 12, color: "peach"
  },
  {
    id: 3, name: "Chisomo Phiri", handle: "@chisomop", initials: "CP",
    role: "Founder · Zomba", time: "3 hrs ago",
    body: "A reminder for anyone building something: start with the problem, listen to the people experiencing it, then keep improving. Progress is built one thoughtful step at a time.",
    tag: "Ideas", likes: 19, comments: 4, color: "mint"
  }
];

const navItems: { label: Section; icon: typeof Home }[] = [
  { label: "Home", icon: Home },
  { label: "Discover", icon: Compass },
  { label: "Communities", icon: Users },
  { label: "Events", icon: CalendarDays },
  { label: "Opportunities", icon: BriefcaseBusiness },
];

function Mark() {
  return <div className="brand-mark" aria-label="Groot Plus mark"><span>G</span><i>✦</i></div>;
}

function Avatar({ initials, color = "blue", small = false }: { initials: string; color?: string; small?: boolean }) {
  return <div className={`avatar ${color} ${small ? "avatar-small" : ""}`}>{initials}</div>;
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

  useEffect(() => {
    localStorage.setItem("groot-plus-theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  const visiblePosts = useMemo(() => posts.filter((post) =>
    [post.name, post.body, post.tag, post.role].join(" ").toLowerCase().includes(query.toLowerCase())
  ), [posts, query]);

  function publish() {
    if (!draft.trim()) return;
    setPosts([{
      id: Date.now(), name: "You", handle: "@yourprofile", initials: "YO",
      role: "Member · Groot Plus", time: "Just now", body: draft.trim(),
      tag: "Community", likes: 0, comments: 0, color: "blue"
    }, ...posts]);
    setDraft("");
    setSection("Home");
    setNotice("Your update has been added to this local preview.");
    window.setTimeout(() => setNotice(""), 3200);
  }

  function choose(next: Section) {
    setSection(next);
    setMobileMenu(false);
  }

  return (
    <div className={`app-shell ${darkMode ? "dark-mode" : ""}`}>
      <header className="topbar">
        <div className="topbar-inner">
          <button className="mobile-menu icon-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle navigation"><Menu size={21}/></button>
          <button className="brand" onClick={() => choose("Home")} aria-label="Groot Plus home">
            <Mark /><span className="brand-name">groot<span>plus</span></span>
          </button>
          <label className="searchbox">
            <Search size={17} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search people, ideas and communities" />
            <kbd>⌘ K</kbd>
          </label>
          <div className="top-actions">
            <button className="icon-button notification-button" aria-label="Notifications" onClick={() => setNotice("You’re all caught up.")}><Bell size={19}/><b/></button>
            <button className="top-profile" onClick={() => setNotice("Profile settings will be available when accounts are connected.")}><Avatar initials="CC" small/><span>Chimwemwe</span><ChevronDown size={15}/></button>
          </div>
        </div>
      </header>

      {notice && <div className="toast"><Sparkles size={16}/>{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><X size={15}/></button></div>}

      <div className="layout">
        <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
          <div className="sidebar-label">YOUR SPACE</div>
          <nav className="main-nav">
            {navItems.map(({label, icon: Icon}) => (
              <button key={label} className={section === label ? "nav-item active" : "nav-item"} onClick={() => choose(label)}>
                <Icon size={19}/><span>{label}</span>{label === "Messages" && <em>2</em>}
              </button>
            ))}
          </nav>
          <div className="sidebar-divider"/>
          <div className="sidebar-label">YOUR COMMUNITIES <button aria-label="Add community" onClick={() => setNotice("Community creation is coming in a later build.")}><Plus size={15}/></button></div>
          <button className="community-link" onClick={() => choose("Communities")}><span className="community-icon violet">✳</span> Creative minds</button>
          <button className="community-link" onClick={() => choose("Communities")}><span className="community-icon amber">⌘</span> Tech & innovation</button>
          <button className="community-link" onClick={() => choose("Communities")}><span className="community-icon green">◎</span> Founders circle</button>
          <div className="sidebar-divider theme-divider"/>
          <button className="theme-toggle" onClick={() => setDarkMode(!darkMode)} aria-pressed={darkMode}><span className="theme-toggle-icon">{darkMode ? <Sun size={16}/> : <Moon size={16}/>}</span><span>{darkMode ? "Light mode" : "Dark mode"}</span><span className={`theme-switch ${darkMode ? "on" : ""}`}><i/></span></button>
          <div className="sidebar-bottom">
            <div className="upgrade-card"><div className="upgrade-icon"><Sparkles size={17}/></div><strong>Make more happen.</strong><p>Your next opportunity could start with a connection.</p><button onClick={() => setNotice("More features are being shaped for the next release.")}>Explore Groot Plus <ArrowUpRight size={14}/></button></div>
            <div className="sidebar-foot">About&nbsp; · &nbsp;Guidelines&nbsp; · &nbsp;Privacy<br/>© 2026 Groot Plus</div>
          </div>
        </aside>

        <main className="feed-column">
          <div className="page-heading">
            <div><div className="eyebrow">YOUR WORLD, OPEN</div><h1>{section === "Home" ? "Your space to grow." : section}</h1><p>{section === "Home" ? "Ideas, people and possibilities — all in one place." : section === "Discover" ? "Find people and ideas worth knowing." : section === "Communities" ? "Find your people. Build something together." : section === "Events" ? "Make time for moments that move you forward." : "Discover your next step."}</p></div>
            <button className="round-action" onClick={() => setNotice("Your profile and preferences are coming soon.")}><Globe2 size={18}/></button>
          </div>

          {section === "Home" && <div className="welcome-banner">
            <div className="banner-copy"><span className="banner-kicker"><Sparkles size={14}/> A PLACE FOR WHAT'S NEXT</span><h2>Big things begin<br/>with <span>connections.</span></h2><p>Share what you’re creating, find your community and open the door to new possibilities.</p><button onClick={() => document.getElementById("composer")?.focus()}>Share an update <ArrowUpRight size={16}/></button></div>
            <div className="orbit-art" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orbit-core"><Mark/></div><span className="orbit-dot dot-a"/><span className="orbit-dot dot-b"/><span className="orbit-dot dot-c"/></div>
          </div>}

          <section className="composer-card">
            <div className="composer-top"><Avatar initials="CC"/><textarea id="composer" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="What would you like to share with your community?" rows={2}/></div>
            <div className="composer-bottom"><span><Globe2 size={14}/> Share with the community</span><button className="primary-button" onClick={publish} disabled={!draft.trim()}><Send size={15}/> Publish</button></div>
          </section>

          <div className="feed-toolbar"><div className="feed-tabs"><button className="selected">For you</button><button onClick={() => setNotice("Following feed will be available when member accounts are connected.")}>Following</button><button onClick={() => setNotice("Trending topics are coming soon.")}>Trending</button></div><button className="filter-button" onClick={() => setQuery("")}>Recent <ChevronDown size={14}/></button></div>

          {section !== "Home" && <div className="section-intro"><div className="section-symbol">{section === "Discover" ? <Compass/> : section === "Communities" ? <Users/> : section === "Events" ? <CalendarDays/> : <BriefcaseBusiness/>}</div><div><strong>{section} is taking shape</strong><p>This preview shows the direction of the experience. More real listings and member-powered features are coming.</p></div></div>}

          <div className="post-list">
            {visiblePosts.map((post) => (
              <article className="post-card" key={post.id}>
                <div className="post-header"><Avatar initials={post.initials} color={post.color}/><div className="post-author"><strong>{post.name}</strong><span>{post.role}</span></div><span className="post-time">{post.time}</span><button className="more-button" aria-label="More post options" onClick={() => setNotice("Post options will be available in a future release.")}><MoreHorizontal size={20}/></button></div>
                <p className="post-body">{post.body}</p>
                <div className="post-tag"><Hash size={13}/>{post.tag.toLowerCase()}</div>
                <div className="post-actions"><button className={liked.includes(post.id) ? "post-action is-liked" : "post-action"} onClick={() => setLiked(liked.includes(post.id) ? liked.filter(id => id !== post.id) : [...liked, post.id])}><ThumbsUp size={16}/>{post.likes + (liked.includes(post.id) ? 1 : 0)} <span>Appreciate</span></button><button className="post-action" onClick={() => setNotice("Comments are coming soon.")}><MessageCircle size={16}/>{post.comments} <span>Comments</span></button><button className={saved.includes(post.id) ? "post-action is-saved" : "post-action save-action"} onClick={() => setSaved(saved.includes(post.id) ? saved.filter(id => id !== post.id) : [...saved, post.id])}><Bookmark size={16}/><span>{saved.includes(post.id) ? "Saved" : "Save"}</span></button></div>
              </article>
            ))}
            {visiblePosts.length === 0 && <div className="empty-state"><Search size={23}/><strong>No matches yet</strong><p>Try another search term.</p></div>}
          </div>
          <div className="end-note"><span/> You’re at the beginning of something good <span/></div>
        </main>

        <aside className="right-column">
          <section className="side-card profile-card"><div className="profile-cover"><div className="cover-shape"/></div><Avatar initials="CC" color="blue"/><div className="profile-info"><strong>Chimwemwe Chimtengo</strong><span>Creative mind · Building possibilities</span></div><div className="profile-stats"><div><strong>—</strong><span>Connections</span></div><div><strong>—</strong><span>Communities</span></div><div><strong>—</strong><span>Updates</span></div></div><button className="outline-button" onClick={() => setNotice("Profile editing will be enabled with account setup.")}>View your profile</button></section>

          <section className="side-card"><div className="side-card-heading"><h3>Suggested communities</h3><button onClick={() => choose("Communities")}>See all</button></div><div className="suggestion"><div className="suggestion-icon violet">✳</div><div><strong>Creative minds</strong><span>Design · Art · Ideas</span><small>1.2k members</small></div><button className="join-button" onClick={() => setNotice("Community joining will be available soon.")}>Join</button></div><div className="suggestion"><div className="suggestion-icon green">⌘</div><div><strong>Tech & innovation</strong><span>Technology · Startups</span><small>860 members</small></div><button className="join-button" onClick={() => setNotice("Community joining will be available soon.")}>Join</button></div><div className="suggestion"><div className="suggestion-icon amber">◎</div><div><strong>Founders circle</strong><span>Business · Growth</span><small>540 members</small></div><button className="join-button" onClick={() => setNotice("Community joining will be available soon.")}>Join</button></div></section>

          <section className="side-card opportunity-card"><div className="opportunity-icon"><BriefcaseBusiness size={18}/></div><div className="side-card-heading"><h3>Open doors</h3><span className="live-dot">Coming soon</span></div><p>Opportunities, events and collaborations designed to help good ideas move forward.</p><button onClick={() => choose("Opportunities")}>Explore opportunities <ArrowUpRight size={15}/></button></section>
          <div className="right-footer">Made for possibility. <span>Groot Plus</span></div>
        </aside>
      </div>
      <nav className="mobile-dock">{navItems.slice(0,4).map(({label,icon:Icon}) => <button key={label} className={section === label ? "dock-active" : ""} onClick={() => choose(label)}><Icon size={19}/><span>{label}</span></button>)}</nav>
    </div>
  );
}

export default App;