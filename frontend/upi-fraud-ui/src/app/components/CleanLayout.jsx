import React, { useState, useEffect, useRef } from 'react';
import TransactionTable from './TransactionTable';

const CleanDashboard = ({ user, onLogout }) => {
  const [alerts, setAlerts] = useState([
    { title: 'Suspicious IP', desc: 'Login attempt from Munich, DE', time: 'Just now', type: 'warning' },
    { title: 'Heavy Load', desc: 'Database querying above 90%', time: '12m ago', type: 'info' },
  ]);

  const [notification, setNotification] = useState(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const menuRef = useRef(null);

  const triggerFraudAlert = () => {
    const newAlert = {
      title: 'Fraud Detected',
      desc: 'High-risk UPI transaction flagged',
      time: 'Just now',
      type: 'fraud'
    };
    setAlerts([newAlert, ...alerts.slice(0, 4)]);
    setNotification(newAlert);
    setTimeout(() => setNotification(null), 5000);
  };

  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowProfileMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="flex min-h-screen bg-[var(--background)] text-[var(--foreground)] font-sans antialiased relative selection:bg-[var(--accent)]/10">
      
      {/* Toast Notification - Editorial Style */}
      {notification && (
        <div className="fixed bottom-10 right-10 z-[100] animate-fade-in">
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-5 shadow-lg flex items-center gap-5 min-w-[360px] border-t-2 border-t-[var(--accent)]">
             <div className="w-2 h-2 bg-[var(--danger)] rounded-full shrink-0" />
             <div className="flex-1">
                <p className="text-xs font-bold uppercase tracking-widest text-[var(--foreground)]">{notification.title}</p>
                <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">{notification.desc}</p>
             </div>
             <button onClick={() => setNotification(null)} className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
             </button>
          </div>
        </div>
      )}

      {/* Sidebar - Refined Editorial */}
      <aside className="w-72 bg-[var(--card)] flex flex-col shrink-0 z-20 border-r border-[var(--border)]">
        <div className="h-24 flex items-center px-10">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-[var(--accent)] rounded flex items-center justify-center text-white font-serif text-2xl shadow-sm">F</div>
            <span className="font-serif text-2xl text-[var(--foreground)] tracking-tight">PayGuard</span>
          </div>
        </div>
        
        <nav className="flex-1 px-8 py-10 space-y-2">
          <p className="small-caps text-[var(--muted-foreground)] mb-6 ml-2">Main Registry</p>
          {[
            { name: 'Dashboard', active: true, icon: '🏛️' },
            { name: 'Analysis', active: false, icon: '📜' },
            { name: 'Network', active: false, icon: '🖇️' },
            { name: 'Security', active: false, icon: '🛡️' },
            { name: 'Settings', active: false, icon: '⚙️' },
          ].map((item) => (
            <button
              key={item.name}
              className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-md text-sm transition-all ${
                item.active 
                  ? 'bg-[var(--muted)] text-[var(--accent)] font-semibold' 
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]/50'
              }`}
            >
              <span className="text-lg opacity-80">{item.icon}</span>
              {item.name}
            </button>
          ))}
        </nav>

        {/* System Simulation Tool */}
        <div className="p-8 border-t border-[var(--border)]">
           <button 
             onClick={triggerFraudAlert}
             className="w-full py-3.5 bg-[var(--muted)] hover:bg-[var(--border)] rounded-md text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--muted-foreground)] hover:text-[var(--accent)] transition-all border border-transparent"
           >
             Simulate Audit
           </button>
        </div>
      </aside>

      {/* Main Content Body */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        
        {/* Top Navbar - Clean & Literary */}
        <header className="h-24 flex items-center justify-between px-12 bg-[var(--background)] border-b border-[var(--border)] sticky top-0 z-10">
          <div className="flex items-center gap-4 small-caps text-[var(--muted-foreground)]">
            <span>Terminal</span>
            <span className="text-[var(--border)]">/</span>
            <span className="text-[var(--foreground)]">Overview</span>
          </div>
          
          <div className="flex items-center gap-8">
             <div className="hidden lg:flex gap-8 small-caps text-[var(--muted-foreground)] pr-8 border-r border-[var(--border)]">
                <span className="hover:text-[var(--accent)] cursor-pointer transition-colors">Documentation</span>
                <span className="hover:text-[var(--accent)] cursor-pointer transition-colors">Help</span>
             </div>
             
             {/* User Profile Dropdown */}
             <div className="relative" ref={menuRef}>
                <button 
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  className="flex items-center gap-3 p-1 rounded-full hover:bg-[var(--muted)] transition-all pr-4 border border-transparent hover:border-[var(--border)]"
                >
                  <div className="w-11 h-11 bg-[var(--accent)] rounded-full flex items-center justify-center font-bold text-xs text-white shadow-sm border-2 border-[var(--card)]">
                    {user?.email?.[0]?.toUpperCase() ?? "A"}
                  </div>
                  <div className="hidden md:block text-left">
                    <p className="text-xs font-bold text-[var(--foreground)] leading-none">{user?.email?.split("@")[0] ?? "Admin"}</p>
                    <p className="text-[9px] text-[var(--muted-foreground)] mt-1 font-bold uppercase tracking-widest">Authority</p>
                  </div>
                </button>

                {showProfileMenu && (
                  <div className="absolute right-0 mt-3 w-56 bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-xl py-2 animate-fade-in z-50">
                    <div className="px-4 py-3 border-b border-[var(--border)] mb-2">
                      <p className="text-[10px] text-[var(--muted-foreground)] font-bold uppercase tracking-widest mb-1">Authenticated Account</p>
                      <p className="text-xs font-semibold text-[var(--foreground)] truncate">{user?.email ?? "admin@sentinel.ai"}</p>
                    </div>
                    
                    <button className="w-full flex items-center gap-3 px-4 py-2.5 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition-all">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                      Account Profile
                    </button>
                    
                    <button
                      onClick={onLogout}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-[var(--danger)] hover:bg-[var(--danger)]/5 transition-all mt-2"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                      Terminate Session
                    </button>
                  </div>
                )}
             </div>
          </div>
        </header>

        {/* Dashboard Content */}
        <main className="flex-1 overflow-y-auto px-12 pb-24 pt-12">
          <div className="max-w-6xl mx-auto space-y-20">
            
            {/* Editorial Rule Divider */}
            <div className="mb-12 flex items-center gap-6">
              <span className="small-caps text-[var(--accent)]">System Intelligence</span>
              <div className="h-px flex-1 bg-[var(--border)]" />
            </div>

            {/* Hero Section */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-10">
              <div className="max-w-2xl space-y-4">
                <h1 className="text-6xl text-[var(--foreground)] font-serif leading-[1.1]">Fraud Monitoring</h1>
                <p className="text-lg text-[var(--muted-foreground)] font-medium leading-relaxed max-w-lg">
                  A high-fidelity surveillance interface for detecting anomalies within national UPI infrastructure.
                </p>
              </div>
              <div className="flex gap-4">
                 <button className="bg-[var(--card)] hover:bg-[var(--muted)] text-[var(--foreground)] px-8 py-3 rounded-md text-xs font-bold transition-all border border-[var(--border)] shadow-sm">
                    View Registry
                 </button>
                 <button className="bg-[var(--accent)] hover:bg-[var(--accent-secondary)] text-white px-8 py-3 rounded-md text-xs font-bold transition-all shadow-md active:scale-95">
                    Start Surveillance
                 </button>
              </div>
            </div>

            {/* Layout Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-16">
              
              {/* Primary Workspace */}
              <div className="lg:col-span-8 space-y-20">
                
                {/* Scorecards - Editorial Style */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  {[
                    { label: 'Network Risk', val: 'Minimal', color: 'text-[var(--success)]' },
                    { label: 'Batch Volume', val: '12.4k', color: 'text-[var(--accent)]' },
                    { label: 'SLA Status', val: '99.99%', color: 'text-[var(--warning)]' },
                  ].map((card, i) => (
                    <div key={i} className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-8 flex flex-col justify-between h-44 shadow-sm border-t-2 border-t-[var(--accent)]/10 hover:border-t-[var(--accent)] transition-all">
                       <p className="small-caps text-[var(--muted-foreground)] mb-6">{card.label}</p>
                       <p className={`text-4xl font-serif tracking-tight ${card.color}`}>{card.val}</p>
                    </div>
                  ))}
                </div>

                {/* Transaction Terminal */}
                <div className="animate-fade-in">
                  <TransactionTable />
                </div>
              </div>

              {/* Auxiliary Panel */}
              <aside className="lg:col-span-4 space-y-16">
                
                {/* Security Feed */}
                <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-10 shadow-sm">
                   <div className="flex items-center justify-between mb-10 pb-6 border-b border-[var(--border)]">
                      <h3 className="small-caps text-[var(--foreground)]">Security Feed</h3>
                      <div className="flex items-center gap-2">
                         <span className="w-1.5 h-1.5 bg-[var(--success)] rounded-full animate-pulse" />
                      </div>
                   </div>
                   <div className="space-y-10">
                      {alerts.map((alert, i) => (
                         <div key={i} className="group cursor-pointer animate-fade-in">
                            <div className="flex justify-between items-start mb-2">
                               <p className={`text-xs font-bold transition-colors ${alert.type === 'fraud' ? 'text-[var(--danger)]' : 'text-[var(--foreground)] group-hover:text-[var(--accent)]'}`}>
                                  {alert.title}
                               </p>
                               <span className="text-[10px] text-[var(--muted-foreground)] font-mono">{alert.time}</span>
                            </div>
                            <p className="text-[11px] text-[var(--muted-foreground)] leading-relaxed group-hover:text-[var(--foreground)] transition-colors">{alert.desc}</p>
                         </div>
                      ))}
                   </div>
                   <button className="w-full mt-12 py-4 bg-[var(--muted)] hover:bg-[var(--border)] rounded-md text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-all border border-transparent">
                      Export Logs
                   </button>
                </div>

                {/* Connectivity Chart */}
                <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-10 shadow-sm">
                   <div className="flex items-center justify-between mb-10 pb-6 border-b border-[var(--border)]">
                      <h3 className="small-caps text-[var(--foreground)]">Node Load</h3>
                      <span className="text-[10px] text-[var(--accent)] font-bold font-mono">Realtime</span>
                   </div>
                   <div className="h-28 flex items-end gap-2 px-1">
                      {[40, 70, 45, 90, 65, 80, 50, 85, 95, 60, 75, 40].map((h, i) => (
                         <div 
                            key={i} 
                            className="flex-1 bg-[var(--accent)]/10 rounded-sm hover:bg-[var(--accent)] transition-all cursor-crosshair" 
                            style={{ height: `${h}%` }}
                         />
                      ))}
                   </div>
                   <div className="mt-10 flex justify-between items-center pt-8 border-t border-[var(--border)]">
                      <p className="text-[10px] text-[var(--muted-foreground)] font-bold small-caps">Cluster Sync</p>
                      <p className="text-[10px] font-bold text-[var(--success)] small-caps">Stable</p>
                   </div>
                </div>

              </aside>

            </div>

          </div>
        </main>
      </div>
    </div>
  );
};

export default CleanDashboard;
