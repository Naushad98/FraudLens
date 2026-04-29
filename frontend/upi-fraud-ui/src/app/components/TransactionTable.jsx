import React, { useState } from 'react';

const TransactionTable = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  const initialTransactions = [
    { id: 1, merchant: 'Apple Store', amount: '-$1,249.00', status: 'safe', icon: '🍎' },
    { id: 2, merchant: 'Unknown Terminal', amount: '-$450.00', status: 'fraud', icon: '⚠️' },
    { id: 3, merchant: 'Amazon Services', amount: '-$89.99', status: 'safe', icon: '📦' },
    { id: 4, merchant: 'Starbucks Coffee', amount: '-$12.50', status: 'warning', icon: '☕' },
    { id: 5, merchant: 'Digital Ocean', amount: '-$45.00', status: 'safe', icon: '☁️' },
    { id: 6, merchant: 'Netflix Subscription', amount: '-$15.99', status: 'safe', icon: '📺' },
  ];

  const filteredTransactions = initialTransactions.filter((txn) => {
    const matchesSearch = txn.merchant.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterStatus === 'all' || txn.status === filterStatus;
    return matchesSearch && matchesFilter;
  });

  const getStatusStyle = (status) => {
    switch (status) {
      case 'fraud': return 'text-[var(--danger)] bg-[var(--danger)]/10';
      case 'warning': return 'text-[var(--warning)] bg-[var(--warning)]/10';
      case 'safe': return 'text-[var(--success)] bg-[var(--success)]/10';
      default: return 'text-[var(--muted-foreground)] bg-[var(--muted)]';
    }
  };

  return (
    <div className="w-full">
      {/* Control Bar - High Alignment */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-10 mb-12">
        <div className="space-y-2">
          <h3 className="text-3xl font-serif text-[var(--foreground)] tracking-tight">Active Registry</h3>
          <p className="small-caps text-[var(--muted-foreground)] font-bold">
            Audit Stream: {filteredTransactions.length} items logged
          </p>
        </div>

        <div className="flex items-center gap-4 w-full md:w-auto">
          {/* Search - Minimalist */}
          <div className="relative flex-1 md:w-80 group">
             <input
               type="text"
               placeholder="Search by merchant..."
               className="w-full bg-[var(--muted)] border border-[var(--border)] rounded-md px-5 py-3.5 text-xs text-[var(--foreground)] outline-none focus:border-[var(--accent)]/50 focus:bg-[var(--card)] transition-all placeholder:text-[var(--muted-foreground)]/60"
               value={searchTerm}
               onChange={(e) => setSearchTerm(e.target.value)}
             />
          </div>

          {/* Filter - Discrete */}
          <div className="relative">
            <select 
              className="bg-[var(--muted)] border border-[var(--border)] rounded-md px-6 py-3.5 text-xs text-[var(--muted-foreground)] outline-none focus:border-[var(--accent)]/50 hover:text-[var(--foreground)] transition-all appearance-none cursor-pointer pr-12 font-semibold"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="all">Filter: All</option>
              <option value="safe">Verified</option>
              <option value="fraud">High Risk</option>
              <option value="warning">Review Required</option>
            </select>
            <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--muted-foreground)]">
               <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M6 9l6 6 6-6"/></svg>
            </div>
          </div>
        </div>
      </div>

      {/* Grid Table */}
      <div className="min-h-[400px]">
        {filteredTransactions.length > 0 ? (
          <div className="space-y-1">
            {/* Table Header Labels */}
            <div className="px-10 grid grid-cols-12 small-caps text-[var(--muted-foreground)] pb-6 border-b border-[var(--border)] mb-4">
              <div className="col-span-5">Merchant Identity</div>
              <div className="col-span-3">Financial Value</div>
              <div className="col-span-2">Audit Status</div>
              <div className="col-span-2 text-right">Actions</div>
            </div>

            {/* Rows */}
            <div className="space-y-4">
              {filteredTransactions.map((txn) => (
                <div 
                  key={txn.id} 
                  className="grid grid-cols-12 items-center px-10 py-6 bg-[var(--card)] hover:bg-[var(--muted)]/30 transition-all cursor-pointer rounded-lg border border-[var(--border)] shadow-sm group"
                >
                  {/* Identity */}
                  <div className="col-span-5 flex items-center gap-6">
                    <div className="w-12 h-12 bg-[var(--muted)] rounded flex items-center justify-center text-2xl grayscale opacity-60 group-hover:grayscale-0 group-hover:opacity-100 transition-all border border-[var(--border)]/50">
                      {txn.icon}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[var(--foreground)] group-hover:text-[var(--accent)] transition-colors">{txn.merchant}</p>
                      <p className="text-[10px] text-[var(--muted-foreground)] font-mono mt-1 tracking-wider uppercase">Node_ID_0{txn.id}x9</p>
                    </div>
                  </div>

                  {/* Value */}
                  <div className="col-span-3">
                    <p className="text-base font-serif font-semibold text-[var(--foreground)] tracking-tight">{txn.amount}</p>
                  </div>

                  {/* Verification */}
                  <div className="col-span-2">
                    <span className={`px-4 py-2 rounded text-[10px] font-bold uppercase tracking-widest ${getStatusStyle(txn.status)}`}>
                      {txn.status}
                    </span>
                  </div>

                  {/* Options */}
                  <div className="col-span-2 text-right">
                    <button className="p-2.5 text-[var(--muted-foreground)] hover:text-[var(--accent)] transition-colors rounded-full hover:bg-[var(--muted)]">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* Premium Empty State */
          <div className="flex flex-col items-center justify-center py-40 animate-fade-in border-2 border-dashed border-[var(--border)] rounded-2xl bg-[var(--muted)]/20">
             <div className="w-24 h-24 bg-[var(--card)] rounded-full shadow-md border border-[var(--border)] flex items-center justify-center text-4xl mb-10">
                <span className="opacity-30 grayscale">📖</span>
             </div>
             <h4 className="text-xl font-serif text-[var(--foreground)] mb-3 tracking-tight">No records discovered</h4>
             <p className="text-sm text-[var(--muted-foreground)] max-w-[320px] text-center font-medium leading-relaxed mb-10">
                The current filtering criteria yielded no matching transaction nodes in the active registry.
             </p>
             <button 
               onClick={() => { setSearchTerm(''); setFilterStatus('all'); }}
               className="px-10 py-3.5 bg-[var(--accent)] hover:bg-[var(--accent-secondary)] text-white text-[10px] font-bold uppercase tracking-[0.2em] transition-all rounded shadow-md"
             >
                Reset Registry View
             </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default TransactionTable;
