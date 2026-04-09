import { useState, useEffect, useCallback } from "react";
import { 
  LayoutDashboard, 
  MessageSquare, 
  Settings, 
  Mail, 
  Calendar as CalendarIcon, 
  Plus, 
  Send, 
  User, 
  Bot,
  LogOut,
  RefreshCw,
  ExternalLink,
  Sparkles
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import ReactMarkdown from "react-markdown";
import { getGmailMessages, getCalendarEvents, type GoogleTokens } from "@/src/services/googleService";
import { getGeminiResponse } from "@/src/services/geminiService";

type View = "dashboard" | "chat" | "settings";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export default function App() {
  const [activeView, setActiveView] = useState<View>("dashboard");
  const [tokens, setTokens] = useState<GoogleTokens | null>(null);
  const [gmail, setGmail] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);

  // Load tokens from localStorage on mount
  useEffect(() => {
    const savedTokens = localStorage.getItem("google_tokens");
    if (savedTokens) {
      try {
        setTokens(JSON.parse(savedTokens));
      } catch (e) {
        console.error("Failed to parse tokens", e);
      }
    }
  }, []);

  // Fetch data when tokens change
  useEffect(() => {
    if (tokens) {
      fetchGoogleData();
    }
  }, [tokens]);

  const fetchGoogleData = async () => {
    if (!tokens) return;
    try {
      const [messages, calendarEvents] = await Promise.all([
        getGmailMessages(tokens),
        getCalendarEvents(tokens)
      ]);
      setGmail(messages);
      setEvents(calendarEvents);
    } catch (error) {
      console.error("Error fetching Google data:", error);
    }
  };

  const handleConnect = async () => {
    setIsConnecting(true);
    try {
      const response = await fetch("/api/auth/url");
      const { url } = await response.json();
      
      const authWindow = window.open(url, "oauth_popup", "width=600,height=700");
      
      if (!authWindow) {
        alert("Please allow popups to connect your Google account.");
        setIsConnecting(false);
      }
    } catch (error) {
      console.error("OAuth error:", error);
      setIsConnecting(false);
    }
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === "OAUTH_AUTH_SUCCESS") {
        const newTokens = event.data.tokens;
        setTokens(newTokens);
        localStorage.setItem("google_tokens", JSON.stringify(newTokens));
        setIsConnecting(false);
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  const handleSendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = { role: "user", content: input };
    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const context = tokens ? JSON.stringify({
        recentEmails: gmail.map(m => ({
          subject: m.payload?.headers?.find((h: any) => h.name === "Subject")?.value,
          snippet: m.snippet
        })),
        upcomingEvents: events.map(e => ({
          summary: e.summary,
          start: e.start?.dateTime || e.start?.date
        }))
      }) : undefined;

      const response = await getGeminiResponse(input, context);
      setMessages(prev => [...prev, { role: "assistant", content: response || "I'm sorry, I couldn't process that." }]);
    } catch (error) {
      console.error("Gemini error:", error);
      setMessages(prev => [...prev, { role: "assistant", content: "Error: Failed to get response from Gemini." }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    setTokens(null);
    localStorage.removeItem("google_tokens");
    setGmail([]);
    setEvents([]);
  };

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-100 font-sans selection:bg-indigo-500/30">
      {/* Sidebar */}
      <aside className="w-64 border-r border-zinc-800 flex flex-col bg-zinc-900/50 backdrop-blur-xl">
        <div className="p-6 flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">Nexus</h1>
        </div>

        <nav className="flex-1 px-4 space-y-2">
          <NavItem 
            icon={<LayoutDashboard className="w-4 h-4" />} 
            label="Dashboard" 
            active={activeView === "dashboard"} 
            onClick={() => setActiveView("dashboard")} 
          />
          <NavItem 
            icon={<MessageSquare className="w-4 h-4" />} 
            label="Assistant" 
            active={activeView === "chat"} 
            onClick={() => setActiveView("chat")} 
          />
          <NavItem 
            icon={<Settings className="w-4 h-4" />} 
            label="Settings" 
            active={activeView === "settings"} 
            onClick={() => setActiveView("settings")} 
          />
        </nav>

        <div className="p-4 border-t border-zinc-800">
          {tokens ? (
            <Button variant="ghost" className="w-full justify-start text-zinc-400 hover:text-zinc-100" onClick={handleLogout}>
              <LogOut className="w-4 h-4 mr-2" />
              Disconnect
            </Button>
          ) : (
            <Button className="w-full bg-indigo-600 hover:bg-indigo-700 text-white" onClick={handleConnect} disabled={isConnecting}>
              <Plus className="w-4 h-4 mr-2" />
              {isConnecting ? "Connecting..." : "Connect Google"}
            </Button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        {/* Background Gradients */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-[20%] -right-[10%] w-[50%] h-[50%] bg-indigo-500/10 blur-[120px] rounded-full" />
          <div className="absolute -bottom-[20%] -left-[10%] w-[40%] h-[40%] bg-purple-500/10 blur-[120px] rounded-full" />
        </div>

        <header className="h-16 border-b border-zinc-800 flex items-center justify-between px-8 bg-zinc-950/50 backdrop-blur-md z-10">
          <h2 className="text-sm font-medium text-zinc-400 uppercase tracking-widest">
            {activeView}
          </h2>
          <div className="flex items-center gap-4">
            <Badge variant="outline" className="border-zinc-700 text-zinc-400">
              {format(new Date(), "EEEE, MMMM do")}
            </Badge>
            <Avatar className="w-8 h-8 border border-zinc-700">
              <AvatarImage src="https://picsum.photos/seed/user/100" />
              <AvatarFallback>U</AvatarFallback>
            </Avatar>
          </div>
        </header>

        <div className="flex-1 overflow-hidden relative z-10">
          <AnimatePresence mode="wait">
            {activeView === "dashboard" && (
              <motion.div 
                key="dashboard"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="p-8 h-full overflow-y-auto"
              >
                <div className="max-w-6xl mx-auto space-y-8">
                  <section>
                    <h3 className="text-3xl font-bold mb-2">Good morning, User</h3>
                    <p className="text-zinc-400">Here's what's happening in your world today.</p>
                  </section>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Calendar Card */}
                    <Card className="bg-zinc-900/50 border-zinc-800 backdrop-blur-sm col-span-2">
                      <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                          <CardTitle className="text-lg">Upcoming Events</CardTitle>
                          <CardDescription>Your schedule for the next 24 hours</CardDescription>
                        </div>
                        <CalendarIcon className="w-5 h-5 text-indigo-400" />
                      </CardHeader>
                      <CardContent>
                        {events.length > 0 ? (
                          <div className="space-y-4">
                            {events.map((event, i) => (
                              <div key={i} className="flex items-start gap-4 p-3 rounded-lg hover:bg-zinc-800/50 transition-colors">
                                <div className="text-xs font-mono text-zinc-500 pt-1">
                                  {format(new Date(event.start?.dateTime || event.start?.date), "HH:mm")}
                                </div>
                                <div>
                                  <div className="font-medium">{event.summary}</div>
                                  <div className="text-xs text-zinc-500">{event.location || "No location"}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="py-12 text-center text-zinc-500">
                            {tokens ? "No upcoming events found." : "Connect your Google account to see your calendar."}
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    {/* Quick Actions / Stats */}
                    <div className="space-y-6">
                      <Card className="bg-zinc-900/50 border-zinc-800 backdrop-blur-sm">
                        <CardHeader>
                          <CardTitle className="text-sm uppercase tracking-wider text-zinc-500">Daily Insight</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <p className="text-sm italic text-zinc-300">
                            "The best way to predict the future is to invent it."
                          </p>
                          <div className="mt-4 flex items-center gap-2 text-xs text-indigo-400 cursor-pointer hover:underline">
                            Learn more about Alan Kay <ExternalLink className="w-3 h-3" />
                          </div>
                        </CardContent>
                      </Card>

                      <Card className="bg-indigo-600/10 border-indigo-500/20 backdrop-blur-sm">
                        <CardHeader>
                          <CardTitle className="text-sm uppercase tracking-wider text-indigo-400">Nexus Suggestion</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <p className="text-sm text-indigo-100">
                            You have a gap between 2 PM and 4 PM. Would you like me to schedule some focus time?
                          </p>
                          <Button variant="link" className="p-0 h-auto text-indigo-400 text-xs mt-2" onClick={() => setActiveView("chat")}>
                            Ask Nexus
                          </Button>
                        </CardContent>
                      </Card>
                    </div>

                    {/* Gmail Card */}
                    <Card className="bg-zinc-900/50 border-zinc-800 backdrop-blur-sm col-span-3">
                      <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                          <CardTitle className="text-lg">Recent Emails</CardTitle>
                          <CardDescription>Stay on top of your inbox</CardDescription>
                        </div>
                        <Mail className="w-5 h-5 text-indigo-400" />
                      </CardHeader>
                      <CardContent>
                        {gmail.length > 0 ? (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {gmail.map((msg, i) => {
                              const subject = msg.payload?.headers?.find((h: any) => h.name === "Subject")?.value;
                              const from = msg.payload?.headers?.find((h: any) => h.name === "From")?.value;
                              return (
                                <div key={i} className="p-4 rounded-xl border border-zinc-800 bg-zinc-950/30 hover:border-zinc-700 transition-all group">
                                  <div className="flex justify-between items-start mb-2">
                                    <div className="text-xs font-medium text-indigo-400 truncate max-w-[200px]">{from}</div>
                                    <div className="text-[10px] text-zinc-600 uppercase tracking-tighter">Recently</div>
                                  </div>
                                  <div className="font-semibold text-sm mb-1 line-clamp-1 group-hover:text-indigo-300 transition-colors">{subject}</div>
                                  <div className="text-xs text-zinc-500 line-clamp-2">{msg.snippet}</div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="py-12 text-center text-zinc-500">
                            {tokens ? "No recent emails found." : "Connect your Google account to see your inbox."}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </div>
              </motion.div>
            )}

            {activeView === "chat" && (
              <motion.div 
                key="chat"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="flex flex-col h-full"
              >
                <ScrollArea className="flex-1 p-8">
                  <div className="max-w-3xl mx-auto space-y-8 pb-12">
                    {messages.length === 0 && (
                      <div className="text-center py-20 space-y-4">
                        <div className="w-16 h-16 bg-indigo-600/20 rounded-2xl flex items-center justify-center mx-auto mb-6">
                          <Bot className="w-8 h-8 text-indigo-400" />
                        </div>
                        <h3 className="text-2xl font-bold">How can I help you today?</h3>
                        <p className="text-zinc-500 max-w-md mx-auto">
                          I can analyze your emails, summarize your calendar, or just have a conversation about your day.
                        </p>
                        <div className="flex flex-wrap justify-center gap-2 pt-4">
                          <SuggestionChip label="Summarize my day" onClick={() => setInput("Summarize my day")} />
                          <SuggestionChip label="Any urgent emails?" onClick={() => setInput("Any urgent emails?")} />
                          <SuggestionChip label="What's my next meeting?" onClick={() => setInput("What's my next meeting?")} />
                        </div>
                      </div>
                    )}

                    {messages.map((msg, i) => (
                      <div key={i} className={cn(
                        "flex gap-4",
                        msg.role === "user" ? "flex-row-reverse" : "flex-row"
                      )}>
                        <Avatar className={cn(
                          "w-8 h-8",
                          msg.role === "user" ? "bg-zinc-800" : "bg-indigo-600"
                        )}>
                          {msg.role === "user" ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4 text-white" />}
                        </Avatar>
                        <div className={cn(
                          "max-w-[80%] rounded-2xl p-4 text-sm leading-relaxed",
                          msg.role === "user" 
                            ? "bg-indigo-600 text-white rounded-tr-none" 
                            : "bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-tl-none"
                        )}>
                          <div className="markdown-body prose prose-invert prose-sm max-w-none">
                            <ReactMarkdown>
                              {msg.content}
                            </ReactMarkdown>
                          </div>
                        </div>
                      </div>
                    ))}
                    {isLoading && (
                      <div className="flex gap-4">
                        <Avatar className="w-8 h-8 bg-indigo-600">
                          <Bot className="w-4 h-4 text-white" />
                        </Avatar>
                        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl rounded-tl-none p-4 flex gap-1">
                          <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1 }} className="w-1.5 h-1.5 bg-zinc-500 rounded-full" />
                          <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="w-1.5 h-1.5 bg-zinc-500 rounded-full" />
                          <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="w-1.5 h-1.5 bg-zinc-500 rounded-full" />
                        </div>
                      </div>
                    )}
                  </div>
                </ScrollArea>

                <div className="p-6 border-t border-zinc-800 bg-zinc-950/50 backdrop-blur-md">
                  <div className="max-w-3xl mx-auto relative">
                    <Input 
                      placeholder="Ask Nexus anything..." 
                      className="bg-zinc-900 border-zinc-800 h-14 pl-6 pr-14 rounded-2xl focus-visible:ring-indigo-500/50 focus-visible:ring-offset-0"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                    />
                    <Button 
                      size="icon" 
                      className="absolute right-2 top-2 h-10 w-10 bg-indigo-600 hover:bg-indigo-700 rounded-xl"
                      onClick={handleSendMessage}
                      disabled={isLoading || !input.trim()}
                    >
                      <Send className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}

            {activeView === "settings" && (
              <motion.div 
                key="settings"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="p-8 max-w-2xl mx-auto"
              >
                <h3 className="text-2xl font-bold mb-6">Settings</h3>
                <div className="space-y-6">
                  <Card className="bg-zinc-900/50 border-zinc-800">
                    <CardHeader>
                      <CardTitle>Google Integration</CardTitle>
                      <CardDescription>Manage your connected Google services</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex items-center justify-between p-4 rounded-lg bg-zinc-950/50 border border-zinc-800">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-indigo-600/20 rounded-full flex items-center justify-center">
                            <Sparkles className="w-5 h-5 text-indigo-400" />
                          </div>
                          <div>
                            <div className="font-medium">Google Ecosystem</div>
                            <div className="text-xs text-zinc-500">{tokens ? "Connected" : "Not connected"}</div>
                          </div>
                        </div>
                        {tokens ? (
                          <Button variant="outline" size="sm" className="border-zinc-700 hover:bg-zinc-800" onClick={handleLogout}>
                            Disconnect
                          </Button>
                        ) : (
                          <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700" onClick={handleConnect}>
                            Connect
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-zinc-900/50 border-zinc-800">
                    <CardHeader>
                      <CardTitle>Appearance</CardTitle>
                      <CardDescription>Customize how Nexus looks</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm">Theme</span>
                        <Badge variant="secondary">Dark Mode Only</Badge>
                      </div>
                      <Separator className="bg-zinc-800" />
                      <div className="flex items-center justify-between">
                        <span className="text-sm">Compact View</span>
                        <Button variant="outline" size="sm" className="border-zinc-700">Enable</Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

function NavItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200",
        active 
          ? "bg-indigo-600/10 text-indigo-400 shadow-[inset_0_0_0_1px_rgba(79,70,229,0.2)]" 
          : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/50"
      )}
    >
      {icon}
      {label}
      {active && <motion.div layoutId="active-pill" className="ml-auto w-1.5 h-1.5 bg-indigo-400 rounded-full" />}
    </button>
  );
}

function SuggestionChip({ label, onClick }: { label: string, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className="px-4 py-2 rounded-full border border-zinc-800 bg-zinc-900/50 text-xs text-zinc-400 hover:border-indigo-500/50 hover:text-indigo-400 transition-all"
    >
      {label}
    </button>
  );
}
