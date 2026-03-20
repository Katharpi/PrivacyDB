import React, { useState, useEffect } from 'react';
import { Shield, Activity, Database, History, AlertTriangle, Play, RefreshCw, Download, CheckCircle2, BarChart3, LineChart as LineChartIcon, Plus, Trash2, Edit2, Search, Server } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ScatterChart, Scatter, Cell, ReferenceLine } from 'recharts';

interface SimulationData {
  indices: number[];
  risk_scores: number[];
  latencies_standard: number[];
  latencies_privguard: number[];
}

interface Student {
  id: number;
  name: string;
  gpa: number;
  major: string;
  last_updated: string;
  status: 'NORMAL' | 'ATTACKED' | 'RECOVERED';
}

interface Block {
  index: number;
  timestamp: number;
  previous_hash: string;
  commitment_hash: string;
  salt: string;
  risk_score: number;
  transaction_type: string;
  hash: string;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'database' | 'blockchain'>('dashboard');
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [simData, setSimData] = useState<SimulationData | null>(null);
  const [status, setStatus] = useState<'idle' | 'running' | 'completed' | 'error'>('idle');
  
  const [students, setStudents] = useState<Student[]>([]);
  const [blockchain, setBlockchain] = useState<Block[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [formData, setFormData] = useState({ name: '', gpa: '3.5', major: 'CS' });

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchData = async () => {
    try {
      const [sRes, bRes] = await Promise.all([
        fetch('/api/students'),
        fetch('/api/blockchain')
      ]);
      const sData = await sRes.json();
      const bData = await bRes.json();
      setStudents(sData);
      setBlockchain(bData);
    } catch (err) {
      console.error("Fetch error:", err);
    }
  };

  const handleExportCSV = () => {
    window.open('/api/export-csv', '_blank');
  };

  const runSimulation = async () => {
    setLoading(true);
    setStatus('running');
    setLogs(['Initializing PrivGuard Environment...', 'Setting up SQLite Database...', 'Connecting to Blockchain Ledger...']);
    setSimData(null);
    
    try {
      const response = await fetch('/api/run-simulation');
      const data = await response.json();
      
      if (data.status === 'success') {
        const logLines = data.logs.split('\n').filter((l: string) => l.trim() !== '');
        setLogs(logLines);
        setSimData(data.data);
        setStatus('completed');
        fetchData();
      } else {
        setStatus('error');
        setLogs(prev => [...prev, 'Error: ' + data.errors]);
      }
    } catch (err) {
      setStatus('error');
      setLogs(prev => [...prev, 'Connection failed. Ensure backend is running.']);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const url = editingStudent ? `/api/students/${editingStudent.id}` : '/api/students';
      const method = editingStudent ? 'PUT' : 'POST';
      await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, gpa: parseFloat(formData.gpa) })
      });
      setShowForm(false);
      setEditingStudent(null);
      setFormData({ name: '', gpa: '3.5', major: 'CS' });
      fetchData();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteStudent = async (id: number) => {
    if (!confirm("Are you sure? This will be logged on the blockchain.")) return;
    setLoading(true);
    try {
      await fetch(`/api/students/${id}`, { method: 'DELETE' });
      fetchData();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const seedDatabase = async () => {
    setLoading(true);
    try {
      await fetch('/api/seed', { method: 'POST' });
      fetchData();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const simulateAttack = async () => {
    setLoading(true);
    try {
      await fetch('/api/attack', { method: 'POST' });
      fetchData();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const recoverDatabase = async () => {
    setLoading(true);
    try {
      await fetch('/api/recover', { method: 'POST' });
      fetchData();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const chartData = simData ? simData.indices.map((idx, i) => ({
    index: idx,
    standard: simData.latencies_standard[i],
    privguard: simData.latencies_privguard[i],
    risk: simData.risk_scores[i]
  })) : [];

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-300 font-sans selection:bg-emerald-500/30">
      {/* Header */}
      <header className="border-b border-zinc-800/50 bg-black/50 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center">
              <Shield className="w-5 h-5 text-black" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white leading-none mb-1">PrivGuard <span className="text-zinc-500 font-normal">Audit Framework</span></h1>
              <p className="text-[10px] text-zinc-500 font-medium uppercase tracking-wider">Lota Ingtipi • Gauhati University</p>
            </div>
          </div>
          <nav className="flex items-center gap-1 bg-zinc-900/50 p-1 rounded-lg border border-zinc-800">
            <TabButton active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} icon={<Activity className="w-4 h-4" />} label="Dashboard" />
            <TabButton active={activeTab === 'database'} onClick={() => setActiveTab('database')} icon={<Database className="w-4 h-4" />} label="Explorer" />
            <TabButton active={activeTab === 'blockchain'} onClick={() => setActiveTab('blockchain')} icon={<Server className="w-4 h-4" />} label="Ledger" />
          </nav>
          <div className="hidden md:flex flex-col items-end">
            <span className="text-xs font-mono text-zinc-500 bg-zinc-900 px-2 py-1 rounded border border-zinc-800 mb-1">v1.2.0-research</span>
            <span className="text-[9px] text-zinc-600 font-medium">Dept. of IT, Gauhati University</span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-12">
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <motion.div key="dashboard" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Left Column: Controls & Info */}
              <div className="lg:col-span-4 space-y-6">
                <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 space-y-6">
                  <div>
                    <h2 className="text-white font-medium mb-2">Research Objectives</h2>
                    <p className="text-sm text-zinc-400 leading-relaxed">
                      Demonstrating privacy-preserving auditing via cryptographic commitments, 
                      AI-driven anomaly detection, and blockchain-based state reconstruction.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center gap-3 text-sm text-zinc-400">
                      <Database className="w-4 h-4 text-emerald-500" />
                      <span>SQLite Portable Storage</span>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-zinc-400">
                      <Activity className="w-4 h-4 text-emerald-500" />
                      <span>SHA-256 Commitments</span>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-zinc-400">
                      <History className="w-4 h-4 text-emerald-500" />
                      <span>Time-Travel Recovery</span>
                    </div>
                  </div>

                  <button
                    onClick={runSimulation}
                    disabled={loading}
                    className={`w-full py-3 rounded-xl font-medium transition-all flex items-center justify-center gap-2 ${
                      loading 
                        ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed' 
                        : 'bg-emerald-500 text-black hover:bg-emerald-400 active:scale-[0.98]'
                    }`}
                  >
                    {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
                    {loading ? 'Executing Simulation...' : 'Run Simulation'}
                  </button>
                </div>

                {/* Status Card */}
                <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-4">System Status</h3>
                  <div className="space-y-4">
                    <StatusItem label="Blockchain Ledger" status={blockchain.length > 1 ? 'Active' : 'Idle'} active={blockchain.length > 1} />
                    <StatusItem label="AI Risk Engine" status="Monitoring" active={true} />
                    <StatusItem label="Database" status={`${students.length} Records`} active={students.length > 0} />
                  </div>
                </div>
              </div>

              {/* Right Column: Results & Logs */}
              <div className="lg:col-span-8 space-y-8">
                <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl overflow-hidden min-h-[500px] flex flex-col">
                  <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-emerald-500" />
                      <span className="text-sm font-medium text-white">Simulation Analytics</span>
                    </div>
                  </div>
                  <div className="flex-1 p-6 space-y-8 bg-black/20">
                    {simData ? (
                      <div className="space-y-8">
                        <div className="h-64 w-full">
                          <h4 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-4">Latency Comparison (ms)</h4>
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={chartData}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                              <XAxis dataKey="index" stroke="#71717a" fontSize={10} />
                              <YAxis stroke="#71717a" fontSize={10} />
                              <Tooltip contentStyle={{ backgroundColor: '#18181b', border: '1px solid #3f3f46', borderRadius: '8px' }} itemStyle={{ fontSize: '12px' }} />
                              <Legend wrapperStyle={{ fontSize: '10px' }} />
                              <Line type="monotone" dataKey="standard" name="Standard SQLite" stroke="#71717a" strokeDasharray="5 5" dot={false} />
                              <Line type="monotone" dataKey="privguard" name="PrivGuard (Blockchain)" stroke="#10b981" strokeWidth={2} dot={false} />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="h-64 w-full">
                          <h4 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-4">AI Risk Scoring Timeline</h4>
                          <ResponsiveContainer width="100%" height="100%">
                            <ScatterChart>
                              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                              <XAxis dataKey="index" stroke="#71717a" fontSize={10} name="Block Index" />
                              <YAxis dataKey="risk" stroke="#71717a" fontSize={10} domain={[0, 1]} name="Risk Score" />
                              <Tooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={{ backgroundColor: '#18181b', border: '1px solid #3f3f46', borderRadius: '8px' }} />
                              <ReferenceLine y={0.7} stroke="#ef4444" strokeDasharray="3 3" label={{ position: 'right', value: 'Threshold', fill: '#ef4444', fontSize: 10 }} />
                              <Scatter name="Risk Scores" data={chartData}>
                                {chartData.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={entry.risk > 0.7 ? '#ef4444' : '#10b981'} />
                                ))}
                              </Scatter>
                            </ScatterChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    ) : (
                      <div className="h-full flex flex-col items-center justify-center text-center space-y-4">
                        <div className="w-16 h-16 bg-zinc-800/50 rounded-full flex items-center justify-center mx-auto">
                          <Activity className="w-8 h-8 text-zinc-600" />
                        </div>
                        <p className="text-zinc-500 text-sm">Run the simulation to generate research data visualizations.</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Terminal Logs */}
                <div className="bg-black border border-zinc-800 rounded-2xl overflow-hidden">
                  <div className="px-6 py-3 border-b border-zinc-800 flex items-center gap-2">
                    <div className="flex gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-zinc-800" />
                      <div className="w-2.5 h-2.5 rounded-full bg-zinc-800" />
                      <div className="w-2.5 h-2.5 rounded-full bg-zinc-800" />
                    </div>
                    <span className="text-xs font-mono text-zinc-500 ml-2">audit_logs.sh</span>
                  </div>
                  <div className="p-6 h-64 overflow-y-auto font-mono text-xs space-y-1 scrollbar-hide">
                    <AnimatePresence mode="popLayout">
                      {logs.map((log, i) => (
                        <motion.div key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className={`flex gap-3 ${log.includes('!!!') ? 'text-red-400 bg-red-400/5 py-0.5' : log.includes('[RECOVERY]') ? 'text-emerald-400' : 'text-zinc-400'}`}>
                          <span className="text-zinc-700 select-none">[{i.toString().padStart(2, '0')}]</span>
                          <span>{log}</span>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'database' && (
            <motion.div key="database" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-semibold text-white">Student Database</h2>
                  <p className="text-zinc-500 text-sm">Live SQLite view with blockchain-backed audit trail.</p>
                </div>
                <div className="flex gap-3">
                  <button onClick={handleExportCSV} className="px-4 py-2 bg-zinc-800 text-white rounded-xl text-sm hover:bg-zinc-700 transition-colors flex items-center gap-2">
                    <Download className="w-4 h-4" /> Export CSV
                  </button>
                  <button onClick={simulateAttack} className="px-4 py-2 bg-red-500/10 text-red-500 border border-red-500/20 rounded-xl text-sm hover:bg-red-500/20 transition-colors flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" /> Simulate Attack
                  </button>
                  <button onClick={recoverDatabase} className="px-4 py-2 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-xl text-sm hover:bg-emerald-500/20 transition-colors flex items-center gap-2">
                    <RefreshCw className="w-4 h-4" /> Recover
                  </button>
                  <button onClick={seedDatabase} className="px-4 py-2 bg-zinc-800 text-white rounded-xl text-sm hover:bg-zinc-700 transition-colors flex items-center gap-2">
                    <Plus className="w-4 h-4" /> Seed Data
                  </button>
                  <button onClick={() => { setShowForm(true); setEditingStudent(null); setFormData({ name: '', gpa: '3.5', major: 'CS' }); }} className="px-4 py-2 bg-emerald-500 text-black rounded-xl text-sm font-medium hover:bg-emerald-400 transition-colors flex items-center gap-2">
                    <Plus className="w-4 h-4" /> Add Student
                  </button>
                </div>
              </div>

              {showForm && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6">
                  <form onSubmit={handleSaveStudent} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-zinc-500 uppercase">Name</label>
                      <input required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full bg-black border border-zinc-800 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-emerald-500" placeholder="Student Name" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-zinc-500 uppercase">GPA</label>
                      <input required type="number" step="0.01" min="0" max="4" value={formData.gpa} onChange={e => setFormData({...formData, gpa: e.target.value})} className="w-full bg-black border border-zinc-800 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-emerald-500" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-zinc-500 uppercase">Major</label>
                      <select value={formData.major} onChange={e => setFormData({...formData, major: e.target.value})} className="w-full bg-black border border-zinc-800 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-emerald-500">
                        <option>CS</option><option>Math</option><option>Physics</option><option>Bio</option><option>Art</option>
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <button type="submit" className="flex-1 bg-emerald-500 text-black py-2 rounded-lg text-sm font-medium hover:bg-emerald-400">Save</button>
                      <button type="button" onClick={() => setShowForm(false)} className="px-4 bg-zinc-800 text-white py-2 rounded-lg text-sm hover:bg-zinc-700">Cancel</button>
                    </div>
                  </form>
                </motion.div>
              )}

              <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-black/50 border-b border-zinc-800">
                      <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase">ID</th>
                      <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase">Name</th>
                      <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase">GPA</th>
                      <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase">Major</th>
                      <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase">Status</th>
                      <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map(s => (
                      <tr key={s.id} className={`border-b border-zinc-800/50 hover:bg-white/5 transition-colors ${
                        s.status === 'ATTACKED' ? 'bg-red-500/10' : 
                        s.status === 'RECOVERED' ? 'bg-emerald-500/10' : ''
                      }`}>
                        <td className="px-6 py-4 text-sm font-mono text-zinc-500">{s.id}</td>
                        <td className="px-6 py-4 text-sm font-medium text-white">{s.name}</td>
                        <td className="px-6 py-4 text-sm">
                          <span className={`px-2 py-0.5 rounded text-xs font-mono ${s.gpa >= 3.5 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-zinc-800 text-zinc-400'}`}>
                            {s.gpa.toFixed(2)}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm text-zinc-400">{s.major}</td>
                        <td className="px-6 py-4 text-sm">
                          <span className={`flex items-center gap-1.5 text-[10px] font-bold uppercase ${
                            s.status === 'ATTACKED' ? 'text-red-500' : 
                            s.status === 'RECOVERED' ? 'text-emerald-500' : 'text-zinc-500'
                          }`}>
                            <div className={`w-1.5 h-1.5 rounded-full ${
                              s.status === 'ATTACKED' ? 'bg-red-500 animate-pulse' : 
                              s.status === 'RECOVERED' ? 'bg-emerald-500' : 'bg-zinc-700'
                            }`} />
                            {s.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end gap-2">
                            <button onClick={() => { setEditingStudent(s); setFormData({ name: s.name, gpa: s.gpa.toString(), major: s.major }); setShowForm(true); }} className="p-2 text-zinc-500 hover:text-white transition-colors"><Edit2 className="w-4 h-4" /></button>
                            <button onClick={() => handleDeleteStudent(s.id)} className="p-2 text-zinc-500 hover:text-red-500 transition-colors"><Trash2 className="w-4 h-4" /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {students.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-6 py-12 text-center text-zinc-500 italic">No records found. Seed the database to begin.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {activeTab === 'blockchain' && (
            <motion.div key="blockchain" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-semibold text-white">Blockchain Ledger</h2>
                  <p className="text-zinc-500 text-sm">Immutable cryptographic audit trail of all database operations.</p>
                </div>
              </div>

              <div className="space-y-4">
                {blockchain.map((block, i) => (
                  <motion.div key={block.index} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 flex flex-col md:flex-row gap-6 items-start">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-12 h-12 bg-zinc-800 rounded-xl flex items-center justify-center text-white font-bold text-lg border border-zinc-700">
                        #{block.index}
                      </div>
                      <div className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${block.risk_score > 0.7 ? 'bg-red-500/20 text-red-500' : 'bg-emerald-500/20 text-emerald-500'}`}>
                        {block.risk_score > 0.7 ? 'High Risk' : 'Secure'}
                      </div>
                    </div>
                    
                    <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Transaction Type</label>
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${block.transaction_type === 'INSERT' ? 'bg-emerald-500' : block.transaction_type === 'DELETE' ? 'bg-red-500' : 'bg-blue-500'}`} />
                          <span className="text-sm font-medium text-white">{block.transaction_type}</span>
                        </div>
                        <p className="text-xs text-zinc-500 font-mono">{new Date(block.timestamp * 1000).toLocaleString()}</p>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Commitment Hash</label>
                        <p className="text-[10px] font-mono text-zinc-400 break-all leading-relaxed">{block.commitment_hash}</p>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Block Hash</label>
                        <p className="text-[10px] font-mono text-emerald-500/70 break-all leading-relaxed">{block.hash}</p>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto px-6 py-12 border-t border-zinc-900 text-center space-y-2">
        <p className="text-xs text-zinc-400 font-medium">
          Developed by <span className="text-emerald-500">Lota Ingtipi</span>
        </p>
        <p className="text-[10px] text-zinc-600">
          Gauhati University, Department of Information Technology
        </p>
        <p className="text-[10px] text-zinc-700 pt-4">
          PrivGuard Research Framework © 2026. "Privacy-Preserving, AI-Enhanced Blockchain Audit Framework with Ransomware Resilience".
        </p>
      </footer>
    </div>
  );
}

function TabButton({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-4 py-2 rounded-md text-xs font-medium transition-all ${
        active 
          ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' 
          : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function StatusItem({ label, status, active }: { label: string; status: string; active: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-zinc-500">{label}</span>
      <div className="flex items-center gap-2">
        <span className="text-[10px] font-mono text-zinc-400">{status}</span>
        <div className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-zinc-800'}`} />
      </div>
    </div>
  );
}
