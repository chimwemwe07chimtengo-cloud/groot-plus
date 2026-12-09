import { useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";
import MessagesPanel from "./components/MessagesPanel";
import PeoplePanel from "./components/PeoplePanel";
import InterestsPanel from "./components/InterestsPanel";
import {
  ArrowUpRight, AtSign, BadgeCheck, Bell, Bookmark, BriefcaseBusiness, CalendarDays,
  Check, ChevronRight, Crown, Gift, Globe2, Home, Megaphone,
  Menu, MessageCircle, Moon, MoreHorizontal, Pencil, Play, Reply, Search, Send, Settings, LogOut, Clapperboard,
  ShieldCheck, Sparkles, Sun, Heart, Users, Wallet, X, UserRound, Image as ImageIcon, Radio
} from "lucide-react";

type Section = "Home" | "Reels" | "People" | "Messages" | "Jobs" | "Communities" | "Events" | "Opportunities" | "Saved" | "Notifications" | "Profile" | "Monetisation" | "Settings" | "Help";
type DemoAccount = { id: string; name: string; handle: string; initials: string; role: string; color: string; bio: string; region: string; verification: "none" | "premium" | "business" };
type Post = { id: number; dbId?: string; author: string; handle: string; initials: string; role: string; body: string; tag: string; likes: number; comments: number; color: string; mediaUrl?: string; mediaType?: "image" | "video"; featured?: boolean; verification?: "none" | "premium" | "business" };
type GiftItem = { name: string; emoji: string; price: number };
type NotificationType = "comment" | "reply" | "post_like" | "comment_like" | "follow" | "mention" | "message" | "share" | "system";
type LiveNotification = {
  id: string;
  type: NotificationType;
  post_id: string | null;
  comment_id: string | null;
  conversation_id: string | null;
  message_id: string | null;
  target_profile_id: string | null;
  destination_type: "post" | "comment" | "profile" | "message" | null;
  destination_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  read_at: string | null;
  actor: { id: string; username: string | null; display_name: string; avatar_url: string | null } | null;
};

function notificationLabel(type: NotificationType) {
  const labels: Record<NotificationType, string> = {
    comment: " commented on your post",
    reply: " replied to your comment",
    post_like: " liked your post",
    comment_like: " liked your comment",
    follow: " started following you",
    mention: " mentioned you",
    message: " sent you a message",
    share: " shared a post",
    system: " shared a Grootplus update"
  };
  return labels[type];
}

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
const giftRegionalPrices: Record<string, number[]> = { Malawi: [200, 500, 1000, 2000, 5000, 10000], Zambia: [2, 5, 10, 20, 50, 100], "South Africa": [2, 5, 10, 20, 50, 100], Kenya: [20, 50, 100, 200, 500, 1000], Tanzania: [500, 1000, 2000, 5000, 10000, 20000], Ghana: [2, 5, 10, 20, 50, 100], Nigeria: [200, 500, 1000, 2000, 5000, 10000], "United States": [0.2, 0.5, 1, 2, 5, 10], "United Kingdom": [0.2, 0.5, 1, 2, 5, 10] };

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
  Zambia: { currency: "ZMW", symbol: "K", entry: 20, supporter: 40, premium: 80 },
  "South Africa": { currency: "ZAR", symbol: "R", entry: 29, supporter: 59, premium: 99 },
  Kenya: { currency: "KES", symbol: "KSh", entry: 100, supporter: 200, premium: 400 },
  Tanzania: { currency: "TZS", symbol: "TSh", entry: 3000, supporter: 6000, premium: 12000 },
  Ghana: { currency: "GHS", symbol: "GH₵", entry: 10, supporter: 20, premium: 40 },
  Nigeria: { currency: "NGN", symbol: "₦", entry: 1500, supporter: 3000, premium: 6000 },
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
  const [signedInAccount, setSignedInAccount] = useState<DemoAccount | null>(null);
  const [, setBoostedEvents] = useState<string[]>([]);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [posts, setPosts] = useState<Post[]>(initialPosts);
  const [feedLoading, setFeedLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [postMedia, setPostMedia] = useState<{ url: string; type: "image" | "video"; name: string } | null>(null);
  const [query, setQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [showSearchHistory, setShowSearchHistory] = useState(false);
  const [liked, setLiked] = useState<number[]>([]);
  const [saved, setSaved] = useState<number[]>([]);
  const [followed, setFollowed] = useState<string[]>([]);
  const [joined, setJoined] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [notifications, setNotifications] = useState<LiveNotification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState("");
  const [openComments, setOpenComments] = useState<number | null>(null);
  const [focusCommentId, setFocusCommentId] = useState<string | null>(null);
  const [focusPostId, setFocusPostId] = useState<string | null>(null);
  const [notificationFocusVersion, setNotificationFocusVersion] = useState(0);
  const [notificationFocusFading, setNotificationFocusFading] = useState(false);

  function startNotificationFocusTimer() {
    setNotificationFocusFading(false);
    window.setTimeout(() => {
      setFocusCommentId(null);
      setFocusPostId(null);
      setNotificationFocusFading(false);
    }, 1200);
  }
  const [notificationConversationId, setNotificationConversationId] = useState<string | null>(null);
  const [notificationMessageId, setNotificationMessageId] = useState<string | null>(null);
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
  const [showAdTools, setShowAdTools] = useState(false);
  const [liveTitle, setLiveTitle] = useState("");
  const [liveCategory, setLiveCategory] = useState("Chat & community");
  const [liveAudience, setLiveAudience] = useState("Everyone");
  const [liveSafety, setLiveSafety] = useState(false);
  const [showLiveSetup, setShowLiveSetup] = useState(false);
  const [profileTab, setProfileTab] = useState("Posts");
  const [selectedProfileId, setSelectedProfileId] = useState("horizon");
  const [notificationProfile, setNotificationProfile] = useState<DemoAccount | null>(null);
  const [settingsTab, setSettingsTab] = useState("Account");
  const [jobDraft, setJobDraft] = useState({ title: "", company: "", location: "Blantyre", type: "Full-time", description: "" });
  const [postedJobs, setPostedJobs] = useState<typeof demoJobs>([]);
  const [jobBoost, setJobBoost] = useState("Growth");
  const [paymentMethod, setPaymentMethod] = useState("TNM Mpamba");
  const [activeStory, setActiveStory] = useState<DemoAccount | null>(null);
  const [storyDraft, setStoryDraft] = useState("");
  const [showStoryComposer, setShowStoryComposer] = useState(false);
  const [ownStory, setOwnStory] = useState("");

  useEffect(() => {
    let active = true;
    async function loadSignedInProfile() {
      if (!supabase) return;
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user || !active) return;
      const user = authData.user;
      setPosts([]);
      setFeedLoading(true);
      const { data: profile } = await supabase.from("profiles")
        .select("id,username,display_name,bio,avatar_url")
        .eq("id", user.id).maybeSingle();
      if (!active) return;
      const displayName = profile?.display_name || user.user_metadata?.full_name || user.email?.split("@")[0] || "Grootplus member";
      const username = profile?.username || user.email?.split("@")[0] || "member";
      const initials = displayName.trim().split(" ").filter(Boolean).slice(0, 2).map((part: string) => part[0]).join("").toUpperCase() || "G";
      const member: DemoAccount = {
        id: user.id, name: displayName, handle: "@" + username, initials,
        role: "Grootplus member", color: "blue", verification: "none",
        bio: profile?.bio || "", region: "Malawi"
      };
      setSignedInAccount(member);
      setActiveAccountId(user.id);
      setSelectedProfileId(user.id);

      const { data: rows, error: postsError } = await supabase.from("posts")
        .select("id,author_id,body,media_url,media_type,created_at")
        .eq("visibility", "public")
        .order("created_at", { ascending: false })
        .limit(50);
      if (postsError) {
        setNotice("Your account is connected, but posts could not be loaded. Please refresh.");
        setFeedLoading(false);
        return;
      }
      const authorIds = [...new Set((rows || []).map((row: any) => row.author_id))];
      const { data: authors } = authorIds.length
        ? await supabase.from("profiles").select("id,username,display_name").in("id", authorIds)
        : { data: [] as any[] };
      const authorMap = new Map((authors || []).map((profile: any) => [profile.id, profile]));
      const loadedPosts: Post[] = (rows || []).map((row: any, index: number) => {
        const author: any = authorMap.get(row.author_id) || {};
        const name = author.display_name || author.username || "Grootplus member";
        const initials = name.trim().split(" ").filter(Boolean).slice(0, 2).map((part: string) => part[0]).join("").toUpperCase() || "G";
        return {
          id: Date.parse(row.created_at || "") + index, dbId: row.id,
          author: name, handle: "@" + (author.username || "member"), initials,
          role: "Grootplus member", body: row.body || "", tag: "Community",
          likes: 0, comments: 0, color: "blue",
          mediaUrl: row.media_url || undefined,
          mediaType: row.media_type || undefined
        };
      });
      if (active) { setPosts(loadedPosts); setFeedLoading(false); }
    }
    void loadSignedInProfile();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!supabase || !signedInAccount?.id) {
      setNotifications([]);
      setNotificationsLoading(false);
      return;
    }
    const client = supabase;
    let active = true;
    const memberId = signedInAccount.id;
    async function loadNotifications() {
      setNotificationsLoading(true);
      const { data, error } = await client
        .from("notifications")
        .select("id,type,post_id,comment_id,conversation_id,message_id,target_profile_id,destination_type,destination_id,metadata,created_at,read_at,actor:profiles!notifications_actor_id_fkey(id,username,display_name,avatar_url)")
        .eq("recipient_id", memberId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (!active) return;
      if (error) {
        setNotificationsError(error.message);
      } else {
        setNotifications(data as unknown as LiveNotification[] || []);
        setNotificationsError("");
      }
      setNotificationsLoading(false);
    }
    void loadNotifications();
    const channel = client
      .channel("member-notifications-" + memberId)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: "recipient_id=eq." + memberId
      }, () => {
        void loadNotifications();
      })
      .subscribe();
    return () => {
      active = false;
      void client.removeChannel(channel);
    };
  }, [signedInAccount?.id]);

  const account = signedInAccount || demoAccounts.find(item => item.id === activeAccountId) || demoAccounts[0];
  const unreadNotificationCount = notifications.filter(item => !item.read_at).length;
  const profileAccount = selectedProfileId === account.id ? account : notificationProfile?.id === selectedProfileId ? notificationProfile : demoAccounts.find(item => item.id === selectedProfileId) || account;
  const prices = regionalPrices[region];
  const suggestedPrice = prices[priceTier];
  const displayedPrice = annual ? Number((Number(suggestedPrice) * 10).toFixed(2)) : suggestedPrice;
  const currencyDecimals = region === "United States" || region === "United Kingdom" ? 2 : 0;
  function formatPrice(value: number) { return region === "Malawi" ? "MK " + value.toLocaleString() : prices.symbol + value.toLocaleString(undefined, { minimumFractionDigits: currencyDecimals, maximumFractionDigits: 2 }); }
  function giftPriceLabel(item: GiftItem) { const amount = giftRegionalPrices[region][giftItems.findIndex(gift => gift.name === item.name)]; return formatPrice(amount); }
  const filteredPosts = useMemo(() => posts.filter(post => [post.author, post.body, post.tag].join(" ").toLowerCase().includes(query.toLowerCase())), [posts, query]);
  const savedPosts = posts.filter(post => saved.includes(post.id));

  function choose(next: Section) { setSection(next); setMobileMenu(false); setNotice(""); }

  async function markAllNotificationsRead() {
    if (!supabase || !signedInAccount || unreadNotificationCount === 0) return;
    const readAt = new Date().toISOString();
    const { error } = await supabase.from("notifications")
      .update({ read_at: readAt })
      .eq("recipient_id", signedInAccount.id)
      .is("read_at", null);
    if (error) {
      setNotificationsError(error.message);
      return;
    }
    setNotifications(current => current.map(item => item.read_at ? item : { ...item, read_at: readAt }));
  }

  async function openNotification(item: LiveNotification) {
    if (supabase && signedInAccount && !item.read_at) {
      const readAt = new Date().toISOString();
      const { error } = await supabase.from("notifications")
        .update({ read_at: readAt })
        .eq("id", item.id)
        .eq("recipient_id", signedInAccount.id);
      if (!error) {
        setNotifications(current => current.map(row => row.id === item.id ? { ...row, read_at: readAt } : row));
      }
    }

    if (item.type === "message") {
      // Message notifications open the conversation, not an individual message UUID.
      setNotificationConversationId(item.conversation_id || (item.destination_type === "message" ? item.destination_id : null));
      setNotificationMessageId(item.message_id);
      choose("Messages");
      return;
    }
    if (item.type === "follow" || item.destination_type === "profile") {
      // A follow notification should open the follower's profile (the actor).
      // For other profile-directed notifications, use the explicit canonical target.
      const profileId = item.type === "follow"
        ? item.actor?.id || null
        : item.destination_id || item.target_profile_id || item.actor?.id || null;
      if (profileId && supabase) {
        const { data: profile } = await supabase.from("profiles")
          .select("id,username,display_name,bio")
          .eq("id", profileId)
          .maybeSingle();
        if (profile) {
          const name = profile.display_name || profile.username || "Grootplus member";
          setNotificationProfile({
            id: profile.id, name, handle: "@" + (profile.username || "member"),
            initials: name.trim().split(" ").filter(Boolean).slice(0, 2).map((part: string) => part[0]).join("").toUpperCase() || "G",
            role: "Grootplus member", color: "blue", verification: "none",
            bio: profile.bio || "", region: "Malawi"
          });
          setSelectedProfileId(profile.id);
          choose("Profile");
          return;
        }
      }
      choose("People");
      return;
    }
    if (item.type === "system") {
      const message = typeof item.metadata?.message === "string" ? item.metadata.message : "You have a new Grootplus update.";
      setNotice(message);
      return;
    }

    // Some older comment notifications may have comment_id but no post_id.
    // Resolve the parent post from the comment before declaring the destination unavailable.
    const metadataCommentId = typeof item.metadata?.comment_id === "string"
      ? item.metadata.comment_id
      : null;
    const metadataPostId = typeof item.metadata?.post_id === "string"
      ? item.metadata.post_id
      : null;
    let destinationCommentId = item.comment_id || metadataCommentId || (item.destination_type === "comment" ? item.destination_id : null);
    let destinationPostId = item.post_id || metadataPostId || (item.destination_type === "post" ? item.destination_id : null);

    if (!destinationPostId && destinationCommentId && supabase) {
      const { data: relatedComment } = await supabase.from("comments")
        .select("id,post_id")
        .eq("id", destinationCommentId)
        .maybeSingle();
      destinationPostId = relatedComment?.post_id || null;
    }

    // Legacy-only recovery for rows created before canonical destinations existed.
    // New notifications must resolve from destination_type/destination_id or typed IDs.
    if (!destinationPostId && supabase && signedInAccount && item.actor?.id) {
      const activityTime = new Date(item.created_at).getTime();
      if (Number.isFinite(activityTime)) {
        const from = new Date(activityTime - 5 * 60 * 1000).toISOString();
        const to = new Date(activityTime + 5 * 60 * 1000).toISOString();

        if (item.type === "comment_like") {
          // For "liked your comment", the actor is the liker, not the comment author.
          // Resolve through comment_likes -> comments -> the recipient's post.
          const { data: matches } = await supabase.from("comment_likes")
            .select("comment_id,comments!inner(id,post_id,posts!inner(author_id))")
            .eq("user_id", item.actor.id)
            .eq("comments.posts.author_id", signedInAccount.id)
            .gte("created_at", from)
            .lte("created_at", to)
            .limit(2);
          if (matches?.length === 1) {
            const comment = Array.isArray(matches[0].comments) ? matches[0].comments[0] : matches[0].comments;
            destinationPostId = comment?.post_id || null;
            destinationCommentId = matches[0].comment_id || comment?.id || null;
          }
        } else if (["comment", "reply", "mention"].includes(item.type)) {
          const { data: matches } = await supabase.from("comments")
            .select("id,post_id,posts!inner(author_id)")
            .eq("author_id", item.actor.id)
            .eq("posts.author_id", signedInAccount.id)
            .gte("created_at", from)
            .lte("created_at", to)
            .limit(2);
          if (matches?.length === 1) {
            destinationPostId = matches[0].post_id;
            if (!destinationCommentId) destinationCommentId = matches[0].id;
          }
        } else if (item.type === "post_like") {
          const { data: likes } = await supabase.from("post_likes")
            .select("post_id,created_at")
            .eq("user_id", item.actor.id)
            .gte("created_at", from)
            .lte("created_at", to)
            .limit(10);
          const candidateIds = [...new Set((likes || []).map(row => row.post_id).filter(Boolean))];
          if (candidateIds.length) {
            const { data: ownedPosts } = await supabase.from("posts")
              .select("id")
              .eq("author_id", signedInAccount.id)
              .in("id", candidateIds)
              .limit(2);
            if (ownedPosts?.length === 1) destinationPostId = ownedPosts[0].id;
          }
        }
      }
    }

    if (!destinationPostId) {
      setNotice("This activity destination is no longer available.");
      return;
    }

    let targetPost = posts.find(post => post.dbId === destinationPostId);
    if (!targetPost && supabase) {
      const { data: row } = await supabase.from("posts")
        .select("id,author_id,body,media_url,media_type,created_at")
        .eq("id", destinationPostId)
        .maybeSingle();
      if (row) {
        const { data: author } = await supabase.from("profiles")
          .select("username,display_name")
          .eq("id", row.author_id)
          .maybeSingle();
        const name = author?.display_name || author?.username || "Grootplus member";
        const createdId = Date.parse(row.created_at || "") || Date.now();
        targetPost = {
          id: createdId, dbId: row.id, author: name,
          handle: "@" + (author?.username || "member"),
          initials: name.trim().split(" ").filter(Boolean).slice(0, 2).map((part: string) => part[0]).join("").toUpperCase() || "G",
          role: "Grootplus member", body: row.body || "", tag: "Community",
          likes: 0, comments: 0, color: "blue",
          mediaUrl: row.media_url || undefined, mediaType: row.media_type || undefined
        };
        setPosts(current => [targetPost!, ...current.filter(post => post.dbId !== row.id)]);
      }
    }
    if (targetPost) {
      const shouldOpenComments = Boolean(destinationCommentId) || item.type === "comment" || item.type === "reply" || item.type === "mention" || item.type === "comment_like";
      setFocusCommentId(shouldOpenComments ? destinationCommentId : null);
      setFocusPostId(item.type === "post_like" ? destinationPostId : null);
      setNotificationFocusVersion(version => version + 1);
      setOpenComments(shouldOpenComments ? targetPost.id : null);
      choose("Home");
    } else {
      choose("Home");
      setNotice("This post is no longer available.");
    }
  }

  async function publish() {
    if (!draft.trim() && !postMedia) return;
    if (!supabase || !signedInAccount) {
      setNotice("Sign in to publish a post to your Grootplus account.");
      return;
    }
    if (postMedia) {
      setNotice("Text publishing is connected. Image and video storage is the next part to connect; remove the attachment to publish this post.");
      return;
    }
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      setNotice("Your session has expired. Sign in again to publish.");
      return;
    }
    const { data: savedPost, error } = await supabase.from("posts").insert({
      author_id: authData.user.id,
      body: draft.trim(),
      visibility: "public"
    }).select("id,created_at").single();
    if (error || !savedPost) {
      setNotice(error?.message || "Your post could not be published. Please try again.");
      return;
    }
    setPosts(current => [{
      id: Date.parse(savedPost.created_at || "") || Date.now(), dbId: savedPost.id,
      author: account.name, handle: account.handle, initials: account.initials,
      role: account.role, verification: account.verification, body: draft.trim(),
      tag: "Community", likes: 0, comments: 0, color: account.color
    }, ...current]);
    setDraft("");
    setNotice("Your post has been published to Grootplus.");
  }
  function recordSearch(value = query) {
    const term = value.trim();
    if (!term) return;
    setSearchHistory(current => [term, ...current.filter(item => item.toLowerCase() !== term.toLowerCase())].slice(0, 8));
    setQuery(term);
    setSection("Home");
    setShowSearchHistory(false);
  }
  function addPostMedia(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) { setNotice("Choose an image or video file."); return; }
    if (file.size > 25 * 1024 * 1024) { setNotice("Choose a file smaller than 25 MB for this preview."); return; }
    if (postMedia?.url) URL.revokeObjectURL(postMedia.url);
    setPostMedia({ url: URL.createObjectURL(file), type: file.type.startsWith("video/") ? "video" : "image", name: file.name });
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
    setNotice("Gift preview recorded locally. No payment was collected.");
    setGiftTarget(null);
  }
  function boostPost(id: number) {
    setBoostedPosts(current => current.includes(id) ? current : [...current, id]);
    setNotice("Boost preview saved locally. Advertising checkout and delivery are not connected.");
  }

  const navGroups = [
    { title: "YOUR SPACE", items: [{ label: "Home" as Section, icon: Home }, { label: "Messages" as Section, icon: MessageCircle }] },
    { title: "BUILD TOGETHER", items: [{ label: "Communities" as Section, icon: Users }, { label: "Events" as Section, icon: CalendarDays }, { label: "Jobs" as Section, icon: BriefcaseBusiness }, { label: "Opportunities" as Section, icon: Globe2 }] },
    { title: "YOUR ACTIVITY", items: [{ label: "Reels" as Section, icon: Clapperboard }, { label: "People" as Section, icon: UserRound }, { label: "Saved" as Section, icon: Bookmark }, { label: "Notifications" as Section, icon: Bell }] },
    { title: "EARN & GROW", items: [{ label: "Monetisation" as Section, icon: Wallet }] },
    { title: "ACCOUNT", items: [{ label: "Profile" as Section, icon: UserRound }, { label: "Settings" as Section, icon: Settings }, { label: "Help" as Section, icon: ShieldCheck }] }
  ];

  const title: Record<Section, string> = {
    Home: "Your space to grow.", Reels: "Ideas in motion.", People: "Meet your community.", Messages: "Your conversations.", Jobs: "Find work. Build futures.",
    Communities: "Find your people.", Events: "Make moments matter.", Opportunities: "Open doors to what's next.",
    Saved: "Your saved collection.", Notifications: "Stay in the loop.", Profile: "Your profile.",
    Monetisation: "Your creator economy.", Settings: "Make it yours.", Help: "How can we help?"
  };

  return (
    <div className={"app-shell" + (darkMode ? " dark-mode" : "")}>
      <header className="topbar"><div className="topbar-inner">
        <button className="mobile-menu icon-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Open menu"><Menu size={21}/></button>
        <button className="brand" onClick={() => choose("Home")} aria-label="Grootplus home"><span className="brand-mark"><b>G</b><i>✦</i></span><span className="brand-name">Groot<span>plus</span></span></button>
        <div className={"searchbox" + (showSearch ? " search-open" : "")}>{showSearch ? <><Search size={18}/><input autoFocus value={query} onFocus={() => setShowSearchHistory(!query)} onChange={event => { setQuery(event.target.value); setShowSearchHistory(false); if (event.target.value) setSection("Home"); }} onKeyDown={event => { if (event.key === "Enter") recordSearch(); if (event.key === "Escape") { setShowSearch(false); setShowSearchHistory(false); setQuery(""); } }} placeholder="Search posts, people and ideas"/>{query && <button className="search-clear-inline" onClick={() => { setQuery(""); setShowSearchHistory(true); }} aria-label="Clear search"><X size={15}/></button>}<button className="search-close" onClick={() => { setShowSearch(false); setShowSearchHistory(false); }} aria-label="Close search"><X size={16}/></button>{showSearchHistory && searchHistory.length > 0 && <div className="search-history">{searchHistory.map((item,index)=><button key={item+index} onMouseDown={event => event.preventDefault()} onClick={() => recordSearch(item)}><Search size={13}/><span>{item}</span></button>)}</div>}</> : <button className="search-trigger" onClick={() => { setShowSearch(true); setShowSearchHistory(true); }} aria-label="Open search"><Search size={20}/></button>}</div>
        <div className="top-actions">
          <button className="icon-button notification-button" onClick={() => choose("Notifications")} aria-label={unreadNotificationCount ? "Notifications, " + unreadNotificationCount + " unread" : "Notifications"}><Bell size={19}/>{unreadNotificationCount > 0 && <span className="notification-badge">{unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}</span>}</button>
          <button className="top-avatar-button" onClick={() => { setSelectedProfileId(activeAccountId); setProfileTab("Posts"); choose("Profile"); }} aria-label="Open your profile"><Avatar initials={account.initials} color={account.color}/></button>
        </div>
      </div></header>

      {notice && <div className="toast"><Sparkles size={16}/><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss"><X size={15}/></button></div>}

      <div className="layout">
        <aside className={"sidebar" + (mobileMenu ? " sidebar-open" : "")}><div className="sidebar-overlay-head"><strong>Grootplus menu</strong><button className="sidebar-close" onClick={() => setMobileMenu(false)} aria-label="Close menu"><X size={22}/></button></div>
          <button className="sidebar-profile" onClick={() => choose("Profile")}><Avatar initials={account.initials} color={account.color}/><span className="sidebar-profile-copy"><strong>{account.name} <AccountTick level={account.verification}/></strong><small>{account.handle}{signedInAccount ? " · Member" : " · Preview account"}</small><small>{account.role}</small></span><ChevronRight size={16}/></button>
          {navGroups.map(group => <div className="nav-group" key={group.title}><div className="sidebar-label">{group.title}</div><nav className="main-nav">{group.items.map(({ label, icon: Icon }) => <button key={label} className={section === label ? "nav-item active" : "nav-item"} onClick={() => choose(label)}><Icon size={18}/><span>{label}</span>{label === "Notifications" && unreadNotificationCount > 0 && <span className="nav-notification-badge">{unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}</span>}</button>)}</nav></div>)}
          <div className="sidebar-divider"/>
          <button className="theme-toggle" onClick={() => setDarkMode(!darkMode)}><span className="theme-toggle-icon">{darkMode ? <Sun size={16}/> : <Moon size={16}/>}</span><span>{darkMode ? "Light mode" : "Dark mode"}</span><span className={"theme-switch" + (darkMode ? " on" : "")}><i/></span></button>
          <button className="menu-logout" onClick={async () => { setMobileMenu(false); if (!supabase) { setNotice("Account services are unavailable. Please try again."); return; } const { error } = await supabase.auth.signOut(); if (error) setNotice("Could not log out: " + error.message); else { setSignedInAccount(null); setNotifications([]); setSelectedProfileId("horizon"); setActiveAccountId("horizon"); } }}><LogOut size={17}/><span>Log out</span></button>
          <div className="sidebar-bottom"><div className="upgrade-card"><div className="upgrade-icon"><Crown size={17}/></div><strong>Support the people you follow.</strong><p>Subscribe, send gifts and help good ideas grow.</p><button onClick={() => choose("Monetisation")}>Explore earning tools <ArrowUpRight size={14}/></button></div><div className="sidebar-foot">About · Community guidelines · Privacy<br/>© 2026 Grootplus</div></div>
        </aside>

        <main className="feed-column">
          <div className="page-heading"><div><div className="eyebrow">YOUR WORLD, OPEN</div><h1>{title[section]}</h1><p>{section === "Home" ? "A place for ideas, stories, videos and people." : section === "Monetisation" ? "Support creators and explore your own earning tools." : "Explore the Grootplus community preview."}</p></div><button className="round-action" onClick={() => choose("Settings")} aria-label="Preferences"><Globe2 size={18}/></button></div>

          {section === "Home" && <>
            <section className="stories-section" aria-label="Stories"><div className="stories-heading"><strong>Stories</strong><span>Share a moment · 24 hours</span></div><div className="stories-row"><button className="story-item add-story" onClick={() => setShowStoryComposer(true)}><span className="story-ring own-story-ring"><Avatar initials={account.initials} color={account.color}/><i>+</i></span><span>Your story</span></button>{!signedInAccount && suggestedPeople.map(person => <button className="story-item" key={person.id} onClick={() => setActiveStory(person)}><span className="story-ring story-blue"><Avatar initials={person.initials} color={person.color}/></span><span>{person.name.replace("Groot ","")}</span></button>)}{ownStory && <button className="story-item" onClick={() => setNotice(ownStory)}><span className="story-ring own-story-ring"><Avatar initials={account.initials} color={account.color}/></span><span>Your update</span></button>}</div></section>
            <section className="composer-card"><div className="composer-top"><Avatar initials={account.initials} color={account.color}/><textarea id="composer" value={draft} onChange={event => setDraft(event.target.value)} placeholder="What would you like to share with your community?" rows={2}/></div>{postMedia && <div className="post-media-preview">{postMedia.type === "image" ? <img src={postMedia.url} alt="Selected post media preview"/> : <video src={postMedia.url} controls/>}<button onClick={() => { URL.revokeObjectURL(postMedia.url); setPostMedia(null); }} aria-label="Remove attachment"><X size={15}/></button><small>{postMedia.name} · Preview only</small></div>}<div className="composer-bottom"><div className="composer-tools"><label className="composer-attach"><ImageIcon size={17}/><span>Photo / video</span><input type="file" accept="image/*,video/*" onChange={event => addPostMedia(event.target.files?.[0])}/></label><span><Globe2 size={14}/> Only visible in this preview</span></div><button className="primary-button" onClick={publish} disabled={!draft.trim() && !postMedia}><Send size={15}/> Publish</button></div></section>

            <div className="home-stream">
              {feedLoading ? <div className="empty-state">Loading your community feed…</div> : filteredPosts.filter(post => !boostedPosts.includes(post.id)).slice(0, 3).map(post => <PostCard key={post.id} post={post} liked={liked} setLiked={setLiked} saved={saved} setSaved={setSaved} openComments={openComments} setOpenComments={setOpenComments} focusCommentId={focusCommentId} focusPostId={focusPostId} focusVersion={notificationFocusVersion} notificationFocusFading={notificationFocusFading} onNotificationFocusReady={startNotificationFocusTimer} setGiftTarget={setGiftTarget} setNotice={setNotice} isOwn={post.handle === account.handle} boostPost={boostPost} boostedPosts={boostedPosts}/>)}
              {!feedLoading && signedInAccount && posts.length === 0 && <div className="empty-state"><Users/><strong>Your feed is ready</strong><p>Posts from real Grootplus members will appear here as people start sharing.</p></div>}
              <div className="stream-label">REELS <span>Short-form reels</span></div><div className="video-row">{videos.slice(0,2).map(video => <article className="video-card" key={video.title}><div className={"video-art " + video.tone}><Play size={22} fill="currentColor"/><span>{video.duration}</span></div><strong>{video.title}</strong><small>{video.creator} · {video.category}</small><em>Demo video preview</em></article>)}</div>
              <div className="stream-label">PEOPLE TO FOLLOW <span>Discover creators</span></div><div className="suggested-people">{suggestedPeople.slice(0,2).map(person => <div className="person-row" key={person.id}><Avatar initials={person.initials} color={person.color}/><div><strong>{person.name} <AccountTick level={person.verification}/></strong><span>{person.role}</span></div><button className="outline-button compact" onClick={() => toggleFollow(person.handle)}>{followed.includes(person.handle) ? "Following" : "Follow"}</button></div>)}</div>
              {filteredPosts.slice(3).map(post => <PostCard key={post.id} post={post} liked={liked} setLiked={setLiked} saved={saved} setSaved={setSaved} openComments={openComments} setOpenComments={setOpenComments} focusCommentId={focusCommentId} focusPostId={focusPostId} focusVersion={notificationFocusVersion} notificationFocusFading={notificationFocusFading} onNotificationFocusReady={startNotificationFocusTimer} setGiftTarget={setGiftTarget} setNotice={setNotice} isOwn={post.handle === account.handle} boostPost={boostPost} boostedPosts={boostedPosts}/>)}
            </div>
          </>}

          {section === "Reels" && <div className="reels-feed">{videos.map((video,index) => <article className={"reel-card " + video.tone} key={video.title}><div className="reel-background-glow"/><div className="reel-top-label">Grootplus · Reels</div><div className="reel-center-play"><Play size={34} fill="currentColor"/></div><div className="reel-caption"><strong>{video.creator}</strong><span>{video.title}</span><p>Discover ideas, stories and creativity from the Grootplus community.</p><small>#{video.category.toLowerCase()} · Sample reel</small></div><div className="reel-actions"><button onClick={()=>setNotice("Likes will sync when the live community backend is connected.")}><Heart size={25}/><span>Like</span></button><button onClick={()=>setNotice("Comments will be available when the live backend is connected.")}><MessageCircle size={25}/><span>Comment</span></button><button onClick={()=>setNotice("Share link will be available for published videos.")}><ArrowUpRight size={25}/><span>Share</span></button><button onClick={()=>setNotice("Follow action will be available with live accounts.")}><Users size={25}/><span>Follow</span></button></div><span className="reel-counter">0{index+1} / 0{videos.length}</span></article>)}</div>}

          {section === "People" && <PeoplePanel/>}

          {section === "Messages" && <MessagesPanel initialConversationId={notificationConversationId} initialMessageId={notificationMessageId}/>}

          {section === "Communities" && <div className="community-grid">{["Groot Creators Circle","Groot Learning Grove","Groot Builders Network"].map((name,index) => <article className="community-card" key={name}><div className="community-large-icon">{["✳","⌘","◎"][index]}</div><span className="community-card-type">Fictional demo community</span><h3>{name}</h3><p>A welcoming space to exchange ideas, learn together and support creative projects.</p><div className="community-card-foot"><span><Users size={13}/> Sample community</span><button className="outline-button compact" onClick={() => setJoined(current => current.includes(name) ? current.filter(item => item !== name) : [...current,name])}>{joined.includes(name) ? "Joined" : "Join"}</button></div></article>)}</div>}

          {section === "Events" && <div className="listing-list">{["Groot Creative Meetup","Groot Build Together Workshop","Groot Ideas Roundtable"].map((name,index) => <article className="listing-card" key={name}><div className="date-tile"><strong>{["18","09","22"][index]}</strong><span>{["DEC","JAN","JAN"][index]}</span></div><div className="listing-main"><span className="listing-kicker">Sample event · {["Lilongwe","Blantyre","Online"][index]}</span><h3>{name}</h3><p>A fictional event listing for testing the Grootplus experience.</p></div><button className="outline-button compact" onClick={() => {setBoostedEvents(current => current.includes(name) ? current : [...current,name]);setNotice("Event boost preview saved. It uses the same shared boost packages as posts and jobs; no payment is collected.");}}>Boost event</button><button className="outline-button compact" onClick={() => setNotice("Demo interest saved locally. No registration was sent.")}>Interested</button></article>)}</div>}

          {section === "Jobs" && <div className="jobs-page"><div className="preview-disclaimer"><strong><BriefcaseBusiness size={14}/> Grootplus Jobs · Demo</strong><p>Sample listings only. Verify employers independently. Never pay a recruiter to apply for a job.</p></div><section className="settings-card"><h2>Post a job</h2><p>Employers can publish a listing and optionally boost its visibility. No listing is submitted publicly in this preview.</p><div className="job-form"><label>Job title<input value={jobDraft.title} onChange={e => setJobDraft({...jobDraft,title:e.target.value})} placeholder="e.g. Graphic Designer"/></label><label>Company or organisation<input value={jobDraft.company} onChange={e => setJobDraft({...jobDraft,company:e.target.value})} placeholder="Organisation name"/></label><label>Location<input value={jobDraft.location} onChange={e => setJobDraft({...jobDraft,location:e.target.value})}/></label><label>Employment type<select value={jobDraft.type} onChange={e => setJobDraft({...jobDraft,type:e.target.value})}><option>Full-time</option><option>Part-time</option><option>Contract</option><option>Internship</option></select></label><label className="job-wide">Description<textarea value={jobDraft.description} onChange={e => setJobDraft({...jobDraft,description:e.target.value})} placeholder="Describe responsibilities and requirements"/></label><button className="primary-button" onClick={() => { if(!jobDraft.title.trim() || !jobDraft.company.trim() || !jobDraft.description.trim()){setNotice("Add a job title, organisation and description first.");return;} setPostedJobs(current => [{title:jobDraft.title,company:jobDraft.company,location:jobDraft.location+" · Malawi",type:jobDraft.type,pay:"Salary to be confirmed",category:"New listing",verification:"none"},...current]);setJobDraft({title:"",company:"",location:"Blantyre",type:"Full-time",description:""});setNotice("Your job listing is saved in this browser demo only.");}}>Preview job listing</button></div></section><section className="settings-card"><div className="card-title-row"><div><h2>Boost a job listing</h2><p>Optional visibility packages for employers.</p></div><Megaphone size={20}/></div><div className="boost-package-grid">{boostPackages.map(item => <button className={"boost-package "+(jobBoost===item.name?"selected":"")} key={item.name} onClick={() => setJobBoost(item.name)}><strong>{item.name}</strong><b>MK {item.price.toLocaleString()}</b><small>{item.days} days</small></button>)}</div><div className="revenue-rule"><span>Selected boost</span><b>{jobBoost} · {boostPackages.find(x=>x.name===jobBoost)?.days} days</b></div><div className="revenue-rule"><span>Maximum Grootplus fee (5%)</span><b>MK {Math.round((boostPackages.find(x=>x.name===jobBoost)?.price||0)*.05).toLocaleString()}</b></div><div className="revenue-rule"><span>Boost budget after fee</span><b>MK {Math.round((boostPackages.find(x=>x.name===jobBoost)?.price||0)*.95).toLocaleString()}</b></div><p className="muted-note">Illustrative suggested prices. Final rates and ad delivery rules need review before launch.</p></section><section className="settings-card"><h2>Available jobs</h2>{[...postedJobs,...demoJobs].map((job,index)=><article className={"job-listing"+(boostedJobs.includes(job.title)?" job-boosted":"")} key={job.title+index}><div className="job-listing-top"><span>{job.category}</span><span className="demo-label">DEMO</span></div><h3>{job.title}</h3><strong>{job.company} <AccountTick level={job.verification}/></strong><div className="job-meta"><span>{job.location}</span><span>{job.type}</span><span>{job.pay}</span></div><div className="job-actions"><button className="outline-button compact" onClick={() => setNotice("Demo application preview only. No CV or personal data is collected.")}>View details</button><button className="outline-button compact" onClick={() => {setBoostedJobs(current=>current.includes(job.title)?current:[...current,job.title]);setNotice("Job boost highlighted in this demo. Maximum proposed Grootplus fee is 5%; no payment is collected.");}}>{boostedJobs.includes(job.title)?"Boosted preview":"Boost listing"}</button></div></article>)}</section><section className="settings-card"><h2>Malawi payment options · Preview</h2><p>Methods shown for planning only. Select one to see the intended checkout route; no payment request is sent.</p><div className="payment-method-list">{["TNM Mpamba","Airtel Money","Instant bank transfer (participating banks)","USSD payment prompt (if supported)","Visa / Mastercard"].map(method=><button className={paymentMethod===method?"selected":""} key={method} onClick={()=>setPaymentMethod(method)}><span>{method}</span>{paymentMethod===method&&<Check size={15}/>}</button>)}</div><div className="revenue-rule"><span>Selected method</span><b>{paymentMethod}</b></div><div className="preview-disclaimer"><strong>International methods are additional</strong><p>International card and supported wallet options can be added after provider availability, currency settlement and compliance checks are confirmed.</p></div></section></div>}

          {section === "Opportunities" && <div className="listing-list">{["Groot Innovation Challenge","Groot Community Volunteer","Groot Creator Showcase"].map(name => <article className="opportunity-listing" key={name}><div className="opportunity-icon"><BriefcaseBusiness size={19}/></div><div className="listing-main"><span className="listing-kicker">Sample opportunity</span><h3>{name}</h3><p>Illustrative listing. Verify real opportunities independently before applying.</p></div><button className="outline-button compact" onClick={() => setNotice("This is a fictional demo opportunity.")}>Details</button></article>)}</div>}

          {section === "Saved" && <div className="post-list">{savedPosts.length ? savedPosts.map(post => <PostCard key={post.id} post={post} liked={liked} setLiked={setLiked} saved={saved} setSaved={setSaved} openComments={openComments} setOpenComments={setOpenComments} focusCommentId={focusCommentId} focusPostId={focusPostId} focusVersion={notificationFocusVersion} notificationFocusFading={notificationFocusFading} onNotificationFocusReady={startNotificationFocusTimer} setGiftTarget={setGiftTarget} setNotice={setNotice} isOwn={post.handle === account.handle} boostPost={boostPost} boostedPosts={boostedPosts}/>) : <div className="empty-state"><Bookmark/><strong>No saved posts yet</strong><p>Save something from Home to find it here.</p></div>}</div>}

          {section === "Notifications" && <section className="notification-panel">
            <div className="notification-toolbar"><span>{unreadNotificationCount ? unreadNotificationCount + " unread" : "You're all caught up"}</span><button type="button" disabled={!unreadNotificationCount || !signedInAccount} onClick={() => void markAllNotificationsRead()}>Mark all as read</button></div>
            {!signedInAccount ? <div className="empty-state"><Bell/><strong>Sign in to see your notifications</strong><p>Comment and reply activity for your account will appear here.</p></div>
              : notificationsLoading && notifications.length === 0 ? <div className="empty-state"><strong>Loading notifications…</strong></div>
              : notificationsError ? <div className="notification-error" role="alert">Notifications could not be loaded: {notificationsError}</div>
              : notifications.length === 0 ? <div className="empty-state"><Bell/><strong>No notifications yet</strong><p>Your comments, replies, likes, follows, mentions and messages will appear here.</p></div>
              : <div className="notification-list">{notifications.map(item => {
                const actorName = item.actor?.display_name || item.actor?.username || (item.type === "system" ? "Grootplus" : "A Grootplus member");
                const label = notificationLabel(item.type);
                const Icon = item.type === "reply" ? Reply
                  : item.type === "post_like" || item.type === "comment_like" ? Heart
                  : item.type === "follow" ? Users
                  : item.type === "message" ? MessageCircle
                  : item.type === "mention" ? AtSign : item.type === "system" ? Bell : MessageCircle;
                const destination = item.type === "message" ? "Tap to open Messages"
                  : item.type === "follow" ? "Tap to view profile"
                  : item.type === "post_like" ? "Tap to view liked post"
                  : item.type === "comment_like" ? "Tap to view liked comment"
                  : item.type === "comment" || item.type === "reply" || item.type === "mention" ? "Tap to view conversation"
                  : item.type === "share" ? "Tap to view shared post"
                  : item.type === "system" ? "Tap to read update"
                  : "Tap to view activity";
                return <button type="button" className={"notification-item" + (item.read_at ? "" : " unread")} key={item.id} onClick={() => void openNotification(item)} aria-label={actorName + label}>
                  <div className="notification-icon"><Icon size={16}/></div>
                  <div className="notification-copy"><strong>{actorName}</strong><span>{item.type === "system" && typeof item.metadata?.message === "string" ? item.metadata.message : label}</span><p>{destination}</p><small>{relativeCommentTime(item.created_at)}</small></div>
                  {!item.read_at && <span className="unread-dot" aria-label="Unread"/>}
                </button>;
              })}</div>}
          </section>}

          {section === "Profile" && <><div className="profile-hero"><div className="profile-cover large-cover"/><div className="profile-hero-main"><Avatar initials={profileAccount.initials} color={profileAccount.color}/><div className="profile-identity"><h2>{profileAccount.name} <AccountTick level={profileAccount.verification}/></h2><span>{profileAccount.handle} </span><p>{profileAccount.bio}</p></div>{profileAccount.id === activeAccountId ? <button className="outline-button compact" onClick={() => choose("Settings")}>Edit profile</button> : <button className="outline-button compact" onClick={() => toggleFollow(profileAccount.handle)}>{followed.includes(profileAccount.handle) ? "Following" : "Follow"}</button>}</div><div className="profile-stat-row"><div><strong>{posts.filter(post => post.handle === profileAccount.handle).length}</strong><span>Posts</span></div><div><strong>{followed.length}</strong><span>Following</span></div><div><strong>{subscriptions.length}</strong><span>Subscriptions</span></div></div></div><div className="profile-tabs">{["Posts","About","Subscriptions"].map(tab => <button className={profileTab === tab ? "selected" : ""} key={tab} onClick={() => setProfileTab(tab)}>{tab}</button>)}</div>{profileTab === "Posts" ? posts.filter(post => post.handle === profileAccount.handle).map(post => <PostCard key={post.id} post={post} liked={liked} setLiked={setLiked} saved={saved} setSaved={setSaved} openComments={openComments} setOpenComments={setOpenComments} focusCommentId={focusCommentId} focusPostId={focusPostId} focusVersion={notificationFocusVersion} notificationFocusFading={notificationFocusFading} onNotificationFocusReady={startNotificationFocusTimer} setGiftTarget={setGiftTarget} setNotice={setNotice} isOwn={profileAccount.id === activeAccountId} boostPost={boostPost} boostedPosts={boostedPosts}/>) : <div className="settings-card"><h3>{profileTab === "About" ? "About this demo profile" : "Creator subscriptions"}</h3><p>{profileTab === "About" ? profileAccount.bio + " This profile is fictional and exists for product testing." : "This demo account can preview subscription settings in Monetisation. No real memberships or payments are active."}</p><button className="primary-button" onClick={() => choose("Monetisation")}>Manage monetisation <ArrowUpRight size={14}/></button></div>}</>}

          {section === "Monetisation" && <div className="monetisation-page">
            <div className="preview-disclaimer"><strong><Sparkles size={14}/> Monetisation preview</strong><p>Grootplus is designed for creators in multiple countries. All balances, prices, gifts, subscriptions and boosts below are simulations; no payments or payouts are active.</p></div>
            <div className="earnings-grid"><div className="earnings-card"><span>Demo earnings balance</span><strong>{region === "Malawi" ? "MK 12,450" : prices.symbol + " 24.90"}</strong><small>Illustrative only</small></div><div className="earnings-card"><span>Supporters</span><strong>24</strong><small>Sample audience</small></div><div className="earnings-card"><span>Gifts received</span><strong>{giftHistory.length}</strong><small>Local demo actions</small></div></div>
            <section className="settings-card creator-live-studio"><div className="card-title-row"><div><span className="live-kicker"><i/> CREATOR LIVE STUDIO</span><h2>Go LIVE and connect with your audience</h2><p>Host live conversations, performances, tutorials and creator sessions. Viewers will be able to send gifts during eligible streams.</p></div><span className="demo-pill">SETUP PREVIEW</span></div><div className="live-studio-banner"><div className="live-studio-symbol"><Radio size={27}/></div><div><strong>Your LIVE space</strong><span>Build a global audience. Receive support from viewers.</span></div><button className="primary-button" onClick={() => setShowLiveSetup(!showLiveSetup)}>{showLiveSetup ? "Close setup" : "Set up a LIVE"} <ArrowUpRight size={14}/></button></div>{showLiveSetup && <div className="live-setup-form"><label>LIVE title<input value={liveTitle} onChange={event => setLiveTitle(event.target.value)} maxLength={80} placeholder="What are you going live about?"/></label><div className="live-form-grid"><label>Category<select value={liveCategory} onChange={event => setLiveCategory(event.target.value)}><option>Chat & community</option><option>Music & performance</option><option>Learning & tutorials</option><option>Gaming</option><option>Arts & creativity</option><option>News & discussion</option></select></label><label>Audience<select value={liveAudience} onChange={event => setLiveAudience(event.target.value)}><option>Everyone</option><option>Followers</option><option>Subscribers</option></select></label></div><label className="live-safety-check"><input type="checkbox" checked={liveSafety} onChange={event => setLiveSafety(event.target.checked)}/> I agree to follow Grootplus LIVE safety and community rules.</label><button className="primary-button" disabled={!liveTitle.trim() || !liveSafety} onClick={() => setNotice("LIVE setup saved as a local preview. Broadcasting, moderation, gifts and payouts will be enabled in the backend stage.")}>Save LIVE setup preview</button><p className="muted-note">No broadcast starts from this preview. Live video, chat moderation, age and safety checks, gift transactions and payouts require backend services.</p></div>}<div className="live-benefit-row"><span><Gift size={15}/> Viewer gifts</span><span><Users size={15}/> Global audience</span><span><ShieldCheck size={15}/> Safety controls</span></div></section>
            <section className="settings-card"><div className="card-title-row"><div><h2>Subscriptions on your profile</h2><p>Let people support your work through monthly or annual memberships.</p></div><span className="demo-pill">DEMO</span></div><div className="setting-toggle-row"><div><strong>Enable subscription offer</strong><span>Preview a paid membership on your profile.</span></div><button className={"theme-switch-button" + (ownSubscriptionEnabled ? " enabled" : "")} onClick={() => setOwnSubscriptionEnabled(!ownSubscriptionEnabled)}>{ownSubscriptionEnabled ? "On" : "Off"}</button></div><div className="pricing-controls"><label>Billing region<select value={region} onChange={event => setRegion(event.target.value)}>{Object.keys(regionalPrices).map(item => <option key={item}>{item}</option>)}</select></label><label>Suggested tier<select value={priceTier} onChange={event => setPriceTier(event.target.value as "entry" | "supporter" | "premium")}><option value="entry">Entry</option><option value="supporter">Supporter</option><option value="premium">Premium</option></select></label></div><div className="billing-switch"><button className={!annual ? "selected" : ""} onClick={() => setAnnual(false)}>Monthly</button><button className={annual ? "selected" : ""} onClick={() => setAnnual(true)}>Annual · suggested 2 months free</button></div><div className="price-preview"><div><span>Your suggested subscription price</span><strong>{formatPrice(displayedPrice)} <small>/{annual ? "year" : "month"}</small></strong></div><p>First payment split: {formatPrice(Number(displayedPrice) * 0.95)} to you and {formatPrice(Number(displayedPrice) * 0.05)} to Grootplus (5% once). Renewals: 0% Grootplus commission.</p></div></section>
            <section className="settings-card"><h2>Support other Groot creators</h2><p>Try subscribing to a fictional account. This is a local simulation with no payment.</p>{suggestedPeople.filter(person => person.id !== activeAccountId).map(person => <div className="creator-sub-row" key={person.id}><Avatar initials={person.initials} color={person.color} small/><div><strong>{person.name} <AccountTick level={person.verification}/></strong><small>{person.role}</small></div><button className="outline-button compact" onClick={() => subscribeTo(person.handle)}>{subscriptions.includes(person.handle) ? "Subscribed" : "Subscribe"}</button>{subscriptions.includes(person.handle) && <button className="text-action" onClick={() => setNotice("Demo renewal: 0% Grootplus commission; 100% creator share before provider costs and taxes. No payment was taken.")}>Renewal preview</button>}</div>)}</section>
            <section className="settings-card"><h2>Creator earnings rules</h2><div className="revenue-rule"><span>First subscription payment</span><b>95% you · 5% Grootplus</b></div><div className="revenue-rule"><span>Subscription renewals</span><b>100% you · 0% Grootplus</b></div><div className="revenue-rule"><span>Gifts through comments</span><b>100% recipient · 0% Grootplus</b></div><small className="muted-note">All shares are before payment provider costs, taxes, refunds and legally required deductions. Demo figures are not withdrawable.</small></section>
            <section className="settings-card"><div className="card-title-row"><div><h2>Verification tiers</h2><p>Ticks identify account category and completed checks. Buying a subscription alone does not guarantee verification.</p><div className="revenue-rule"><span><AccountTick level="premium"/> Premium creator</span><b>Blue tick · Entry premium tier</b></div><div className="revenue-rule"><span><AccountTick level="business"/> Verified business</span><b>Gold tick · Business verification</b></div><div className="revenue-rule"><span>Ordinary account</span><b>No tick</b></div><h2>Request verification</h2><p>Verification review is not connected in this demo.</p></div><BadgeCheck size={22}/></div><div className="revenue-rule"><span>Demo status</span><b>Not verified</b></div><button className="outline-button" onClick={() => { setVerificationRequested(true); setNotice("Demo verification interest recorded locally. Identity checks are not connected."); }}>{verificationRequested ? "Interest recorded in demo" : "Preview verification request"}</button></section>
            <section className="settings-card"><div className="card-title-row"><div><h2>Post promotion and advertising</h2><p>Promoted content must be clearly labelled and reviewed.</p></div><Megaphone size={22}/></div><button className="outline-button" onClick={() => setShowAdTools(!showAdTools)}>{showAdTools ? "Hide promotion preview" : "Open promotion preview"}</button>{showAdTools && <div className="promotion-preview"><strong>Boost a post</strong><p>Choose an eligible post, audience and campaign budget. This demo does not charge or deliver advertisements.</p>{posts.filter(post => post.handle === account.handle).map(post => <div className="revenue-rule" key={post.id}><span>{post.body.slice(0,54)}...</span><button className="outline-button compact" onClick={() => boostPost(post.id)}>{boostedPosts.includes(post.id) ? "Preview saved" : "Preview boost"}</button></div>)}</div>}</section>
            <section className="settings-card"><h2>Recent gift activity · Preview</h2>{giftHistory.length ? giftHistory.slice(0,5).map((gift,index) => <div className="revenue-rule" key={index}><span>{gift}</span><b>0% commission</b></div>) : <p>No gifts in this demo session yet. Try sending one from a post's comments.</p>}</section>
          </div>}

          {section === "Settings" && (
            <div className="settings-layout">
              <div className="settings-tabs">
                {["Account", "Privacy", "Interests", "Appearance"].map(tab => (
                  <button
                    className={settingsTab === tab ? "selected" : ""}
                    key={tab}
                    onClick={() => setSettingsTab(tab)}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              {settingsTab === "Interests" ? (
                <InterestsPanel />
              ) : (
                <div className="settings-card">
                  <h2>{settingsTab} settings</h2>
                  <p>
                    {settingsTab === "Account"
                      ? (signedInAccount ? "Your Grootplus account is connected. Your profile details are loaded from your signed-in account." : "You are exploring with a fictional preview account. Sign in to use your own Grootplus identity.")
                      : settingsTab === "Privacy"
                        ? "Privacy, blocking and reporting controls must be completed before real member accounts launch."
                        : "Choose your appearance for this browser."}
                  </p>
                  {settingsTab === "Account" && (
                    <>
                      <div className="revenue-rule"><span>Account identity</span><b>{account.handle}</b></div>
                      <div className="revenue-rule"><span>Account name</span><b>{account.name}</b></div>
                    </>
                  )}
                  {settingsTab === "Privacy" && (
                    <div className="preview-disclaimer">
                      <strong>Safety before public accounts</strong>
                      <p>Real account privacy, age protections, reporting, blocking and moderation are required before opening registration.</p>
                    </div>
                  )}
                  {settingsTab === "Appearance" && (
                    <button className="theme-switch-button enabled" onClick={() => setDarkMode(!darkMode)}>
                      {darkMode ? "Switch to light" : "Switch to dark"}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {section === "Help" && <div className="help-list"><div className="help-card"><ShieldCheck/><div><h3>Safety and privacy</h3><p>Demo profiles are fictional. Do not enter personal or payment information.</p></div></div><div className="help-card"><Wallet/><div><h3>Subscriptions and gifts</h3><p>Creator subscriptions and gifts are simulated. The agreed model is 5% Grootplus commission on the first subscription payment only, 0% on renewals and 0% on gifts.</p></div></div><div className="help-card"><ImageIcon/><div><h3>Original media quality</h3><p>The planned media system keeps original uploads untouched and creates optimised delivery copies. Upload storage and processing are not connected in this preview.</p></div></div><div className="help-card"><Wallet/><div><h3>Monetisation terms and safeguards</h3><p>Subscription owners set their own benefits and choose from suggested regional prices. Grootplus receives 5% only on the first successful subscription payment between the same two accounts; renewals and gifts carry 0% Grootplus commission. Provider fees, taxes, refunds and chargebacks are separate. Re-subscribing after cancellation does not trigger a second platform commission. Earnings remain pending until payment settlement and payout eligibility checks. Earnings are not guaranteed, and real monetisation requires age eligibility, identity, payment and legal checks. Ads and boosted posts must be labelled clearly; boosting does not guarantee reach.</p></div></div><div className="preview-disclaimer"><strong>About this release</strong><p>Grootplus is an interactive product preview. Posts, follows, gifts, subscriptions and messages are stored only in this browser session. No real accounts or shared content are available yet.</p></div></div>}
        </main>
      </div>

      <nav className="mobile-dock">{[{label:"Home" as Section,icon:Home},{label:"Reels" as Section,icon:Clapperboard},{label:"People" as Section,icon:Users},{label:"Messages" as Section,icon:MessageCircle},{label:"Notifications" as Section,icon:Bell}].map(({label,icon:Icon}) => <button key={label} className={section === label ? "dock-active" : ""} onClick={() => choose(label)}><span className="dock-icon-wrap"><Icon size={19}/>{label === "Notifications" && unreadNotificationCount > 0 && <i className="dock-notification-badge">{unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}</i>}</span><span>{label}</span></button>)}</nav>

      {activeStory && <div className="story-viewer-backdrop" onClick={() => setActiveStory(null)}><section className={"story-viewer story-viewer-" + activeStory.color} onClick={event => event.stopPropagation()}><div className="story-viewer-progress"><i/></div><div className="story-viewer-head"><Avatar initials={activeStory.initials} color={activeStory.color} small/><strong>{activeStory.name}</strong><span>Demo story · 2h</span><button onClick={() => setActiveStory(null)} aria-label="Close story"><X size={20}/></button></div><div className="story-viewer-content"><strong>{activeStory.name}</strong><p>{activeStory.bio}</p><small>Sample story · Stories are preview-only</small></div></section></div>}
      {showStoryComposer && <div className="modal-backdrop" onClick={() => setShowStoryComposer(false)}><section className="story-compose-modal" onClick={event => event.stopPropagation()}><div className="card-title-row"><div><h2>Add to your story</h2><p>Share a short text update · demo only</p></div><button className="icon-button" onClick={() => setShowStoryComposer(false)} aria-label="Close"><X size={18}/></button></div><textarea value={storyDraft} onChange={event => setStoryDraft(event.target.value)} placeholder="What would you like people to see?" rows={4}/><button className="primary-button" disabled={!storyDraft.trim()} onClick={() => {setOwnStory(storyDraft.trim());setStoryDraft("");setShowStoryComposer(false);setNotice("Your story was added to this browser preview only. It is not visible to other accounts.");}}>Share story</button></section></div>}

      {giftTarget && <div className="modal-backdrop" onClick={() => setGiftTarget(null)}><div className="gift-modal" onClick={event => event.stopPropagation()}><div className="card-title-row"><div><h2>Send a gift</h2><p>To {giftTarget.recipient} · demo only</p></div><button className="icon-button" onClick={() => setGiftTarget(null)}><X size={18}/></button></div><div className="gift-grid">{giftItems.map(item => <button className="gift-option" key={item.name} onClick={() => sendGift(item)}><strong>{item.emoji}</strong><span>{item.name}</span><small>{giftPriceLabel(item)}</small></button>)}</div></div></div>}
    </div>
  );
}

function relativeCommentTime(value: string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return seconds + "s";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return minutes + "m";
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + "h";
  const days = Math.floor(hours / 24);
  return days < 7 ? days + "d" : new Date(value).toLocaleDateString();
}

const canEditComment = (createdAt: string) =>
  Date.now() - new Date(createdAt).getTime() <= 15 * 60 * 1000;

type LiveComment = {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
  created_at: string;
  updated_at?: string;
  parent_comment_id: string | null;
  author: { id: string; username: string | null; display_name: string; avatar_url: string | null } | null;
  comment_likes: { user_id: string }[];
};

function PostCard({ post, liked, setLiked, saved, setSaved, openComments, setOpenComments, focusCommentId, focusPostId, focusVersion, notificationFocusFading, onNotificationFocusReady, setGiftTarget, setNotice, isOwn, boostPost, boostedPosts }: {
  post: Post; liked: number[]; setLiked: (value: number[] | ((current: number[]) => number[])) => void;
  saved: number[]; setSaved: (value: number[] | ((current: number[]) => number[])) => void;
  openComments: number | null; setOpenComments: (value: number | null) => void;
  focusCommentId: string | null; focusPostId: string | null; focusVersion: number; notificationFocusFading: boolean; onNotificationFocusReady: () => void;
  setGiftTarget: (value: { postId: number; recipient: string } | null) => void; setNotice: (value: string) => void;
  isOwn: boolean; boostPost: (id: number) => void; boostedPosts: number[];
}) {
  const [likeCount, setLikeCount] = useState(post.likes);
  const [comments, setComments] = useState<LiveComment[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [commentError, setCommentError] = useState("");
  const [currentUserId, setCurrentUserId] = useState("");
  const [replyingTo, setReplyingTo] = useState<LiveComment | null>(null);
  const [editing, setEditing] = useState<LiveComment | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [fullTimes, setFullTimes] = useState<Record<string, boolean>>({});
  const isLiked = liked.includes(post.id), isSaved = saved.includes(post.id);

  async function loadComments() {
    if (!supabase || !post.dbId) return;
    const { data, error } = await supabase
      .from("comments")
      .select("id,post_id,author_id,body,created_at,updated_at,parent_comment_id,author:profiles!comments_author_id_fkey(id,username,display_name,avatar_url),comment_likes(user_id)")
      .eq("post_id", post.dbId)
      .order("created_at", { ascending: true });
    if (error) {
      setCommentError(error.message);
      return;
    }
    setComments((data ?? []) as unknown as LiveComment[]);
    setCommentError("");
  }

  useEffect(() => {
    if (!focusCommentId || openComments !== post.id || !comments.length) return;
    const target = comments.find(comment => comment.id === focusCommentId);
    if (!target) return;
    const element = document.getElementById("notification-comment-" + focusCommentId);
    if (!element) return;
    element.scrollIntoView({ behavior: "smooth", block: "center" });
    onNotificationFocusReady();
  }, [focusCommentId, focusVersion, openComments, post.id, comments]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase || !post.dbId) return;
      const { data: auth } = await supabase.auth.getUser();
      if (active) setCurrentUserId(auth.user?.id || "");
      const [likes, userLike] = await Promise.all([
        supabase.from("post_likes").select("user_id").eq("post_id", post.dbId),
        auth.user
          ? supabase.from("post_likes").select("post_id").eq("post_id", post.dbId).eq("user_id", auth.user.id).maybeSingle()
          : Promise.resolve({ data: null, error: null })
      ]);
      if (!active) return;
      setLikeCount(likes.data?.length || 0);
      if (userLike.data) setLiked(current => current.includes(post.id) ? current : [...current, post.id]);
      await loadComments();
    }
    void load();
    return () => { active = false; };
  }, [post.dbId]);

  async function like() {
    if (!supabase || !post.dbId) {
      setNotice("Sign in to like a published community post.");
      return;
    }
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      setNotice("Sign in to like this post.");
      return;
    }
    if (isLiked) {
      const { error } = await supabase.from("post_likes").delete().eq("post_id", post.dbId).eq("user_id", data.user.id);
      if (error) { setNotice("Could not remove your like."); return; }
      setLiked(current => current.filter(id => id !== post.id));
      setLikeCount(count => Math.max(0, count - 1));
    } else {
      const { error } = await supabase.from("post_likes").insert({ post_id: post.dbId, user_id: data.user.id });
      if (error && error.code !== "23505") { setNotice("Could not save your like."); return; }
      setLiked(current => current.includes(post.id) ? current : [...current, post.id]);
      setLikeCount(count => count + 1);
    }
  }

  async function submitComment(event: React.FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!supabase || !post.dbId || !currentUserId || !body || busy) return;
    setBusy(true);
    setCommentError("");
    const { error } = await supabase.from("comments").insert({
      post_id: post.dbId,
      author_id: currentUserId,
      body,
      parent_comment_id: replyingTo?.post_id === post.dbId ? replyingTo.id : null
    });
    if (error) {
      setCommentError(error.message);
    } else {
      setDraft("");
      setReplyingTo(null);
      await loadComments();
    }
    setBusy(false);
  }

  async function toggleCommentLike(comment: LiveComment) {
    if (!supabase || !currentUserId) {
      setNotice("Sign in to like a comment.");
      return;
    }
    const alreadyLiked = comment.comment_likes?.some(item => item.user_id === currentUserId);
    const result = alreadyLiked
      ? await supabase.from("comment_likes").delete().eq("comment_id", comment.id).eq("user_id", currentUserId)
      : await supabase.from("comment_likes").insert({ comment_id: comment.id, user_id: currentUserId });
    if (result.error) {
      setCommentError(result.error.message);
    } else {
      await loadComments();
    }
  }

  async function saveCommentEdit() {
    if (!supabase || !editing || !editDraft.trim() || busy) return;
    setBusy(true);
    const { error } = await supabase.rpc("edit_comment", {
      target_comment_id: editing.id,
      new_body: editDraft.trim()
    });
    if (error) {
      setCommentError(error.message);
    } else {
      setEditing(null);
      setEditDraft("");
      await loadComments();
    }
    setBusy(false);
  }

  const roots = comments.filter(comment => !comment.parent_comment_id);
  const repliesFor = (commentId: string) => comments.filter(comment => comment.parent_comment_id === commentId);
  const commentAuthor = (comment: LiveComment) =>
    comment.author?.display_name || comment.author?.username || "Grootplus member";
  const commentInitial = (comment: LiveComment) => commentAuthor(comment).trim().slice(0, 1).toUpperCase() || "G";

  useEffect(() => {
    if (focusPostId !== post.dbId) return;
    const element = document.getElementById("notification-post-" + post.dbId);
    if (!element) return;
    element.scrollIntoView({ behavior: "smooth", block: "center" });
    onNotificationFocusReady();
  }, [focusPostId, focusVersion, post.dbId]);

  return <article id={post.dbId ? "notification-post-" + post.dbId : undefined} className={"post-card" + (boostedPosts.includes(post.id) ? " post-boosted" : "")} style={focusPostId === post.dbId ? { backgroundColor: notificationFocusFading ? "transparent" : "rgba(34, 76, 126, .16)", transition: "none" } : undefined}>
    <div className="post-header">
      <Avatar initials={post.initials} color={post.color}/>
      <div className="post-author"><strong>{post.author} <AccountTick level={post.verification || "none"}/> {post.dbId ? null : <span className="demo-label">DEMO</span>}</strong></div>
      <button className="more-button" aria-label="Post options" onClick={() => setNotice(post.dbId ? "Post options will be connected next." : "This is a fictional demo post.")}><MoreHorizontal size={19}/></button>
    </div>
    {post.body && <p className="post-body">{post.body}</p>}
    {post.mediaUrl && <div className="post-media-content">{post.mediaType === "image" ? <img src={post.mediaUrl} alt="Post attachment"/> : <video src={post.mediaUrl} controls playsInline/>}</div>}
    <div className="post-actions">
      <button className={isLiked ? "post-action is-liked" : "post-action"} onClick={() => void like()}><Heart size={16} fill={isLiked ? "currentColor" : "none"}/>{post.dbId ? likeCount : post.likes + (isLiked ? 1 : 0)} <span>Like</span></button>
      <button className="post-action" onClick={() => setOpenComments(openComments === post.id ? null : post.id)}><MessageCircle size={16}/>{post.dbId ? comments.length : post.comments} <span>Comments</span></button>
      <button className={isSaved ? "post-action is-saved save-action" : "post-action save-action"} onClick={() => setSaved(current => isSaved ? current.filter(id => id !== post.id) : [...current, post.id])}><Bookmark size={16}/><span>{isSaved ? "Saved" : "Save"}</span></button>
      {isOwn && <button className="post-action" onClick={() => boostPost(post.id)}><ArrowUpRight size={15}/><span>{boostedPosts.includes(post.id) ? "Boost preview" : "Boost"}</span></button>}
    </div>
    {openComments === post.id && <div className="comment-section">
      {post.dbId ? <>
        {roots.map(comment => {
          const likedComment = comment.comment_likes?.some(item => item.user_id === currentUserId);
          const replies = repliesFor(comment.id);
          return <div className="comment-thread" key={comment.id}>
            <div id={"notification-comment-" + comment.id} className={"comment-row" + (focusCommentId === comment.id ? " notification-focus" : "")} style={focusCommentId === comment.id ? { background: notificationFocusFading ? "transparent" : "rgba(34, 76, 126, .19)", borderRadius: 12, padding: "8px 8px", margin: "5px 0", boxSizing: "border-box", transition: "none" } : undefined}>
              <div className="avatar blue comment-avatar">{commentInitial(comment)}</div>
              <div className="comment-main">
                <div className="comment-bubble">
                  <strong>{commentAuthor(comment)}</strong>
                  {editing?.id === comment.id
                    ? <div className="comment-edit-box"><textarea value={editDraft} onChange={event => setEditDraft(event.target.value)} maxLength={2000}/><button disabled={busy || !editDraft.trim()} onClick={() => void saveCommentEdit()}><Check size={14}/> Save</button><button onClick={() => setEditing(null)}>Cancel</button></div>
                    : <p>{comment.body}</p>}
                </div>
                <div className="comment-meta">
                  <button className="comment-time" onClick={() => setFullTimes(current => ({ ...current, [comment.id]: !current[comment.id] }))}>{fullTimes[comment.id] ? new Date(comment.created_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : relativeCommentTime(comment.created_at)}</button>
                  <button onClick={() => { setReplyingTo(comment); setDraft(""); }}>Reply</button>
                  {comment.author_id === currentUserId && canEditComment(comment.created_at) && <button onClick={() => { setEditing(comment); setEditDraft(comment.body); }}><Pencil size={12}/> Edit</button>}
                </div>
              </div>
              <button className={likedComment ? "comment-heart liked" : "comment-heart"} aria-label="Like comment" onClick={() => void toggleCommentLike(comment)}><Heart size={16} fill={likedComment ? "currentColor" : "none"}/><small>{comment.comment_likes?.length || 0}</small></button>
            </div>
            {replies.map(reply => {
              const replyLiked = reply.comment_likes?.some(item => item.user_id === currentUserId);
              return <div id={"notification-comment-" + reply.id} className={"comment-row reply-row" + (focusCommentId === reply.id ? " notification-focus" : "")} style={focusCommentId === reply.id ? { background: notificationFocusFading ? "transparent" : "rgba(34, 76, 126, .19)", borderRadius: 12, padding: "8px 8px", margin: "5px 0", boxSizing: "border-box", transition: "none" } : undefined} key={reply.id}>
                <div className="avatar blue comment-avatar">{commentInitial(reply)}</div>
                <div className="comment-main">
                  <div className="comment-bubble"><strong>{commentAuthor(reply)}</strong><p>{reply.body}</p></div>
                  <div className="comment-meta">
                    <button className="comment-time" onClick={() => setFullTimes(current => ({ ...current, [reply.id]: !fullTimes[reply.id] }))}>{fullTimes[reply.id] ? new Date(reply.created_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : relativeCommentTime(reply.created_at)}</button>
                    {reply.author_id === currentUserId && canEditComment(reply.created_at) && <button onClick={() => { setEditing(reply); setEditDraft(reply.body); }}><Pencil size={12}/> Edit</button>}
                  </div>
                </div>
                <button className={replyLiked ? "comment-heart liked" : "comment-heart"} aria-label="Like reply" onClick={() => void toggleCommentLike(reply)}><Heart size={16} fill={replyLiked ? "currentColor" : "none"}/><small>{reply.comment_likes?.length || 0}</small></button>
              </div>;
            })}
            <button className="reply-link" onClick={() => { setReplyingTo(comment); setDraft(""); }}><Reply size={13}/> Reply</button>
          </div>;
        })}
        {replyingTo?.post_id === post.dbId && <div className="replying-label">Replying to {commentAuthor(replyingTo)} <button onClick={() => setReplyingTo(null)}>Cancel</button></div>}
        <form className="comment-composer" onSubmit={submitComment}>
          <input value={draft} onChange={event => setDraft(event.target.value)} placeholder={replyingTo?.post_id === post.dbId ? "Write a reply…" : "Write a comment…"} maxLength={2000}/>
          <button disabled={busy || !draft.trim()} aria-label="Send comment"><Send size={16}/></button>
        </form>
        {commentError && <div className="comment-error" role="alert">{commentError}</div>}
      </> : <div className="comment-empty">Comments are available on published community posts.</div>}
      <button className="comment-gift-link" onClick={() => setGiftTarget({ postId: post.id, recipient: post.author })}><Gift size={14}/> Gifts are not available in this preview</button>
    </div>}
  </article>;
}

export default App;